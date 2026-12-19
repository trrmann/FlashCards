CREATE TABLE flashcards.leitner_boxes (
  box_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  card_id UUID NOT NULL REFERENCES flashcards.flashcards(flashcard_id) ON DELETE CASCADE,
  box_number INT NOT NULL CHECK (box_number >= 1 AND box_number <= 3),
  review_count INT DEFAULT 0,
  correct_count INT DEFAULT 0,
  last_reviewed TIMESTAMP,
  next_review TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, card_id)
);

CREATE INDEX idx_leitner_boxes_user_id ON flashcards.leitner_boxes(user_id);

CREATE INDEX idx_leitner_boxes_box_number ON flashcards.leitner_boxes(user_id, box_number);

CREATE INDEX idx_leitner_boxes_next_review ON flashcards.leitner_boxes(user_id, next_review);
