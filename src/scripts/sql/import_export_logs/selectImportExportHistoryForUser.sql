SELECT * FROM import_export_logs
WHERE user_id = $1
ORDER BY created_at DESC
LIMIT $2;
