# Entries queries moved into the table models (task-255 slice B)

Date: 2026-12-19. Version 1.4.0.

- `entries-queries.sql` is gone. Its 35 statements are one file each in the folder of their table (flashcards 14, flashcard_shares 7, public_card_removals 5, flashcard_options 4, media 5), read through the table models (`TableModel.sql`), so they are named `<table>/<file>` for the query scheduler.
- `EntriesService.queries` keeps the same statement names; no SQL text changed.
- Next: slice C (practice, Leitner, difficulty, quiz), slice D (backup, user data, settings, logs).
