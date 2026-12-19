import { TableModel } from 'platform-master-data';
import { PracticeSession } from '../domain/practiceSession.mjs';

/** One row per practised card: box, result and time taken. */
export class PracticeHistoryModel extends TableModel {
  static tableName = 'practice_history';
  static requires = ['flashcards'];
  static ENTITY = PracticeSession;
}

export default PracticeHistoryModel;
