# 2026-12-28 FlashCards repin to IAM v0.93.0 (task-725 step 7)

- Pins: platform-iam v0.92.0 -> v0.93.0, platform-message-queue v0.66.0 -> v0.67.0 (the set IAM v0.93.0 pins). No application source changes.
- Test fix, deploy gate: `test:deploy-gate` ran `deploy.sh` in the checkout, so it failed wherever `.env` is absent (a new worktree). It now runs a copy of the script in a throwaway project.
- Test fix, preview suite: its page requests had no effective time limit (`timeout` is ignored by node-fetch 3); they now use `AbortSignal.timeout`.
- `test:preview` needs a preview server with a reachable IAM (local IAM on 5030). Without IAM, `/login` waits about 120 s for the queued user count on every visit, so the suite looks hung.
- No version bump. Rollback: revert this commit.
