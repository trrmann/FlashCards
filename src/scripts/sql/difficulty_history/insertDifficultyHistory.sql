INSERT INTO difficulty_history
  (flashcard_id, old_score, new_score, calculation_basis, sample_size, success_rate)
VALUES ($1, $2, $3, $4, $5, $6);
