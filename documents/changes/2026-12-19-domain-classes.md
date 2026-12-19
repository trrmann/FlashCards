# Domain classes for the FlashCards tables (task-255 slice E)

Date: 2026-12-19. Version 1.6.0.

- Seven `TableEntity` classes in `src/scripts/js/modules/domain/`, one per accepted domain object, each on its primary table: Card (flashcards; its media and options are read by the card's id), Lesson, CardShare (flashcard_shares; public card removals belong with it), LeitnerProgress (flashcard_leitner_progress), PracticeSession (practice_history), Quiz (quizzes), ImportExportLog (import_export_logs). Each table model declares its class as `ENTITY`.
- The import/export history now returns `ImportExportLog` records (`toJSON`, same fields as before).
- The other services still use rows for their reads; they move to the classes as each flow is changed (the API shapes stay as they are).
- New test `npm run test:domain`: each class declares exactly the columns its create script declares, and its rules read the stored state.
- Slice F (shared flash messages) is in platform-framework v0.53.0 (`FlashMessages`); FlashCards is a JSON API and has no page that shows flash messages, so it does not use it.
