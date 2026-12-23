import { TableModel } from 'platform-master-data';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** The choices of a multiple-choice card. */
export class FlashcardOptionsModel extends TableModel {
  static tableName = 'flashcard_options';
  static requires = ['flashcards', 'media'];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'flashcard_options',
    columns: [
      {
        name: 'option_id',
        type: LogicalType.uuid(),
        nullable: false,
        default: { generated: 'uuid' },
      },
      { name: 'flashcard_id', type: LogicalType.uuid(), nullable: false },
      { name: 'option_text', type: LogicalType.text(), nullable: false },
      {
        name: 'is_correct',
        type: LogicalType.boolean(),
        nullable: false,
        default: { literal: false },
      },
      { name: 'sort_order', type: LogicalType.integer(), nullable: false, default: { literal: 0 } },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
      {
        name: 'option_form',
        type: LogicalType.text(10),
        nullable: false,
        default: { literal: 'text' },
      },
      { name: 'option_media_id', type: LogicalType.uuid() },
    ],
    primaryKey: { name: 'flashcard_options_pkey', columns: ['option_id'] },
    foreignKeys: [
      {
        name: 'flashcard_options_flashcard_id_fkey',
        columns: ['flashcard_id'],
        table: 'flashcards',
        referenced: ['flashcard_id'],
        onDelete: 'cascade',
      },
      {
        name: 'flashcard_options_option_media_id_fkey',
        columns: ['option_media_id'],
        table: 'media',
        referenced: ['media_id'],
        onDelete: 'set-null',
      },
    ],
    indexes: [{ name: 'idx_flashcard_options_card', columns: ['flashcard_id', 'sort_order'] }],
  });
}

export default FlashcardOptionsModel;
