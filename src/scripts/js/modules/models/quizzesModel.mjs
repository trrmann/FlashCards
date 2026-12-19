import { TableModel } from 'platform-master-data';
import { Quiz } from '../domain/quiz.mjs';

/** A user's named quizzes. */
export class QuizzesModel extends TableModel {
  static tableName = 'quizzes';
  static requires = [];
  static ENTITY = Quiz;
}

export default QuizzesModel;
