-- Rename ($3) or remove ($3 null) one class label on the caller's own cards; $4 limits it to one class.
UPDATE flashcards
SET class = $3::text, updated_at = NOW()
WHERE created_by = $1 AND class = $2 AND ($4::text IS NULL OR class = $4::text)
RETURNING flashcard_id;
