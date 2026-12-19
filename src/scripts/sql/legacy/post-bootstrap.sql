-- Run after the table models are provisioned. Idempotent historic migrations: they do nothing once done (MIGRATION.md).

-- One-time migration of v1 inline media columns into the media table.
-- Runs only while the legacy columns exist; the DROPs make it a no-op after.
DO $migrate_v1_media$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'flashcards' AND column_name = 'question_image'
  ) THEN
    INSERT INTO media (user_id, kind, data)
    SELECT created_by, 'image', question_image FROM flashcards
    WHERE question_image IS NOT NULL AND question_media_id IS NULL;

    UPDATE flashcards f
    SET question_media_id = m.media_id, question_form = 'image'
    FROM media m
    WHERE f.question_image IS NOT NULL AND f.question_media_id IS NULL
      AND m.user_id = f.created_by AND m.kind = 'image' AND m.data = f.question_image;

    INSERT INTO media (user_id, kind, data)
    SELECT created_by, 'audio', question_audio FROM flashcards
    WHERE question_audio IS NOT NULL AND question_media_id IS NULL;

    UPDATE flashcards f
    SET question_media_id = m.media_id, question_form = 'audio'
    FROM media m
    WHERE f.question_audio IS NOT NULL AND f.question_media_id IS NULL
      AND m.user_id = f.created_by AND m.kind = 'audio' AND m.data = f.question_audio;

    INSERT INTO media (user_id, kind, data)
    SELECT created_by, 'image', answer_image FROM flashcards
    WHERE answer_image IS NOT NULL AND answer_media_id IS NULL;

    UPDATE flashcards f
    SET answer_media_id = m.media_id, answer_form = 'image'
    FROM media m
    WHERE f.answer_image IS NOT NULL AND f.answer_media_id IS NULL
      AND m.user_id = f.created_by AND m.kind = 'image' AND m.data = f.answer_image;

    ALTER TABLE flashcards DROP COLUMN question_image;
    ALTER TABLE flashcards DROP COLUMN answer_image;
    ALTER TABLE flashcards DROP COLUMN question_audio;
  END IF;
END
$migrate_v1_media$;

-- Phase 3d (owner decision): no foreign keys to iam.users. Drop the ones earlier versions created;
-- found through the catalog, which needs no rights on the iam schema. Does nothing once done.
DO $drop_user_foreign_keys$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT cl.relname AS table_name, con.conname AS constraint_name
    FROM pg_constraint con
    JOIN pg_class cl ON cl.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = cl.relnamespace
    WHERE con.contype = 'f' AND n.nspname = 'flashcards'
      AND con.confrelid IN (SELECT c.oid FROM pg_class c JOIN pg_namespace ns ON ns.oid = c.relnamespace
                            WHERE ns.nspname = 'iam' AND c.relname = 'users')
  LOOP
    EXECUTE format('ALTER TABLE flashcards.%I DROP CONSTRAINT %I', r.table_name, r.constraint_name);
  END LOOP;
END
$drop_user_foreign_keys$;
