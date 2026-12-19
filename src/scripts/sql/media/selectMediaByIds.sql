SELECT media_id, user_id, kind, data FROM media WHERE user_id = $1 AND media_id = ANY($2);
