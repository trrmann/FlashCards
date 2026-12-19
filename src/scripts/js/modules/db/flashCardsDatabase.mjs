/**
 * App-specific PostgreSQL adapter for the FlashCards application.
 * Owns the application tables (flashcards, lessons, practice, quizzes,
 * backups). Identity tables, rights included, are owned
 * by IdentityManagementDatabase (iam-service), whose schema must be bootstrapped first.
 * Built on platform-master-data; SQL comes from this project's src/scripts/sql folder.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PostgresDatabase } from 'platform-master-data';
import { FlashCardsTables } from './flashCardsTables.mjs';

/** The FlashCards PostgreSQL database: named queries run with a scheduling class so users' requests come first. */
export class FlashCardsDatabase extends PostgresDatabase {
  /**
   * Scheduling classes (platform-master-data QueryScheduler) for named queries; everything else is
   * interactive. Backup and restore mark their own calls background (BackupService.WORK).
   */
  static QUERY_RULES = {
    queries: {
      'import_export_logs/insertImportExportLog': 'background',
      'import_export_logs/selectImportExportHistory*': 'background',
    },
  };

  static sqlRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../sql');
  static SCHEMA = 'flashcards';

  /**
   * Bootstrap the flashcards schema. It needs nothing from the iam schema (phase 3d: user ids
   * without foreign keys), so it runs on FlashCards' own login as well. In three steps: the legacy pre-bootstrap
   * (schema, one-time move out of public: it must run before any table is made), the table models in order (a missing
   * table is created, an existing one is upgraded), then the legacy post-bootstrap (historic migrations).
   */
  async initializeSchema() {
    await this.initializeSchemaFromFile(
      'legacy/pre-bootstrap.sql',
      'FlashCards Database Initialization'
    );
    await new FlashCardsTables(this).provision();
    return this.initializeSchemaFromFile(
      'legacy/post-bootstrap.sql',
      'FlashCards Legacy Migrations'
    );
  }
}

export const flashCardsDb = new FlashCardsDatabase();
export default flashCardsDb;
