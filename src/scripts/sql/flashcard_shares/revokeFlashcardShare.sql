DELETE FROM flashcard_shares
WHERE flashcard_id = $1 AND owner_id = $2 AND recipient_id = $3;
