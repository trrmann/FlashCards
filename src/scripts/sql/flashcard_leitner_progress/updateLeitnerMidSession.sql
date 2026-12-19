UPDATE flashcard_leitner_progress
SET times_correct = $1,
    times_incorrect = $2,
    updated_at = NOW()
WHERE flashcard_id = $3 AND user_id = $4;
