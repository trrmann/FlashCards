/**
 * Identity gateway: the one way FlashCards reaches identity (sign-in, accounts, the
 * directory, user administration, organizations). The implementation is RemoteIdentityGateway: the IAM
 * service over HTTP (IamClient) at IAM_URL, with IAM_CLIENT_SECRET (IAM_CLIENT_ID default 'flashcards'); see
 * IdentityGatewayFactory. The in-process LocalIdentityGateway was removed (iam-service MIGRATION.md L3).
 *
 * Failures are an error with `status` and `body` ({ status: 'error', message, errors? }) that a route can
 * send as is (IdentityGateway.respond). Methods that act as the signed-in user take `req`.
 */

import express from 'express';
import { DomainError } from 'platform-iam/domain';
import { IamClientError, QueueTimeoutError, WebIdentity } from 'platform-iam/client';

/** A failure to sign in or administer identity, carrying the HTTP status a route answers with. */
export class IdentityError extends Error {
  #status;
  #errors;

  /**
   * @param {number} status HTTP status.
   * @param {string} message
   * @param {object} [errors] Field errors.
   */
  constructor(status, message, errors = undefined) {
    super(message);
    this.#status = status;
    this.#errors = errors;
  }

  /** @returns {number} The HTTP status. */
  get status() {
    return this.#status;
  }

  /** @returns {object|undefined} Field errors. */
  get errors() {
    return this.#errors;
  }
}

/** The one way FlashCards reaches identity: sign-in, accounts, directory, administration and backup. */
export class IdentityGateway {
  static APP_KEY = 'flashcards';

  /**
   * The HTTP answer for an identity failure, or null when `error` is something else.
   * @returns {{status: number, body: object}|null}
   */
  static errorAnswer(error) {
    if (error instanceof IdentityError) {
      return IdentityGateway.answer(error.status, error.message, error.errors);
    }
    if (error instanceof DomainError) {
      return IdentityGateway.answer(error.statusCode, error.message, error.errors);
    }
    if (error instanceof IamClientError) {
      return IdentityGateway.answer(error.status, error.message, error.body?.errors);
    }
    if (error instanceof QueueTimeoutError) {
      return IdentityGateway.answer(503, 'The identity service is not answering; please try again');
    }
    return null;
  }

  /** The HTTP answer `{ status, body }` for an error. */
  static answer(status, message, errors) {
    return { status, body: { status: 'error', message, ...(errors ? { errors } : {}) } };
  }

  /**
   * Send an identity failure as its answer; anything else as 500 with `fallbackMessage`.
   */
  static respond(res, error, fallbackMessage) {
    const answer = IdentityGateway.errorAnswer(error);
    if (answer) {
      return res.status(answer.status).json(answer.body);
    }
    console.error(`${fallbackMessage}:`, error.message);
    return res.status(500).json({ status: 'error', message: fallbackMessage });
  }

  /** The signed-in user's id, or a 401 IdentityError. */
  static userIdOf(req) {
    if (!req.session?.userId) {
      throw new IdentityError(401, 'Not authenticated');
    }
    return req.session.userId;
  }

  /** The application key this gateway signs in as. */
  get appKey() {
    return IdentityGateway.APP_KEY;
  }

  /** 'local' or 'remote' (for the start-up log). */
  get mode() {
    throw new Error(`${this.constructor.name} must define mode`);
  }

  /** Start the gateway (nothing to start in the base class). */
  async start() {}

  /** Stop the gateway (nothing to stop in the base class). */
  async stop() {}

  // ----- App tokens: service accounts (backups; iam-service MIGRATION.md L12) -----

  /** The request's app token (`Authorization: Bearer iamsa_…`), or null. */
  static appTokenOf(req) {
    return WebIdentity.appTokenOf(req);
  }

  /**
   * Check the request's app token for `rights`: `{ principal, allowed }`, or null without an app token. A bad,
   * expired, revoked or another application's token throws 401.
   * @param {object} _req
   * @param {string[]} _rights
   */
  async checkAppToken(_req, _rights) {
    throw new Error(`${this.constructor.name} must define checkAppToken`);
  }

  /**
   * The verifier of capabilities made for this application (backup part routes).
   * @returns {import('platform-framework/capability').CapabilityVerifier}
   */
  capabilityVerifier() {
    throw new Error(`${this.constructor.name} must define capabilityVerifier`);
  }

  /**
   * Whether the request may back up ('export') or restore ('import') the identity part: a service account
   * holding identity.backup.<direction> (checked into req.serviceAccount by the route), else a platform admin.
   */
  async mayBackUpIdentity(req, direction) {
    if (req.serviceAccount) {
      return req.serviceAccount.allowed?.[`identity.backup.${direction}`] === true;
    }
    return this.isPlatformAdmin(req);
  }

  /** Throw a 403 IdentityError unless the request may back up identity in `direction`. */
  async requireIdentityBackup(req, direction) {
    if (!(await this.mayBackUpIdentity(req, direction))) {
      throw new IdentityError(
        403,
        req.serviceAccount
          ? `The service account does not hold identity.backup.${direction}`
          : 'Platform administrator access required'
      );
    }
  }

  /**
   * The second step of a sign-in when the IAM asks for MFA (mounted at /api/auth/mfa). Only the IAM service
   * has MFA (the remote gateway overrides this); the base answers 404.
   * @param {{ onSignedIn: (req: object, user: object) => Promise<void> }} _options
   */
  mfaSignInRouter(_options) {
    const router = express.Router();
    router.use((req, res) =>
      res.status(404).json({ status: 'error', message: 'MFA needs the IAM service (IAM_URL)' })
    );
    return router;
  }

  /**
   * Impersonation's session side (mounted at /api/auth/impersonation; iam-service phase 3e). Only the IAM service
   * impersonates (the remote gateway overrides this); the base answers 404.
   * @param {{ onSwitch: (req: object, user: object) => Promise<void> }} _options
   */
  impersonationRouter(_options) {
    const router = express.Router();
    router.use((req, res) =>
      res
        .status(404)
        .json({ status: 'error', message: 'Impersonation needs the IAM service (IAM_URL)' })
    );
    return router;
  }
}

export default IdentityGateway;
