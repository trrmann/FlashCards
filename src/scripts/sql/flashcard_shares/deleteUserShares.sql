DELETE FROM flashcard_shares WHERE owner_id = $1 OR recipient_id = $1;
