import { TableModel } from 'platform-master-data';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** The cards of a quiz, in order. */
export class QuizQuestionsModel extends TableModel {
  static tableName = 'quiz_questions';
  static requires = ['quizzes', 'flashcards'];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'quiz_questions',
    columns: [
      {
        name: 'quiz_question_id',
        type: LogicalType.uuid(),
        nullable: false,
        default: { generated: 'uuid' },
      },
      { name: 'quiz_id', type: LogicalType.uuid(), nullable: false },
      { name: 'card_id', type: LogicalType.uuid(), nullable: false },
      { name: 'order_index', type: LogicalType.integer(), nullable: false },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
    ],
    primaryKey: { name: 'quiz_questions_pkey', columns: ['quiz_question_id'] },
    foreignKeys: [
      {
        name: 'quiz_questions_quiz_id_fkey',
        columns: ['quiz_id'],
        table: 'quizzes',
        referenced: ['quiz_id'],
        onDelete: 'cascade',
      },
      {
        name: 'quiz_questions_card_id_fkey',
        columns: ['card_id'],
        table: 'flashcards',
        referenced: ['flashcard_id'],
        onDelete: 'cascade',
      },
    ],
    indexes: [
      { name: 'idx_quiz_questions_quiz_id', columns: ['quiz_id', 'order_index'] },
      { name: 'idx_quiz_questions_card_id', columns: ['card_id'] },
    ],
  });
}

export default QuizQuestionsModel;
