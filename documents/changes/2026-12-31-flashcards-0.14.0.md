# Change record: FlashCards 0.14.0 released, 2026-12-31

- **Change:** backup part routes for the recovery service (task-421 step 4), flags off. First release run from
  shelondra (`fcrel_shelondra.sh`).
- **Checks:** verify and the release test set passed; health 200, login 200, anonymous entries 401; signed-in
  checks for `Claude` and `ClaudeAdmin` passed (entries and admin users 200).
- **Backup:** `platform-backup.service` succeeded before the deploy.
- **Rollback:** point `/srv/platform/flashcards-prod/current` back to `releases/flashcards-v0.13.1` and restart
  `platform-flashcards-prod`.
