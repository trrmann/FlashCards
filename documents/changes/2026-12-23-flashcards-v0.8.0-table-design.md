# FlashCards v0.8.0: table design and current platform pins (task-724 A6)

- Date: 2026-12-23. Approved: owner right 68 (Activate in advance until master data is complete).
- Change: `src/scripts/sql/master-data-operations.json` carries the schema design of the 16 FlashCards tables (the transient `session` table is left out) with a parity test against the create files (`test:design-parity`). Pins: IAM v0.75.0, master data v0.38.0, queue v0.49.0, framework v0.51.0 (the versions IAM and master data ask for, as the startup check requires).
- No behaviour change and no database change; the backup and restore path still uses TableBackup (task-724 D2 for FlashCards is open: the per-user backup file needs a design before it can move to recovery).
- Rollback: switch `current` to `flashcards-v0.7.0` and restart `platform-flashcards-prod`.
