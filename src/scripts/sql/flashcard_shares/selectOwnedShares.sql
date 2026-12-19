SELECT fs.share_id, fs.recipient_id, fs.flashcard_id, fs.status, fs.recipient_status, fs.shared_at,
       f.question, f.answer
FROM flashcard_shares fs
JOIN flashcards f ON fs.flashcard_id = f.flashcard_id
WHERE fs.owner_id = $1
ORDER BY fs.shared_at DESC;
