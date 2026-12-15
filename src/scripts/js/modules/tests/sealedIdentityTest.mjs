import test from 'node:test';
import assert from 'node:assert/strict';
import { SealedBox } from 'platform-framework/sealed';
import { IdentityGatewayFactory } from '../identity/index.mjs';

/** Sealed sign-in wiring (task-474): the gateway sends IAM calls through a sealed inbox when it is configured. */
class SealedIdentityTest {
  static KEYS = SealedBox.generateKeyPair();
  static BASE = { IAM_URL: 'http://iam.invalid', IAM_CLIENT_SECRET: 's3cret' };

  /** Registers the tests. */
  static run() {
    test('without sealed settings IAM is called directly', () => {
      assert.equal(IdentityGatewayFactory.sealedFetch(SealedIdentityTest.BASE), undefined);
    });

    test('the inbox URL and the public key are set together or not at all', () => {
      assert.throws(
        () =>
          IdentityGatewayFactory.sealedFetch({
            ...SealedIdentityTest.BASE,
            IAM_SEALED_INBOX_URL: 'http://q.invalid',
          }),
        /together/
      );
      assert.throws(
        () =>
          IdentityGatewayFactory.sealedFetch({
            ...SealedIdentityTest.BASE,
            IAM_SEALED_PUBLIC_KEY: SealedIdentityTest.KEYS.publicKey,
          }),
        /together/
      );
    });

    test('with both, a gateway is built and its IAM calls go to the inbox, sealed', async () => {
      const posted = [];
      const real = globalThis.fetch;
      globalThis.fetch = async (url, init) => {
        posted.push({ url: String(url), body: init.body });
        return { ok: false, status: 503, json: async () => ({}) };
      };
      try {
        const env = {
          ...SealedIdentityTest.BASE,
          IAM_SEALED_INBOX_URL: 'http://queue.invalid',
          IAM_SEALED_PUBLIC_KEY: SealedIdentityTest.KEYS.publicKey,
        };
        assert.equal(typeof IdentityGatewayFactory.sealedFetch(env), 'function');
        const gateway = IdentityGatewayFactory.createIdentityGateway(env);
        gateway.client.start();
        try {
          await gateway.client
            .callRaw('POST', '/auth/login', {
              body: { username: 'a', password: 'hunter2' },
              maxWaitMs: 200,
            })
            .catch(() => {});
        } finally {
          await gateway.client.stop?.();
        }
        assert.ok(posted.length >= 1, 'a call reached the inbox');
        assert.equal(posted[0].url, 'http://queue.invalid/v1/sealed/iam');
        assert.ok(
          !posted[0].body.includes('hunter2') && !posted[0].body.includes('s3cret'),
          'nothing in the clear'
        );
      } finally {
        globalThis.fetch = real;
      }
    });
  }
}

SealedIdentityTest.run();
