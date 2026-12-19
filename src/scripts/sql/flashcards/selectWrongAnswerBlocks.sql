SELECT answer, answer_form, answer_media_data
FROM (
  SELECT DISTINCT ON (f.answer) f.answer, f.answer_form, am.data AS answer_media_data
  FROM flashcards f
  LEFT JOIN media am ON f.answer_media_id = am.media_id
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
  AND f.answer_form = $3
  AND f.answer IS NOT NULL
  AND f.answer != $4
  AND COALESCE(f.class, '') = COALESCE($5, '')
  AND COALESCE(f.category, '') = COALESCE($6, '')
) AS distinct_blocks
ORDER BY RANDOM()
LIMIT $7;
