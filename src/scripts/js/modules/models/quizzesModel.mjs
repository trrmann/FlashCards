import { TableModel } from 'platform-master-data';

/** A user's named quizzes. */
export class QuizzesModel extends TableModel {
  static tableName = 'quizzes';
  static requires = [];
}

export default QuizzesModel;
