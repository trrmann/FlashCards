import { LocalDatabaseTest, PostgresDatabase } from 'platform-master-data';
import { PostgresDdl } from 'platform-master-data/schema';
import { FlashCardsDatabase } from '../db/flashCardsDatabase.mjs';
import { FlashCardsTables } from '../db/flashCardsTables.mjs';

/**
 * The scratch schema built from the hand-written create statements. Those files name their schema
 * (`flashcards.lessons`), so this side uses the real schema name; the test resets it, as every FlashCards local test does.
 */
class HandDatabase extends PostgresDatabase {
  static SCHEMA = FlashCardsDatabase.SCHEMA;
  static sqlRoot = FlashCardsDatabase.sqlRoot;
}

/** The scratch schema built from each model's DESIGN (what a generated-DDL flag would build). */
class GeneratedDatabase extends PostgresDatabase {
  static SCHEMA = 'fcpar_generated';
  static sqlRoot = FlashCardsDatabase.sqlRoot;
}

/**
 * task-615 step 7: for every FlashCards table with a DESIGN, the structure generated from the design equals the
 * structure the hand-written create statement builds (columns, constraints, indexes read back from the catalog).
 * Nothing in the service changes: both sides are built in scratch schemas of the local test database.
 */
export class GeneratedDdlParityTest extends LocalDatabaseTest {
  static COLUMNS = `
    SELECT a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type, a.attnotnull AS not_null,
           pg_get_expr(d.adbin, d.adrelid) AS default_expr
      FROM pg_attribute a
      JOIN pg_class c ON c.oid = a.attrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
     WHERE n.nspname = $1 AND c.relname = $2 AND a.attnum > 0 AND NOT a.attisdropped
     ORDER BY a.attnum`;
  static CONSTRAINTS = `
    SELECT con.contype AS kind, pg_get_constraintdef(con.oid) AS definition
      FROM pg_constraint con
      JOIN pg_class c ON c.oid = con.conrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = $1 AND c.relname = $2`;
  static INDEXES = `
    SELECT regexp_replace(indexdef, '^.*? USING ', 'USING ') AS definition
      FROM pg_indexes WHERE schemaname = $1 AND tablename = $2
       AND indexname NOT IN (SELECT conname FROM pg_constraint)`;

  /**
   * Differences that block generated DDL for a table (table name to the parts that still differ, each with the
   * reason). A gap that closes fails the test until its entry is removed, so the list only shrinks; a new difference
   * is pinned here with a reason.
   */
  static KNOWN_GAPS = Object.freeze({
    flashcards: {
      columns:
        'difficulty_score: the file defaults to 3.00, the generator writes the number literal 3 (the stored default prints as 3.00 vs 3); same value, a spelling difference. Close it with a decimal-aware literal in the generator or a raw default in the design.',
    },
    flashcard_leitner_progress: {
      columns:
        'id is SERIAL (nextval default on an owned sequence); the design says identity, which generates GENERATED ALWAYS AS IDENTITY. Close it with default { sequence } (generator support exists in platform-master-data v0.104.0, not in the pinned v0.44.0).',
    },
    practice_history: {
      columns: 'id: SERIAL against generated identity (as flashcard_leitner_progress).',
    },
    session_card_attempts: {
      columns: 'id: SERIAL against generated identity (as flashcard_leitner_progress).',
    },
    difficulty_history: {
      columns: 'id: SERIAL against generated identity (as flashcard_leitner_progress).',
    },
    session: {
      columns:
        'sid is VARCHAR (unbounded) and sess is JSON; the generator writes text and jsonb. LogicalType has no unbounded varchar and no plain json, so the design cannot say it; needs a generator/type option in platform-master-data.',
    },
  });

  constructor() {
    super([new HandDatabase(), new GeneratedDatabase()]);
    [this.hand, this.generated] = this.databases;
  }

  /** The models in foreign-key order (parents first) that have a DESIGN. */
  static ordered() {
    return FlashCardsTables.MODELS.map(([, Model]) => Model).filter(
      (Model) => Model.DESIGN !== null && Model.DESIGN !== undefined
    );
  }

  /** The models that have no DESIGN (none expected). */
  static undesigned() {
    return FlashCardsTables.MODELS.map(([, Model]) => Model).filter(
      (Model) => Model.DESIGN === null || Model.DESIGN === undefined
    );
  }

  async resetDatabase() {
    for (const database of this.databases) {
      const schema = PostgresDdl.quote(database.constructor.SCHEMA);
      await database.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      await database.query(`CREATE SCHEMA ${schema}`);
    }
  }

  async dropSchemas() {
    for (const database of this.databases) {
      await database.query(
        `DROP SCHEMA IF EXISTS ${PostgresDdl.quote(database.constructor.SCHEMA)} CASCADE`
      );
    }
  }

  /** What the catalog says a table is, sorted so creation order does not matter. */
  async shape(database, table) {
    const params = [database.constructor.SCHEMA, table];
    const own = (text) => String(text ?? '').replaceAll(`${database.constructor.SCHEMA}.`, '');
    const columns = (await database.query(GeneratedDdlParityTest.COLUMNS, params)).rows.map(
      (r) => `${r.name} ${r.type} notnull=${r.not_null} default=${own(r.default_expr)}`
    );
    const constraints = (await database.query(GeneratedDdlParityTest.CONSTRAINTS, params)).rows
      .map((r) => `${r.kind} ${own(r.definition).replace(' ON UPDATE RESTRICT', '')}`)
      .sort();
    const indexes = (await database.query(GeneratedDdlParityTest.INDEXES, params)).rows
      .map((r) => own(r.definition))
      .sort();
    return { columns, constraints, indexes };
  }

  async run() {
    this.assertLocalTarget();
    await this.resetDatabase();
    try {
      const models = GeneratedDdlParityTest.ordered();
      const total = FlashCardsTables.MODELS.length;
      this.check(
        'every FlashCards table model has a DESIGN',
        models.length === total,
        `${models.length} of ${total}; without: ${GeneratedDdlParityTest.undesigned()
          .map((Model) => Model.tableName)
          .join(', ')}`
      );
      for (const Model of models) {
        if (!(await new Model(this.hand).runScript(`create${Model.title}`))) {
          throw new Error(`${Model.name}: no hand-written create statement`);
        }
        for (const statement of PostgresDdl.createTable(Model.DESIGN)) {
          await this.generated.query(statement);
        }
      }
      for (const Model of models) {
        const table = Model.DESIGN.name;
        const hand = await this.shape(this.hand, table);
        const generated = await this.shape(this.generated, table);
        for (const part of ['columns', 'constraints', 'indexes']) {
          const same = JSON.stringify(hand[part]) === JSON.stringify(generated[part]);
          const known = Object.hasOwn(GeneratedDdlParityTest.KNOWN_GAPS[table] ?? {}, part);
          this.check(
            known
              ? `${table}: generated ${part} still differ (known gap)`
              : `${table}: generated ${part} equal the hand-written ones`,
            known ? !same : same,
            known
              ? 'the gap closed: remove it from KNOWN_GAPS'
              : `hand=${JSON.stringify(hand[part])} generated=${JSON.stringify(generated[part])}`
          );
        }
      }
    } finally {
      await this.dropSchemas();
    }
    return this.summary();
  }
}

export const generatedDdlParityTest = new GeneratedDdlParityTest();
export default generatedDdlParityTest;
