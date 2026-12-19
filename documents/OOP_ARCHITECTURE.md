# FlashCards object-oriented architecture

Reviewed 2026-12-07: `main` at `8795cb944016ee55c735f6d492c8c9df043578a9`, manifest version `1.0.0`.
No local Git tag exactly identifies HEAD. This documents the **current uncommitted worktree**, not a release or
evidence of a deployment. The existing migration changes to `package.json`, `package-lock.json`, `server.js`,
`server.mjs`, the three new database modules, their gate test and `WORKING_COPY_DATABASE.md` were present before
this documentation work and are preserved.

| Document                                           | Purpose                                                 |
| -------------------------------------------------- | ------------------------------------------------------- |
| [Quick reference](./flashcards-quick-reference.md) | Runtime composition and operational boundaries          |
| [Object chart](./flashcards-object-chart.md)       | Local classes, roles, bases and visibility              |
| [Object tree](./flashcards-object-tree.md)         | Class state, own members and collaborators              |
| [Interactions](./flashcards-interactions.md)       | Startup, identity, cards, practice, backup and deletion |
| [Visual diagrams](./VISUAL_DIAGRAMS.md)            | Editable and printable overview                         |

Scope: `server.js`, non-test JavaScript modules under `src/scripts/js/modules`, and the two local JavaScript
files under `public/js`: 30 local class declarations. Entry points, named factories, singleton exports and
browser scripts are described where they compose those classes. Tests, SQL, shell scripts, EJS inline scripts,
installed dependencies, generated artifacts and code in other projects are not counted as local classes;
the inline scripts and SQL are still architectural dependencies. The application manifest has no
`exports` map or `bin`; individual source exports are not package subpath declarations.

## Composition

`server.js` asks the uncommitted `DatabaseFactory` for the regular database and constructs `Server`.
`Server` configures Express, PostgreSQL-backed sessions, EJS pages, routers, identity and the IAM deletion
consumer. Routers use shared service instances; services use the `FlashCardsDatabase` singleton and named SQL.
Identity is an HTTP gateway to IAM, optionally using the framework's sealed queue transport. The two local
browser classes coexist with substantial inline scripts in EJS and IAM-provided UI.

The manifest pins `iam-service` `v0.35.2`, `platform-master-data` `v0.22.0`, and `platform-framework` `v0.38.1`;
the embedded PostgreSQL package was added in the uncommitted prototype. A dependency pin or source review
does not establish which code is deployed. This repository has no `documents/ARCHITECTURE_DECISIONS.md` at
this snapshot, so fallback authorization is not established by that file.

## Important boundaries

- **Working copy is disabled, not a data move.** When `RENDER` is truthy, `NODE_ENV` is exactly `production`,
  and `MASTER_DATA_REPLICA_TOKEN` is present, `DatabaseFactory.createDatabase()` throws before `Server` starts.
  The `Server` constructor separately rejects a supplied working copy. Prototype methods and proposed
  snapshot/sync paths are unreachable through these normal gates; they use incompatible APIs, do not wire all
  application data access and do not enforce safe read-only operation. The warning in
  [WORKING_COPY_DATABASE.md](./WORKING_COPY_DATABASE.md) supersedes its older implementation claims.
  See the [migration handoff](../../platform-framework/documents/APP_DATA_MOVE_HANDOFF.md); this review neither
  resumes the migration nor verifies live production state.
- The regular path uses direct PostgreSQL and a `flashcards.session` session store. `Server` injects the chosen
  database into its own lifecycle, but several imported singleton services and routers directly use
  `flashCardsDb`; this matters when considering any future database substitution. Read-only startup skips schema
  creation and starts no deletion consumer; the target guard protects dev/preview unless deliberately overridden.
- IAM can be direct or sealed through the queue when both sealed settings are present. The gateway holds tokens
  in server-side sessions and refreshes once after an IAM 401. Definitive refresh refusal signs out; slow or
  unavailable IAM retains the session and returns a retryable error. The process-local caches expire after 30
  seconds; their use does not prove a cluster-wide invalidation mechanism.
- App and identity backup are separate operations. Identity import precedes the app's local transaction: if the
  second step fails, the identity step may already have committed, and a restore token may have been revoked.
  A retry is not equivalent to a cross-service atomic transaction. Media is a separate ZIP and missing media can
  be skipped with warnings. The route logs the import after it returns, so a logging failure can also occur after
  app data has committed. Do not copy backup contents or secrets into documentation.
- Card creation estimates storage with JavaScript string lengths before inserting media, card and options through
  separate queries; it is not shown as a transactional quota reservation. Practice and quiz submissions accept
  client-supplied correctness; quiz scoring counts the submitted answer flags. Shared `appSiteData` is mutated
  per request and can mix concurrent page metadata. These are source observations, not a security or concurrency
  audit.
- Existing code includes public mutable fields, JavaScript-generated SQL clauses, module-level functions and EJS
  inline scripts. These are not assertions of compliance with the binding OOP and SQL standards; see
  [coding standards](./CODING_STANDARDS.md). The older [architecture document](./ARCHITECTURE.md) describes
  in-process identity and an IAM session pool; current source uses remote identity and the FlashCards session
  table. Treat historical descriptions as historical rather than current implementation.

## Validation and limitations

Checked 30 classes, 337 declared members and assigned state against an Acorn inventory, plus package
exports and 138 local links. Parsed and rendered six Mermaid diagrams, visually inspected the one-page PDF
generated from the SVG, and passed Prettier on the changed Markdown files. Checked prototype package exports
without starting the prototype. These are documentation checks only; they do not prove runtime behavior, quota
atomicity, recovery, migration safety, privacy or deployment. No production service, database, restore or
migration was run.
