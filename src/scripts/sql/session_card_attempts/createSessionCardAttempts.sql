CREATE TABLE flashcards.session_card_attempts (
  id SERIAL PRIMARY KEY,
  flashcard_id UUID NOT NULL REFERENCES flashcards.flashcards(flashcard_id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  session_start_time TIMESTAMP NOT NULL,
  attempt_number INT NOT NULL CHECK (attempt_number >= 1),
  was_correct BOOLEAN NOT NULL,
  response_time_ms INT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_session_card ON flashcards.session_card_attempts(user_id, flashcard_id, session_start_time);
