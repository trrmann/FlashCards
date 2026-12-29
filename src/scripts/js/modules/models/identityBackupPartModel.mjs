/**
 * The IAM's identity backup part, the route it serves for the recovery service (task-421 step 4):
 * `GET /v1/backup/part` and `POST /v1/backup/part/apply`. It carries what `/v1/admin/backup` carries, so
 * FlashCards' backup file (format 4.0) does not change. Used only with FLASHCARDS_IAM_BACKUP_PART=true; the IAM
 * needs IAM_BACKUP_PART=true. The caller's token is the signed-in platform admin's or a service account's.
 *
 * Not a `ServiceModel` subclass yet: its ServiceDirectory lists core projects only, so it refuses FlashCards.
 */

import { IamClient, IamClientError } from 'platform-iam/client';

/** FlashCards' model of the identity backup part, over its IAM client (which goes through the queue). */
export class IdentityBackupPartModel {
  static PATH = '/backup/part';

  #client;

  /** @param {object} options @param {IamClient} options.client */
  constructor({ client }) {
    this.#client = client;
  }

  /**
   * The identity part of a backup. An answer without one is an error, never a backup without users.
   * @param {string} token
   */
  async exportPart(token) {
    const answer = await this.#client.call('GET', IdentityBackupPartModel.PATH, {
      token,
      timeoutMs: IamClient.BACKUP_TIMEOUT_MS,
    });
    if (!answer?.part?.data) {
      throw new IamClientError(502, 'The sign-in service answered no identity backup part');
    }
    return answer.part;
  }

  /**
   * Restore the identity part.
   * @param {string} token
   * @param {object} part
   * @returns {Promise<{imported: object, warnings: string[], user_id_map: object}>}
   */
  applyPart(token, part) {
    return this.#client.call('POST', `${IdentityBackupPartModel.PATH}/apply`, {
      token,
      body: { part },
      timeoutMs: IamClient.BACKUP_TIMEOUT_MS,
      maxWaitMs: IamClient.BACKUP_TIMEOUT_MS,
    });
  }
}

export default IdentityBackupPartModel;
