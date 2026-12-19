UPDATE flashcard_leitner_progress
SET times_correct = $1,
    times_incorrect = $2,
    current_box = $3,
    last_reviewed = NOW(),
    next_review = $4,
    updated_at = NOW()
WHERE flashcard_id = $5 AND user_id = $6;
