DELETE FROM media m
WHERE m.user_id = $1
  AND NOT EXISTS (
    SELECT 1 FROM flashcards f
    WHERE f.question_media_id = m.media_id OR f.answer_media_id = m.media_id
  )
  AND NOT EXISTS (
    SELECT 1 FROM flashcard_options o WHERE o.option_media_id = m.media_id
  );
