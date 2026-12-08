import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ejs from 'ejs';
import { appSiteData } from '../appSiteData.mjs';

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

/** A page script that asks for a missing element crashes silently (the password change showed nothing, task-488). */
const sources = [...files(VIEWS)].map((file) => fs.readFileSync(file, 'utf8'));
const scripts = path.resolve(VIEWS, '../../public/js');
const ids = new Set(
  [
    ...sources,
    ...fs
      .readdirSync(scripts, { recursive: true })
      .filter((name) => name.endsWith('.js'))
      .map((name) => fs.readFileSync(path.join(scripts, name), 'utf8')),
  ].flatMap((text) => [...text.matchAll(/\bid\s*=\s*["']([\w-]+)["']/g)].map((match) => match[1]))
);

for (const file of files(VIEWS)) {
  test(`view scripts find their elements: ${path.relative(VIEWS, file)}`, () => {
    const text = fs.readFileSync(file, 'utf8');
    const asked = [...text.matchAll(/getElementById\(\s*["']([\w-]+)["']/g)].map(
      (match) => match[1]
    );
    assert.deepEqual(
      asked.filter((id) => !ids.has(id)),
      []
    );
  });
}

test('the heading and footer name the owner with a possessive s', () => {
  const site = new appSiteData();
  site.setName('Pat Jones');
  assert.equal(site.getSiteTitle(), "Home - Pat Jones's personal Flash Card Service.");
});
