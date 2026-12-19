SELECT current_box FROM flashcard_leitner_progress
WHERE flashcard_id = $1 AND user_id = $2;
