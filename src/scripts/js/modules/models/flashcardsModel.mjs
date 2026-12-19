import { TableModel } from 'platform-master-data';

/** The cards: question, answer, class, lesson, category, form and media of each slot, difficulty. */
export class FlashcardsModel extends TableModel {
  static tableName = 'flashcards';
  static requires = ['lessons', 'media'];
}

export default FlashcardsModel;
