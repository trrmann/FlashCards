import { TableEntity } from 'platform-framework/domain';

/** The record of one import or export (table `import_export_logs`). */
export class ImportExportLog extends TableEntity {
  static TABLE = 'import_export_logs';
  static COLUMNS = {
    log_id: { type: 'uuid', key: true },
    user_id: 'uuid',
    action: 'text',
    file_name: 'text',
    cards_processed: 'integer',
    status: 'text',
    error_message: 'text',
    created_at: 'date',
    updated_at: 'date',
    service_account: 'text',
  };
  static ACTIONS = ['IMPORT', 'EXPORT'];
  static STATUSES = ['pending', 'completed', 'failed'];

  /** Whether the import or export finished without an error. */
  get succeeded() {
    return this.value('status') === 'completed';
  }
}

export default ImportExportLog;
