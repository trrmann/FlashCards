/**
 * Identity over HTTP: the IAM service through IamClient (IAM phase 3c).
 *
 * - Sign-in keeps the user's token pair server-side, in FlashCards' session
 *   (req.session.iamTokens); the browser only ever has the session cookie.
 * - Calls as the user send the access token. On a 401 the pair is refreshed once
 *   (the service rotates it) and the call repeated; if the refresh fails the user is
 *   signed out of FlashCards.
 * - Admin flags and header display info are cached per user for CACHE_TTL_MS, so a
 *   page view doesn't call the service every time. A role change shows within that time.
 * - On start it wakes the service (free plan: it sleeps when idle) without waiting.
 */

import express from 'express';
import { IamClient, IamClientError, WebIdentity } from 'platform-iam/client';
import { CapabilityVerifier } from 'platform-framework/capability';
import { DelayTolerantIdentity } from 'platform-framework/identity';
import { IdentityGateway, IdentityError } from './identityGateway.mjs';
import { IdentityBackupPartModel } from '../models/identityBackupPartModel.mjs';

/** A small time-limited cache. */
/** A cache whose entries expire after a time to live. */
export class ExpiringCache {
  constructor(ttlMs) {
    this.ttlMs = ttlMs;
    this.entries = new Map();
  }

  /** The value for `key`, or undefined when absent or expired. */
  get(key) {
    const entry = this.entries.get(key);
    if (!entry || entry.expires < Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  /** Store `value` under `key` and return it. */
  set(key, value) {
    this.entries.set(key, { value, expires: Date.now() + this.ttlMs });
    return value;
  }

  /** Remove `key`. */
  delete(key) {
    this.entries.delete(key);
  }

  /** Remove every entry. */
  clear() {
    this.entries.clear();
  }
}

/** The identity gateway that calls the IAM service over HTTP. */
export class RemoteIdentityGateway extends IdentityGateway {
  static CACHE_TTL_MS = 30000;

  /**
   * The /api/iam paths a browser may reach: the organizations API (organizations, groups,
   * application access, platform admins) and user administration (/admin/users; the IAM checks
   * the user administers FlashCards). The IAM client adds FlashCards' application
   * credentials to every call, so forwarding anything else would let any signed-in user use
   * app-only endpoints (for example acknowledging deletion notices, /events/ack).
   */
  /** The /api/iam paths a browser may reach: the IAM's own list (WebIdentity), so new screens work without a copy. */
  static BROWSER_PATHS = WebIdentity.BROWSER_PATHS;
  static SUMMARY_BATCH = 1000;

  /**
   * The IAM client. With `fetch` (a SealedFetch on Render, task-474) every call goes through it, with the longer waits a
   * sealed answer needs (it crosses the region link); without it, IamClient's own defaults apply.
   */
  static buildClient({ baseUrl, appKey, clientSecret, fetch }) {
    return new IamClient({
      baseUrl,
      appKey,
      clientSecret,
      ...(fetch ? { fetch, timeoutMs: 150000, maxWaitMs: 180000 } : {}),
    });
  }

  /**
   * @param {object} options
   * @param {string} [options.baseUrl] - IAM service URL
   * @param {string} [options.appKey]
   * @param {string} [options.clientSecret]
   * @param {IamClient} [options.client] - A ready client (tests)
   * @param {typeof fetch} [options.fetch] - Sends the IAM calls instead of the global fetch (a SealedFetch on Render, task-474)
   * @param {object} [options.env] - FLASHCARDS_IAM_BACKUP_PART=true takes backups' identity part from the IAM's
   *   part route (task-421 step 4; off by default)
   */
  constructor({
    baseUrl,
    appKey = IdentityGateway.APP_KEY,
    clientSecret,
    client,
    fetch,
    env = process.env,
  } = {}) {
    super();
    this.client =
      client || RemoteIdentityGateway.buildClient({ baseUrl, appKey, clientSecret, fetch });
    // iam-service's WebIdentity (extracted from this gateway) does sign-in and MFA on the same client and the
    // same session keys (iamTokens, iamMfa), so FlashCards keeps no copy of that logic.
    // Sealed (fetch given): IAM allows only sign-in and access paths there, so no wake ping.
    this.web = new WebIdentity({ client: this.client, appKey, wake: !fetch });
    this.baseUrl = baseUrl;
    this.backupPart =
      String(env.FLASHCARDS_IAM_BACKUP_PART ?? '').toLowerCase() === 'true'
        ? new IdentityBackupPartModel({ client: this.client })
        : null;
    this.me = new ExpiringCache(this.constructor.CACHE_TTL_MS);
    this.display = new ExpiringCache(this.constructor.CACHE_TTL_MS);
    this.hasUsers = false;
    this.verifier = null;
    this.waits = new DelayTolerantIdentity();
  }

  /** A description of the gateway and the IAM address. */
  get mode() {
    return `remote (${this.baseUrl ?? 'IAM service'})`;
  }

  /**
   * WebIdentity starts the client, wakes a sleeping IAM (not awaited) and registers FlashCards' web address for
   * passkeys (APP_PUBLIC_URL, else Render's RENDER_EXTERNAL_URL; not awaited).
   */
  async start(options) {
    await this.web.start(options);
  }

  /** Stop the gateway, sending the activity still waiting. */
  stop(options) {
    // WebIdentity sends the activity still waiting, ends sign-ins when asked, then stops the client.
    return this.web.stop(options);
  }

  /** Remove the sign-in from the request's session. */
  static signOut(req) {
    delete req.session.userId;
    delete req.session.username;
    delete req.session.iamTokens;
    delete req.session.iamMfa;
  }

  /**
   * Run `call(accessToken)` as the session user, refreshing the token pair once on a 401.
   */
  async asUser(req, call) {
    const tokens = req.session?.iamTokens;
    if (!req.session?.userId || !tokens) {
      throw new IdentityError(401, 'Not authenticated');
    }
    try {
      return await call(tokens.access_token);
    } catch (error) {
      if (!(error instanceof IamClientError) || error.status !== 401) {
        throw error;
      }
    }
    let refreshed;
    try {
      refreshed = (await this.client.refresh(tokens.refresh_token)).tokens;
    } catch (error) {
      if (!(error instanceof IamClientError)) {
        throw error;
      }
      // Only a definitive refusal ends the session; a busy, slow or unreachable service must not log people out (task-471).
      if (![400, 401, 403].includes(error.status)) {
        throw new IdentityError(
          503,
          'The sign-in service is slow right now; your session is kept, try again shortly'
        );
      }
      this.constructor.signOut(req);
      throw new IdentityError(401, 'Session expired; please sign in again');
    }
    req.session.iamTokens = refreshed;
    return call(refreshed.access_token);
  }

  /** The IAM's /me for the session user, cached briefly. */
  async meOf(req) {
    const userId = IdentityGateway.userIdOf(req);
    const cached = this.me.get(userId);
    if (cached) {
      return cached;
    }
    return this.me.set(userId, await this.asUser(req, (token) => this.client.me(token)));
  }

  /** Drop the cached data of a user. */
  forget(userId) {
    this.me.delete(userId);
    this.display.delete(userId);
  }

  // ----- Sign-in -----

  /**
   * Password sign-in: the user, or `{ mfa_required }` / `{ mfa_enrollment_required }` when the IAM asks for MFA
   * (the MFA token stays in the session; mfaSignInRouter finishes the sign-in).
   */
  async login(req, username, password) {
    const answer = await this.web.login(req, username, password);
    if (answer.user_id) {
      this.forget(answer.user_id);
    }
    return answer;
  }

  /**
   * Password sign-in that tolerates a slow identity service (IAM on shelondra answers through the queue, task-471): the
   * answer, or `{ pending: true, retryAfterMs }` with the wait remembered in the session (`pendingLogin`), finished by
   * `pendingLogin(req)`. The password is held only by the call in flight.
   */
  async startLogin(req, username, password) {
    const answer = await this.waits.start(() => this.client.login(username, password));
    if (answer.state === 'pending') {
      req.session.pendingLogin = answer.id;
      return { pending: true, retryAfterMs: answer.retryAfterMs };
    }
    return this.finishLogin(req, answer);
  }

  /** The answer to the sign-in the session is waiting for, or `{ pending: true }` again. */
  async pendingLogin(req) {
    const id = req.session?.pendingLogin;
    if (!id) {
      throw new IdentityError(401, 'No sign-in is waiting; please sign in again');
    }
    const answer = this.waits.result(id);
    if (answer.state === 'pending') {
      return { pending: true, retryAfterMs: answer.retryAfterMs };
    }
    delete req.session.pendingLogin;
    if (answer.state === 'unknown') {
      throw new IdentityError(401, 'The sign-in expired; please sign in again');
    }
    return this.finishLogin(req, answer);
  }

  /** Apply a finished identity call to the session: the user, or the MFA step the IAM asked for. */
  finishLogin(req, answer) {
    if (answer.state === 'failed') {
      throw new IdentityError(answer.status, answer.message);
    }
    const reply = answer.value;
    if (reply.mfa_required || reply.mfa_enrollment_required) {
      delete req.session.iamTokens;
      req.session.iamMfa = {
        token: reply.mfa_token,
        enroll: Boolean(reply.mfa_enrollment_required),
        methods: reply.mfa_methods ?? ['totp', 'recovery'],
      };
      return reply.mfa_required ? { mfa_required: true } : { mfa_enrollment_required: true };
    }
    const user = this.web.signedIn(req, reply);
    this.forget(user.user_id);
    return user;
  }

  /** The route the page's activity script reports to (mounted at /api/presence): presence and the idle timeout. */
  presenceRouter() {
    return this.web.presenceRouter();
  }

  /** Impersonation's session side (iam-service's WebIdentity.impersonationRouter): the session switches users. */
  impersonationRouter({ onSwitch }) {
    return this.web.impersonationRouter({
      onSwitch: async (req, user) => {
        this.forget(user.user_id);
        await onSwitch(req, user);
      },
    });
  }

  /** The second step of a sign-in (iam-service's WebIdentity.mfaSignInRouter). */
  mfaSignInRouter({ onSignedIn }) {
    return this.web.mfaSignInRouter({
      onSignedIn: async (req, user) => {
        this.forget(user.user_id);
        await onSignedIn(req, user);
      },
    });
  }

  /** End the IAM sign-in (the shared WebIdentity refreshes an expired access token first) and forget the user. */
  async logout(req) {
    if (req.session?.userId) {
      this.forget(req.session.userId);
    }
    await this.web.logout(req);
  }

  // ----- Application calls -----

  /** Register an account at the IAM service. */
  async register(fields) {
    const result = await this.client.register(fields);
    this.hasUsers = true;
    return result;
  }

  /** Whether a username or email is available. */
  availability(query) {
    return this.client.availability(query);
  }

  /**
   * Once there are users there always are, so a positive count is remembered (the setup check
   * only needs "any"); `fresh` asks the service for the real number.
   */
  async countUsers({ fresh = false } = {}) {
    if (this.hasUsers && !fresh) {
      return 1;
    }
    const { count } = await this.client.countUsers();
    this.hasUsers = count > 0;
    return count;
  }

  /** The application's own resource grants in the IAM (card delegation). */
  async resourceGrants(query) {
    return (await this.client.listResourceGrants(query)).grants;
  }

  /** Grant a resource permission. */
  grantResource(grant) {
    return this.client.grantResource(grant);
  }

  /** Revoke a resource grant, recording who revoked it. */
  revokeResourceGrant(grantId, revokedBy) {
    return this.client.revokeResourceGrant(grantId, { revoked_by: revokedBy });
  }

  /** The user with this username, or null when none. */
  async lookupUser(username) {
    try {
      return (await this.client.lookupUser(String(username))).user;
    } catch (error) {
      if (error instanceof IamClientError && error.status === 404) {
        return null;
      }
      throw error;
    }
  }

  /** Summaries of the users by id, fetched in batches, as a Map keyed by user id. */
  async getUserSummaries(userIds) {
    const ids = [...new Set(userIds.filter(Boolean))];
    const map = new Map();
    for (let i = 0; i < ids.length; i += this.constructor.SUMMARY_BATCH) {
      const { users } = await this.client.userSummaries(
        ids.slice(i, i + this.constructor.SUMMARY_BATCH)
      );
      for (const user of users) {
        map.set(user.user_id, user);
      }
    }
    return map;
  }

  /** The user directory. */
  async directory() {
    return (await this.client.directory()).users;
  }

  /** The signed-in user's display information, or null when nobody is signed in. */
  async displayInfo(req) {
    const userId = req.session?.userId;
    if (!userId || !req.session.iamTokens) {
      return null;
    }
    const cached = this.display.get(userId);
    if (cached !== undefined) {
      return cached;
    }
    try {
      return this.display.set(userId, (await this.client.userDisplay(userId)).user);
    } catch (error) {
      if (error instanceof IamClientError && error.status === 404) {
        return null;
      }
      throw error;
    }
  }

  // ----- The signed-in user -----

  /** The signed-in user. */
  async currentUser(req) {
    return (await this.meOf(req)).user;
  }

  /** Whether the signed-in user is an administrator or platform administrator. */
  async isAdmin(req) {
    if (!req.session?.userId || !req.session.iamTokens) {
      return false;
    }
    const { user } = await this.meOf(req);
    return Boolean(user?.is_admin || user?.is_platform_admin);
  }

  /** Update the signed-in user's profile. */
  async updateProfile(req, fields) {
    const result = await this.asUser(req, (token) => this.client.updateProfile(token, fields));
    this.forget(req.session.userId);
    return result.user;
  }

  /** Change the signed-in user's password. */
  updatePassword(req, password) {
    return this.asUser(req, (token) => this.client.updatePassword(token, password));
  }

  /** Set whether the signed-in user's profile is public. */
  setVisibility(req, isPublic) {
    return this.asUser(req, (token) => this.client.setVisibility(token, isPublic));
  }

  // ----- Administration (the service checks the token's user administers FlashCards) -----

  /** List users (administrators). */
  listUsers(req) {
    return this.asUser(req, (token) => this.client.listUsers(token));
  }

  /** One user by id. */
  async getUser(req, userId) {
    return (await this.asUser(req, (token) => this.client.getUser(token, userId))).user;
  }

  /** Create a user. */
  createUser(req, fields) {
    return this.asUser(req, (token) => this.client.createUser(token, fields));
  }

  /** Enable or disable a user. */
  async setUserStatus(req, userId, enabled) {
    const result = await this.asUser(req, (token) =>
      enabled ? this.client.enableUser(token, userId) : this.client.disableUser(token, userId)
    );
    this.forget(userId);
    return result.user;
  }

  /** Delete a user. */
  async deleteUser(req, userId) {
    const result = await this.asUser(req, (token) => this.client.deleteUser(token, userId));
    this.forget(userId);
    return result;
  }

  /** Make a user an administrator or take it away. */
  async setUserAdmin(req, userId, admin) {
    const result = await this.asUser(req, (token) =>
      admin ? this.client.promoteUser(token, userId) : this.client.demoteUser(token, userId)
    );
    this.forget(userId);
    return result;
  }

  /** Set whether a user's profile is public. */
  setUserVisibility(req, userId, isPublic) {
    return this.asUser(req, (token) => this.client.setUserVisibility(token, userId, isPublic));
  }

  // ----- Notices from the IAM (phase 3d) -----

  /** The identity events waiting at the IAM service. */
  async pullEvents() {
    return (await this.client.events()).events;
  }

  /** Acknowledge events up to `eventId`. */
  acknowledgeEvents(eventId) {
    return this.client.acknowledgeEvents(eventId);
  }

  // ----- Identity backup (the service checks the user is a platform admin, or the app token's rights) -----

  /** The IAM service checks the token for FlashCards. */
  checkAppToken(req, rights) {
    return this.web.checkAppToken(req, rights);
  }

  /** Checks capabilities made for this application, with IAM's published keys (fetched when first needed). */
  capabilityVerifier() {
    this.verifier ??= new CapabilityVerifier({
      audience: this.client.appKey,
      fetchKeys: async () => (await this.client.capabilityKeys()).keys,
    });
    return this.verifier;
  }

  /** Whether the signed-in user is a platform administrator. */
  async isPlatformAdmin(req) {
    if (!req.session?.userId || !req.session.iamTokens) {
      return false;
    }
    const { user } = await this.meOf(req);
    return Boolean(user?.is_platform_admin);
  }

  /** Export the identity data, as the service account or as the signed-in user. */
  async exportIdentity(req) {
    if (this.backupPart) {
      return this.withBackupToken(req, (token) => this.backupPart.exportPart(token));
    }
    if (req.serviceAccount) {
      return this.web.exportIdentityAsService(req);
    }
    return (await this.asUser(req, (token) => this.client.exportIdentity(token))).identity;
  }

  /** @returns {Promise<{imported, warnings, user_id_map}>} */
  async importIdentity(req, identity) {
    let result;
    if (this.backupPart) {
      result = await this.withBackupToken(req, (token) =>
        this.backupPart.applyPart(token, identity)
      );
    } else {
      result = req.serviceAccount
        ? await this.web.importIdentityAsService(req, identity)
        : await this.asUser(req, (token) => this.client.importIdentity(token, identity));
    }
    // A restore can change anyone's account and rights.
    this.me.clear();
    this.display.clear();
    return result;
  }

  /** Run `call` with the service account's app token, else as the signed-in user. */
  withBackupToken(req, call) {
    return req.serviceAccount ? call(IdentityGateway.appTokenOf(req)) : this.asUser(req, call);
  }

  // ----- Organizations, groups, platform admins, app access (/api/iam) -----

  /**
   * /api/iam/* passed through to the service's /v1/* as the session user, with the
   * service's status and body unchanged.
   */
  organizationRouter() {
    const router = express.Router();
    router.use(express.json({ limit: '1mb' }));
    router.use((req, res) => this.passThrough(req, res));
    return router;
  }

  /** One /api/iam request, answered with the service's status and body. */
  async passThrough(req, res) {
    if (!this.constructor.BROWSER_PATHS.test(req.url)) {
      return res.status(404).json({ status: 'error', message: 'Not found' });
    }
    try {
      const hasBody = !['GET', 'HEAD', 'DELETE'].includes(req.method);
      const answer = await this.asUser(req, async (token) => {
        const raw = await this.client.callRaw(req.method, req.url, {
          token,
          ...(hasBody ? { body: req.body ?? {} } : {}),
        });
        if (raw.status === 401) {
          throw new IamClientError(401, raw.body?.message, raw.body);
        }
        return raw;
      });
      // Organization changes (group roles, platform admins, app access) can change anyone's
      // rights, so every write drops all cached admin flags.
      if (hasBody || req.method === 'DELETE') {
        this.me.clear();
        this.display.clear();
      }
      return res.status(answer.status).json(answer.body);
    } catch (error) {
      return IdentityGateway.respond(res, error, 'IAM request failed');
    }
  }
}

export default RemoteIdentityGateway;
