import { TableModel } from 'platform-master-data';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** Which Leitner box each user keeps each card in. */
export class LeitnerBoxesModel extends TableModel {
  static tableName = 'leitner_boxes';
  static requires = ['flashcards'];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'leitner_boxes',
    columns: [
      { name: 'box_id', type: LogicalType.uuid(), nullable: false, default: { generated: 'uuid' } },
      { name: 'user_id', type: LogicalType.uuid(), nullable: false },
      { name: 'card_id', type: LogicalType.uuid(), nullable: false },
      { name: 'box_number', type: LogicalType.integer(), nullable: false },
      { name: 'review_count', type: LogicalType.integer(), default: { literal: 0 } },
      { name: 'correct_count', type: LogicalType.integer(), default: { literal: 0 } },
      { name: 'last_reviewed', type: LogicalType.timestamp(false) },
      { name: 'next_review', type: LogicalType.timestamp(false) },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
      { name: 'updated_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
    ],
    primaryKey: { name: 'leitner_boxes_pkey', columns: ['box_id'] },
    foreignKeys: [
      {
        name: 'leitner_boxes_card_id_fkey',
        columns: ['card_id'],
        table: 'flashcards',
        referenced: ['flashcard_id'],
        onDelete: 'cascade',
      },
    ],
    uniques: [{ name: 'leitner_boxes_user_id_card_id_key', columns: ['user_id', 'card_id'] }],
    checks: [
      { name: 'leitner_boxes_box_number_check', expression: 'box_number >= 1 AND box_number <= 3' },
    ],
    indexes: [
      { name: 'idx_leitner_boxes_user_id', columns: ['user_id'] },
      { name: 'idx_leitner_boxes_box_number', columns: ['user_id', 'box_number'] },
      { name: 'idx_leitner_boxes_next_review', columns: ['user_id', 'next_review'] },
    ],
  });
}

export default LeitnerBoxesModel;
