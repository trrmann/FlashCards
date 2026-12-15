-- Rename ($3) or remove ($3 null) one lesson label on the caller's own cards; $4 limits it to one class.
UPDATE flashcards
SET lesson = $3::text, updated_at = NOW()
WHERE created_by = $1 AND lesson = $2 AND ($4::text IS NULL OR class = $4::text)
RETURNING flashcard_id;
