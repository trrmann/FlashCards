import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ejs from 'ejs';

/** Every EJS view must compile: a syntax slip makes its page fail on the server (the login page did, task-474). */
const VIEWS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../views');

function* files(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* files(full);
    } else if (entry.name.endsWith('.ejs')) {
      yield full;
    }
  }
}

for (const file of files(VIEWS)) {
  test(`view compiles: ${path.relative(VIEWS, file)}`, () => {
    assert.doesNotThrow(() => ejs.compile(fs.readFileSync(file, 'utf8'), { filename: file }));
  });
}
