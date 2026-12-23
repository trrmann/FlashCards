import { TableModel } from 'platform-master-data';
import { Card } from '../domain/card.mjs';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** The cards: question, answer, class, lesson, category, form and media of each slot, difficulty. */
export class FlashcardsModel extends TableModel {
  static tableName = 'flashcards';
  static requires = ['lessons', 'media'];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'flashcards',
    columns: [
      {
        name: 'flashcard_id',
        type: LogicalType.uuid(),
        nullable: false,
        default: { generated: 'uuid' },
      },
      { name: 'user_id', type: LogicalType.uuid(), nullable: false },
      { name: 'question', type: LogicalType.text(), nullable: false },
      { name: 'answer', type: LogicalType.text(), nullable: false },
      { name: 'category', type: LogicalType.text(100) },
      { name: 'difficulty', type: LogicalType.integer() },
      { name: 'class', type: LogicalType.text(255) },
      { name: 'lesson', type: LogicalType.text(255) },
      { name: 'lesson_id', type: LogicalType.uuid() },
      { name: 'is_public', type: LogicalType.boolean(), default: { literal: false } },
      {
        name: 'is_private',
        type: LogicalType.boolean(),
        nullable: false,
        default: { literal: true },
      },
      { name: 'created_by', type: LogicalType.uuid() },
      { name: 'difficulty_score', type: LogicalType.decimal(3, 2), default: { literal: 3.0 } },
      {
        name: 'last_difficulty_update',
        type: LogicalType.timestamp(false),
        default: { generated: 'now' },
      },
      {
        name: 'difficulty_calc_base',
        type: LogicalType.text(10),
        default: { literal: 'individual' },
      },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
      { name: 'updated_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
      { name: 'lang', type: LogicalType.text(16), nullable: false, default: { literal: 'en-US' } },
      { name: 'answer_lang', type: LogicalType.text(16) },
      {
        name: 'answer_mode',
        type: LogicalType.text(10),
        nullable: false,
        default: { literal: 'choice' },
      },
      {
        name: 'question_form',
        type: LogicalType.text(10),
        nullable: false,
        default: { literal: 'text' },
      },
      {
        name: 'answer_form',
        type: LogicalType.text(10),
        nullable: false,
        default: { literal: 'text' },
      },
      { name: 'question_media_id', type: LogicalType.uuid() },
      { name: 'answer_media_id', type: LogicalType.uuid() },
      {
        name: 'question_type',
        type: LogicalType.text(20),
        nullable: false,
        default: { literal: 'standard' },
      },
    ],
    primaryKey: { name: 'flashcards_pkey', columns: ['flashcard_id'] },
    foreignKeys: [
      {
        name: 'flashcards_lesson_id_fkey',
        columns: ['lesson_id'],
        table: 'lessons',
        referenced: ['lesson_id'],
        onDelete: 'set-null',
      },
      {
        name: 'flashcards_question_media_id_fkey',
        columns: ['question_media_id'],
        table: 'media',
        referenced: ['media_id'],
        onDelete: 'set-null',
      },
      {
        name: 'flashcards_answer_media_id_fkey',
        columns: ['answer_media_id'],
        table: 'media',
        referenced: ['media_id'],
        onDelete: 'set-null',
      },
    ],
    checks: [
      { name: 'flashcards_difficulty_check', expression: 'difficulty >= 1 AND difficulty <= 5' },
      {
        name: 'flashcards_difficulty_score_check',
        expression: 'difficulty_score >= 1.0 AND difficulty_score <= 5.0',
      },
      {
        name: 'flashcards_difficulty_calc_base_check',
        expression: "difficulty_calc_base IN ('individual', 'shared')",
      },
    ],
    indexes: [
      { name: 'idx_flashcards_user_id', columns: ['user_id'] },
      { name: 'idx_flashcards_category', columns: ['category', 'user_id'] },
    ],
  });
  static ENTITY = Card;
}

export default FlashcardsModel;
