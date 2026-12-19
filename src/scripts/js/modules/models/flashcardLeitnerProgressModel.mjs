import { TableModel } from 'platform-master-data';
import { LeitnerProgress } from '../domain/leitnerProgress.mjs';

/** Per user and card practice progress through the Leitner boxes. */
export class FlashcardLeitnerProgressModel extends TableModel {
  static tableName = 'flashcard_leitner_progress';
  static requires = ['flashcards'];
  static ENTITY = LeitnerProgress;
}

export default FlashcardLeitnerProgressModel;
