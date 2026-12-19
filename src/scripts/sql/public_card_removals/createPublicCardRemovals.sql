CREATE TABLE flashcards.public_card_removals (
  user_id UUID NOT NULL,
  flashcard_id UUID NOT NULL REFERENCES flashcards.flashcards(flashcard_id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (user_id, flashcard_id)
);
