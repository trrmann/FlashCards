# 2026-12-23 FlashCards v0.9.0: backup service on DesignImport (task-724 D2)

Authority: owner 2026-12-23, granted rights 68 and 70.

- `BackupService` builds its table import and export from the tables' designs (`DesignImport.fromDesign`, master data v0.42.0) instead of a hand-passed `TableBackup`. Same file format 4.0, same upsert and id-remap behaviour; serial keys come from the designs' `identity` columns.
- Pins: platform-master-data v0.42.0, platform-framework v0.59.0.
- Checks: `npm run verify` clean; every `test:*` script passes, including the real-database round trip (274 checks).
- Backup: `platform-backup` runs before the production deploy. Rollback: repoint `/srv/platform/flashcards-prod/current` to `flashcards-v0.8.0` and restart `platform-flashcards-prod`.
