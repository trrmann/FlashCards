/**
 * Backup part test (task-421 step 4, no database): the FlashCards part for the recovery service and its routes, over
 * HTTP on an ephemeral port with fake table access and a fake identity. With FLASHCARDS_BACKUP_PART unset every route
 * is 404; with it on only an administrator may read, check or apply; the part lists the tables and the media
 * manifest; the check is a dry run; apply reports media missing after a restore; a broken part is 422; the existing
 * backup file format constant is unchanged. A service's capability (how recovery calls) is accepted for its right
 * only, checked by the gateway's verifier with real signed capabilities.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { CapabilitySigner, CapabilityToken } from 'platform-framework/capability';
import { BackupService } from '../auth/backupService.mjs';
import { FlashCardsBackupPart } from '../auth/flashCardsBackupPart.mjs';
import { BackupPartRouter } from '../routes/backupPartRouter.mjs';
import { RemoteIdentityGateway } from '../identity/remoteIdentityGateway.mjs';

/** Routes and part of the recovery backup path, against fakes. */
class BackupPartTest {
  static MEDIA = [
    { media_id: 'm1', kind: 'image', data: 'data:image/png;base64,AAAA' },
    { media_id: 'm2', kind: 'audio', data: 'data:audio/mpeg;base64,BBBB' },
  ];

  static SIGNER = CapabilitySigner.generate();

  /** The real verifier over a client that publishes the test signer's key. */
  static verifier() {
    const client = {
      appKey: 'flashcards',
      capabilityKeys: async () => ({ keys: [BackupPartTest.SIGNER.publicKey()] }),
    };
    return new RemoteIdentityGateway({ client, env: {} }).capabilityVerifier();
  }

  /** A request header carrying a capability. */
  static capability({
    rights,
    audience = 'flashcards',
    type = 'service',
    signer = BackupPartTest.SIGNER,
  }) {
    const subject = { type, id: 'recovery' };
    return { [CapabilityToken.HEADER]: signer.issue({ subject, audience, rights }).token };
  }

  /** Table access that answers the media rows and counts reads. */
  static backups(rows = BackupPartTest.MEDIA) {
    return { tables: { selectAll: async () => rows } };
  }

  /** Runs `use(base)` against a server; `admin` decides the fake identity's answer. */
  static async serve(env, rows, admin, use, { signedIn = true } = {}) {
    const part = new FlashCardsBackupPart({ backups: BackupPartTest.backups(rows), env });
    const app = express();
    const verifier = BackupPartTest.verifier();
    app.locals.identity = { isAdmin: async () => admin, capabilityVerifier: () => verifier };
    app.use((req, _res, next) => {
      req.session = signedIn ? { userId: 'u1' } : {};
      next();
    });
    app.use('/v1/backup', new BackupPartRouter({ part }).router);
    const server = await new Promise((resolve) => {
      const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
    });
    try {
      await use(`http://127.0.0.1:${server.address().port}/v1/backup`);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  }

  static async call(base, method, path, body, headers = {}) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json().catch(() => null) };
  }

  static register() {
    test('flag off: every part route is 404', async () => {
      await BackupPartTest.serve({}, undefined, true, async (base) => {
        assert.equal((await BackupPartTest.call(base, 'GET', '/part')).status, 404);
        assert.equal((await BackupPartTest.call(base, 'POST', '/part/check', {})).status, 404);
        assert.equal((await BackupPartTest.call(base, 'POST', '/part/apply', {})).status, 404);
      });
    });

    test('flag on: a non-admin is refused 403', async () => {
      await BackupPartTest.serve(
        { FLASHCARDS_BACKUP_PART: 'true' },
        undefined,
        false,
        async (base) => {
          assert.equal((await BackupPartTest.call(base, 'GET', '/part')).status, 403);
          assert.equal((await BackupPartTest.call(base, 'POST', '/part/apply', {})).status, 403);
        }
      );
    });

    test('the part lists the tables and the media manifest; check and apply accept it', async () => {
      await BackupPartTest.serve(
        { FLASHCARDS_BACKUP_PART: 'true' },
        undefined,
        true,
        async (base) => {
          const read = await BackupPartTest.call(base, 'GET', '/part');
          assert.equal(read.status, 200);
          const { part } = read.body;
          assert.equal(part.format, 'flashcards-1');
          assert.deepEqual(part.tables, BackupService.appTables);
          assert.deepEqual(
            part.mediaManifest.map((item) => item.id),
            ['m1', 'm2']
          );
          const check = await BackupPartTest.call(base, 'POST', '/part/check', { part });
          assert.equal(check.status, 200);
          assert.equal(check.body.mediaItems, 2);
          assert.deepEqual(check.body.warnings, []);
          const apply = await BackupPartTest.call(base, 'POST', '/part/apply', { part });
          assert.equal(apply.body.ok, true);
        }
      );
    });

    test('check warns of an unknown table; apply reports media missing after a restore', async () => {
      await BackupPartTest.serve(
        { FLASHCARDS_BACKUP_PART: 'true' },
        [BackupPartTest.MEDIA[0]],
        true,
        async (base) => {
          const part = {
            format: 'flashcards-1',
            tables: ['lessons', 'not_a_table'],
            mediaManifest: [{ id: 'm1' }, { id: 'm2' }],
          };
          const check = await BackupPartTest.call(base, 'POST', '/part/check', { part });
          assert.deepEqual(check.body.tables, ['lessons']);
          assert.equal(check.body.warnings.length, 1);
          const apply = await BackupPartTest.call(base, 'POST', '/part/apply', { part });
          assert.equal(apply.body.ok, false);
          assert.match(apply.body.warnings[0], /m2/);
        }
      );
    });

    test('a broken part is 422', async () => {
      await BackupPartTest.serve(
        { FLASHCARDS_BACKUP_PART: 'true' },
        undefined,
        true,
        async (base) => {
          for (const part of [undefined, { format: 'other' }, { format: 'flashcards-1' }]) {
            const reply = await BackupPartTest.call(base, 'POST', '/part/check', { part });
            assert.equal(reply.status, 422);
          }
        }
      );
    });

    test('a service capability reads and applies with its right, without a session', async () => {
      await BackupPartTest.serve(
        { FLASHCARDS_BACKUP_PART: 'true' },
        undefined,
        false,
        async (base) => {
          const call = (method, path, body, claims) =>
            BackupPartTest.call(base, method, path, body, BackupPartTest.capability(claims));
          const exportRight = { rights: ['backup.export'] };
          const read = await call('GET', '/part', undefined, exportRight);
          assert.equal(read.status, 200);
          const { part } = read.body;
          assert.equal((await call('POST', '/part/check', { part }, exportRight)).status, 200);
          assert.equal((await call('POST', '/part/apply', { part }, exportRight)).status, 403);
          const apply = await call('POST', '/part/apply', { part }, { rights: ['backup.import'] });
          assert.equal(apply.body.ok, true);
        },
        { signedIn: false }
      );
    });

    test("a capability that is foreign, forged or a user's is refused; none is 401", async () => {
      await BackupPartTest.serve(
        { FLASHCARDS_BACKUP_PART: 'true' },
        undefined,
        true,
        async (base) => {
          const status = async (headers) =>
            (await BackupPartTest.call(base, 'GET', '/part', undefined, headers)).status;
          const rights = ['backup.export'];
          const foreign = BackupPartTest.capability({ rights, audience: 'master-data' });
          const forged = BackupPartTest.capability({ rights, signer: CapabilitySigner.generate() });
          assert.equal(await status(foreign), 401);
          assert.equal(await status(forged), 401);
          assert.equal(await status(BackupPartTest.capability({ rights, type: 'user' })), 403);
          assert.equal(await status({}), 401);
        },
        { signedIn: false }
      );
    });

    test('flag off: a valid capability still finds no route', async () => {
      await BackupPartTest.serve({}, undefined, true, async (base) => {
        const headers = BackupPartTest.capability({ rights: ['backup.export'] });
        const reply = await BackupPartTest.call(base, 'GET', '/part', undefined, headers);
        assert.equal(reply.status, 404);
      });
    });

    test('the existing backup file format is unchanged', () => {
      assert.equal(BackupService.FORMAT_VERSION, '4.0');
    });
  }
}

BackupPartTest.register();
