SELECT f.flashcard_id, f.question, f.answer, f.difficulty_score, f.class, f.category, f.lesson,
       f.question_type, f.lang, f.answer_lang, f.answer_mode, f.question_form,
       qm.data AS question_media_data
FROM flashcards f
LEFT JOIN media qm ON f.question_media_id = qm.media_id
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
  AND EXISTS (
    SELECT 1 FROM flashcard_leitner_progress lp
    WHERE lp.flashcard_id = f.flashcard_id
      AND lp.user_id = $1
      AND (lp.times_correct + lp.times_incorrect > 0 OR lp.last_reviewed IS NOT NULL)
  )
  {{filter_clause}}
ORDER BY RANDOM();
