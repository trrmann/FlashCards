INSERT INTO quiz_results (user_id, quiz_id, score, total_questions, correct_answers)
VALUES ($1, $2, $3, $4, $5)
RETURNING result_id, score, correct_answers, total_questions;
