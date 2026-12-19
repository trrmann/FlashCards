INSERT INTO user_settings (user_id, storage_max_bytes) VALUES ($1, $2)
ON CONFLICT (user_id) DO UPDATE SET storage_max_bytes = EXCLUDED.storage_max_bytes, updated_at = NOW()
RETURNING storage_max_bytes;
