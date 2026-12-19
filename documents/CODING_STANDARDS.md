# Coding Standards

> **Global coding rules are binding (owner, 2026-11-18).** Follow the
> [global Coding rules](https://github.com/trrmann/ai-skills/blob/main/standards/PLATFORM_PROJECT_STANDARDS.md#coding-rules), including **Object-oriented design and domain objects**: every entity is fully
> object-oriented with complete encapsulation, and all business rules live in the domain objects. This file adds
> only project-specific detail; where it differs from the global rules, the global rules win.

> **Shared baseline:** [Platform and Wurm Project Standards](https://github.com/trrmann/ai-skills/blob/main/standards/PLATFORM_PROJECT_STANDARDS.md).
> This file is a project-specific supplement. The shared standard is authoritative
> for common coding, layout, environment, and port rules.

These are the binding standards for all changes to FlashCards, whether made by people or by AI
assistants. **Section 0 contains the owner-mandated core standards. They override anything else in
this document or in existing code.** Where the code currently breaks a standard, the violation is
listed at the end so it gets fixed rather than copied. Shared code-quality requirements are in the
[global Code Quality Standard](https://github.com/trrmann/ai-skills/blob/main/standards/CODE_QUALITY.md).

A change is not done until it meets every **must** below. More standards will be added. Append new
owner-mandated rules to section 0.

## 0. Core standards (owner-mandated)

### 0.1 No inline SQL: all SQL comes from SQL scripts in `src/scripts/sql/`

- Every SQL statement **must** live in its **own** `.sql` file, in the folder of the table it belongs to:
  `src/scripts/sql/<table>/<verb><Table>.sql` (`users/createUsers.sql`, `users/findUsersById.sql`). The table's
  model class loads it through platform-master-data's `TableModel` (owner decision, 2026-11-11: the CSE340 data-model method;
  design and adoption guide in platform-master-data `documents/TABLE_MODELS.md`). SQL that belongs to no table (transactions,
  locks, introspection) lives the same way in `src/scripts/sql/<area>/`. The exception is a table's three
  lifecycle scripts, `create<Table>.sql`, `upgrade<Table>.sql` and `defaultLoad<Table>.sql`, which may hold several
  statements (a table and its indexes), run in order. Statements that are the same for every table (count, has
  data, truncate, drop) are written once in `TableModel` and not repeated per table.
- **Migrating:** `-- Query: name` sections in `*-queries.sql` files (`loadNamedSqlStatements`) and single schema
  files (`initializeSchemaFromFile`) are the old layout. Existing ones move table by table (each repository's
  `MIGRATION.md`); new SQL never goes into them.
- JavaScript **must not** contain SQL text: no keywords, clauses, operators, conditions, column
  assignments, or transaction commands (`'BEGIN'`, `` `AND class = $2` ``, `` `${col} = EXCLUDED.${col}` ``
  are all violations). JS refers to queries by name and passes **values** as bound parameters.
- Optional filters are written **in the SQL** with nullable parameters, not assembled in JS:

  ```sql
  AND ($2::text IS NULL OR f.class ILIKE $2)
  AND p.current_box = ANY($3::int[])
  ```

  JS may compute the parameter values (e.g. turn `Bio*` into `Bio%`, or build the list of due boxes).

- Partial updates use fixed statements, for example `SET col = COALESCE($n, col)`, or separate named queries.
- Transactions use named queries (for example `begin_transaction` / `commit_transaction` /
  `rollback_transaction` in platform-master-data's shared `transaction-queries.sql`).
- **Only exception:** generic table-level operations where an identifier cannot be a bound parameter
  (backup/restore across all tables, introspection). The `.sql` file must hold the complete
  statement and all of its syntax. JS may fill `{{table}}`, `{{columns}}`, and `{{placeholders}}`
  slots only with identifiers validated against the database catalog or a static whitelist, and
  with `$n` placeholder lists. JS still never produces keywords or operators.

### 0.2 No inline styles: all styles come from the CSS files in `public/css/`

- Every style **must** live in a `.css` file under `public/css/`: shared rules in the tier files and
  `app.css`, page rules in `public/css/pages/<page>.css`.
- Forbidden: `style="…"` attributes (in EJS **and** in HTML built by JS template strings), `<style>`
  blocks, `element.style.*`, `style.cssText`, `setAttribute('style', …)`, and CSS-in-JS.
- JS changes appearance **only** by adding, removing, or toggling classes defined in the CSS files.
  Dynamic values use stepped utility classes (e.g. `.progress-w0` … `.progress-w100`).

### 0.3 JavaScript is fully object-oriented

- **All** JavaScript, server and client, is organized into classes. There are no standalone or
  module-level functions, and no module-level mutable state.
- Reusable logic is a **method** (a `static` method when it needs no instance state). Named helper
  closures defined inside methods (`const shuffle = (…) => …`) are not allowed; make them methods.
  Anonymous callbacks passed directly as arguments (`array.map(…)`, `addEventListener(…, …)`,
  `router.get(…, …)`) are fine.
- Shared behavior comes from inheritance or composition (e.g. `BaseRouter`, `PostgresDatabase`, or
  a shared utility class), never from copy-pasted helpers.
- Configuration and constants are `static` fields. Per-object state is instance fields.
  Dependencies are constructor parameters.
- Entry points (`server.js`, `tests/preview-tests.mjs`) only import, instantiate, and invoke. They contain no logic.
- **Client side:** page and partial behavior lives in classes in `public/js/` (one class per page or
  component, e.g. `public/js/pages/entries-page.js`). Views include them with
  `<script src="…">` and must not contain inline `<script>` logic. Server-rendered values reach the
  class through `data-*` attributes on the page.
- Config files consumed by tools (`eslint.config.js`) are exempt.

### 0.4 Responsive design: mobile first, five tiers

Styles are written **mobile first**: base rules target phones, and each larger tier adds or
overrides with `min-width` queries only. `max-width` queries are not allowed.

| Tier         | Applies from        | File                                     | Notes                                                                                                   |
| ------------ | ------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Mobile       | 0 px (base)         | `mobile.css` (+ `core.css`, `forms.css`) | No media query. Single column, touch targets ≥ 44 px                                                    |
| Tablet       | `min-width: 768px`  | `tablet.css`                             |                                                                                                         |
| Laptop       | `min-width: 1024px` | `laptop.css`                             |                                                                                                         |
| Desktop      | `min-width: 1280px` | `desktop.css`                            |                                                                                                         |
| Large screen | `min-width: 1920px` | `large-screen.css`                       | Big-screen TVs. Legible from a distance, visible `:focus-visible` states for remote/keyboard navigation |

- Use exactly these breakpoint values, nothing in between.
- The cascade order is mobile → tablet → laptop → desktop → large screen, so larger tiers win.
  `styles.css` is the entry point and contains only the `@import` chain.
- Page and component files (`pages/*.css`, `app.css`) follow the same rule: base rules for mobile,
  then `@media (min-width: …)` blocks in ascending order using the tier values above.
- Every UI change must be checked at all five tiers (for example at 375, 768, 1024, 1280, and 1920 px wide).

### 0.5 Environments and the deploy pipeline

The authoritative dev, preview, preview-remote, production, and test-target rules
are in the [shared environment contract](https://github.com/trrmann/ai-skills/blob/main/standards/PLATFORM_PROJECT_STANDARDS.md#environment-contract).
FlashCards-specific current behavior and known isolation gaps are documented in
[ENVIRONMENTS.md](./ENVIRONMENTS.md) and [LOCAL_DATABASE.md](./LOCAL_DATABASE.md).

### 0.6 Preview testing: every page, every API

Apply the shared checks in the [global Code Quality Standard](https://github.com/trrmann/ai-skills/blob/main/standards/CODE_QUALITY.md)
to this browser-rendered application and its API. In preview, cover every rendered
page at all five responsive tiers and in signed-out and applicable signed-in states
(normal user and admin).

**API tests:** every API endpoint is tested for every factor that can be tested: success
responses and shapes, validation errors (`400`), authentication (`401`), authorization and ownership
(`403`/`404`), quota (`413`), and side effects (data actually created, changed, or removed).
These tests also cover anything the browser tools don't, such as page behavior, multi-step flows like
practice → answer → box change, export/import round trips, and backup/restore.

- Test code follows 0.3. It's built from classes, e.g. a suite runner, an HTTP/API client that holds the
  session, and one test class per area. Test code lives in `src/scripts/js/modules/tests/`.
- Tests that write run only on local databases (0.5). Tests that run against production (`preview --remote`) are
  read-only and signed-out, and must never need to write.

### 0.7 Data safety: the database is reset every month

The Render database is on the **free plan, and its data is deleted every month**. Losing a
database must never mean losing data. Every change must keep these guarantees:

1. **Complete export.** One export, the admin backup (data JSON + media ZIP), contains **all** data
   needed to rebuild the application: identities, roles, cards, media, options, shares, removals,
   progress, history, quizzes, and logs. The only exclusions are transient tables (`session`).
   Every new table or column must be added to backup and restore in the same change.
2. **Full recovery onto an empty database.** On a freshly created database: the server bootstraps the
   schema automatically → an admin is created → the backup import rebuilds everything, with ids,
   relationships, media, and sequences intact and nothing missing. The import must be repeatable
   (running it again changes nothing) and must report anything it skipped.
3. **Proven, not assumed.** An automated export → reset → import → compare round trip (row counts and
   content per table) is part of the preview tests (0.6).
4. **Backups happen before the reset.** The app warns ahead of the expiry date (`DB_PG_EXPIRE`), and
   taking a fresh full backup is part of the monthly routine and the shared release contract.
   Backups are stored outside the repository, since they contain user data and password hashes.
5. **Backup format is versioned.** Restore accepts earlier format versions **only until the backups kept in those
   formats are converted** (imported into a local database and exported again); then the old-format code is
   removed (owner decision, 2026-11-11). Each repository's `MIGRATION.md` lists the old formats still accepted and
   the plan to drop them.

### 0.8 IAM is separate from every app and serves many apps

- Identity and access (users, applications, organizations, groups, roles, rights, sessions) is one
  domain, **separated from application data in the database** (its own PostgreSQL schema, `iam`). Each app
  (FlashCards first) has its own schema. Design: [IAM_MULTI_APP_DESIGN.md](./IAM_MULTI_APP_DESIGN.md).
- The IAM must support **multiple applications**, plus **organizations** and **groups**. Roles and rights
  are scoped to an application. Groups and organizations can carry roles.
- **No cross-domain SQL:** app SQL never queries IAM tables, and IAM code never queries app tables.
  Apps get identity data through the IAM service class. The only allowed link is a foreign key from
  app tables to `iam.users(user_id)` (`ON DELETE CASCADE`).
- Each adapter only touches its own schema (`IdentityManagementDatabase` → `iam`, `FlashCardsDatabase` → `flashcards`).

## 1. Workflow

1. **Verify before changing.** Reproduce a bug (or read the code path end to end) before fixing it.
   Behavior on production comes first. Large changes wait until current production functionality
   has been verified (see the gate at the top of [Issues.md](./Issues.md)).
2. **Keep the change focused.** Fix what was asked. Record unrelated problems you find in
   `Issues.md → open` instead of fixing them on the side. The exception is a defect that blocks
   the requested work.
3. **Test what you changed** and report how it was tested (a command, a simulation, or browser steps).
   Never claim something works without having run it.
4. **Release and quality gates:** follow the [shared release contract](https://github.com/trrmann/ai-skills/blob/main/standards/PLATFORM_PROJECT_STANDARDS.md#release-contract-for-non-course-projects),
   including this project's full 0.6 preview suite. Until published, use the
   [local shared contract](/usr/local/share/ai-skills/standards/PLATFORM_PROJECT_STANDARDS.md#release-contract-for-non-course-projects).
5. **Documentation in the same change.** Any change to a route, table or column, env var, script, or
   user-visible behavior updates the matching current-reference doc (see [README.md](./README.md)).
   Log resolved issues in `Issues.md` with a short **Resolved:** note that says how it was verified.
6. **Commit messages:** follow the shared release contract. Commit messages
   have an imperative summary line (≤ 72 chars), a blank line, then a body that explains _why_ and
   _how it was verified_.
7. **New code complies fully with section 0.** When you change a function that has a listed
   violation, fix that violation in the same change.

## 2. Repository layout

- **Documentation lives only in `documents/`.** The root `README.md` is the only doc file allowed
  in the project root.
- Server code lives in `src/scripts/js/modules/` (`db/`, `auth/` services, `routes/`, `tests/`), SQL in
  `src/scripts/sql/`, shell scripts in `src/scripts/sh/`, views in `src/views/`, styles in `public/css/`, and client JS in `public/js/`.
- **Shell scripts live only in `src/scripts/sh/`** (no scripts in the project root). That folder is on
  the VS Code terminal `PATH` (`.vscode/settings.json` and `FlashCards.code-workspace`), so each
  script must run correctly from **any** working directory: resolve the project root from the
  script's own location (`readlink -f "${BASH_SOURCE[0]}"`, then `../../..`) and `cd` there. Scripts
  are executable (`chmod +x`), start with `#!/bin/bash`, and use a `.sh` extension. See
  [DEPLOY_ACCESSIBILITY.md](./DEPLOY_ACCESSIBILITY.md).
- File names are camelCase `.mjs` for server modules (`entriesService.mjs`, `quizRouter.mjs`), and
  kebab-case for SQL, CSS, and client JS (`practice-queries.sql`, `navigation-tracker.js`).

## 3. JavaScript conventions

- ES modules on the server (`import`/`export`), `const`/`let` (never `var`), and `===`. Shared
  formatting and lint rules are defined by the [global Code Quality Standard](https://github.com/trrmann/ai-skills/blob/main/standards/CODE_QUALITY.md).
- **Server module pattern.** Each module defines one class and exports it in three ways:

  ```js
  class EntriesService { … }
  export const entriesService = new EntriesService();
  export { EntriesService };
  export default entriesService;
  ```

  Dependencies (database adapters) are constructor parameters with the shared instance as the
  default, so they can be swapped in tests.

- **JSDoc** (`/** … */`) on every class and public method. It says what the method does, plus any
  non-obvious _why_ (constraints, ordering, compatibility).
- Unused parameters are prefixed `_` (`_userId`).
- `console.log`/`console.error` are allowed for server logging. Never log secrets, passwords, or session contents.

## 4. Layering

| Layer                                               | Responsibility                                                              | Must not                           |
| --------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------- |
| Routers (`routes/*Router.mjs`, extend `BaseRouter`) | Parse input, authenticate/authorize, call services, shape the HTTP response | Run queries or hold business rules |
| Services (`auth/*Service.mjs`)                      | Business rules, ownership checks, multi-step operations                     | Read `req`/`res`                   |
| DB adapters (`db/`)                                 | Connection, pool, schema bootstrap, SQL loading                             | Contain app business logic         |

- New routers extend `BaseRouter` and implement `registerRoutes()`. Protected routes use
  `this.requireAuth` / `this.requireAdmin`, or the equivalent `req.session.userId` check that returns `401`.
- Register specific paths **before** parameter paths (`/shared-by-me` before `/:flashcardId`).
- Ownership is enforced in the service (`created_by = userId`), never trusted from the client.

## 5. SQL and the database

- See **0.1**: all SQL lives in per-table folders under `src/scripts/sql/`, one statement per file, loaded by
  the table's model (a `TableModel` subclass that declares `static tableName` and `static requires`).
- **Always bind values as parameters** (`$1`, `$2`). User input never reaches a `{{slot}}`.
- **Schema:** each table's `create<Table>.sql` describes the table **as it is now**. The service's
  `TableRegistry` lists every model in foreign-key order and provisions them at start-up: it creates missing tables,
  runs each table's `upgrade<Table>.sql`, and seeds empty tables from `defaultLoad<Table>.sql`. An upgrade
  (idempotent: `IF NOT EXISTS`, guarded `DO $name$ … $name$` blocks) changes a live database to the new shape and is
  **temporary**: it is listed in `MIGRATION.md` and deleted once every database it must reach has run it.
- Identity tables belong to `IdentityManagementDatabase`, and app tables to `FlashCardsDatabase`.
  New tables that reference users must be considered for backup/import (`BackupService` table lists,
  user-id remapping columns).
- Multi-statement writes that must succeed or fail together use a transaction, through the named
  transaction queries (0.1).

## 6. HTTP API

- JSON responses use `{ status: 'success' | 'error', message, …data }`. Validation details go in
  `errors: string[]`.
- Status codes: `400` invalid input, `401` not logged in, `403` not allowed, `404` not found,
  `413` quota exceeded, `500` unexpected. Catch errors per route, log them server-side, and return a
  generic message.
- Validate every input on the server (`validationService` for users), even when the UI validates too.
- Field names: request bodies use camelCase (`flashcardIds`, `isPrivate`). Response rows keep the
  database's snake_case columns.

## 7. Views and client behavior

- Pages are EJS in `src/views/`. Each includes `partials/header` with `{ activePage: '<page>' }`, which
  loads `css/pages/<page>.css`. Styling follows **0.2** and **0.4**; scripts follow **0.3**.
- Escape all user content inserted into HTML (`escapeHtml` / `<%= %>`, never `<%- %>` for user data).
- Client code calls the JSON APIs with `fetch`, checks `data.status`, and shows errors to the user.

## 8. Security and data

- **Never commit secrets or real data.** That covers `.env`, copies of it, credentials, hostnames,
  backups with user data, and passwords written into docs. Docs use placeholders (`<db-host>`, `<password>`).
- Passwords are hashed with bcrypt in `validationService`. Never store, return, or log a hash.
- New per-user content must respect the storage quota and the visibility rules
  (owned / accepted share / public-not-removed).

## 9. Testing

- The required test coverage is defined in **0.6** and runs in the preview stage.
- Until that suite is complete, also verify each change with a targeted script (for example a
  simulation in a scratch directory with fake database adapters injected through constructors),
  API calls, or the browser, and write down what was verified.
- `npm test` is a placeholder today. It should become the entry point for the 0.6 API tests.

## Known violations (audit of 2026-11-03; fix when touching these areas; don't copy)

### 0.1 Inline SQL in JavaScript

| File                                   | Lines                     | What                                                                |
| -------------------------------------- | ------------------------- | ------------------------------------------------------------------- |
| `auth/practiceService.mjs`             | 142–147                   | Due-box condition built in JS (`p.current_box = 1 OR …`)            |
| `auth/practiceService.mjs`             | 157–171, 809–823, 970–984 | Class/lesson/category `ILIKE` fragments (due cards, stats, summary) |
| `auth/practiceService.mjs`             | 1229                      | `AND lesson = $2` difficulty batch filter                           |
| `auth/entriesService.mjs`              | 279–293                   | Filter `ILIKE` fragments                                            |
| `auth/entriesService.mjs`              | 362                       | Partial update builds `col = $n`                                    |
| iam-service `auth/userAuthService.mjs` | 79                        | Partial profile update builds `col = $n`                            |
| `routes/quizRouter.mjs`                | 143–153                   | Filter fragments, and the router runs queries itself                |

### 0.2 Inline styles

None. The audit found 0 `style=` attributes, `<style>` blocks, or `.style` uses in `src/views` and `public/js`.

### 0.3 Non-OOP JavaScript

- **Inline procedural page scripts** in views (to move into classes in `public/js/`):
  `entries.ejs` (≈50 functions), `profile.ejs` (14), `practice.ejs` (12), `quiz.ejs` (12),
  `home.ejs` (3), `partials/filter-panel.ejs` (4), `partials/header.ejs` (1), `partials/mission.ejs` (1),
  plus inline scripts in `login.ejs` and `logout.ejs`. Only `public/js/navigation-tracker.js` is already a class.
- **Helper closures inside methods** (to become methods):
  - `auth/practiceService.mjs:227` `shuffleOptions`, `:1015` `toStats`, `:1028` `addInto`, `:1036` `finish`
  - `routes/quizRouter.mjs:42` and `:72`: duplicate `shuffle` (should be one shared method)
  - `routes/entriesRouter.mjs:282` `blockFrom`
- `routes/entriesRouter.mjs:134` assigns `this.collectExportSet` inside `registerRoutes()` instead of declaring a method.
- `appSiteData` is a shared mutable singleton across concurrent requests.

### 0.4 Responsive design

- `laptop.css` and `styles.css` turn every `<main>` into a 2- and 3-column grid (meant for the home page), which
  squeezes other pages' content into one cell from 1024px up. New pages opt out (`main.<page> { display: block; }`,
  as `/organizations` does); the shared rule should move to a home-page class.
- `public/css/app.css` and `public/css/pages/practice.css` use `max-width: 768px` (desktop-first). Convert them to mobile-first `min-width`.
- The large-screen tier (`min-width: 1920px`) is inside `styles.css`. Move it to `large-screen.css`
  and leave `styles.css` as the import entry only.
- Page stylesheets (`pages/*.css`) have no tier rules yet. Each page needs review at all five tiers.

### 0.5 Deploy pipeline

- `deploy.sh -dev` runs lint and `npm test` (`run_checks`, for every stage). Dev must run no checks or tests.
- `deploy.sh -prod` commits **all** pending work with a fixed "Auto-format" message (`git add .`) and
  a hard-coded Copilot co-author line, instead of a release commit with a meaningful message.
- Production verification on Render is only a poll of `/`. The health check, every page, and
  read-only API checks are not run there.

### 0.6 Preview testing

- The suite tests only the 7 pages **signed out**. `/practice` is tested as its redirect to `/login`, and the
  signed-in states of `/`, `/entries`, `/quiz`, and `/profile` (user and admin) are never tested.
- **No API tests exist** (≈80 endpoints untested). `npm test` exits 1.
- No Firefox tests (`axe-core` is installed but unused).
- No W3C validation. HTML uses `html-validate` and CSS an in-browser check. The W3C Nu HTML
  Checker and W3C CSS Validator are not used.
- Test data isolation (dedicated test accounts, cleanup) doesn't exist yet. That has to be in place
  before any API tests are written, because the database is shared with production.

### 0.7 Data safety

- The monthly backup before a reset is a manual step (`backup.sh`); only production releases take one
  automatically. `DB_PG_EXPIRE` must be updated by hand for each new database.
- The round-trip test (`npm run test:roundtrip`, run by `deploy.sh -preview`) uses synthetic data on the local
  scratch database. It doesn't cover the legacy tables that nothing writes (`rights`, `role_rights`, `lessons`, `leitner_boxes`).

### 0.8 IAM separation

- Phase 1 (separate `iam`/`flashcards` schemas, no cross-domain SQL, cascade deletes) is done on the
  `review-and-data-safety` branch (not yet in production).
- Phase 2 (applications, app-scoped roles, organizations, groups, `/api/iam`, the `/organizations` page) is done on
  the same branch.
- Phase 3a built the separate IAM service (tokens, `/v1`), but FlashCards still uses the IAM in-process until
  step 3c switches it to the service.

### Status check of the 2026-11-03 audit (2026-12-14, task-224 step 1; read-only, by search of the current code)

| Item                    | State today                                                                                                                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1 inline SQL          | Partly done: queries moved to `src/scripts/sql/pg/*.sql`. Still open: `ILIKE` filter fragments built in JS in `practiceService.mjs` (about 9) and `entriesService.mjs` (3, lines 314-328); partial update builds `col = $n` (`entriesService.mjs:397`). |
| 0.2 inline styles       | Done (none).                                                                                                                                                                                                                                            |
| 0.3 inline page scripts | Open: 11 inline `<script>` blocks remain in `src/views` (entries, profile, practice, quiz, home, login, logout, and the header, mission and filter-panel partials).                                                                                     |
| 0.3 closures            | Open: `shuffleOptions` closure in `practiceService.mjs:233`; two `shuffle` closures in `quizRouter.mjs:42` and `:72`.                                                                                                                                   |
| 0.4 responsive          | Open: `max-width: 768px` still in `app.css:232` and `pages/practice.css:378`; `min-width: 1920px` still in `styles.css:6`; no `large-screen.css`.                                                                                                       |
| 0.5 deploy              | Open: `deploy.sh` still commits with `git add .` and a fixed "Auto-format" message with a Copilot co-author line (lines 514-529); `run_checks` still runs at line 677.                                                                                  |
| 0.6 tests               | Partly done: many focused test scripts exist in `package.json`; `npm test` is still the placeholder that exits 1; no W3C Nu or CSS validator seen.                                                                                                      |
| Other                   | `practiceService.mjs` still has 16 `console.log` calls.                                                                                                                                                                                                 |

Not checked in this pass: 0.7 data safety (see task-226), 0.8 IAM separation (later phases moved on), the `entriesRouter` route-order and `500` message items.

### Other

- `systemRouter` and `quizRouter` import `flashCardsDb` directly rather than using `this.database`.
- Practice routes return `{ status: 'error', error }` instead of `message`.
- `entriesRouter` registers `GET /shared-by-me` after `GET /:flashcardId` (unreachable).
- Some routes return raw `error.message` to the client in `500` responses.
- `practiceService` has debug `console.log` calls on every request.

### Object-oriented design (global rules, 2026-11-18 review)

- No domain layer: business rules live in the services (for example the entries and quiz services). Add domain entities (card, quiz, progress) that hold the rules, used by models, services, controllers and pages.

### Standards audit 2026-12-14 (task-270 step 16)

`standards_audit.py` reports 0 on every count: module functions and constants (identity factory is the class `IdentityGatewayFactory`; the tests are classes), named closures (now static or private methods), JSDoc on every class and method, `IdentityError` with private fields, and the SQL layout (`src/scripts/sql/<table>/`, no `pg/` level). Still open and not found by the audit: ILIKE fragments built in JavaScript, the 11 inline page scripts, desktop-first CSS, and the auto-format commit in `deploy.sh`.
