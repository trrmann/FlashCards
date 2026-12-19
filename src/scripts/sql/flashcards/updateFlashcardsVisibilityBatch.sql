UPDATE flashcards
SET is_private = $1, updated_at = NOW()
WHERE created_by = $2 AND flashcard_id = ANY($3::uuid[])
RETURNING flashcard_id;
