SELECT
  SUM(CASE WHEN ph.correct THEN 1 ELSE 0 END) AS total_correct,
  SUM(CASE WHEN NOT ph.correct THEN 1 ELSE 0 END) AS total_incorrect,
  COUNT(*) AS total_attempts
FROM practice_history ph
JOIN flashcards f ON ph.flashcard_id = f.flashcard_id
WHERE ph.user_id = $1
  AND (f.created_by = $1 OR EXISTS (
    SELECT 1 FROM flashcard_shares fs
    WHERE fs.flashcard_id = f.flashcard_id
      AND fs.recipient_id = $1
      AND fs.status != 'revoked'
      AND fs.recipient_status = 'accepted'
  ) OR (f.is_private = false AND NOT EXISTS (
    SELECT 1 FROM public_card_removals pr
    WHERE pr.flashcard_id = f.flashcard_id AND pr.user_id = $1
  )))
  {{filter_clause}};
