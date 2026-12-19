CREATE TABLE flashcards.quiz_results (
  result_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  quiz_id UUID NOT NULL REFERENCES flashcards.quizzes(quiz_id) ON DELETE CASCADE,
  score INT NOT NULL CHECK (score >= 0 AND score <= 100),
  total_questions INT NOT NULL,
  correct_answers INT NOT NULL,
  taken_at TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_quiz_results_user_id ON flashcards.quiz_results(user_id);

CREATE INDEX idx_quiz_results_quiz_id ON flashcards.quiz_results(quiz_id);

CREATE INDEX idx_quiz_results_taken_at ON flashcards.quiz_results(user_id, taken_at DESC);
