import { TableModel } from 'platform-master-data';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** FlashCards' own per-user settings (last page, storage limit); a table just made takes the settings still in iam.users. */
export class UserSettingsModel extends TableModel {
  static tableName = 'user_settings';
  static requires = [];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'user_settings',
    columns: [
      { name: 'user_id', type: LogicalType.uuid(), nullable: false },
      {
        name: 'last_page_visited',
        type: LogicalType.text(255),
        nullable: false,
        default: { literal: '/' },
      },
      {
        name: 'storage_max_bytes',
        type: LogicalType.integer(8),
        nullable: false,
        default: { literal: 26214400 },
      },
      {
        name: 'updated_at',
        type: LogicalType.timestamp(false),
        nullable: false,
        default: { generated: 'now' },
      },
    ],
    primaryKey: { name: 'user_settings_pkey', columns: ['user_id'] },
  });

  /** Make the table, then copy what an earlier IAM held for it (once: only when the table is made). */
  async create() {
    await super.create();
    await this.runScript('copyIamUserSettings');
    return true;
  }
}

export default UserSettingsModel;
