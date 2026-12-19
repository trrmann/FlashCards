SELECT none_of_above_count, times_correct, times_incorrect
FROM flashcard_leitner_progress
WHERE flashcard_id = $1 AND user_id = $2;
