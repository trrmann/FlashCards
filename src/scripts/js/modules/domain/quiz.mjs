import { TableEntity } from 'platform-framework/domain';

/** A quiz one user made from chosen cards (table `quizzes`); its questions and results are in `quiz_questions` and `quiz_results`. */
export class Quiz extends TableEntity {
  static TABLE = 'quizzes';
  static COLUMNS = {
    quiz_id: { type: 'uuid', key: true },
    user_id: 'uuid',
    name: 'text',
    description: 'text',
    created_at: 'date',
    updated_at: 'date',
  };

  /** Whether `userId` made this quiz. */
  isOwnedBy(userId) {
    return this.value('userId') === userId;
  }
}

export default Quiz;
