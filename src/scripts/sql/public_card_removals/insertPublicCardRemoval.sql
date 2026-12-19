INSERT INTO public_card_removals (user_id, flashcard_id)
VALUES ($1, $2)
ON CONFLICT (user_id, flashcard_id) DO NOTHING;
