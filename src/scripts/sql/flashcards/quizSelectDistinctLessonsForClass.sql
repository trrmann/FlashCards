SELECT DISTINCT f.lesson FROM flashcards f
WHERE f.lesson IS NOT NULL AND f.class = $1 AND (f.created_by = $2 OR EXISTS (
    SELECT 1 FROM flashcard_shares fs
    WHERE fs.flashcard_id = f.flashcard_id
      AND fs.recipient_id = $2
      AND fs.status != 'revoked'
      AND fs.recipient_status = 'accepted'
  ) OR (f.is_private = false AND NOT EXISTS (
    SELECT 1 FROM public_card_removals pr
    WHERE pr.flashcard_id = f.flashcard_id AND pr.user_id = $2
  )))
ORDER BY f.lesson ASC;
