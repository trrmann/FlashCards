/**
 * The backup part routes for the recovery service (task-421 step 4): `GET /v1/backup/part`, `POST /v1/backup/part/check`
 * and `POST /v1/backup/part/apply`, behind FLASHCARDS_BACKUP_PART (off: every route answers 404; the
 * `/api/admin/backup` routes keep working). Rights: an administrator or a service account holding `backup.export`
 * (read, check) or `backup.import` (apply).
 */

import express from 'express';
import { BaseRouter } from './baseRouter.mjs';
import { backupService } from '../auth/backupService.mjs';
import { FlashCardsBackupPart } from '../auth/flashCardsBackupPart.mjs';
import { IdentityGateway } from '../identity/identityGateway.mjs';

/** The part routes. */
export class BackupPartRouter extends BaseRouter {
  /**
   * @param {object} [options]
   * @param {FlashCardsBackupPart} [options.part]
   * @param {object} [options.database]
   */
  constructor({ part = new FlashCardsBackupPart({ backups: backupService }), database } = {}) {
    super(database);
    this.part = part;
  }

  /** Flag off: the routes do not exist. */
  gate(req, res, next) {
    return this.part.enabled
      ? next()
      : res.status(404).json({ status: 'error', message: 'Not found' });
  }

  /** Routes call the part at request time: BaseRouter registers them before this subclass's fields exist. */
  registerRoutes() {
    const gate = (req, res, next) => this.gate(req, res, next);
    const exporter = this.requireAdminOrRight('backup.export');
    const importer = this.requireAdminOrRight('backup.import');
    const body = express.json({ limit: '50mb' });
    this.router.get(
      '/part',
      gate,
      exporter,
      this.answer(async () => ({ part: await this.part.exportPart() }))
    );
    this.router.post(
      '/part/check',
      gate,
      body,
      exporter,
      this.answer((req) => this.part.checkPart(req.body?.part))
    );
    this.router.post(
      '/part/apply',
      gate,
      body,
      importer,
      this.answer((req) => this.part.applyPart(req.body?.part))
    );
  }

  /** A handler answering `{ status: 'success', ...result }`, errors through the gateway's mapping. */
  answer(work) {
    return async (req, res) => {
      try {
        return res.status(200).json({ status: 'success', ...(await work(req)) });
      } catch (error) {
        return IdentityGateway.respond(res, error, 'Backup part failed');
      }
    };
  }
}

export default BackupPartRouter;
