import { TableEntity } from 'platform-framework/domain';

/**
 * A card shared by its owner with a recipient (table `flashcard_shares`); the owner's removal of the card from the
 * public list (table `public_card_removals`) belongs with it.
 */
export class CardShare extends TableEntity {
  static TABLE = 'flashcard_shares';
  static COLUMNS = {
    share_id: { type: 'uuid', key: true },
    owner_id: 'uuid',
    recipient_id: 'uuid',
    flashcard_id: 'uuid',
    status: 'text',
    recipient_status: 'text',
    shared_at: 'date',
    accepted_at: 'date',
    rejected_at: 'date',
    revoked_at: 'date',
  };

  /** Whether the share is in force: not revoked by the owner and not rejected by the recipient. */
  get isActive() {
    return this.value('revokedAt') === null && this.value('rejectedAt') === null;
  }

  /** Whether the recipient has accepted it. */
  get isAccepted() {
    return this.isActive && this.value('acceptedAt') !== null;
  }
}

export default CardShare;
