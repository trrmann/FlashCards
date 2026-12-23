import { TableModel } from 'platform-master-data';
import { Lesson } from '../domain/lesson.mjs';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** A user's lessons (names that group cards). */
export class LessonsModel extends TableModel {
  static tableName = 'lessons';
  static requires = [];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'lessons',
    columns: [
      {
        name: 'lesson_id',
        type: LogicalType.uuid(),
        nullable: false,
        default: { generated: 'uuid' },
      },
      { name: 'user_id', type: LogicalType.uuid(), nullable: false },
      { name: 'name', type: LogicalType.text(255), nullable: false },
      { name: 'description', type: LogicalType.text() },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
      { name: 'updated_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
    ],
    primaryKey: { name: 'lessons_pkey', columns: ['lesson_id'] },
    indexes: [
      { name: 'idx_lessons_user_id', columns: ['user_id'] },
      { name: 'idx_lessons_name', columns: ['user_id', 'name'] },
    ],
  });
  static ENTITY = Lesson;
}

export default LessonsModel;
