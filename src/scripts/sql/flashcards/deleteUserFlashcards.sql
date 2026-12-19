DELETE FROM flashcards WHERE user_id = $1 OR created_by = $1;
