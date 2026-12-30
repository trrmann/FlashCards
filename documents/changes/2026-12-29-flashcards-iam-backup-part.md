# FlashCards: identity part of a backup from the IAM's part route (task-421 step 4): on branch, not released

- Branch: `feat/fc421-consumers` (was `feat/fc421-identity-part`; from main at v0.13.1). No version bump, merge or deploy.
- Change: with `FLASHCARDS_IAM_BACKUP_PART=true`, `/api/admin/backup/*` reads and restores the users part through
  `GET /v1/backup/part` and `POST /v1/backup/part/apply` (`IdentityBackupPartModel`) instead of the IAM's
  `/v1/admin/backup`. Same callers, rights, timeouts and data; the 4.0 file format does not change. Default off.
- Turn on in this order: IAM `IAM_BACKUP_PART=true`; then `FLASHCARDS_IAM_BACKUP_PART=true`; check a signed-in
  backup download holds the users; only then IAM `IAM_ADMIN_BACKUP_RETIRED=true`.
- With the IAM flag off the backup fails with 404; it never falls back or leaves the users out.
- Rollback: unset `FLASHCARDS_IAM_BACKUP_PART` (turn `IAM_ADMIN_BACKUP_RETIRED` off first) and restart.
- Open: the model is not a framework `ServiceModel`, whose `ServiceDirectory` lists core projects only.
