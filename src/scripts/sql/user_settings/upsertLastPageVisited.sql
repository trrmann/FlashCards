INSERT INTO user_settings (user_id, last_page_visited) VALUES ($1, $2)
ON CONFLICT (user_id) DO UPDATE SET last_page_visited = EXCLUDED.last_page_visited, updated_at = NOW()
RETURNING last_page_visited;
