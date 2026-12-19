SELECT f.flashcard_id, f.question, f.answer, f.lesson, f.category, f.class, f.created_at,
       f.created_by
FROM flashcards f
WHERE f.is_private = false
  AND f.created_by != $1
  AND NOT EXISTS (
    SELECT 1 FROM public_card_removals pr
    WHERE pr.flashcard_id = f.flashcard_id AND pr.user_id = $1
  )
ORDER BY f.created_at DESC;
