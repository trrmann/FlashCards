SELECT DISTINCT flashcard_id
FROM flashcards
WHERE (is_private = false OR created_by = $1)
  {{lesson_filter}};
