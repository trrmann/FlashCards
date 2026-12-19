INSERT INTO practice_history
  (flashcard_id, user_id, leitner_box, correct, response_time_ms, class, lesson, category)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
RETURNING id;
