CREATE TABLE flashcards.practice_history (
  id SERIAL PRIMARY KEY,
  flashcard_id UUID NOT NULL REFERENCES flashcards.flashcards(flashcard_id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  leitner_box INT NOT NULL CHECK (leitner_box IN (1, 2, 3)),
  correct BOOLEAN NOT NULL,
  response_time_ms INT,
  class VARCHAR(255),
  lesson VARCHAR(255),
  category VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW()
);
