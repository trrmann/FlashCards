SELECT COALESCE((SELECT last_page_visited FROM user_settings WHERE user_id = $1), '/') AS last_page_visited;
