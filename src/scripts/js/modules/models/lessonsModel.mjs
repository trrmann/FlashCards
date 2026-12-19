import { TableModel } from 'platform-master-data';

/** A user's lessons (names that group cards). */
export class LessonsModel extends TableModel {
  static tableName = 'lessons';
  static requires = [];
}

export default LessonsModel;
