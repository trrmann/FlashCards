SELECT (
  COALESCE((SELECT SUM(LENGTH(question) + LENGTH(answer)) FROM flashcards WHERE created_by = $1), 0)
  + COALESCE((SELECT SUM(LENGTH(data)) FROM media WHERE user_id = $1), 0)
) AS used_bytes;
