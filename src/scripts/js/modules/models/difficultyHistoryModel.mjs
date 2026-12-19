import { TableModel } from 'platform-master-data';

/** Every change of a card's difficulty score and why. */
export class DifficultyHistoryModel extends TableModel {
  static tableName = 'difficulty_history';
  static requires = ['flashcards'];
}

export default DifficultyHistoryModel;
