# Practice, quiz, backup, user-data and settings queries in the table models (task-255 slices C and D)

Date: 2026-12-19. Version 1.5.0.

- `practice-queries.sql`, `quiz-queries.sql`, `backup-queries.sql`, `user-data-queries.sql` and `user-settings-queries.sql` are gone: 67 statements, one file each in the folder of their table. Where a name already existed in the table's folder, the file is prefixed with its source (for example `quizSelectDistinctClasses.sql`).
- New `FlashCardsStatements.read` reads them through the table models; `EntriesService` uses it too.
- The scheduler rules for the import/export log statements now use the model names (`import_export_logs/insertImportExportLog`, `import_export_logs/selectImportExportHistory*`).
- Left as they are: `system-queries.sql` (row count over any table) and `test-queries.sql` (test fixtures).
