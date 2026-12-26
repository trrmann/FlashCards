import { TableModel } from 'platform-master-data';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** The attempts of one card in one practice session. */
export class SessionCardAttemptsModel extends TableModel {
  static tableName = 'session_card_attempts';
  static requires = ['flashcards'];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'session_card_attempts',
    columns: [
      {
        name: 'id',
        type: LogicalType.integer(),
        nullable: false,
        default: { sequence: 'session_card_attempts_id_seq' },
      },
      { name: 'flashcard_id', type: LogicalType.uuid(), nullable: false },
      { name: 'user_id', type: LogicalType.uuid(), nullable: false },
      { name: 'session_start_time', type: LogicalType.timestamp(false), nullable: false },
      { name: 'attempt_number', type: LogicalType.integer(), nullable: false },
      { name: 'was_correct', type: LogicalType.boolean(), nullable: false },
      { name: 'response_time_ms', type: LogicalType.integer() },
      { name: 'created_at', type: LogicalType.timestamp(false), default: { generated: 'now' } },
    ],
    primaryKey: { name: 'session_card_attempts_pkey', columns: ['id'] },
    foreignKeys: [
      {
        name: 'session_card_attempts_flashcard_id_fkey',
        columns: ['flashcard_id'],
        table: 'flashcards',
        referenced: ['flashcard_id'],
        onDelete: 'cascade',
      },
    ],
    checks: [
      { name: 'session_card_attempts_attempt_number_check', expression: 'attempt_number >= 1' },
    ],
    indexes: [
      { name: 'idx_session_card', columns: ['user_id', 'flashcard_id', 'session_start_time'] },
    ],
  });
}

export default SessionCardAttemptsModel;
