SELECT
  COUNT(*) AS total_cards,
  ROUND(AVG(difficulty_score), 2) AS avg_difficulty,
  MIN(difficulty_score) AS easiest,
  MAX(difficulty_score) AS hardest,
  COUNT(CASE WHEN difficulty_score >= 1.0 AND difficulty_score < 2.0 THEN 1 END) AS very_easy,
  COUNT(CASE WHEN difficulty_score >= 2.0 AND difficulty_score < 3.0 THEN 1 END) AS easy,
  COUNT(CASE WHEN difficulty_score >= 3.0 AND difficulty_score < 4.0 THEN 1 END) AS medium,
  COUNT(CASE WHEN difficulty_score >= 4.0 AND difficulty_score < 5.0 THEN 1 END) AS hard,
  COUNT(CASE WHEN difficulty_score >= 5.0 THEN 1 END) AS very_hard
FROM flashcards
WHERE is_private = false OR created_by = $1;
