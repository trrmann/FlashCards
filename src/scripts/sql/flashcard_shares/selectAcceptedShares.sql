SELECT fs.share_id, fs.owner_id, fs.flashcard_id, fs.recipient_status, fs.accepted_at,
       f.question, f.answer, f.class, f.lesson, f.category, f.created_at
FROM flashcard_shares fs
JOIN flashcards f ON fs.flashcard_id = f.flashcard_id
WHERE fs.recipient_id = $1
  AND fs.status != 'revoked'
  AND fs.recipient_status = 'accepted'
ORDER BY fs.accepted_at DESC;
