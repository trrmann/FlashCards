import { TableModel } from 'platform-master-data';
import { LeitnerProgress } from '../domain/leitnerProgress.mjs';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** Per user and card practice progress through the Leitner boxes. */
export class FlashcardLeitnerProgressModel extends TableModel {
  static tableName = 'flashcard_leitner_progress';
  static requires = ['flashcards'];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'flashcard_leitner_progress',
    columns: [
      {
        name: 'id',
        type: LogicalType.integer(),
        nullable: false,
        default: { sequence: 'flashcard_leitner_progress_id_seq' },
      },
      { name: 'flashcard_id', type: LogicalType.uuid(), nullable: false },
      { name: 'user_id', type: LogicalType.uuid(), nullable: false },
      {
        name: 'current_box',
        type: LogicalType.integer(),
        nullable: false,
        default: { literal: 1 },
      },
      { name: 'last_reviewed', type: LogicalType.timestamp(false) },
      { name: 'next_review', type: LogicalType.timestamp(false), default: { generated: 'now' } },
      { name: 'times_correct', type: LogicalType.integer(), default: { literal: 0 } },
      { name: 'times_incorrect', type: LogicalType.integer(), default: { literal: 0 } },
      { name: 'none_of_above_count', type: LogicalType.integer(), default: { literal: 0 } },
      { name: 'session_streak', type: LogicalType.integer(), default: { literal: 0 } },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
      { name: 'updated_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
    ],
    primaryKey: { name: 'flashcard_leitner_progress_pkey', columns: ['id'] },
    foreignKeys: [
      {
        name: 'flashcard_leitner_progress_flashcard_id_fkey',
        columns: ['flashcard_id'],
        table: 'flashcards',
        referenced: ['flashcard_id'],
        onDelete: 'cascade',
      },
    ],
    uniques: [
      {
        name: 'flashcard_leitner_progress_flashcard_id_user_id_key',
        columns: ['flashcard_id', 'user_id'],
      },
    ],
    checks: [
      {
        name: 'flashcard_leitner_progress_current_box_check',
        expression: 'current_box IN (1, 2, 3)',
      },
    ],
  });
  static ENTITY = LeitnerProgress;
}

export default FlashcardLeitnerProgressModel;
