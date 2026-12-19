-- Idempotent: brings a table made by an earlier version to the current shape (MIGRATION.md).
ALTER TABLE flashcards.flashcards ADD COLUMN IF NOT EXISTS lang VARCHAR(16) NOT NULL DEFAULT 'en-US';
ALTER TABLE flashcards.flashcards ADD COLUMN IF NOT EXISTS answer_lang VARCHAR(16);
ALTER TABLE flashcards.flashcards ADD COLUMN IF NOT EXISTS answer_mode VARCHAR(10) NOT NULL DEFAULT 'choice';
ALTER TABLE flashcards.flashcards ADD COLUMN IF NOT EXISTS question_form VARCHAR(10) NOT NULL DEFAULT 'text';
ALTER TABLE flashcards.flashcards ADD COLUMN IF NOT EXISTS answer_form VARCHAR(10) NOT NULL DEFAULT 'text';
ALTER TABLE flashcards.flashcards ADD COLUMN IF NOT EXISTS question_media_id UUID REFERENCES flashcards.media(media_id) ON DELETE SET NULL;
ALTER TABLE flashcards.flashcards ADD COLUMN IF NOT EXISTS answer_media_id UUID REFERENCES flashcards.media(media_id) ON DELETE SET NULL;
ALTER TABLE flashcards.flashcards ADD COLUMN IF NOT EXISTS question_type VARCHAR(20) NOT NULL DEFAULT 'standard';
