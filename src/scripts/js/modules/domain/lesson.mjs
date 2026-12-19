import { TableEntity } from 'platform-framework/domain';

/** A lesson: a named group of cards that one user keeps (table `lessons`). */
export class Lesson extends TableEntity {
  static TABLE = 'lessons';
  static COLUMNS = {
    lesson_id: { type: 'uuid', key: true },
    user_id: 'uuid',
    name: 'text',
    description: 'text',
    created_at: 'date',
    updated_at: 'date',
  };

  /** The lesson's name. */
  get name() {
    return this.value('name');
  }

  /** Whether `userId` keeps this lesson. */
  isKeptBy(userId) {
    return this.value('userId') === userId;
  }
}

export default Lesson;
