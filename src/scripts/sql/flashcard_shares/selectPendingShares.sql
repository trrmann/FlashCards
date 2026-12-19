SELECT fs.share_id, fs.owner_id, fs.flashcard_id, fs.recipient_status, fs.shared_at,
       f.question, f.answer, f.lesson
FROM flashcard_shares fs
JOIN flashcards f ON fs.flashcard_id = f.flashcard_id
WHERE fs.recipient_id = $1
  AND fs.status != 'revoked'
  AND fs.recipient_status = 'pending'
ORDER BY fs.shared_at DESC;
