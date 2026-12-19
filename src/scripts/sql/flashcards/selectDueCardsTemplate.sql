SELECT f.*, qm.data AS question_media_data, am.data AS answer_media_data,
       p.current_box, p.times_correct, p.times_incorrect, p.last_reviewed, p.next_review
FROM flashcards f
LEFT JOIN media qm ON f.question_media_id = qm.media_id
LEFT JOIN media am ON f.answer_media_id = am.media_id
JOIN flashcard_leitner_progress p ON f.flashcard_id = p.flashcard_id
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
  AND p.user_id = $1
  AND ({{box_condition}})
  AND (p.next_review IS NULL OR p.next_review <= NOW())
  {{filter_clause}}
ORDER BY p.current_box ASC, p.last_reviewed ASC NULLS FIRST;
