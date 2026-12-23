import { TableModel } from 'platform-master-data';
import { CardShare } from '../domain/cardShare.mjs';
import { TableDesign, LogicalType } from 'platform-master-data/schema';

/** A card shared by its owner with another user, and the recipient's answer. */
export class FlashcardSharesModel extends TableModel {
  static tableName = 'flashcard_shares';
  static requires = ['flashcards'];
  /** The table as plain design data (task-724 A6). The SQL file stays the source that creates it. */
  static DESIGN = new TableDesign({
    name: 'flashcard_shares',
    columns: [
      {
        name: 'share_id',
        type: LogicalType.uuid(),
        nullable: false,
        default: { generated: 'uuid' },
      },
      { name: 'owner_id', type: LogicalType.uuid(), nullable: false },
      { name: 'recipient_id', type: LogicalType.uuid(), nullable: false },
      { name: 'flashcard_id', type: LogicalType.uuid(), nullable: false },
      {
        name: 'status',
        type: LogicalType.text(20),
        nullable: false,
        default: { literal: 'pending' },
      },
      {
        name: 'recipient_status',
        type: LogicalType.text(20),
        nullable: false,
        default: { literal: 'pending' },
      },
      {
        name: 'shared_at',
        type: LogicalType.timestamp(false),
        nullable: false,
        default: { generated: 'now' },
      },
      { name: 'accepted_at', type: LogicalType.timestamp(false) },
      { name: 'rejected_at', type: LogicalType.timestamp(false) },
      { name: 'revoked_at', type: LogicalType.timestamp(false) },
    ],
    primaryKey: { name: 'flashcard_shares_pkey', columns: ['share_id'] },
    foreignKeys: [
      {
        name: 'flashcard_shares_flashcard_id_fkey',
        columns: ['flashcard_id'],
        table: 'flashcards',
        referenced: ['flashcard_id'],
        onDelete: 'cascade',
      },
    ],
    uniques: [
      {
        name: 'flashcard_shares_owner_id_recipient_id_flashcard_id_key',
        columns: ['owner_id', 'recipient_id', 'flashcard_id'],
      },
    ],
  });
  static ENTITY = CardShare;
}

export default FlashcardSharesModel;
