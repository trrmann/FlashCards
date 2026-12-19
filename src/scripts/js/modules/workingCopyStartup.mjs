/**
 * The working copy of FlashCards' data (task-476): with WORKING_COPY=on the application runs its own small PostgreSQL and
 * keeps it in step with master data (platform-master-data WorkingCopy, documents/APP_DATA_MOVE_DESIGN.md of platform-framework).
 * The database has to be started before anything creates a PostgresDatabase, so this runs before the server is imported.
 */

import { WorkingCopy } from 'platform-master-data';

/** Starts the working copy's database when WORKING_COPY asks for it. */
export class WorkingCopyStartup {
  /** This application and its schema at master data. */
  static IDENTITY = Object.freeze({ app: 'flashcards', schema: 'flashcards' });

  /**
   * Start the copy's database when the settings ask for it.
   * @param {Record<string, string|undefined>} [env]
   * @returns {Promise<WorkingCopy|null>} Null when off
   */
  static async begin(env = process.env) {
    const copy = await WorkingCopy.fromEnvironment(env, this.IDENTITY);
    await copy?.startDatabase(env);
    return copy;
  }
}

export default WorkingCopyStartup;
