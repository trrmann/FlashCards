SELECT f.flashcard_id, f.question, f.answer, f.lesson, f.category, f.class, f.is_private, f.created_by,
       f.question_type, f.lang, f.answer_lang, f.answer_mode, f.question_form, f.answer_form,
       f.question_media_id, f.answer_media_id,
       qm.data AS question_media_data, am.data AS answer_media_data, f.created_at
FROM flashcards f
LEFT JOIN media qm ON f.question_media_id = qm.media_id
LEFT JOIN media am ON f.answer_media_id = am.media_id
WHERE f.flashcard_id = $1
  AND (f.created_by = $2 OR EXISTS (
    SELECT 1 FROM flashcard_shares
    WHERE flashcard_id = $1
      AND recipient_id = $2
      AND status != 'revoked'
      AND recipient_status = 'accepted'
  ));
