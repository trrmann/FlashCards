SELECT o.option_id, o.flashcard_id, o.option_text, o.is_correct, o.sort_order,
       o.option_form, o.option_media_id, om.data AS option_media_data
FROM flashcard_options o
LEFT JOIN media om ON o.option_media_id = om.media_id
WHERE o.flashcard_id = $1
ORDER BY o.sort_order, o.created_at;
