INSERT INTO flashcards (user_id, question, answer, created_by, lesson, category, class, is_private,
                        question_type, lang, answer_lang, answer_mode,
                        question_form, question_media_id, answer_form, answer_media_id)
VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, $9, $10, $11, $12, $13, $14, $15)
RETURNING flashcard_id, question, answer, lesson, category, class, is_private, question_type,
          lang, answer_lang, answer_mode, question_form, question_media_id, answer_form, answer_media_id, created_at;
