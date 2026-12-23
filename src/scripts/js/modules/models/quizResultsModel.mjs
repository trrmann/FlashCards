import { TableModel } from 'platform-master-data';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** The scores of finished quizzes. */
export class QuizResultsModel extends TableModel {
  static tableName = 'quiz_results';
  static requires = ['quizzes'];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'quiz_results',
    columns: [
      {
        name: 'result_id',
        type: LogicalType.uuid(),
        nullable: false,
        default: { generated: 'uuid' },
      },
      { name: 'user_id', type: LogicalType.uuid(), nullable: false },
      { name: 'quiz_id', type: LogicalType.uuid(), nullable: false },
      { name: 'score', type: LogicalType.integer(), nullable: false },
      { name: 'total_questions', type: LogicalType.integer(), nullable: false },
      { name: 'correct_answers', type: LogicalType.integer(), nullable: false },
      { name: 'taken_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
    ],
    primaryKey: { name: 'quiz_results_pkey', columns: ['result_id'] },
    foreignKeys: [
      {
        name: 'quiz_results_quiz_id_fkey',
        columns: ['quiz_id'],
        table: 'quizzes',
        referenced: ['quiz_id'],
        onDelete: 'cascade',
      },
    ],
    checks: [{ name: 'quiz_results_score_check', expression: 'score >= 0 AND score <= 100' }],
    indexes: [
      { name: 'idx_quiz_results_user_id', columns: ['user_id'] },
      { name: 'idx_quiz_results_quiz_id', columns: ['quiz_id'] },
      {
        name: 'idx_quiz_results_taken_at',
        columns: ['user_id', 'taken_at'],
        descending: ['taken_at'],
      },
    ],
  });
}

export default QuizResultsModel;
