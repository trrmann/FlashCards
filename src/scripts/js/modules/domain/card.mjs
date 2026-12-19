import { TableEntity } from 'platform-framework/domain';

/**
 * A card: a question and an answer with its labels (class, lesson, category), form and difficulty (table
 * `flashcards`). Its media (table `media`) and answer options (table `flashcard_options`) belong to it and are read
 * through their own models by the card's id.
 */
export class Card extends TableEntity {
  static TABLE = 'flashcards';
  static COLUMNS = {
    flashcard_id: { type: 'uuid', key: true },
    user_id: 'uuid',
    question: 'text',
    answer: 'text',
    category: 'text',
    difficulty: 'integer',
    class: 'text',
    lesson: 'text',
    lesson_id: 'uuid',
    is_public: 'boolean',
    is_private: 'boolean',
    created_by: 'uuid',
    difficulty_score: 'number',
    last_difficulty_update: 'date',
    difficulty_calc_base: 'text',
    created_at: 'date',
    updated_at: 'date',
    lang: 'text',
    answer_lang: 'text',
    answer_mode: 'text',
    question_form: 'text',
    answer_form: 'text',
    question_media_id: 'uuid',
    answer_media_id: 'uuid',
    question_type: 'text',
  };
  static QUESTION_TYPES = ['standard', 'true_false', 'multiple_choice', 'audio'];
  static ANSWER_MODES = ['choice', 'listen'];

  /** Whether `userId` created the card (the owner's cards are private until shared or made public). */
  isOwnedBy(userId) {
    return this.value('createdBy') === userId || this.value('userId') === userId;
  }

  /** Whether the card is visible only to its owner. */
  get isPrivate() {
    return this.value('isPrivate') !== false;
  }

  /** Whether the card has a media block (an image or audio) on either side. */
  get hasMedia() {
    return this.value('questionMediaId') !== null || this.value('answerMediaId') !== null;
  }
}

export default Card;
