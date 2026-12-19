SELECT COUNT(*) AS total, SUM(CASE WHEN correct THEN 1 ELSE 0 END) AS correct
FROM practice_history
WHERE flashcard_id = $1 AND user_id = $2;
