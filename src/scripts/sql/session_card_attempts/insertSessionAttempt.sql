INSERT INTO session_card_attempts
  (flashcard_id, user_id, session_start_time, attempt_number, was_correct, response_time_ms)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING *;
