/**
 * FlashCards' backup part for the recovery service (task-421 step 4). Recovery runs the backup and the restore: it
 * reads and writes FlashCards' tables through master data's named backup operations and asks FlashCards only for what
 * those cannot carry (a manifest of the media the tables must hold, and the checks around a restore). The file format
 * `4.0` of `BackupService` and the `/api/admin/backup` routes do not change; this is a second path behind
 * `FLASHCARDS_BACKUP_PART` (default off).
 *
 * The part is `{ format: 'flashcards-1', tables, mediaManifest }`. The identity part is not here: recovery asks the
 * IAM service for it (`GET /v1/backup/part` there).
 */

import { BackupService } from './backupService.mjs';
import { mediaArchiveService } from './mediaArchiveService.mjs';
import { IdentityError } from '../identity/identityGateway.mjs';

/** What FlashCards adds to a recovery-run backup, and the checks of its restore. */
export class FlashCardsBackupPart {
  static FORMAT = 'flashcards-1';

  #backups;
  #media;
  #enabled;

  /**
   * @param {object} [options]
   * @param {BackupService} [options.backups] - Gives the table access and the table list
   * @param {object} [options.media] - The media archive service (manifest builder)
   * @param {object} [options.env] - FLASHCARDS_BACKUP_PART=true turns the path on
   */
  constructor({ backups, media = mediaArchiveService, env = process.env } = {}) {
    this.#backups = backups;
    this.#media = media;
    this.#enabled = String(env.FLASHCARDS_BACKUP_PART ?? '').toLowerCase() === 'true';
  }

  /** Is the recovery path on? */
  get enabled() {
    return this.#enabled;
  }

  /** The part: the table list in import order and the media manifest. */
  async exportPart() {
    const rows = await this.#mediaRows();
    return {
      format: FlashCardsBackupPart.FORMAT,
      tables: [...BackupService.appTables],
      mediaManifest: this.#media.buildManifest(rows),
    };
  }

  /**
   * Dry run of a restore: validates the part and answers what it holds. Writes nothing.
   * @param {object} part
   * @returns {Promise<{ok: boolean, tables: string[], mediaItems: number, warnings: string[]}>}
   */
  async checkPart(part) {
    const manifest = FlashCardsBackupPart.validated(part);
    const warnings = [];
    const unknown = part.tables.filter((table) => !BackupService.appTables.includes(table));
    for (const table of unknown) {
      warnings.push(`Table ${table} is not a FlashCards table; it would be ignored`);
    }
    return {
      ok: true,
      tables: part.tables.filter((table) => !unknown.includes(table)),
      mediaItems: manifest.length,
      warnings,
    };
  }

  /**
   * After recovery has upserted the tables: confirms every media item of the part is in the database. Writes nothing
   * (the rows came through master data).
   * @param {object} part
   * @returns {Promise<{ok: boolean, mediaItems: number, warnings: string[]}>}
   */
  async applyPart(part) {
    const manifest = FlashCardsBackupPart.validated(part);
    const present = new Set((await this.#mediaRows()).map((row) => row.media_id));
    const warnings = manifest
      .filter((item) => !present.has(item.id))
      .map((item) => `Media ${item.id} is in the part but not in the restored tables`);
    return { ok: warnings.length === 0, mediaItems: manifest.length, warnings };
  }

  /** The part's media manifest, or a 422 saying what is wrong with the part. */
  static validated(part) {
    if (!part || typeof part !== 'object' || part.format !== FlashCardsBackupPart.FORMAT) {
      throw new IdentityError(
        422,
        `Invalid FlashCards part: format must be ${FlashCardsBackupPart.FORMAT}`
      );
    }
    if (!Array.isArray(part.tables) || !Array.isArray(part.mediaManifest)) {
      throw new IdentityError(
        422,
        'Invalid FlashCards part: tables and mediaManifest are required'
      );
    }
    return part.mediaManifest;
  }

  async #mediaRows() {
    return this.#backups.tables.selectAll('media', BackupService.WORK);
  }
}

export default FlashCardsBackupPart;
