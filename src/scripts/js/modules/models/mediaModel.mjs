import { TableModel } from 'platform-master-data';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** Images and audio a card slot can hold (stored as text). */
export class MediaModel extends TableModel {
  static tableName = 'media';
  static requires = [];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'media',
    columns: [
      {
        name: 'media_id',
        type: LogicalType.uuid(),
        nullable: false,
        default: { generated: 'uuid' },
      },
      { name: 'user_id', type: LogicalType.uuid(), nullable: false },
      { name: 'kind', type: LogicalType.text(10), nullable: false },
      { name: 'data', type: LogicalType.text(), nullable: false },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
    ],
    primaryKey: { name: 'media_pkey', columns: ['media_id'] },
    checks: [{ name: 'media_kind_check', expression: "kind IN ('image', 'audio')" }],
    indexes: [{ name: 'idx_media_user', columns: ['user_id'] }],
  });
}

export default MediaModel;
