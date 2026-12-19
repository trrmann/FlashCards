SELECT COUNT(*) AS attempt_count
FROM session_card_attempts
WHERE user_id = $1
  AND flashcard_id = $2
  AND session_start_time = $3;
