import { TableModel } from 'platform-master-data';

/** One row per practised card: box, result and time taken. */
export class PracticeHistoryModel extends TableModel {
  static tableName = 'practice_history';
  static requires = ['flashcards'];
}

export default PracticeHistoryModel;
