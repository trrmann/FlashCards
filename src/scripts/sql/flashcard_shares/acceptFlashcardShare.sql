UPDATE flashcard_shares
SET recipient_status = 'accepted', accepted_at = NOW()
WHERE share_id = $1 AND recipient_id = $2
RETURNING share_id, owner_id, recipient_id, flashcard_id, status, recipient_status;
