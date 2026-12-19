SELECT COALESCE((SELECT storage_max_bytes FROM user_settings WHERE user_id = $1), 26214400) AS storage_max_bytes;
