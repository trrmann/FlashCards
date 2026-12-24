/**
 * Backup and restore (format 4.0, phase 3d): each service backs up its own tables.
 *
 * A backup file bundles two parts plus the media ZIP:
 *   { version: '4.0', exportedAt, identity: <IAM part or null>, flashcards: { schema, data,
 *     mediaManifest }, metadata }
 * - The identity part (every user and password hash) comes from the IAM, through the identity
 *   gateway, and only for a platform admin (owner decision); anyone else's backup has
 *   identity: null.
 * - FlashCards' part is the `flashcards` schema (platform-master-data DesignImport, from the tables' designs); media data lives in
 *   the ZIP, matched by media id.
 *
 * Restore runs in two steps, each one transaction: the identity part through the gateway (users
 * merged by username or email; it returns the old → new user id map), then FlashCards' part with
 * its user ids rewritten through that map. If the second step fails, the first stays applied, and
 * running the restore again completes it (owner decision): every import is an upsert that changes
 * nothing the second time. Files of format 3.x and 2.0 (one combined data set) are split into the
 * two parts first.
 */

import { DesignImport } from 'platform-master-data';
import { SchemaDesign } from 'platform-master-data/schema';
import { IamTables } from 'platform-iam/db';
import { flashCardsDb } from '../db/flashCardsDatabase.mjs';
import { FlashCardsTables } from '../db/flashCardsTables.mjs';
import { FlashCardsStatements } from '../db/flashCardsStatements.mjs';
import { ImportExportLog } from '../domain/importExportLog.mjs';
import { mediaArchiveService } from './mediaArchiveService.mjs';
import { IdentityError, IdentityGateway } from '../identity/identityGateway.mjs';

/** Builds and restores a user's backup file. */
class BackupService {
  /** Scheduling class for backup work: it yields to users' requests (platform-master-data QueryScheduler). */
  static WORK = { priority: 'background' };

  static QUERY_FILES = {
    insert_import_export_log: ['import_export_logs', 'insertImportExportLog'],
    select_import_export_history: ['import_export_logs', 'selectImportExportHistory'],
    select_import_export_history_for_user: [
      'import_export_logs',
      'selectImportExportHistoryForUser',
    ],
  };

  static queries = FlashCardsStatements.read(BackupService.QUERY_FILES);

  static FORMAT_VERSION = '4.0';

  /** FlashCards' tables, references first (import order). Transient: `session`. */
  static appTables = [
    'user_settings',
    'lessons',
    'media',
    'flashcards',
    'flashcard_options',
    'flashcard_shares',
    'public_card_removals',
    'leitner_boxes',
    'flashcard_leitner_progress',
    'practice_history',
    'session_card_attempts',
    'difficulty_history',
    'quizzes',
    'quiz_questions',
    'quiz_results',
    'import_export_logs',
  ];

  /** The identity tables, as older single-set files hold them (owned by the IAM). */
  static identityTables = IamTables.backupTables();

  /** Columns of FlashCards' tables that hold a user id. */
  static userReferenceColumns = ['user_id', 'created_by', 'owner_id', 'recipient_id', 'updated_by'];

  /** Serial-PK tables whose sequences are realigned after an import. */
  static serialPkTables = {
    flashcard_leitner_progress: 'id',
    practice_history: 'id',
    session_card_attempts: 'id',
    difficulty_history: 'id',
  };

  /** Per-user settings that files before 3.1 carry as columns of users. */
  static LEGACY_USER_SETTINGS = ['last_page_visited', 'storage_max_bytes'];

  /**
   * @param {object} [options]
   * @param {object} [options.database] - FlashCards' adapter
   * @param {object} [options.identity] - The identity gateway (the server sets its own)
   */
  /** `identity`: the identity gateway; the Server sets it on the shared instance. */
  constructor({ database = flashCardsDb, identity = null } = {}) {
    this.database = database;
    this.identity = identity;
    this.tables = DesignImport.fromDesign({
      design: BackupService.design(),
      database,
      work: BackupService.WORK,
    });
  }

  /** The schema design of the backed-up tables (every table but the transient `session`). */
  static design() {
    return new SchemaDesign({
      name: 'flashcards',
      tables: FlashCardsTables.MODELS.map(([, Model]) => Model.DESIGN).filter(
        (table) => table.name !== 'session'
      ),
    });
  }

  // ----- Export -----

  /**
   * A full backup as the actor sees it: the identity part only for a platform admin, or a service account
   * holding identity.backup.export.
   * @param {object} actor - The request (its session identifies the admin; req.serviceAccount a service account)
   */
  async exportBackup(actor) {
    const withIdentity = await this.identity.mayBackUpIdentity(actor, 'export');
    const identity = withIdentity ? await this.identity.exportIdentity(actor) : null;
    const { schema, data } = await this.tables.exportTables();

    // Media data goes in the ZIP (exportMediaArchive), matched back by media id.
    const mediaRows = data.media || [];
    const flashcards = {
      schema,
      data: { ...data, media: mediaRows.map(({ data: _data, ...rest }) => rest) },
      mediaManifest: mediaArchiveService.buildManifest(mediaRows),
    };
    const identityOmitted = {};
    if (!identity) {
      identityOmitted.identityOmitted =
        'only platform administrators (or identity.backup.export) back up users';
    }

    return {
      version: this.constructor.FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      identity,
      flashcards,
      metadata: {
        identityIncluded: Boolean(identity),
        ...identityOmitted,
        totalUsers: identity?.data?.users?.length ?? 0,
        totalFlashcards: data.flashcards?.length ?? 0,
        totalQuizzes: data.quizzes?.length ?? 0,
        totalQuizResults: data.quiz_results?.length ?? 0,
        totalMedia: mediaRows.length,
      },
    };
  }

  /** The media half of a backup: a ZIP of every media item (media/<media_id>.<ext>). */
  async exportMediaArchive() {
    const rows = await this.tables.selectAll('media', BackupService.WORK);
    return mediaArchiveService.buildArchive(rows);
  }

  // ----- Restore -----

  /**
   * The two parts of any supported file: 4.x as is; 3.x / 2.0 (one combined `data`) split, with
   * per-user settings taken from users' columns when the file has no user_settings.
   * @returns {{identity: object|null, flashcards: {data: object}}}
   */
  static parts(backup) {
    if (!backup || typeof backup !== 'object') {
      throw BackupService.invalid('not a backup');
    }
    if (String(backup.version || '').startsWith('4.')) {
      if (!backup.flashcards?.data) {
        throw BackupService.invalid('the FlashCards part is missing');
      }
      return { identity: backup.identity ?? null, flashcards: { data: backup.flashcards.data } };
    }
    if (!backup.data || typeof backup.data !== 'object') {
      throw BackupService.invalid('data is missing');
    }
    // Format 2.0 (before applications) is no longer restored: no kept backup needs it (iam-service MIGRATION.md L7).
    if (!String(backup.version || '').startsWith('3.')) {
      throw BackupService.invalid(
        `format ${backup.version || 'unknown'} is no longer restored (3.0 or later)`
      );
    }
    const identityData = BackupService.pick(backup.data, BackupService.identityTables);
    const appData = BackupService.pick(backup.data, BackupService.appTables);
    if (!appData.user_settings) {
      const settings = (backup.data.users || [])
        .map((user) => {
          const fields = BackupService.LEGACY_USER_SETTINGS.filter((field) => field in user);
          return fields.length
            ? { user_id: user.user_id, ...Object.fromEntries(fields.map((f) => [f, user[f]])) }
            : null;
        })
        .filter(Boolean);
      if (settings.length) {
        appData.user_settings = settings;
      }
    }
    return {
      identity: Object.keys(identityData).length ? { data: identityData } : null,
      flashcards: { data: appData },
    };
  }

  /**
   * The named tables present in the backup data.
   * @param {object} data
   * @param {string[]} tables
   * @returns {object}
   */
  static pick(data, tables) {
    return Object.fromEntries(tables.filter((t) => data[t]).map((t) => [t, data[t]]));
  }

  /**
   * Clear a media reference that is not in the backup or the database, with a warning.
   * @param {Set<string>} available Media ids that exist.
   * @param {string[]} warnings
   * @param {object} row
   * @param {string} column
   */
  static scrub(available, warnings, row, column) {
    if (row[column] && !available.has(row[column])) {
      warnings.push(`Cleared ${column} ${row[column]}: media not available`);
      row[column] = null;
    }
  }

  /** A 400 error saying the backup is invalid for `reason`. */
  static invalid(reason) {
    return new IdentityError(400, `Invalid backup: ${reason}`);
  }

  /** Media rows get their data back from the ZIP; references to media nobody has are cleared. */
  async resolveMedia(data, mediaArchive, warnings) {
    const archive = mediaArchive ? mediaArchiveService.parseArchive(mediaArchive) : new Map();
    if (Array.isArray(data.media)) {
      data.media = data.media.filter((row) => {
        if (row.data) {
          return true;
        }
        const item = archive.get(row.media_id);
        if (item) {
          row.data = item.dataUrl;
          return true;
        }
        warnings.push(
          `Skipped media ${row.media_id}: no data in backup and no matching archive item`
        );
        return false;
      });
    }
    const available = new Set((data.media || []).map((row) => row.media_id));
    const rows = await this.tables.selectAll('media', BackupService.WORK);
    for (const row of rows) {
      available.add(row.media_id);
    }
    for (const row of data.flashcards || []) {
      BackupService.scrub(available, warnings, row, 'question_media_id');
      BackupService.scrub(available, warnings, row, 'answer_media_id');
    }
    for (const row of data.flashcard_options || []) {
      BackupService.scrub(available, warnings, row, 'option_media_id');
    }
  }

  /**
   * Restore a backup (any supported format) as the acting user. Restoring users needs a platform
   * admin (the gateway refuses others with 403).
   * @returns {Promise<{imported: object, failed: object, warnings: string[], steps: string[]}>}
   */
  async importBackup(actor, backup, mediaArchive = null) {
    const { identity, flashcards } = this.constructor.parts(backup);
    const results = { imported: {}, failed: {}, warnings: [], steps: [] };

    // Step 1: users and everything identity, at the IAM.
    let userIdMap = new Map();
    let revokedServiceTokens = 0;
    if (identity) {
      const step = await this.identity.importIdentity(actor, identity);
      Object.assign(results.imported, step.imported);
      results.warnings.push(...step.warnings);
      userIdMap = new Map(Object.entries(step.user_id_map || {}));
      revokedServiceTokens = step.revoked_service_tokens ?? 0;
      results.steps.push('identity');
    }

    // Step 2: FlashCards' tables, with merged users' ids rewritten.
    let step;
    try {
      const data = structuredClone(flashcards.data);
      await this.resolveMedia(data, mediaArchive, results.warnings);
      DesignImport.remapColumns(data, this.constructor.userReferenceColumns, userIdMap);
      step = await this.database.withTransaction(async (client) => {
        const attempt = { imported: {}, warnings: [] };
        await this.tables.importTables(client, data, attempt);
        return attempt;
      }, BackupService.WORK);
    } catch (error) {
      if (!(error instanceof Error)) {
        throw error;
      }
      const importAborted = error.message.startsWith('Import aborted');
      if (!identity && !importAborted) {
        throw error;
      }
      const done = identity
        ? ' Users were restored (step 1); fix the file and run the restore again.'
        : '';
      const tokenNotice = revokedServiceTokens
        ? ' The restore token may have been revoked; issue a new token before retrying.'
        : '';
      if (importAborted) {
        const failure = new IdentityError(
          422,
          `${error.message}. FlashCards' data was not changed.${done}${tokenNotice}`
        );
        failure.cause = error;
        throw failure;
      }
      const answer = IdentityGateway.errorAnswer(error);
      if (answer) {
        const failure = new IdentityError(
          answer.status,
          `${error.message}.${done}${tokenNotice}`,
          answer.body.errors
        );
        failure.cause = error;
        throw failure;
      }
      throw new Error(`${error.message}.${done}${tokenNotice}`, { cause: error });
    }
    Object.assign(results.imported, step.imported);
    results.warnings.push(...step.warnings);
    results.steps.push('flashcards');
    return results;
  }

  // ----- Log -----

  /**
   * Log an import/export action
   */
  /**
   * @param {object} actor - The request: its session user, or its service account (req.serviceAccount)
   */
  async logImportExport(actor, action, recordCount, status = 'success', errorMessage = null) {
    const principal = actor.serviceAccount?.principal;
    // Map to the schema's CHECK-constrained values:
    // action must be 'IMPORT' or 'EXPORT'; status must be 'pending', 'completed', or 'failed'.
    const dbAction = action.toUpperCase();
    const dbStatus = status === 'success' ? 'completed' : status;

    await this.database.query(this.constructor.queries.insert_import_export_log, [
      principal ? null : actor.session?.userId,
      principal ? `${principal.app_key}/${principal.name}` : null,
      dbAction,
      recordCount,
      dbStatus,
      errorMessage,
    ]);
  }

  /**
   * Get import/export history
   */
  async getImportExportHistory(userId = null, limit = 100) {
    const query = userId
      ? this.constructor.queries.select_import_export_history_for_user
      : this.constructor.queries.select_import_export_history;
    const result = await this.database.query(query, userId ? [userId, limit] : [limit]);
    return result.rows.map((row) => ImportExportLog.fromRow(row).toJSON());
  }
}

export const backupService = new BackupService();

export { BackupService };
export default backupService;
