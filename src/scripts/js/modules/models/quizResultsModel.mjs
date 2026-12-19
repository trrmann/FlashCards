import { TableModel } from 'platform-master-data';

/** The scores of finished quizzes. */
export class QuizResultsModel extends TableModel {
  static tableName = 'quiz_results';
  static requires = ['quizzes'];
}

export default QuizResultsModel;
