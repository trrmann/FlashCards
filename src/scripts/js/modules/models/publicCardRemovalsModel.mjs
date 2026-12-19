import { TableModel } from 'platform-master-data';

/** Public cards a user removed from their own view. */
export class PublicCardRemovalsModel extends TableModel {
  static tableName = 'public_card_removals';
  static requires = ['flashcards'];
}

export default PublicCardRemovalsModel;
