UPDATE flashcard_leitner_progress
SET current_box = $1,
    last_reviewed = NOW(),
    next_review = $2,
    times_correct = $3,
    times_incorrect = $4,
    updated_at = NOW()
WHERE flashcard_id = $5 AND user_id = $6
RETURNING *;
