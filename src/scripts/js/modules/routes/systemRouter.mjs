/**
 * System/Setup Routes
 * Handles system-level operations like initial setup and health checks
 */

import { FlashCardsLog } from '../flashCardsLog.mjs';
import express from 'express';
import { BaseRouter } from './baseRouter.mjs';
import { IdentityGateway } from '../identity/identityGateway.mjs';
import { AuthRouter } from './authRouter.mjs';
import { flashCardsDb } from '../db/flashCardsDatabase.mjs';

/** The /api/system routes. */
class SystemRouter extends BaseRouter {
  static queries = flashCardsDb.constructor.loadNamedSqlStatements(
    'system-queries.sql',
    flashCardsDb.constructor.sqlRoot
  );

  /** Register this router's routes. */
  registerRoutes() {
    const router = this.router;

    /**
     * GET /api/system/setup-status
     * Check if the system needs initial setup (no users exist)
     */
    router.get('/setup-status', async (req, res) => {
      try {
        const userCount = await BaseRouter.identity(req).countUsers();

        return res.status(200).json({
          status: 'success',
          needsSetup: userCount === 0,
          userCount,
          message: userCount === 0 ? 'System needs initial setup' : 'System is ready',
        });
      } catch (error) {
        FlashCardsLog.error('Setup status check error:', error.message);
        return res.status(500).json({
          status: 'error',
          message: 'Failed to check setup status',
        });
      }
    });

    /**
     * POST /api/system/initial-setup
     * Create the first user (only available when no users exist)
     * This user will be the system administrator
     */
    router.post('/initial-setup', express.json(), async (req, res) => {
      try {
        // Check if any users already exist
        const userCount = await BaseRouter.identity(req).countUsers();

        if (userCount > 0) {
          return res.status(403).json({
            status: 'error',
            message: 'System is already initialized. Users already exist.',
            hint: 'Use /api/auth/register to create a new user account',
          });
        }

        const { username, email, password, passwordConfirm, fullName } = req.body;

        // Validate required fields
        if (!username || !email || !password || !passwordConfirm) {
          return res.status(400).json({
            status: 'error',
            message: 'Missing required fields: username, email, password, passwordConfirm',
          });
        }

        // Validate passwords match
        if (password !== passwordConfirm) {
          return res.status(400).json({
            status: 'error',
            message: 'Passwords do not match',
          });
        }

        // Create the first user: the identity gateway validates and makes the install's first
        // account its administrator. Then sign them in.
        const { user } = await BaseRouter.identity(req).register({
          username,
          email,
          password,
          full_name: fullName || null,
        });
        await AuthRouter.signIn(req, username, password);

        return res.status(201).json({
          status: 'success',
          message: 'Initial setup complete. First user created successfully.',
          hint: 'This is the first user in the system. Consider this the administrator account.',
          user: {
            user_id: user.user_id,
            username: user.username,
            email: user.email,
            full_name: user.full_name,
            created_at: user.created_at,
          },
        });
      } catch (error) {
        return IdentityGateway.respond(res, error, 'Initial setup failed. Please try again.');
      }
    });

    /**
     * GET /api/system/database-status
     * Get database connection and table status
     */
    router.get('/database-status', async (req, res) => {
      try {
        // Each table is counted through the adapter of the domain that owns it.
        const tables = [
          ['flashcards', flashCardsDb],
          ['leitner_boxes', flashCardsDb],
          ['quizzes', flashCardsDb],
          ['quiz_questions', flashCardsDb],
          ['quiz_results', flashCardsDb],
          ['import_export_logs', flashCardsDb],
        ];

        const tableStatus = {};
        let allTablesExist = true;

        for (const [table, db] of tables) {
          try {
            const result = await db.query(
              this.constructor.queries.count_table_rows_template.replace('{{table}}', table)
            );
            tableStatus[table] = {
              exists: true,
              rowCount: parseInt(result.rows[0].count),
            };
          } catch {
            tableStatus[table] = {
              exists: false,
              rowCount: 0,
            };
            allTablesExist = false;
          }
        }

        // Users belong to the IAM: counted through the identity gateway, not read directly.
        try {
          const count = await BaseRouter.identity(req).countUsers({ fresh: true });
          tableStatus.users = { exists: true, rowCount: count };
        } catch {
          tableStatus.users = { exists: false, rowCount: 0 };
          allTablesExist = false;
        }

        return res.status(200).json({
          status: 'success',
          database: process.env.DB_PG_DATABASE,
          allTablesExist,
          tables: tableStatus,
        });
      } catch (error) {
        FlashCardsLog.error('Database status error:', error.message);
        return res.status(500).json({
          status: 'error',
          message: 'Failed to check database status',
        });
      }
    });

    /**
     * GET /api/system/db-expiration-warning
     * Get database expiration warning for header display
     */
    router.get('/db-expiration-warning', (req, res) => {
      try {
        const warning = flashCardsDb.getExpirationWarning();
        return res.status(200).json({
          status: 'success',
          warning,
        });
      } catch (error) {
        FlashCardsLog.error('Database expiration warning error:', error.message);
        return res.status(500).json({
          status: 'error',
          message: 'Failed to get expiration warning',
        });
      }
    });
  }
}

export const systemRouter = new SystemRouter();

export { SystemRouter };
export default systemRouter.router;
