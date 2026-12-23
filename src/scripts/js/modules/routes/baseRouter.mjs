/**
 * Base Router Class
 * Common OOP foundation for all route modules: owns the express router,
 * the database handle, and shared authentication/authorization middleware.
 * Subclasses implement registerRoutes() and may define a `static queries`
 * map loaded from the sql folder, following the db/auth module standard.
 */

import express from 'express';
import { flashCardsDb } from '../db/flashCardsDatabase.mjs';
import { IdentityGateway } from '../identity/identityGateway.mjs';

/** Base class of the API routers: the database, the authentication guards and the routes registered by each subclass. */
export class BaseRouter {
  static queries = null;

  constructor(database = flashCardsDb) {
    this.database = database;
    this.router = express.Router();
    this.requireAuth = this.requireAuth.bind(this);
    this.requireAdmin = this.requireAdmin.bind(this);
    this.registerRoutes();
  }

  /**
   * Subclasses register their endpoints on this.router here.
   */
  registerRoutes() {
    throw new Error(`${this.constructor.name} must implement registerRoutes()`);
  }

  /**
   * Middleware: require an authenticated session.
   */
  requireAuth(req, res, next) {
    if (!req.session.userId) {
      return res.status(401).json({
        status: 'error',
        message: 'Not authenticated',
      });
    }
    next();
  }

  /**
   * The identity gateway the server runs with (the IAM service).
   * @returns {import('../identity/identityGateway.mjs').IdentityGateway}
   */
  static identity(req) {
    return req.app.locals.identity;
  }

  /**
   * Middleware factory for the backup routes: an app token holding `right` (a service account, iam-service
   * MIGRATION.md L12; req.serviceAccount = { principal, allowed }, with the matching identity.backup.* right
   * checked too), else a signed-in administrator, as before. A backup job never signs in as a person.
   * @param {'backup.export'|'backup.import'|'jobs.run'} right
   */
  requireAdminOrRight(right) {
    return async (req, res, next) => {
      if (!IdentityGateway.appTokenOf(req)) {
        return this.requireAuth(req, res, () => this.requireAdmin(req, res, next));
      }
      try {
        const identityRight = right.replace(/^backup\./, 'identity.backup.');
        const checked = await BaseRouter.identity(req).checkAppToken(req, [right, identityRight]);
        if (!checked.allowed[right]) {
          return res
            .status(403)
            .json({ status: 'error', message: `The service account does not hold ${right}` });
        }
        req.serviceAccount = checked;
        return next();
      } catch (error) {
        return IdentityGateway.respond(res, error, 'App token check failed');
      }
    };
  }

  /**
   * Middleware: require the session user to be an administrator.
   */
  async requireAdmin(req, res, next) {
    let adminStatus;
    try {
      adminStatus = await BaseRouter.identity(req).isAdmin(req);
    } catch (error) {
      return IdentityGateway.respond(res, error, 'Admin check failed');
    }
    if (!adminStatus) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied. Admin privileges required.',
      });
    }
    return next();
  }
}

export default BaseRouter;
