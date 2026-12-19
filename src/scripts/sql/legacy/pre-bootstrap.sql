-- Run before the table models are provisioned (FlashCardsDatabase.initializeSchema). Everything here is idempotent and
-- does nothing on a database made by the current version: the schema, the one-time move out of public, and the cleanup
-- of empty leftover copies. The tables themselves are made by the models (sql/<table>/create*.sql).

-- FlashCards application domain: its own PostgreSQL schema.
-- The app adapter connects with search_path = flashcards, public. Identity tables
-- live in the iam schema, owned by the IAM. Since phase 3d there is no link at all:
-- user_id columns hold the IAM's user ids without foreign keys, and a deleted user's rows
-- are removed when the IAM's 'user.deleted' notice arrives (UserDataService).
-- Created only when missing: CREATE SCHEMA IF NOT EXISTS checks the database-level CREATE right even
-- when the schema exists, and FlashCards' own login (flashcards_svc, from iam-provision) doesn't have it.

-- Ensure the current role (which may be an app login with minimal privileges) has USAGE on public schema.
-- This is needed to query pg_class during the schema initialization steps below.
-- (This is idempotent and fails silently if the role doesn't exist yet or if grants can't be applied.)
DO $grant_public_schema_usage$
DECLARE
BEGIN
  BEGIN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO ' || quote_ident(current_user);
  EXCEPTION WHEN OTHERS THEN
    -- May fail if role doesn't exist, or if already granted. Both are fine; schema init will handle permission issues.
    NULL;
  END;
END
$grant_public_schema_usage$;

DO $create_flashcards_schema$
BEGIN
  IF to_regnamespace('flashcards') IS NULL THEN
    CREATE SCHEMA flashcards;
  END IF;
END
$create_flashcards_schema$;

-- One-time move of this domain's tables out of the shared public schema
-- (IAM phase 1). Moves only tables still in public and not yet in flashcards;
-- data, indexes, constraints, and foreign keys move with each table.
DO $move_flashcards_tables$
DECLARE
  t TEXT;
  public_table_oid OID;
  flashcards_table_oid OID;
BEGIN
  FOREACH t IN ARRAY ARRAY['lessons', 'media', 'flashcards', 'flashcard_options', 'public_card_removals', 'flashcard_shares', 'leitner_boxes', 'flashcard_leitner_progress', 'practice_history', 'session_card_attempts', 'difficulty_history', 'quizzes', 'quiz_questions', 'quiz_results', 'import_export_logs'] LOOP
    BEGIN
      public_table_oid := to_regclass('public.' || t);
    EXCEPTION WHEN OTHERS THEN
      -- Cannot access public schema (app login with minimal privileges)
      public_table_oid := NULL;
    END;
    BEGIN
      flashcards_table_oid := to_regclass('flashcards.' || t);
    EXCEPTION WHEN OTHERS THEN
      flashcards_table_oid := NULL;
    END;
    IF public_table_oid IS NOT NULL AND flashcards_table_oid IS NULL THEN
      EXECUTE format('ALTER TABLE public.%I SET SCHEMA flashcards', t);
    END IF;
  END LOOP;
END
$move_flashcards_tables$;

-- Drop empty leftover copies in public (incident of 2026-11-04: a server from before the move
-- recreated empty app tables in public after they had moved to flashcards). A public table is
-- dropped only when its moved twin exists in flashcards, it holds no rows, and nothing outside
-- public references it; CASCADE then removes only foreign keys from other public leftovers.
-- Does nothing on a clean database.
DO $drop_public_flashcards_leftovers$
DECLARE
  t TEXT;
  has_data BOOLEAN;
  public_table_oid OID;
  flashcards_table_oid OID;
BEGIN
  FOREACH t IN ARRAY ARRAY['flashcard_options', 'flashcard_shares', 'public_card_removals', 'flashcard_leitner_progress', 'practice_history', 'session_card_attempts', 'difficulty_history', 'quiz_results', 'quiz_questions', 'quizzes', 'import_export_logs', 'leitner_boxes', 'media', 'flashcards', 'lessons'] LOOP
    BEGIN
      public_table_oid := to_regclass('public.' || t);
    EXCEPTION WHEN OTHERS THEN
      -- Cannot access public schema (app login with minimal privileges)
      public_table_oid := NULL;
    END;
    BEGIN
      flashcards_table_oid := to_regclass('flashcards.' || t);
    EXCEPTION WHEN OTHERS THEN
      flashcards_table_oid := NULL;
    END;
    CONTINUE WHEN public_table_oid IS NULL OR flashcards_table_oid IS NULL;
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I)', t) INTO has_data;
    CONTINUE WHEN has_data;
    CONTINUE WHEN EXISTS (
      SELECT 1
      FROM pg_constraint con
      JOIN pg_class cl ON cl.oid = con.conrelid
      JOIN pg_namespace cn ON cn.oid = cl.relnamespace
      WHERE con.contype = 'f' AND con.confrelid = public_table_oid AND cn.nspname <> 'public'
    );
    EXECUTE format('DROP TABLE public.%I CASCADE', t);
    RAISE NOTICE 'Dropped empty leftover table public.%', t;
  END LOOP;
END
$drop_public_flashcards_leftovers$;
