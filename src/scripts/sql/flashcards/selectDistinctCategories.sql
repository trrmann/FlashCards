SELECT DISTINCT category FROM flashcards
WHERE category IS NOT NULL AND (created_by = $1 OR user_id = $1 OR EXISTS (
    SELECT 1 FROM flashcard_shares fs
    WHERE fs.flashcard_id = flashcards.flashcard_id
      AND fs.recipient_id = $1
      AND fs.status != 'revoked'
      AND fs.recipient_status = 'accepted'
  ) OR (is_private = false AND NOT EXISTS (
    SELECT 1 FROM public_card_removals pr
    WHERE pr.flashcard_id = flashcards.flashcard_id AND pr.user_id = $1
  )))
ORDER BY category ASC;
