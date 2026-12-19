INSERT INTO public_card_removals (user_id, flashcard_id)
SELECT $1, unnest($2::uuid[])
ON CONFLICT (user_id, flashcard_id) DO NOTHING;
