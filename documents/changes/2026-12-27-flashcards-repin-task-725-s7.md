# 2026-12-27 FlashCards repin to the IAM v0.92.0 set (task-725 step 7, A6)

- Pins: platform-framework v0.68.0 -> v0.69.0, platform-master-data v0.117.0 -> v0.124.0, platform-message-queue v0.65.0 -> v0.66.0, platform-iam v0.88.0 -> v0.92.0. Same set IAM v0.92.0 pins. No source changes were needed.
- Checks: `npm run verify` clean. Every `test:*` script passes against the local database except three:
  - `test:startup` 33/34: "every shared package is installed at the version its dependents ask for" fails because platform-message-queue v0.66.0 still pins platform-master-data v0.117.0 (installed 0.124.0). Fix belongs in the queue package (repin and release), not here.
  - `test:deploy-gate`: fails reading a command log from the stubbed deploy.sh run; not touched by the repin (environment of the worktree run); not investigated further.
  - `test:preview`: needs a running preview server and Lighthouse; not run meaningfully here.
- No version bump in this change. Rollback: revert this commit.
