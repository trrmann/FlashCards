# FlashCards interactions

Source-level paths in the [recorded worktree](./OOP_ARCHITECTURE.md), not live-service results. Diagrams omit
some branches; named methods and boundaries below are authoritative for this review.

## Startup and shutdown

[`server.js`](../server.js) calls [`DatabaseFactory.createDatabase`](../src/scripts/js/modules/db/databaseFactory.mjs#L30):
it returns `flashCardsDb` for regular mode, but refuses requested working-copy mode. `Server` independently
rejects a supplied working copy, checks the database target, creates the identity gateway and middleware, and
starts identity before listening. `prepare()` retries database connection and schema bootstrap until ready or
stopped. Read-only mode checks required schema instead and does not start the deletion consumer. Before ready,
middleware returns 503 with `Retry-After: 5`; after ready, `/api/health` checks the database. Shutdown stops the
listener, consumer, identity and regular database. Injecting a database into `Server` does not replace all
imported service singletons.

```mermaid
sequenceDiagram
    participant Entry as server.js
    participant Factory as DatabaseFactory
    participant Server
    participant Identity
    participant DB as FlashCardsDatabase
    participant Events as UserEventConsumer
    Entry->>Factory: createDatabase
    alt working-copy requested
        Factory-->>Entry: refuse startup
    else regular mode
        Factory-->>Entry: flashCardsDb
        Entry->>Server: construct and start
        Server->>Identity: start
        Server->>Server: listen, gate requests until ready
        loop retry until ready or stopped
            Server->>DB: connect and bootstrap or verify schema
        end
        opt database writable
            Server->>Events: start deletion polling
        end
    end
```

## Sign-in and session

[`AuthRouter`](../src/scripts/js/modules/routes/authRouter.mjs#L13) checks required credentials and uses
`RemoteIdentityGateway.startLogin()` when available. A slow sign-in can return 202 and be polled; a completed
reply either begins an MFA step or saves the user in the server-side session. IAM tokens remain in the session.
The [gateway](../src/scripts/js/modules/identity/remoteIdentityGateway.mjs#L135) retries a user call once after a
401 by refreshing the token; explicit refresh rejection ends the session while a transient IAM failure keeps it.
The transport can be direct or sealed through the queue; the diagram abstracts those alternatives.

```mermaid
sequenceDiagram
    actor Browser
    participant Router as AuthRouter
    participant Gateway as RemoteIdentityGateway
    participant IAM
    participant Session as PostgreSQL session store
    Browser->>Router: login
    Router->>Gateway: startLogin
    Gateway->>IAM: sign in
    alt response pending
        Gateway-->>Router: pending
        Router->>Session: save pending ID
        Router-->>Browser: 202 and polling delay
        Browser->>Router: poll pending
        Router->>Gateway: pendingLogin
    end
    alt MFA required
        Gateway-->>Router: MFA step
        Router->>Session: save MFA state
        Router-->>Browser: redirect to MFA
    else signed in
        Gateway-->>Router: user
        Router->>Session: save user and tokens
        Router-->>Browser: success and next page
    end
```

## Create and study cards

[`EntriesRouter`](../src/scripts/js/modules/routes/entriesRouter.mjs#L19) requires a session, validates
question/answer and checks estimated usage against the user's storage setting before calling
[`EntriesService.createFlashcard`](../src/scripts/js/modules/auth/entriesService.mjs#L86). It validates
option forms and performs separate media, card and option queries. The length-based check and writes are not
shown as one transactional reservation.

[`PracticeRouter`](../src/scripts/js/modules/routes/practiceRouter.mjs#L9) uses `PracticeService` to
initialize progress, select a due or catch-up card and build options. `/answer` accepts the browser's
`isCorrect`; service methods record attempts and update progress. The quiz router separately checks quiz
ownership and scores submitted `is_correct` flags rather than recalculating answers.

```mermaid
sequenceDiagram
    actor Browser
    participant Entries as EntriesRouter
    participant Settings as UserSettingsService
    participant Cards as EntriesService
    participant Practice as PracticeRouter
    participant Rules as PracticeService
    participant DB as FlashCardsDatabase
    Browser->>Entries: create card with session
    Entries->>Cards: get storage usage
    Entries->>Settings: get storage limit
    Entries->>Cards: create card
    Cards->>DB: media, card and option queries
    Entries-->>Browser: result or error
    Browser->>Practice: request next card
    Practice->>Rules: initialize progress, select card and options
    Rules->>DB: read and update practice data
    Practice-->>Browser: card and options
    Browser->>Practice: submit correctness
    Practice->>Rules: record attempt
    Rules->>DB: write attempt and progress
```

## Backup and restore

[`AdminRouter`](../src/scripts/js/modules/routes/adminRouter.mjs#L254) authorizes backup endpoints using
an admin session or a service account with the app backup right; identity export/import also has its own right
or platform-admin check. `BackupService` uses `TableBackup` for app tables and `MediaArchiveService` for
the media ZIP. On restore it imports identity first when present, then resolves media, remaps user IDs and
imports app tables in a separate database transaction. If app import fails after identity succeeds, identity
remains applied; the code reports that partial outcome. Missing media can be skipped or references cleared
with warnings. [`BackupClient`](../src/scripts/js/modules/tools/backupClient.mjs#L23) is an optional HTTP
client, not a component of the server request path.

```mermaid
sequenceDiagram
    actor Operator
    participant Router as AdminRouter
    participant Identity as Identity gateway
    participant Backup as BackupService
    participant Media as MediaArchiveService
    participant DB as FlashCardsDatabase
    Operator->>Router: restore JSON and optional media ZIP
    Router->>Identity: authorize admin or backup token
    Router->>Backup: importBackup
    opt identity included
        Backup->>Identity: import identity
        Identity-->>Backup: user ID mapping
    end
    Backup->>Media: parse archive when supplied
    Backup->>DB: transaction for remapped app tables
    DB-->>Backup: result or rollback
    Backup-->>Router: results or partial-failure error
    Router-->>Operator: response
```

## IAM deletion notices

[`UserEventConsumer`](../src/scripts/js/modules/auth/userEventConsumer.mjs#L14) runs after writable startup,
every ten minutes and after a successful local admin deletion. Concurrent pulls share one in-flight drain.
For a `user.deleted` event, `UserDataService.deleteUserData()` runs the app deletion steps in a transaction;
the consumer acknowledges after processing a batch. Failures are logged and unacknowledged notices are retried.
An independent admin-run orphan check has limits to guard against bulk deletion.

```mermaid
sequenceDiagram
    participant Events as UserEventConsumer
    participant Identity as Identity gateway
    participant IAM
    participant Data as UserDataService
    participant DB as FlashCardsDatabase
    Events->>Identity: pullEvents
    Identity->>IAM: read notices
    IAM-->>Events: event batch
    loop each user.deleted
        Events->>Data: deleteUserData
        Data->>DB: delete app rows in transaction
    end
    Events->>Identity: acknowledge last event
    Identity->>IAM: acknowledge batch
```
