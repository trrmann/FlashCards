import { TableModel } from 'platform-master-data';

/** The transient session store (not part of backups); a table just made takes the live sessions of iam.session, so nobody is signed out. */
export class SessionModel extends TableModel {
  static tableName = 'session';
  static requires = [];

  /** Make the table, then copy what an earlier IAM held for it (once: only when the table is made). */
  async create() {
    await super.create();
    await this.runScript('copyIamSessions');
    return true;
  }
}

export default SessionModel;
