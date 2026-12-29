import test from 'node:test';
import assert from 'node:assert/strict';
import { Server } from '../server.mjs';

/** The real server with in-memory sessions; the X-User header says who is signed in. */
class HeaderSessionServer extends Server {
  buildSessionConfig() {
    return { secret: 'site-data-test', resave: false, saveUninitialized: false, cookie: {} };
  }

  async userContextMiddleware(req, res, next) {
    req.session.userId = req.get('X-User');
    await super.userContextMiddleware(req, res, next);
  }
}

/** One person's name must never appear on another person's page (task-492). */
class SiteDataTest {
  static NAMES = { a: 'Alice Archer', b: 'Bob Baker' };

  /** A server with no database, and an identity gateway that can hold one person's request open. */
  static async open() {
    const hold = { reached: Promise.withResolvers(), released: Promise.withResolvers() };
    const identity = {
      mode: 'test',
      displayInfo: async (req) => {
        if (!SiteDataTest.NAMES[req.session.userId]) {
          throw new Error('lookup failed');
        }
        return { full_name: SiteDataTest.NAMES[req.session.userId], is_admin: false };
      },
      isPlatformAdmin: async (req) => {
        if (req.session.userId === 'a') {
          hold.reached.resolve();
          await hold.released.promise;
        }
        return false;
      },
      mfaSignInRouter: () => SiteDataTest.pass,
      impersonationRouter: () => SiteDataTest.pass,
      organizationRouter: () => SiteDataTest.pass,
      presenceRouter: () => SiteDataTest.pass,
    };
    const server = new HeaderSessionServer({
      env: 'development',
      database: { config: { host: 'localhost', database: 'none', user: 'none' }, pool: {} },
      identity,
    });
    server.ready = true;
    const http = await new Promise((resolve) => {
      const listening = server.app.listen(0, '127.0.0.1', () => resolve(listening));
    });
    const base = `http://127.0.0.1:${http.address().port}`;
    return { hold, base, close: () => http.close() };
  }

  static pass(req, res, next) {
    next();
  }

  static async page(base, path, user) {
    const response = await fetch(base + path, { headers: { 'X-User': user } });
    assert.equal(response.status, 200);
    return response.text();
  }

  static run() {
    test('two overlapping signed-in requests each show only their own name', async () => {
      const { hold, base, close } = await SiteDataTest.open();
      try {
        const first = SiteDataTest.page(base, '/profile', 'a');
        await hold.reached.promise;
        const second = await SiteDataTest.page(base, '/profile', 'b');
        hold.released.resolve();
        const firstPage = await first;
        assert.match(firstPage, /Alice Archer/);
        assert.doesNotMatch(firstPage, /Bob Baker/);
        assert.match(second, /Bob Baker/);
        assert.doesNotMatch(second, /Alice Archer/);
      } finally {
        close();
      }
    });

    test('a failed name lookup does not show the previous person', async () => {
      const { base, close } = await SiteDataTest.open();
      try {
        await SiteDataTest.page(base, '/', 'a');
        assert.doesNotMatch(await SiteDataTest.page(base, '/', 'unknown'), /Alice Archer/);
      } finally {
        close();
      }
    });
  }
}

SiteDataTest.run();
