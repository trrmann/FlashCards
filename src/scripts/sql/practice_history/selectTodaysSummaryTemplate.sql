SELECT COUNT(*) AS attempts,
       SUM(CASE WHEN correct THEN 1 ELSE 0 END) AS correct,
       SUM(CASE WHEN NOT correct THEN 1 ELSE 0 END) AS incorrect
FROM practice_history ph
JOIN flashcards f ON ph.flashcard_id = f.flashcard_id
WHERE ph.user_id = $1
  AND DATE(ph.created_at) = CURRENT_DATE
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
