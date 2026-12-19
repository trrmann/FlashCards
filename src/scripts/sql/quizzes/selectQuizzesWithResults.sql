SELECT
  q.quiz_id,
  q.name,
  q.description,
  q.created_at,
  MAX(qr.score) AS best_score,
  COUNT(DISTINCT qr.result_id) AS attempt_count,
  qr.taken_at AS last_taken
FROM quizzes q
LEFT JOIN quiz_results qr ON q.quiz_id = qr.quiz_id
WHERE q.user_id = $1
GROUP BY q.quiz_id, q.name, q.description, q.created_at, qr.taken_at
ORDER BY q.created_at DESC;
