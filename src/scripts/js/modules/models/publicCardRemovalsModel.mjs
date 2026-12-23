import { TableModel } from 'platform-master-data';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** Public cards a user removed from their own view. */
export class PublicCardRemovalsModel extends TableModel {
  static tableName = 'public_card_removals';
  static requires = ['flashcards'];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'public_card_removals',
    columns: [
      { name: 'user_id', type: LogicalType.uuid(), nullable: false },
      { name: 'flashcard_id', type: LogicalType.uuid(), nullable: false },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
    ],
    primaryKey: { name: 'public_card_removals_pkey', columns: ['user_id', 'flashcard_id'] },
    foreignKeys: [
      {
        name: 'public_card_removals_flashcard_id_fkey',
        columns: ['flashcard_id'],
        table: 'flashcards',
        referenced: ['flashcard_id'],
        onDelete: 'cascade',
      },
    ],
  });
}

export default PublicCardRemovalsModel;
