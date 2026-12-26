import { TableModel } from 'platform-master-data';
import { PracticeSession } from '../domain/practiceSession.mjs';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** One row per practised card: box, result and time taken. */
export class PracticeHistoryModel extends TableModel {
  static tableName = 'practice_history';
  static requires = ['flashcards'];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'practice_history',
    columns: [
      {
        name: 'id',
        type: LogicalType.integer(),
        nullable: false,
        default: { sequence: 'practice_history_id_seq' },
      },
      { name: 'flashcard_id', type: LogicalType.uuid(), nullable: false },
      { name: 'user_id', type: LogicalType.uuid(), nullable: false },
      { name: 'leitner_box', type: LogicalType.integer(), nullable: false },
      { name: 'correct', type: LogicalType.boolean(), nullable: false },
      { name: 'response_time_ms', type: LogicalType.integer() },
      { name: 'class', type: LogicalType.text(255) },
      { name: 'lesson', type: LogicalType.text(255) },
      { name: 'category', type: LogicalType.text(255) },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
    ],
    primaryKey: { name: 'practice_history_pkey', columns: ['id'] },
    foreignKeys: [
      {
        name: 'practice_history_flashcard_id_fkey',
        columns: ['flashcard_id'],
        table: 'flashcards',
        referenced: ['flashcard_id'],
        onDelete: 'cascade',
      },
    ],
    checks: [
      { name: 'practice_history_leitner_box_check', expression: 'leitner_box IN (1, 2, 3)' },
    ],
  });
  static ENTITY = PracticeSession;
}

export default PracticeHistoryModel;
