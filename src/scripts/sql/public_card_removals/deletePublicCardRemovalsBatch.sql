DELETE FROM public_card_removals
WHERE user_id = $1 AND flashcard_id = ANY($2::uuid[]);
