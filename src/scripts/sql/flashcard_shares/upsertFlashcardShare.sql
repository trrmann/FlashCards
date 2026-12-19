INSERT INTO flashcard_shares (owner_id, recipient_id, flashcard_id, status, recipient_status)
VALUES ($1, $2, $3, 'active', 'pending')
ON CONFLICT (owner_id, recipient_id, flashcard_id)
DO UPDATE SET status = 'active', recipient_status = COALESCE(flashcard_shares.recipient_status, 'pending')
RETURNING share_id, owner_id, recipient_id, flashcard_id, status, recipient_status, shared_at;
