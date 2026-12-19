-- Idempotent: brings a table made by an earlier version to the current shape (MIGRATION.md).
ALTER TABLE flashcards.import_export_logs ADD COLUMN IF NOT EXISTS service_account VARCHAR(160);
ALTER TABLE flashcards.import_export_logs ALTER COLUMN user_id DROP NOT NULL;
