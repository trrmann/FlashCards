import { TableEntity } from 'platform-framework/domain';

/** One user's place with one card in the Leitner boxes (table `flashcard_leitner_progress`; box definitions in `leitner_boxes`). */
export class LeitnerProgress extends TableEntity {
  static TABLE = 'flashcard_leitner_progress';
  static COLUMNS = {
    id: { type: 'integer', key: true },
    flashcard_id: 'uuid',
    user_id: 'uuid',
    current_box: 'integer',
    last_reviewed: 'date',
    next_review: 'date',
    times_correct: 'integer',
    times_incorrect: 'integer',
    none_of_above_count: 'integer',
    session_streak: 'integer',
    created_at: 'date',
    updated_at: 'date',
  };
  static BOXES = [1, 2, 3];

  /** The box the card is in now. */
  get box() {
    return this.value('currentBox');
  }

  /** Whether the card is due at `now`. */
  isDue(now = new Date()) {
    const next = this.value('nextReview');
    return next === null || next.getTime() <= now.getTime();
  }
}

export default LeitnerProgress;
