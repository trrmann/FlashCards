CREATE TABLE flashcards.flashcard_leitner_progress (
  id SERIAL PRIMARY KEY,
  flashcard_id UUID NOT NULL REFERENCES flashcards.flashcards(flashcard_id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  current_box INT NOT NULL DEFAULT 1 CHECK (current_box IN (1, 2, 3)),
  last_reviewed TIMESTAMP,
  next_review TIMESTAMP DEFAULT NOW(),
  times_correct INT DEFAULT 0,
  times_incorrect INT DEFAULT 0,
  none_of_above_count INT DEFAULT 0,
  session_streak INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(flashcard_id, user_id)
);
