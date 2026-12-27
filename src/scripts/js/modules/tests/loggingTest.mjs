import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FlashCardsLog } from '../flashCardsLog.mjs';

const modules = fileURLToPath(new URL('..', import.meta.url));

/** A console-like that keeps what it is given. */
class Lines {
  lines = [];
  log = (line) => this.lines.push(line);
  warn = this.log;
  error = this.log;
  debug = this.log;
}

test('without a queue the lines go to the console', async () => {
  const out = new Lines();
  FlashCardsLog.install({ env: {}, console: out });
  FlashCardsLog.error('Something failed:', 'why');
  await FlashCardsLog.stop();
  assert.match(out.lines.join('\n'), /Something failed: why/);
});

test('with a queue but no service token the lines still go to the console', async () => {
  const out = new Lines();
  const client = FlashCardsLog.install({
    env: { QUEUE_URL: 'http://127.0.0.1:1', IAM_URL: 'http://127.0.0.1:1' },
    console: out,
    fetch: () => assert.fail('nothing is sent without a token'),
  });
  FlashCardsLog.info('Still here');
  await client.flush();
  assert.match(out.lines.join('\n'), /Still here/);
  assert.equal(client.available, false);
  await FlashCardsLog.stop();
});

test('the server modules do not call the console themselves', () => {
  const found = readdirSync(modules, { recursive: true })
    .filter((file) => file.endsWith('.mjs') && !/^(tests|tools)\//.test(file))
    .filter((file) => /console\.\w+\(/.test(readFileSync(`${modules}${file}`, 'utf8')));
  assert.deepEqual(found, []);
});
