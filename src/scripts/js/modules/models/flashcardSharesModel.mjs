import { TableModel } from 'platform-master-data';

/** A card shared by its owner with another user, and the recipient's answer. */
export class FlashcardSharesModel extends TableModel {
  static tableName = 'flashcard_shares';
  static requires = ['flashcards'];
}

export default FlashcardSharesModel;
