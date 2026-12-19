SELECT result_id, score, correct_answers, total_questions, taken_at
FROM quiz_results
WHERE quiz_id = $1
ORDER BY taken_at DESC;
