-- Once, when the table has just been made: copy FlashCards' per-user settings that still live in iam.users (an IAM from
-- before phase 3c). Nested: has_table_privilege fails when the iam schema does not exist (a working copy has only its own).
DO $copy_user_settings$
BEGIN
  IF to_regclass('iam.users') IS NOT NULL THEN
    IF has_table_privilege('iam.users', 'SELECT')
       AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'iam' AND table_name = 'users' AND column_name = 'storage_max_bytes')
       AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'iam' AND table_name = 'users' AND column_name = 'last_page_visited') THEN
      INSERT INTO flashcards.user_settings (user_id, last_page_visited, storage_max_bytes)
      SELECT user_id, last_page_visited, storage_max_bytes FROM iam.users;
    END IF;
  END IF;
END
$copy_user_settings$;
