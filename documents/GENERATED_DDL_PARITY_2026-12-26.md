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

Result with platform-master-data v0.44.0 (the pin is unchanged; the test does not need a newer one): 52 of 52 checks
pass. Constraints and indexes are equal for all 17 tables. Six tables differ in `columns`, pinned in `KNOWN_GAPS`
(a gap that closes fails the test until its entry is removed):

| Table                                                                                   | Difference                                                                                           | Way to close                                                                                                                      |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| flashcard_leitner_progress, practice_history, session_card_attempts, difficulty_history | `id` is `SERIAL` (nextval default); the design's `identity` generates `GENERATED ALWAYS AS IDENTITY` | design `default: { sequence }`; generator support is in master data v0.104.0 (not in v0.44.0), so a bump plus four design changes |
| flashcards                                                                              | `difficulty_score` default `3.00` in the file, `3` generated (same value, different spelling)        | decimal-aware literal in the generator, or a raw default in the design                                                            |
| session                                                                                 | `sid` unbounded `VARCHAR` and `sess` `JSON` in the file; generated as `text` and `jsonb`             | `LogicalType` has no unbounded varchar or plain json: needs a type option in master data                                          |

Next: bump master data to v0.104.0 (with the framework version it needs) and close the four sequence gaps by design
change; ask master data for the numeric-literal and plain-json/varchar options.
