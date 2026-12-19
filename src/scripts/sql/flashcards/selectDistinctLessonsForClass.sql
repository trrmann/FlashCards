SELECT DISTINCT lesson FROM flashcards
WHERE lesson IS NOT NULL
  AND class = $1
  AND (created_by = $2 OR user_id = $2 OR EXISTS (
    SELECT 1 FROM flashcard_shares fs
    WHERE fs.flashcard_id = flashcards.flashcard_id
      AND fs.recipient_id = $2
      AND fs.status != 'revoked'
      AND fs.recipient_status = 'accepted'
  ) OR (is_private = false AND NOT EXISTS (
    SELECT 1 FROM public_card_removals pr
    WHERE pr.flashcard_id = flashcards.flashcard_id AND pr.user_id = $2
  )))
ORDER BY lesson ASC;
