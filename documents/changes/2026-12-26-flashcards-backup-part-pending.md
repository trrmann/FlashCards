# FlashCards backup part for recovery (task-421 step 4): built on branch, not released

- Branch: `feat/fc421-s4` (from main at b31b056, v0.9.0). Not merged, tagged or deployed; no version bump.
- Adds: `FlashCardsBackupPart`, `BackupPartRouter`, routes `GET /v1/backup/part`, `POST /v1/backup/part/check`, `POST /v1/backup/part/apply` (API_ENDPOINTS.md); flag `FLASHCARDS_BACKUP_PART` (default off: every route is 404). Rights are the existing `backup.export` (read, check) and `backup.import` (apply), or a signed-in administrator.
- Recovery reads and writes FlashCards' tables through master data's named backup operations; FlashCards answers only its part (table list, media manifest) and the checks around a restore. The part never carries the identity tables: recovery takes those from the IAM service (`iam-service` branch `feat/iam421-s4`).
- The existing `/api/admin/backup/*` routes, `BackupService` and the 4.0 file format are unchanged; the bundle keeps working.
- Tests: `npm run test:backup-part` (no database).
- Rollback: leave `FLASHCARDS_BACKUP_PART` unset (nothing changes), or repoint to the previous version.
- Next: recovery's restore run points at these routes; a later release removes the admin backup routes once recovery has taken over (task-421 step 5/6).
