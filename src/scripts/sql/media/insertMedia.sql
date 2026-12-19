INSERT INTO media (user_id, kind, data)
VALUES ($1, $2, $3)
RETURNING media_id;
