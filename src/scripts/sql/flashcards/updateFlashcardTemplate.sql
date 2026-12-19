UPDATE flashcards SET {{columns}} WHERE flashcard_id = {{flashcard_id}}
RETURNING flashcard_id, question, answer, lesson, category, class, is_private, created_at;
