import { TableModel } from 'platform-master-data';

/** The attempts of one card in one practice session. */
export class SessionCardAttemptsModel extends TableModel {
  static tableName = 'session_card_attempts';
  static requires = ['flashcards'];
}

export default SessionCardAttemptsModel;
