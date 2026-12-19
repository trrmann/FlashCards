CREATE TABLE flashcards.difficulty_history (
  id SERIAL PRIMARY KEY,
  flashcard_id UUID NOT NULL REFERENCES flashcards.flashcards(flashcard_id) ON DELETE CASCADE,
  old_score DECIMAL(3, 2),
  new_score DECIMAL(3, 2),
  calculation_basis VARCHAR(255),
  sample_size INT,
  success_rate DECIMAL(5, 2),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_difficulty_history ON flashcards.difficulty_history(flashcard_id, created_at);
