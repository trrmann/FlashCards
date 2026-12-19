SELECT p.current_box, COUNT(*) AS count
FROM flashcard_leitner_progress p
JOIN flashcards f ON p.flashcard_id = f.flashcard_id
WHERE p.user_id = $1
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
  {{filter_clause}}
GROUP BY p.current_box
ORDER BY p.current_box;
