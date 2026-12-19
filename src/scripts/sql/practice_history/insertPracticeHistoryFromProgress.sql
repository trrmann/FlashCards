INSERT INTO practice_history
  (flashcard_id, user_id, leitner_box, correct, response_time_ms, class, lesson, category)
SELECT $1, $2, p.current_box, $3, $4, $5, $6, $7
FROM flashcard_leitner_progress p
WHERE p.flashcard_id = $1 AND p.user_id = $2;
