/**
 * Delay-tolerant sign-in (no database, no network, task-471): a stand-in IamClient answers the login at once, late,
 * with a refusal, and asks for MFA. The gateway answers immediately with the user, or with a pending wait the session
 * remembers and `pendingLogin` finishes; a wrong password stays a 401 whenever the answer arrives.
 */

import { DelayTolerantIdentity } from 'platform-framework/identity';
import { RemoteIdentityGateway } from '../identity/remoteIdentityGateway.mjs';
import { IdentityError } from '../identity/identityGateway.mjs';

/** A client whose login is scripted per check. */
class FakeClient {
  constructor(login) {
    this.login = login;
  }
}

/** Delay-tolerant sign-in with a stand-in IamClient: an answer at once, late, refused, or asking for MFA. */
export class DelayLoginTest {
  static USER = { user_id: 'u1', username: 'ann', email: 'a@example.com' };

  /** A request with an empty session. */
  static session() {
    return { session: {} };
  }

  constructor() {
    this.passed = 0;
    this.failed = 0;
  }

  check(label, ok, detail = '') {
    if (ok) {
      this.passed += 1;
    } else {
      this.failed += 1;
    }
    console.log(`  ${ok ? '✓' : '✗'} ${label}${ok || !detail ? '' : `: ${detail}`}`);
  }

  static gateway(login) {
    const gateway = new RemoteIdentityGateway({ client: new FakeClient(login) });
    gateway.waits = new DelayTolerantIdentity({ quickMs: 20 });
    return gateway;
  }

  static later(ms, value, fail = false) {
    return async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
      if (fail) {
        throw value;
      }
      return value;
    };
  }

  static async errorOf(promise) {
    try {
      await promise;
      return null;
    } catch (error) {
      return error;
    }
  }

  async execute() {
    console.log('Delay-tolerant sign-in');

    const fast = DelayLoginTest.gateway(
      DelayLoginTest.later(1, {
        tokens: { access_token: 'a', refresh_token: 'r' },
        user: DelayLoginTest.USER,
      })
    );
    const req1 = DelayLoginTest.session();
    const user = await fast.startLogin(req1, 'ann', 'pw');
    this.check(
      'a quick answer signs in at once and keeps the tokens in the session',
      user.user_id === 'u1' &&
        req1.session.iamTokens.access_token === 'a' &&
        !req1.session.pendingLogin
    );

    const slow = DelayLoginTest.gateway(
      DelayLoginTest.later(120, {
        tokens: { access_token: 'b', refresh_token: 'r' },
        user: DelayLoginTest.USER,
      })
    );
    const req2 = DelayLoginTest.session();
    const waiting = await slow.startLogin(req2, 'ann', 'pw');
    this.check(
      'a slow answer is pending and the session remembers the wait',
      waiting.pending === true &&
        typeof req2.session.pendingLogin === 'string' &&
        !req2.session.iamTokens
    );
    const still = await slow.pendingLogin(req2);
    this.check('asked too early, it is pending again', still.pending === true);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const done = await slow.pendingLogin(req2);
    this.check(
      'asked later, it signs in and forgets the wait',
      done.user_id === 'u1' &&
        req2.session.iamTokens.access_token === 'b' &&
        !req2.session.pendingLogin
    );

    const wrong = DelayLoginTest.gateway(
      DelayLoginTest.later(
        80,
        Object.assign(new Error('Invalid credentials'), { status: 401 }),
        true
      )
    );
    const req3 = DelayLoginTest.session();
    await wrong.startLogin(req3, 'ann', 'bad');
    await new Promise((resolve) => setTimeout(resolve, 150));
    const refused = await DelayLoginTest.errorOf(wrong.pendingLogin(req3));
    this.check(
      'a wrong password stays a 401 when the answer arrives late',
      refused instanceof IdentityError && refused.status === 401 && !req3.session.pendingLogin
    );

    const mfa = DelayLoginTest.gateway(
      DelayLoginTest.later(1, { mfa_required: true, mfa_token: 't1', mfa_methods: ['totp'] })
    );
    const req4 = DelayLoginTest.session();
    const step = await mfa.startLogin(req4, 'ann', 'pw');
    this.check(
      'an MFA request keeps its token in the session, not tokens',
      step.mfa_required === true && req4.session.iamMfa.token === 't1' && !req4.session.iamTokens
    );

    const none = await DelayLoginTest.errorOf(fast.pendingLogin(DelayLoginTest.session()));
    this.check('no waiting sign-in is a 401', none instanceof IdentityError && none.status === 401);

    console.log(`${this.passed} passed, ${this.failed} failed`);
    return this.failed === 0;
  }
}

export const delayLoginTest = new DelayLoginTest();
