CREATE TABLE flashcards.quiz_questions (
  quiz_question_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES flashcards.quizzes(quiz_id) ON DELETE CASCADE,
  card_id UUID NOT NULL REFERENCES flashcards.flashcards(flashcard_id) ON DELETE CASCADE,
  order_index INT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_quiz_questions_quiz_id ON flashcards.quiz_questions(quiz_id, order_index);

CREATE INDEX idx_quiz_questions_card_id ON flashcards.quiz_questions(card_id);
