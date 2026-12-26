# Generated DDL parity for FlashCards tables (2026-12-26)

`npm run test:generated-ddl-parity` (task-615 step 7) builds every FlashCards table twice in scratch schemas of the
local test database: once with the model's hand-written create statement (schema `flashcards`, because those files
name their schema; the test resets it as every FlashCards local test does), once with
`PostgresDdl.createTable(Model.DESIGN)` (schema `fcpar_generated`). It reads columns, constraints and indexes back from
the PostgreSQL catalog and compares them table by table (an `ON UPDATE RESTRICT` that the generator writes and
PostgreSQL treats as the default `NO ACTION` is ignored). Nothing in the service changes. It follows the IAM test of the
same name (`GENERATED_DDL_PARITY_2026-12-26.md` in platform-iam).

Coverage: all 17 tables in `FlashCardsTables.MODELS` have a `DESIGN`; none is missing, so no design was added. The test
checks this too.

Result with platform-master-data v0.110.0 (pin bumped from v0.44.0; platform-framework from v0.60.0 to v0.65.0, the
version master data v0.110.0 needs): 52 of 52 checks pass. Constraints, indexes and columns are equal for all 17 tables,
and `KNOWN_GAPS` is empty. Every gap that v0.44.0 showed is closed:

| Table                                                                                   | Earlier difference                                              | How it closed                                                                                                     |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| flashcard_leitner_progress, practice_history, session_card_attempts, difficulty_history | `id` is `SERIAL` (nextval default); the design said `identity`  | design `default: { sequence: '<table>_id_seq' }` (generator support from master data v0.104.0)                    |
| flashcards                                                                              | `difficulty_score` default `3.00` in the file, `3` generated    | no design change: a decimal literal takes the column scale from master data v0.110.0 (`3.0` renders `3.00`)       |
| session                                                                                 | `sid` unbounded `VARCHAR`, `sess` `JSON`; generated text, jsonb | design `LogicalType.varchar()` for `sid` and `LogicalType.jsonPlain()` for `sess` (master data v0.104.0-v0.110.0) |

Nothing in the service changes: the hand-written create statements are still what the service runs. The dependency
bump grew `package-lock.json` by about 1,300 lines (5,446 to 6,762), installed with `npm install --ignore-scripts`.

Next: a later step can switch the service to generated DDL behind a flag, since the parity test now proves equality.
