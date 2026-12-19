import { TableEntity } from 'platform-framework/domain';

/**
 * One answered card in practice (table `practice_history`); the attempts of a session (`session_card_attempts`) and
 * the difficulty changes they cause (`difficulty_history`) belong to the same practice.
 */
export class PracticeSession extends TableEntity {
  static TABLE = 'practice_history';
  static COLUMNS = {
    id: { type: 'integer', key: true },
    flashcard_id: 'uuid',
    user_id: 'uuid',
    leitner_box: 'integer',
    correct: 'boolean',
    response_time_ms: 'integer',
    class: 'text',
    lesson: 'text',
    category: 'text',
    created_at: 'date',
  };

  /** Whether the answer was right. */
  get wasCorrect() {
    return this.value('correct') === true;
  }
}

export default PracticeSession;
