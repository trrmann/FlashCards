/**
 * Acting on behalf of a card owner, through the real routes: refused without the owner's permission (administrators
 * included), cards created belong to the owner, nothing is deletable for them, and the permission can be taken back.
 * Identity is the IAM service over HTTP.
 */

import assert from 'node:assert/strict';
import express from 'express';
import { LocalTestCase } from './localTestCase.mjs';
import { entriesService } from '../auth/entriesService.mjs';
import entriesRouter from '../routes/entriesRouter.mjs';
import { delegatesRouter } from '../routes/delegatesRouter.mjs';

/** Acting on behalf of a card owner through the real routes: refused without permission, cards belong to the owner, nothing deletable, permission revocable. */
export class DelegationTest extends LocalTestCase {
  static PASSWORD = 'Delegate#2026-fixture-phrase';
  static IAM_PORT = 5093;

  async serve() {
    const app = express();
    app.locals.identity = this.identity;
    app.use((req, res, next) => {
      req.session = { userId: req.get('x-test-user') };
      next();
    });
    app.use('/api/entries', entriesRouter);
    app.use('/api/delegates', delegatesRouter);
    this.server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => this.server.once('listening', resolve));
  }

  async call(user, method, path, body) {
    const response = await fetch(`http://127.0.0.1:${this.server.address().port}${path}`, {
      method,
      headers: { 'x-test-user': user.user_id, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }

  /**
   * Create a card as `user` on behalf of the owner dg_owner.
   * @param {object} user
   */
  createOnBehalf(user) {
    return this.call(user, 'POST', '/api/entries?onBehalfOf=dg_owner', {
      question: 'q',
      answer: 'a',
      class: 'Bio',
    });
  }

  async run() {
    this.assertLocalTarget();
    await this.resetDatabase();
    await this.startIam();
    try {
      await this.serve();
      const admin = await this.registerUser('dg_admin');
      const owner = await this.registerUser('dg_owner');
      const helper = await this.registerUser('dg_helper');
      assert.equal((await this.createOnBehalf(helper)).status, 403, 'no permission yet');
      assert.equal((await this.createOnBehalf(admin)).status, 403, 'an administrator needs it too');
      const allowed = await this.call(owner, 'POST', '/api/delegates', { username: 'dg_helper' });
      assert.deepEqual(allowed.body.delegates, [{ username: 'dg_helper' }]);
      const made = await this.createOnBehalf(helper);
      assert.equal(made.status, 201);
      const id = made.body.flashcard.flashcard_id;
      assert.equal((await entriesService.getUserFlashcards(owner.user_id)).length, 1);
      assert.equal((await entriesService.getUserFlashcards(helper.user_id)).length, 0);
      const renamed = await this.call(
        helper,
        'POST',
        '/api/entries/labels/rename?onBehalfOf=dg_owner',
        { type: 'class', from: 'Bio', to: 'Biology' }
      );
      assert.equal(renamed.body.updated, 1);
      const published = await this.call(helper, 'PUT', `/api/entries/${id}?onBehalfOf=dg_owner`, {
        is_private: false,
      });
      assert.equal(published.status, 403, "never change the owner's visibility");
      const removed = await this.call(helper, 'DELETE', `/api/entries/${id}?onBehalfOf=dg_owner`);
      assert.equal(removed.status, 403, 'never delete for someone else');
      assert.equal((await this.call(helper, 'DELETE', `/api/entries/${id}`)).status, 403);
      await this.call(owner, 'POST', '/api/delegates/remove', { username: 'dg_helper' });
      assert.equal((await this.createOnBehalf(helper)).status, 403, 'taken back');
      console.log('✓ delegation: acting on behalf of a card owner');
    } finally {
      this.server?.close();
      await this.stopIam();
      await this.database.close();
    }
  }
}

await new DelegationTest().run();
