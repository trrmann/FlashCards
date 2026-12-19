SELECT f.flashcard_id, f.question, f.answer, f.lesson, f.category, f.class, f.is_private,
       f.question_type, f.lang, f.answer_lang, f.answer_mode, f.question_form, f.answer_form,
       f.question_media_id, f.answer_media_id,
       qm.data AS question_media_data, am.data AS answer_media_data, f.created_at
FROM flashcards f
LEFT JOIN media qm ON f.question_media_id = qm.media_id
LEFT JOIN media am ON f.answer_media_id = am.media_id
WHERE f.created_by = $1
  {{filter_clause}}
ORDER BY f.created_at DESC;
