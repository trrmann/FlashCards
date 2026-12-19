import { TableModel } from 'platform-master-data';

/** Per user and card practice progress through the Leitner boxes. */
export class FlashcardLeitnerProgressModel extends TableModel {
  static tableName = 'flashcard_leitner_progress';
  static requires = ['flashcards'];
}

export default FlashcardLeitnerProgressModel;
