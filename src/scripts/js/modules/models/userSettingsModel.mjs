import { TableModel } from 'platform-master-data';

/** FlashCards' own per-user settings (last page, storage limit); a table just made takes the settings still in iam.users. */
export class UserSettingsModel extends TableModel {
  static tableName = 'user_settings';
  static requires = [];

  /** Make the table, then copy what an earlier IAM held for it (once: only when the table is made). */
  async create() {
    await super.create();
    await this.runScript('copyIamUserSettings');
    return true;
  }
}

export default UserSettingsModel;
