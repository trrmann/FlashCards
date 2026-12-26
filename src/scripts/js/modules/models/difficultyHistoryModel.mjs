import { TableModel } from 'platform-master-data';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** Every change of a card's difficulty score and why. */
export class DifficultyHistoryModel extends TableModel {
  static tableName = 'difficulty_history';
  static requires = ['flashcards'];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'difficulty_history',
    columns: [
      {
        name: 'id',
        type: LogicalType.integer(),
        nullable: false,
        default: { sequence: 'difficulty_history_id_seq' },
      },
      { name: 'flashcard_id', type: LogicalType.uuid(), nullable: false },
      { name: 'old_score', type: LogicalType.decimal(3, 2) },
      { name: 'new_score', type: LogicalType.decimal(3, 2) },
      { name: 'calculation_basis', type: LogicalType.text(255) },
      { name: 'sample_size', type: LogicalType.integer() },
      { name: 'success_rate', type: LogicalType.decimal(5, 2) },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
    ],
    primaryKey: { name: 'difficulty_history_pkey', columns: ['id'] },
    foreignKeys: [
      {
        name: 'difficulty_history_flashcard_id_fkey',
        columns: ['flashcard_id'],
        table: 'flashcards',
        referenced: ['flashcard_id'],
        onDelete: 'cascade',
      },
    ],
    indexes: [{ name: 'idx_difficulty_history', columns: ['flashcard_id', 'created_at'] }],
  });
}

export default DifficultyHistoryModel;
