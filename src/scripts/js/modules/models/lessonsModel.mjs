import { TableModel } from 'platform-master-data';
import { Lesson } from '../domain/lesson.mjs';

/** A user's lessons (names that group cards). */
export class LessonsModel extends TableModel {
  static tableName = 'lessons';
  static requires = [];
  static ENTITY = Lesson;
}

export default LessonsModel;
