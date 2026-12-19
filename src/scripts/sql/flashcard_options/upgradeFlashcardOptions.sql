-- Idempotent: brings a table made by an earlier version to the current shape (MIGRATION.md).
ALTER TABLE flashcards.flashcard_options ADD COLUMN IF NOT EXISTS option_form VARCHAR(10) NOT NULL DEFAULT 'text';
ALTER TABLE flashcards.flashcard_options ADD COLUMN IF NOT EXISTS option_media_id UUID REFERENCES flashcards.media(media_id) ON DELETE SET NULL;
