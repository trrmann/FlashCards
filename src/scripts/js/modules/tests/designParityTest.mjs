import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SchemaDesign } from 'platform-master-data/schema';
import { FlashCardsTables } from '../db/flashCardsTables.mjs';

/**
 * The columns of the CREATE TABLE in a SQL file: name and whether NOT NULL (primary keys count as NOT NULL).
 * @param {string} sql
 */
function sqlColumns(sql) {
  const start = sql.indexOf('(', sql.indexOf('CREATE TABLE')) + 1;
  return sql
    .slice(start, sql.indexOf('\n);'))
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^[a-z_]+\s+[A-Z]/.test(line))
    .map((line) => ({ name: line.split(/\s+/)[0], notNull: /NOT NULL|PRIMARY KEY/.test(line) }));
}

const models = FlashCardsTables.MODELS.map(([, Model]) => Model);

for (const Model of models) {
  test(`${Model.tableName}: design columns equal the SQL file's`, () => {
    const name = Model.name.replace(/Model$/, '');
    const sql = readFileSync(
      new URL(`../../../sql/${Model.tableName}/create${name}.sql`, import.meta.url),
      'utf8'
    );
    assert.equal(Model.DESIGN.name, Model.tableName);
    assert.deepEqual(
      Model.DESIGN.columns.map((c) => ({ name: c.name, notNull: !c.nullable })),
      sqlColumns(sql)
    );
  });
}

test('the schema design survives a JSON round trip', () => {
  const schema = new SchemaDesign({
    name: 'flashcards',
    tables: models.map((Model) => Model.DESIGN),
  });
  assert.deepEqual(SchemaDesign.fromJSON(schema.toJSON()).toJSON(), schema.toJSON());
});
