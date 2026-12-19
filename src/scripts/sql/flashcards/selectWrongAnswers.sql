SELECT answer
FROM (
  SELECT DISTINCT answer
  FROM flashcards f
  WHERE (f.created_by = $1 OR EXISTS (
    SELECT 1 FROM flashcard_shares fs
    WHERE fs.flashcard_id = f.flashcard_id
      AND fs.recipient_id = $1
      AND fs.status != 'revoked'
      AND fs.recipient_status = 'accepted'
  ) OR (f.is_private = false AND NOT EXISTS (
    SELECT 1 FROM public_card_removals pr
    WHERE pr.flashcard_id = f.flashcard_id AND pr.user_id = $1
  )))
    AND f.flashcard_id != $2
    AND answer IS NOT NULL
    AND answer != $3
    AND COALESCE(class, '') = COALESCE($4, '')
    AND COALESCE(category, '') = COALESCE($5, '')
) AS distinct_answers
ORDER BY RANDOM()
LIMIT $6;
