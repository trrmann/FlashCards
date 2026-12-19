SELECT option_id, flashcard_id, option_text, is_correct, sort_order, option_form, option_media_id
FROM flashcard_options
WHERE flashcard_id = ANY($1::uuid[])
ORDER BY flashcard_id, sort_order, created_at;
