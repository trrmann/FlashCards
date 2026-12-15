import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ejs from 'ejs';
import { appSiteData } from '../appSiteData.mjs';

/** Every EJS view must compile and its page scripts must find their elements. */
class ViewsCompileTest {
  static VIEWS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../views');

  /**
   * The .ejs files under a folder.
   * @param {string} dir
   * @returns {Generator<string>}
   */
  static *files(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        yield* ViewsCompileTest.files(full);
      } else if (entry.name.endsWith('.ejs')) {
        yield full;
      }
    }
  }

  /**
   * Every element id declared in the views and the public scripts.
   * @returns {Set<string>}
   */
  static declaredIds() {
    const scripts = path.resolve(ViewsCompileTest.VIEWS, '../../public/js');
    const sources = [...ViewsCompileTest.files(ViewsCompileTest.VIEWS)].map((file) =>
      fs.readFileSync(file, 'utf8')
    );
    return new Set(
      [
        ...sources,
        ...fs
          .readdirSync(scripts, { recursive: true })
          .filter((name) => name.endsWith('.js'))
          .map((name) => fs.readFileSync(path.join(scripts, name), 'utf8')),
      ].flatMap((text) =>
        [...text.matchAll(/\bid\s*=\s*["']([\w-]+)["']/g)].map((match) => match[1])
      )
    );
  }

  /** Registers the tests (a syntax slip makes a page fail: the login page did, task-474; a script asking for a missing element crashes silently, task-488). */
  static run() {
    const ids = ViewsCompileTest.declaredIds();
    for (const file of ViewsCompileTest.files(ViewsCompileTest.VIEWS)) {
      const name = path.relative(ViewsCompileTest.VIEWS, file);
      test(`view compiles: ${name}`, () => {
        assert.doesNotThrow(() => ejs.compile(fs.readFileSync(file, 'utf8'), { filename: file }));
      });
      test(`view scripts find their elements: ${name}`, () => {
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
  }
}

ViewsCompileTest.run();
