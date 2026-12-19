UPDATE flashcards
SET difficulty_score = $1,
    last_difficulty_update = NOW(),
    difficulty_calc_base = $2
WHERE flashcard_id = $3;
