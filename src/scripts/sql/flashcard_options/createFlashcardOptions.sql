CREATE TABLE flashcards.flashcard_options (
  option_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flashcard_id UUID NOT NULL REFERENCES flashcards.flashcards(flashcard_id) ON DELETE CASCADE,
  option_text TEXT NOT NULL,
  is_correct BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  option_form VARCHAR(10) NOT NULL DEFAULT 'text',
  option_media_id UUID REFERENCES flashcards.media(media_id) ON DELETE SET NULL
);

CREATE INDEX idx_flashcard_options_card ON flashcards.flashcard_options(flashcard_id, sort_order);
