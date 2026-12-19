CREATE TABLE flashcards.flashcards (
  flashcard_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  category VARCHAR(100),
  difficulty INT CHECK (difficulty >= 1 AND difficulty <= 5),
  class VARCHAR(255),
  lesson VARCHAR(255),
  lesson_id UUID REFERENCES flashcards.lessons(lesson_id) ON DELETE SET NULL,
  is_public BOOLEAN DEFAULT false,
  is_private BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
  difficulty_score DECIMAL(3, 2) DEFAULT 3.00 CHECK (difficulty_score >= 1.0 AND difficulty_score <= 5.0),
  last_difficulty_update TIMESTAMP DEFAULT NOW(),
  difficulty_calc_base VARCHAR(10) DEFAULT 'individual' CHECK (difficulty_calc_base IN ('individual', 'shared')),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  lang VARCHAR(16) NOT NULL DEFAULT 'en-US',
  answer_lang VARCHAR(16),
  answer_mode VARCHAR(10) NOT NULL DEFAULT 'choice',
  question_form VARCHAR(10) NOT NULL DEFAULT 'text',
  answer_form VARCHAR(10) NOT NULL DEFAULT 'text',
  question_media_id UUID REFERENCES flashcards.media(media_id) ON DELETE SET NULL,
  answer_media_id UUID REFERENCES flashcards.media(media_id) ON DELETE SET NULL,
  question_type VARCHAR(20) NOT NULL DEFAULT 'standard'
);

CREATE INDEX idx_flashcards_user_id ON flashcards.flashcards(user_id);

CREATE INDEX idx_flashcards_category ON flashcards.flashcards(category, user_id);
