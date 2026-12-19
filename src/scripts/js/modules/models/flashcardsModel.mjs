import { TableModel } from 'platform-master-data';
import { Card } from '../domain/card.mjs';

/** The cards: question, answer, class, lesson, category, form and media of each slot, difficulty. */
export class FlashcardsModel extends TableModel {
  static tableName = 'flashcards';
  static requires = ['lessons', 'media'];
  static ENTITY = Card;
}

export default FlashcardsModel;
