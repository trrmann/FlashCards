CREATE TABLE flashcards.lessons (
  lesson_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_lessons_user_id ON flashcards.lessons(user_id);

CREATE INDEX idx_lessons_name ON flashcards.lessons(user_id, name);
