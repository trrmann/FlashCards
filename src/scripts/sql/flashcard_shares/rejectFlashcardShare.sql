DELETE FROM flashcard_shares
WHERE share_id = $1 AND recipient_id = $2
RETURNING share_id, owner_id, recipient_id, flashcard_id;
