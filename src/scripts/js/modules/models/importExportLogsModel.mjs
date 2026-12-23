import { TableModel } from 'platform-master-data';
import { ImportExportLog } from '../domain/importExportLog.mjs';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** Imports, exports and backups run, and how they ended. */
export class ImportExportLogsModel extends TableModel {
  static tableName = 'import_export_logs';
  static requires = [];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'import_export_logs',
    columns: [
      { name: 'log_id', type: LogicalType.uuid(), nullable: false, default: { generated: 'uuid' } },
      { name: 'user_id', type: LogicalType.uuid() },
      { name: 'action', type: LogicalType.text(50), nullable: false },
      { name: 'file_name', type: LogicalType.text(255) },
      { name: 'cards_processed', type: LogicalType.integer(), default: { literal: 0 } },
      {
        name: 'status',
        type: LogicalType.text(50),
        nullable: false,
        default: { literal: 'pending' },
      },
      { name: 'error_message', type: LogicalType.text() },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
      { name: 'updated_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
      { name: 'service_account', type: LogicalType.text(160) },
    ],
    primaryKey: { name: 'import_export_logs_pkey', columns: ['log_id'] },
    checks: [
      { name: 'import_export_logs_action_check', expression: "action IN ('IMPORT', 'EXPORT')" },
      {
        name: 'import_export_logs_status_check',
        expression: "status IN ('pending', 'completed', 'failed')",
      },
    ],
    indexes: [
      {
        name: 'idx_import_export_logs_user_id',
        columns: ['user_id', 'created_at'],
        descending: ['created_at'],
      },
    ],
  });
  static ENTITY = ImportExportLog;
}

export default ImportExportLogsModel;
