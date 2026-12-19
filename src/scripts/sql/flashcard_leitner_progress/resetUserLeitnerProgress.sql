UPDATE flashcard_leitner_progress
SET current_box = 1,
    last_reviewed = NULL,
    next_review = NOW(),
    times_correct = 0,
    times_incorrect = 0,
    none_of_above_count = 0
WHERE user_id = $1
RETURNING flashcard_id;
