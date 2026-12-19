CREATE TABLE flashcards.user_settings (
  user_id UUID PRIMARY KEY,
  last_page_visited VARCHAR(255) NOT NULL DEFAULT '/',
  storage_max_bytes BIGINT NOT NULL DEFAULT 26214400,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
