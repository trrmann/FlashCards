INSERT INTO quizzes (user_id, name, description)
VALUES ($1, $2, $3)
RETURNING quiz_id;
