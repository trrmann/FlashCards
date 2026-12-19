# FlashCards object tree

Own declared members of all 30 local runtime classes in the [recorded worktree](./OOP_ARCHITECTURE.md).
`#` denotes private, `static` denotes class-level members, and `get` denotes a getter. Public instance
properties assigned by constructors or lifecycle methods are listed separately. Inherited members are not
repeated. Collaborators named here are source dependencies, not assurances that every path is operational.

## Application and services

- [`appSiteData`](../src/scripts/js/modules/appSiteData.mjs#L1): fields `title`, `name`, `userId`,
  `userFullName`, `isLoggedIn`; `constructor()`, `init()`, `getTitle()`, `setTitle()`, `getName()`, `setName()`,
  `getNameHeadingHelp()`, `getSiteTitle()`, `setUser()`, `clearUser()`, `getIsLoggedIn()`, `getUserId()`,
  `getUserFullName()`. `Server` shares one instance with views.
- [`Server`](../src/scripts/js/modules/server.mjs#L49): static fields `filePath`, `directory`, `projectRoot`,
  `DEFAULT_PORT`, `SESSION_MAX_AGE_MS`, `STARTUP_RETRY_MS`, `RETRY_AFTER_SECONDS`, `iamUiDirectory`,
  `REQUIRED_TABLES`, `LOCAL_IAM_URLS`; static `resolvePort()`, `createIdentity()`, `deployedVersion()`;
  `constructor()`, getter `isProduction`, `logStartupInfo()`, `buildSessionConfig()`, `configureMiddleware()`,
  `readinessMiddleware()`, `userContextMiddleware()`, `registerPageRoutes()`, `registerApiRoutes()`,
  `initializeDatabase()`, `verifySchemaPresent()`, `prepare()`, `start()`, `stop()`.
  Public assigned state: `env`, `port`, `database`, `workingCopy`, `masterDataClient`, `connectOptions`,
  `startupRetryMs`, `ready`, `stopping`, `siteData`, `identity`, `userEvents`, `app`, `httpServer`.
  Composes Express, session store, routers, identity, `UserEventConsumer` and database lifecycle.
- [`BackupService`](../src/scripts/js/modules/auth/backupService.mjs#L27): static fields `WORK`, `queries`,
  `FORMAT_VERSION`, `appTables`, `identityTables`, `userReferenceColumns`, `serialPkTables`,
  `LEGACY_USER_SETTINGS`; `constructor()`, `exportBackup()`, `exportMediaArchive()`, static `parts()`,
  static `invalid()`, `resolveMedia()`, `importBackup()`, `logImportExport()`, `getImportExportHistory()`.
  Public assigned state `database`, `identity`, `tables`; uses platform-master-data `TableBackup`,
  IAM table metadata and `MediaArchiveService`.
- [`EntriesService`](../src/scripts/js/modules/auth/entriesService.mjs#L8): static fields `queries`,
  `QUESTION_TYPES`, `BLOCK_FORMS`, `ANSWER_MODES`; `constructor()`, `attachUserNames()`, `createMedia()`,
  `getMedia()`, `resolveBlock()`, `getStorageUsage()`, `createFlashcard()`, `validateOptionForms()`,
  `replaceFlashcardOptions()`, `getMediaByIds()`, `cleanupUnreferencedMedia()`, `getFlashcardOptions()`,
  `getOptionsForCards()`, `getUserFlashcards()`, `getFlashcardByQuestion()`, `getFilterPattern()`,
  `getUserFlashcardsFiltered()`, `getFlashcard()`, `updateFlashcard()`, `deleteFlashcard()`, `getPublicCards()`,
  `removePublicCard()`, `restorePublicCard()`, `removePublicCardsBatch()`, `restorePublicCardsBatch()`,
  `getRemovedPublicCards()`, `setFlashcardsVisibilityBatch()`, `shareFlashcardsBatch()`, `shareFlashcard()`,
  `revokeShare()`, `acceptShare()`, `rejectShare()`, `getPendingShares()`, `getAcceptedShares()`,
  `getOwnedShares()`, `getDistinctClasses()`, `getDistinctLessons()`, `getDistinctCategories()`,
  `getDistinctLessonsForClass()`. Public assigned state `database`, `identityService`; uses app SQL and identity.
- [`MediaArchiveService`](../src/scripts/js/modules/auth/mediaArchiveService.mjs#L9): static fields
  `MIME_EXTENSIONS`, `EXTENSION_MIMES`, `ARCHIVE_DIR`; `parseDataUrl()`, `extensionFor()`, `buildArchive()`,
  `buildManifest()`, `parseArchive()`. Uses `adm-zip`.
- [`PracticeService`](../src/scripts/js/modules/auth/practiceService.mjs#L10): static fields `queries`,
  `TF_LABELS`; `constructor()`, `getFilterPattern()`, `getCardRepetitionsNeeded()`, `getSessionAttemptCount()`,
  `trackSessionAttempt()`, `initializeAllCardsForUser()`, `getDayOfWeek()`, `getDueCardsForToday()`,
  `getNextCatchUpCard()`, `buildTypedOptions()`, `generateMultipleChoiceOptions()`, `recordPracticeAttempt()`,
  `recordPracticeAttemptWithSession()`, `calculateNextReviewDate()`, `getProgressStats()`,
  `getPracticeStreak()`, `getReviewSchedule()`, `getTodaysSummary()`, `getStudyDashboard()`,
  `resetUserLeitnerStats()`, `calculateDifficultyFromSuccessRate()`, `updateDifficultyScore()`,
  `batchUpdateDifficultyScores()`, `getDifficultyStats()`, `incrementNoneOfAboveCount()`, `getCardAnswerWithBox()`.
  Public assigned state `database`; uses app SQL.
- [`UserDataService`](../src/scripts/js/modules/auth/userDataService.mjs#L15): static fields `queries`,
  `DELETE_STEPS`, `MAX_ORPHAN_SHARE`; `constructor()`, `deleteUserData()`, `findOrphans()`, `removeOrphans()`.
  Public assigned state `database`; uses database transactions and an identity summary provider.
- [`UserEventConsumer`](../src/scripts/js/modules/auth/userEventConsumer.mjs#L14): static fields `INTERVAL_MS`,
  `HANDLED`; `constructor()`, `pull()`, `drain()`, `start()`, `stop()`. Public assigned state `identity`,
  `userData`, `logger`, `running`, `timer`; calls IAM through identity and `UserDataService`.
- [`UserSettingsService`](../src/scripts/js/modules/auth/userSettingsService.mjs#L10): static fields `queries`,
  `FOREIGN_KEY_VIOLATION`; `constructor()`, `getLastPageVisited()`, `updateLastPageVisited()`, `getStorageLimit()`,
  `setStorageLimit()`. Public assigned state `database`; uses app SQL.

## Database and disabled prototype

- [`FlashCardsDatabase`](../src/scripts/js/modules/db/flashCardsDatabase.mjs#L13) **extends** platform-master-data
  `PostgresDatabase`: static fields `QUERY_RULES`, `sqlRoot`, `SCHEMA`; `initializeSchema()`.
- [`DatabaseFactory`](../src/scripts/js/modules/db/databaseFactory.mjs#L12), uncommitted: static
  `shouldUseWorkingCopy()`, `createDatabase()`, `startWorkingCopy()`. Uses `flashCardsDb`; the normal creation
  path refuses the prototype.
- [`MasterDataClient`](../src/scripts/js/modules/db/masterDataClient.mjs#L15), uncommitted and unwired:
  static fields `ENDPOINT`, `BATCH_TIMEOUT_MS`, `PUBLIC_KEY`; fields `#sealedFetch`, `#appId`; `constructor()`,
  `getTableSnapshot()`, `applyChanges()`, `isHealthy()`. Its proposed framework sealed imports do not match
  the installed API.
- [`WorkingCopyDatabase`](../src/scripts/js/modules/db/workingCopyDatabase.mjs#L25), uncommitted and unwired:
  static fields `SCHEMA`, `STALENESS_THRESHOLD_MS`, `DATA_FETCH_TIMEOUT_MS`, `CHANGE_SEND_INTERVAL_MS`,
  `CHANGE_BATCH_SIZE`; fields `#embedded`, `#database`, `#replica`, `#dataRoot`, `#port`, `#isWatching`,
  `#sendChangeInterval`, `#lastConfirmedSeq`, `#lastChangeTime`, `#isReadOnly`, `#statusCallback`;
  `constructor()`, `#status()`, `start()`, `loadSnapshot()`, `startWatching()`, `beginSendingChanges()`,
  `#sendBatch()`, `#checkStaleness()`, getters `isReadOnly`, `status`, `pool`, `stop()`. Proposed embedded
  PostgreSQL and replica imports do not match the installed APIs.

## Identity

- [`IdentityError`](../src/scripts/js/modules/identity/identityGateway.mjs#L15) **extends** `Error`:
  `constructor()`; public assigned state `status`, `errors`.
- [`IdentityGateway`](../src/scripts/js/modules/identity/identityGateway.mjs#L23): static field `APP_KEY`;
  static `errorAnswer()`, `answer()`, `respond()`, `userIdOf()`, getters `appKey`, `mode`, `start()`, `stop()`,
  static `appTokenOf()`, `checkAppToken()`, `mayBackUpIdentity()`, `requireIdentityBackup()`,
  `mfaSignInRouter()`, `impersonationRouter()`. Uses IAM error and web identity classes.
- [`ExpiringCache`](../src/scripts/js/modules/identity/remoteIdentityGateway.mjs#L20): `constructor()`,
  `get()`, `set()`, `delete()`, `clear()`; public assigned state `ttlMs`, `entries`.
- [`RemoteIdentityGateway`](../src/scripts/js/modules/identity/remoteIdentityGateway.mjs#L49) **extends**
  `IdentityGateway`: static fields `CACHE_TTL_MS`, `BROWSER_PATHS`, `SUMMARY_BATCH`; static `buildClient()`,
  `constructor()`, getter `mode`, `start()`, `stop()`, static `signOut()`, `asUser()`, `meOf()`, `forget()`,
  `login()`, `startLogin()`, `pendingLogin()`, `finishLogin()`, `impersonationRouter()`, `mfaSignInRouter()`,
  `logout()`, `register()`, `availability()`, `countUsers()`, `lookupUser()`, `getUserSummaries()`,
  `directory()`, `displayInfo()`, `currentUser()`, `isAdmin()`, `updateProfile()`, `updatePassword()`,
  `setVisibility()`, `listUsers()`, `getUser()`, `createUser()`, `setUserStatus()`, `deleteUser()`,
  `setUserAdmin()`, `setUserVisibility()`, `pullEvents()`, `acknowledgeEvents()`, `checkAppToken()`,
  `isPlatformAdmin()`, `exportIdentity()`, `importIdentity()`, `organizationRouter()`, `passThrough()`.
  Public assigned state `client`, `web`, `baseUrl`, `me`, `display`, `hasUsers`, `waits`; uses IAM client,
  `WebIdentity`, local caches and framework `DelayTolerantIdentity`.

## Routers

- [`BaseRouter`](../src/scripts/js/modules/routes/baseRouter.mjs#L13): static field `queries`; `constructor()`,
  `registerRoutes()`, `requireAuth()`, static `identity()`, `requireAdminOrRight()`, `requireAdmin()`.
  Public assigned state `database`, `router`, bound `requireAuth`, bound `requireAdmin`; uses Express and identity.
- [`AdminRouter`](../src/scripts/js/modules/routes/adminRouter.mjs#L14) **extends** `BaseRouter`:
  `registerRoutes()`; uses backup, user data/settings and identity.
- [`AuthRouter`](../src/scripts/js/modules/routes/authRouter.mjs#L13) **extends** `BaseRouter`: static
  `saveSession()`, `signIn()`, `complete()`, `signedInAnswer()`, `waiting()`, `startSession()`, `mfaPage()`;
  `registerRoutes()`; uses identity and user settings.
- [`EntriesRouter`](../src/scripts/js/modules/routes/entriesRouter.mjs#L12) **extends** `BaseRouter`:
  `registerRoutes()`; assigns public `collectExportSet` inside registration. Uses entries, settings and media services.
- [`NavigationRouter`](../src/scripts/js/modules/routes/navigationRouter.mjs#L10) **extends** `BaseRouter`:
  `registerRoutes()`; uses user settings.
- [`PracticeRouter`](../src/scripts/js/modules/routes/practiceRouter.mjs#L9) **extends** `BaseRouter`:
  `registerRoutes()`; uses practice service.
- [`QuizRouter`](../src/scripts/js/modules/routes/quizRouter.mjs#L5) **extends** `BaseRouter`: static field
  `queries`; `selectRandomQuestions()`, `buildQuestionOptions()`, `registerRoutes()`; uses app database
  and practice service.
- [`SystemRouter`](../src/scripts/js/modules/routes/systemRouter.mjs#L12) **extends** `BaseRouter`: static
  field `queries`; `registerRoutes()`; uses the app database and identity.
- [`UsersRouter`](../src/scripts/js/modules/routes/usersRouter.mjs#L11) **extends** `BaseRouter`:
  `registerRoutes()`; uses identity.

## Command line and browser

- [`BackupClient`](../src/scripts/js/modules/tools/backupClient.mjs#L23): static fields `BACKUP_ROOT`,
  `WAKE_RETRIES`, `WAKE_PAUSE_MS`, `TOKEN_PREFIX`; `constructor()`, `request()`, `send()`, `requestJson()`,
  `setupStatus()`, `initialSetup()`, `access()`, `downloadFile()`, `download()`, `restore()`. Public assigned
  state `baseUrl`, `token`; uses HTTP and local backup files.
- [`BackupCli`](../src/scripts/js/modules/tools/backupClient.mjs#L161): static fields `USAGE`, `RENEWAL_DAYS`;
  `constructor()`, `client()`, `download()`, `check()`, `tokenState()`, `restore()`, `setup()`, `run()`.
  Public assigned state `token`, `admin`; uses `BackupClient`.
- [`NavigationTracker`](../public/js/navigation-tracker.js#L7): `constructor()`, `init()`, `trackCurrentPage()`,
  `trackPage()`, `sendTrackingEvent()`; public assigned state `debounceTimer`, `debounceDelay`, `excludedPages`.
  Uses browser DOM and navigation API.
- [`ProfileAdminControls`](../public/js/pages/profile-admin.js#L6): static field `MB`; `constructor()`, getter
  `screen`, `call()`, `report()`, `setStorageLimit()`, `resetStats()`, `button()`, `start()`; public assigned
  state `doc`. Uses browser DOM, IAM UI events and the app admin API.
