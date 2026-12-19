import { TableModel } from 'platform-master-data';
import { CardShare } from '../domain/cardShare.mjs';

/** A card shared by its owner with another user, and the recipient's answer. */
export class FlashcardSharesModel extends TableModel {
  static tableName = 'flashcard_shares';
  static requires = ['flashcards'];
  static ENTITY = CardShare;
}

export default FlashcardSharesModel;
