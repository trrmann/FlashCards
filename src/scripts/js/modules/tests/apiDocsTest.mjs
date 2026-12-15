/**
 * Every route FlashCards registers must be in the OpenAPI document, and the document must name no route that
 * does not exist. The identity gateway's own routers (/api/auth/mfa, /api/auth/impersonation, /api/iam) belong to
 * iam-service and are not listed.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiDocs } from 'platform-framework/api-docs';
import { ApiDocumentation } from '../apiDocumentation.mjs';
import adminRouter from '../routes/adminRouter.mjs';
import authRouter from '../routes/authRouter.mjs';
import { delegatesRouter } from '../routes/delegatesRouter.mjs';
import entriesRouter from '../routes/entriesRouter.mjs';
import navigationRouter from '../routes/navigationRouter.mjs';
import practiceRouter from '../routes/practiceRouter.mjs';
import quizRouter from '../routes/quizRouter.mjs';
import systemRouter from '../routes/systemRouter.mjs';
import usersRouter from '../routes/usersRouter.mjs';

/** Every route is documented and every documented route exists. */
class ApiDocsTest {
  static ROUTERS = [
    [adminRouter, '/api/admin'],
    [authRouter, '/api/auth'],
    [delegatesRouter, '/api/delegates'],
    [entriesRouter, '/api/entries'],
    [navigationRouter, '/api/navigation'],
    [practiceRouter, '/api/practice'],
    [quizRouter, '/api/quiz'],
    [systemRouter, '/api/system'],
    [usersRouter, '/api/users'],
  ];
  /** Registered directly on the server, not on a router. */
  static SERVER_ROUTES = ['GET /api/health'];

  static register() {
    test('every route is documented, and every documented route exists', () => {
      const registered = [
        ...ApiDocsTest.SERVER_ROUTES,
        ...ApiDocsTest.ROUTERS.flatMap(([router, prefix]) => ApiDocs.routesOf(router, prefix)),
      ];
      assert.deepEqual(ApiDocumentation.create().operations().sort(), registered.sort());
    });
  }
}

ApiDocsTest.register();
