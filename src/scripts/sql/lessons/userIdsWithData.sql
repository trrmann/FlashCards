-- Every user id FlashCards holds data for (for the orphan check).
SELECT user_id FROM lessons
UNION SELECT user_id FROM flashcards
UNION SELECT created_by FROM flashcards WHERE created_by IS NOT NULL
UNION SELECT user_id FROM media
UNION SELECT user_id FROM public_card_removals
UNION SELECT owner_id FROM flashcard_shares
UNION SELECT recipient_id FROM flashcard_shares
UNION SELECT user_id FROM leitner_boxes
UNION SELECT user_id FROM flashcard_leitner_progress
UNION SELECT user_id FROM practice_history
UNION SELECT user_id FROM session_card_attempts
UNION SELECT user_id FROM quizzes
UNION SELECT user_id FROM quiz_results
UNION SELECT user_id FROM import_export_logs WHERE user_id IS NOT NULL
UNION SELECT user_id FROM user_settings;
