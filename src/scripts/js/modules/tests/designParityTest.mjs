import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const sqlRoot = new URL('../../../sql/', import.meta.url);
const catalog = JSON.parse(readFileSync(new URL('master-data-operations.json', sqlRoot), 'utf8'));

/** Tables whose rows are transient (web sessions); the design leaves them out. */
const TRANSIENT = new Set(['session']);

/** Column names of every CREATE TABLE in the per-table create*.sql files. */
function tablesOfSql() {
  const found = new Map();
  for (const folder of readdirSync(sqlRoot, { withFileTypes: true }).filter((d) =>
    d.isDirectory()
  )) {
    for (const file of readdirSync(new URL(`${folder.name}/`, sqlRoot)).filter((f) =>
      /^create.*\.sql$/.test(f)
    )) {
      const sql = readFileSync(new URL(`${folder.name}/${file}`, sqlRoot), 'utf8').replace(
        /--[^\n]*/g,
        ''
      );
      for (const match of sql.matchAll(
        /CREATE TABLE (?:IF NOT EXISTS )?(?:flashcards\.)?(\w+) \(/gi
      )) {
        let depth = 1;
        let index = match.index + match[0].length;
        const start = index;
        while (depth > 0) {
          depth += (sql[index] === '(') - (sql[index] === ')');
          index += 1;
        }
        const columns = [];
        let level = 0;
        let part = '';
        for (const character of `${sql.slice(start, index - 1)},`) {
          level += (character === '(') - (character === ')');
          if (character === ',' && level === 0) {
            const word = part.trim().split(/\s+/)[0];
            if (!/^(PRIMARY|UNIQUE|FOREIGN|CONSTRAINT|CHECK)/i.test(word)) {
              columns.push(word);
            }
            part = '';
          } else {
            part += character;
          }
        }
        found.set(match[1], columns);
      }
    }
  }
  return found;
}

test('the catalog design lists exactly the tables and columns the create files make', () => {
  const expected = tablesOfSql();
  for (const name of TRANSIENT) {
    expected.delete(name);
  }
  const design = new Map(catalog.design.tables.map((t) => [t.name, t.columns.map((c) => c.name)]));
  assert.deepEqual([...design.keys()].sort(), [...expected.keys()].sort());
  for (const [name, columns] of expected) {
    assert.deepEqual(design.get(name), columns, name);
  }
});

test('the catalog design names the project schema', () => {
  assert.equal(catalog.design.name, catalog.schema);
  assert.equal(catalog.project, 'flashcards');
});
