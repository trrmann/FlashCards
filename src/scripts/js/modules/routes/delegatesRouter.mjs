/** /api/delegates: the signed-in user decides who may manage their cards. */

import { FlashCardsLog } from '../flashCardsLog.mjs';
import express from 'express';
import { BaseRouter } from './baseRouter.mjs';
import { delegationService } from '../auth/delegationService.mjs';

/** The /api/delegates routes. */
export class DelegatesRouter extends BaseRouter {
  /**
   * A handler that runs `work(identity, ownerId, username)` and answers with the owner's delegates.
   * @param {Function} work
   * @returns {Function}
   */
  static answer(work) {
    return async (req, res) => {
      try {
        const identity = BaseRouter.identity(req);
        const ownerId = req.session.userId;
        await work(identity, ownerId, req.body?.username);
        const delegates = await delegationService.delegates(identity, ownerId);
        return res.status(200).json({ status: 'success', delegates });
      } catch (error) {
        if (error.statusCode) {
          return res.status(error.statusCode).json({ status: 'error', message: error.message });
        }
        FlashCardsLog.error('Delegates error:', error.message);
        return res.status(500).json({ status: 'error', message: 'Failed to manage access' });
      }
    };
  }

  /** Register this router's routes. */
  registerRoutes() {
    const router = this.router;
    router.get(
      '/',
      this.requireAuth,
      DelegatesRouter.answer(async () => {})
    );
    router.post(
      '/',
      this.requireAuth,
      express.json(),
      DelegatesRouter.answer((identity, ownerId, name) =>
        delegationService.allow(identity, ownerId, name)
      )
    );
    router.post(
      '/remove',
      this.requireAuth,
      express.json(),
      DelegatesRouter.answer((identity, ownerId, name) =>
        delegationService.withdraw(identity, ownerId, name)
      )
    );
  }
}

export const delegatesRouter = new DelegatesRouter().router;
export default delegatesRouter;
