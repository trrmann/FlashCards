SELECT f.flashcard_id, f.question, f.answer, f.lesson, f.category, f.class, f.created_by
FROM public_card_removals pr
JOIN flashcards f ON pr.flashcard_id = f.flashcard_id
WHERE pr.user_id = $1 AND f.is_private = false
ORDER BY pr.created_at DESC;
