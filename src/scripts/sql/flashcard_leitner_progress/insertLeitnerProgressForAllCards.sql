INSERT INTO flashcard_leitner_progress
  (flashcard_id, user_id, current_box, last_reviewed, next_review, times_correct, times_incorrect)
SELECT f.flashcard_id, $1, 1, NULL, NOW(), 0, 0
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
  AND f.flashcard_id NOT IN (
    SELECT flashcard_id FROM flashcard_leitner_progress WHERE user_id = $1
  )
RETURNING id;
