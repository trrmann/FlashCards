SELECT
  SUM(CASE WHEN was_correct THEN 1 ELSE 0 END) AS session_correct,
  SUM(CASE WHEN NOT was_correct THEN 1 ELSE 0 END) AS session_incorrect,
  COUNT(*) AS total_attempts
FROM session_card_attempts
WHERE flashcard_id = $1 AND user_id = $2 AND session_start_time = $3;
