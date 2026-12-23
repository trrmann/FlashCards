import { TableModel } from 'platform-master-data';
import { Quiz } from '../domain/quiz.mjs';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** A user's named quizzes. */
export class QuizzesModel extends TableModel {
  static tableName = 'quizzes';
  static requires = [];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'quizzes',
    columns: [
      {
        name: 'quiz_id',
        type: LogicalType.uuid(),
        nullable: false,
        default: { generated: 'uuid' },
      },
      { name: 'user_id', type: LogicalType.uuid(), nullable: false },
      { name: 'name', type: LogicalType.text(255), nullable: false },
      { name: 'description', type: LogicalType.text() },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
      { name: 'updated_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
    ],
    primaryKey: { name: 'quizzes_pkey', columns: ['quiz_id'] },
    indexes: [{ name: 'idx_quizzes_user_id', columns: ['user_id'] }],
  });
  static ENTITY = Quiz;
}

export default QuizzesModel;
