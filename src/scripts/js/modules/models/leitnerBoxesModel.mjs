import { TableModel } from 'platform-master-data';

/** Which Leitner box each user keeps each card in. */
export class LeitnerBoxesModel extends TableModel {
  static tableName = 'leitner_boxes';
  static requires = ['flashcards'];
}

export default LeitnerBoxesModel;
