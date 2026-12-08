# FlashCards object chart

All 30 local runtime classes in the [recorded worktree](./OOP_ARCHITECTURE.md). `Export` refers to
source modules, not package subpaths; browser classes are loaded by script. Router and service modules commonly
export a class and a singleton or router. The three prototype classes are uncommitted and disabled.

| Class                                                                                       | Base               | Role / visibility                                                          |
| ------------------------------------------------------------------------------------------- | ------------------ | -------------------------------------------------------------------------- |
| [`appSiteData`](../src/scripts/js/modules/appSiteData.mjs#L1)                               | —                  | Mutable page metadata; exported                                            |
| [`Server`](../src/scripts/js/modules/server.mjs#L49)                                        | —                  | HTTP lifecycle and composition; exported                                   |
| [`BackupService`](../src/scripts/js/modules/auth/backupService.mjs#L27)                     | —                  | App and IAM backup/restore; class and singleton exported                   |
| [`EntriesService`](../src/scripts/js/modules/auth/entriesService.mjs#L8)                    | —                  | Cards, media and sharing; class and singleton exported                     |
| [`MediaArchiveService`](../src/scripts/js/modules/auth/mediaArchiveService.mjs#L9)          | —                  | Media ZIP and manifest; class and singleton exported                       |
| [`PracticeService`](../src/scripts/js/modules/auth/practiceService.mjs#L10)                 | —                  | Leitner practice and statistics; class and singleton exported              |
| [`UserDataService`](../src/scripts/js/modules/auth/userDataService.mjs#L15)                 | —                  | Delete user data and check orphans; exported                               |
| [`UserEventConsumer`](../src/scripts/js/modules/auth/userEventConsumer.mjs#L14)             | —                  | IAM deletion notice pull and acknowledgement; exported                     |
| [`UserSettingsService`](../src/scripts/js/modules/auth/userSettingsService.mjs#L10)         | —                  | Navigation and quota settings; exported                                    |
| [`FlashCardsDatabase`](../src/scripts/js/modules/db/flashCardsDatabase.mjs#L13)             | `PostgresDatabase` | Local app database adapter; class and singleton exported                   |
| [`DatabaseFactory`](../src/scripts/js/modules/db/databaseFactory.mjs#L12)                   | —                  | Regular database selection; disabled prototype gate; exported, uncommitted |
| [`MasterDataClient`](../src/scripts/js/modules/db/masterDataClient.mjs#L15)                 | —                  | Proposed master-data client; exported, uncommitted and not wired           |
| [`WorkingCopyDatabase`](../src/scripts/js/modules/db/workingCopyDatabase.mjs#L25)           | —                  | Proposed embedded replica; exported, uncommitted and not wired             |
| [`IdentityError`](../src/scripts/js/modules/identity/identityGateway.mjs#L15)               | `Error`            | Identity status and errors; exported                                       |
| [`IdentityGateway`](../src/scripts/js/modules/identity/identityGateway.mjs#L23)             | —                  | Shared gateway contract and error mapping; exported                        |
| [`ExpiringCache`](../src/scripts/js/modules/identity/remoteIdentityGateway.mjs#L20)         | —                  | Local TTL cache; exported                                                  |
| [`RemoteIdentityGateway`](../src/scripts/js/modules/identity/remoteIdentityGateway.mjs#L49) | `IdentityGateway`  | IAM service and session integration; exported                              |
| [`BaseRouter`](../src/scripts/js/modules/routes/baseRouter.mjs#L13)                         | —                  | Express router and auth helpers; exported                                  |
| [`AdminRouter`](../src/scripts/js/modules/routes/adminRouter.mjs#L14)                       | `BaseRouter`       | Backup and administration routes; exported                                 |
| [`AuthRouter`](../src/scripts/js/modules/routes/authRouter.mjs#L13)                         | `BaseRouter`       | Registration, session and sign-in; exported                                |
| [`EntriesRouter`](../src/scripts/js/modules/routes/entriesRouter.mjs#L12)                   | `BaseRouter`       | Card, media, sharing and user import/export; exported                      |
| [`NavigationRouter`](../src/scripts/js/modules/routes/navigationRouter.mjs#L10)             | `BaseRouter`       | Navigation tracking; exported                                              |
| [`PracticeRouter`](../src/scripts/js/modules/routes/practiceRouter.mjs#L9)                  | `BaseRouter`       | Practice page and API; exported                                            |
| [`QuizRouter`](../src/scripts/js/modules/routes/quizRouter.mjs#L5)                          | `BaseRouter`       | Quiz selection and submission; exported                                    |
| [`SystemRouter`](../src/scripts/js/modules/routes/systemRouter.mjs#L12)                     | `BaseRouter`       | Setup and system status; exported                                          |
| [`UsersRouter`](../src/scripts/js/modules/routes/usersRouter.mjs#L11)                       | `BaseRouter`       | User profile endpoints; exported                                           |
| [`BackupClient`](../src/scripts/js/modules/tools/backupClient.mjs#L23)                      | —                  | HTTP backup and restore client; exported                                   |
| [`BackupCli`](../src/scripts/js/modules/tools/backupClient.mjs#L161)                        | —                  | Backup command front end; exported                                         |
| [`NavigationTracker`](../public/js/navigation-tracker.js#L7)                                | —                  | Browser page tracking; script-local                                        |
| [`ProfileAdminControls`](../public/js/pages/profile-admin.js#L6)                            | —                  | Browser storage and statistics controls; script-local                      |
