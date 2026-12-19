import { TableModel } from 'platform-master-data';
import { ImportExportLog } from '../domain/importExportLog.mjs';

/** Imports, exports and backups run, and how they ended. */
export class ImportExportLogsModel extends TableModel {
  static tableName = 'import_export_logs';
  static requires = [];
  static ENTITY = ImportExportLog;
}

export default ImportExportLogsModel;
