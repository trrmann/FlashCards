SELECT f.answer, COALESCE(p.current_box, 1) AS current_box
FROM flashcards f
LEFT JOIN flashcard_leitner_progress p ON f.flashcard_id = p.flashcard_id AND p.user_id = $2
WHERE f.flashcard_id = $1;
