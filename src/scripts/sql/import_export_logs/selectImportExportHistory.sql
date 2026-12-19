SELECT * FROM import_export_logs
ORDER BY created_at DESC
LIMIT $1;
