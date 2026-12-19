CREATE TABLE flashcards.media (
  media_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('image', 'audio')),
  data TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_media_user ON flashcards.media(user_id);
