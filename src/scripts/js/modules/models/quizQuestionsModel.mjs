import { TableModel } from 'platform-master-data';

/** The cards of a quiz, in order. */
export class QuizQuestionsModel extends TableModel {
  static tableName = 'quiz_questions';
  static requires = ['quizzes', 'flashcards'];
}

export default QuizQuestionsModel;
