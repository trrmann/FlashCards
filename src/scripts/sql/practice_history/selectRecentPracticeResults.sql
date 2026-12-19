SELECT correct, created_at
FROM practice_history
WHERE user_id = $1
ORDER BY created_at DESC
LIMIT 100;
