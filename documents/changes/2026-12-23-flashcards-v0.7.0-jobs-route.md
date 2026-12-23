# FlashCards v0.7.0: the scheduler's user-event job route

- Date: 2026-12-23. Owner approval: "activate master data, iam, farmework, and flashcards" (the Activate word).
- Included: `POST /api/admin/jobs/user-events` (platform administrator or an app token holding the application right `jobs.run`) so the scheduler can start the IAM user-notice pull; the 10-minute in-process pull stays as the fallback (task-453). Repin of platform-iam v0.70.0, which carries the `jobs.run` right.
- Checks: `npm run verify` and `npm test` (see the release commit); signed-in tests after deploy are in the deploy record.
- Rollback: switch `current` back to `releases/flashcards-v0.6.0` and restart `platform-flashcards-prod`.
