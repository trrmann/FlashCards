import { TableModel } from 'platform-master-data';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** The transient session store (not part of backups); a table just made takes the live sessions of iam.session, so nobody is signed out. */
export class SessionModel extends TableModel {
  static tableName = 'session';
  static requires = [];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'session',
    columns: [
      { name: 'sid', type: LogicalType.varchar(), nullable: false },
      { name: 'sess', type: LogicalType.jsonPlain(), nullable: false },
      { name: 'expire', type: LogicalType.timestamp(false), nullable: false },
    ],
    primaryKey: { name: 'session_pkey', columns: ['sid'] },
    indexes: [{ name: 'IDX_flashcards_session_expire', columns: ['expire'] }],
  });

  /** Make the table, then copy what an earlier IAM held for it (once: only when the table is made). */
  async create() {
    await super.create();
    await this.runScript('copyIamSessions');
    return true;
  }
}

export default SessionModel;
