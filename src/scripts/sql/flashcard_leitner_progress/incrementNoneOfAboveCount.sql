UPDATE flashcard_leitner_progress
SET none_of_above_count = none_of_above_count + 1
WHERE flashcard_id = $1 AND user_id = $2;
