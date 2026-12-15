/**
 * Identity gateways (IAM phase 3c) and the factory that picks one for the environment.
 */

import { IdentityGateway, IdentityError } from './identityGateway.mjs';
import { SealedFetch } from 'platform-framework/sealed';
import { RemoteIdentityGateway } from './remoteIdentityGateway.mjs';

/** Builds the identity gateway for the environment: IAM over HTTP, directly or through a sealed inbox. */
export class IdentityGatewayFactory {
  /**
   * The gateway to the IAM service over HTTP at IAM_URL (there is no in-process IAM; iam-service MIGRATION.md L3).
   * @param {object} [env=process.env]
   * @returns {RemoteIdentityGateway}
   */
  static createIdentityGateway(env = process.env) {
    if (!env.IAM_URL) {
      throw new Error('IAM_URL is not set; FlashCards signs users in through the IAM service');
    }
    if (!env.IAM_CLIENT_SECRET) {
      throw new Error('IAM_URL is set but IAM_CLIENT_SECRET is not');
    }
    return new RemoteIdentityGateway({
      baseUrl: env.IAM_URL,
      appKey: env.IAM_CLIENT_ID || IdentityGateway.APP_KEY,
      clientSecret: env.IAM_CLIENT_SECRET,
      fetch: IdentityGatewayFactory.sealedFetch(env),
    });
  }

  /**
   * When IAM is reachable only through a queue's sealed inbox (Render app, IAM on shelondra; task-474), every IAM call is
   * sealed to IAM's public key and carried by the queue: set IAM_SEALED_INBOX_URL (the queue's origin) and
   * IAM_SEALED_PUBLIC_KEY (IAM's published key). Without both, IAM is called directly.
   * @param {object} env
   * @returns {typeof fetch | undefined}
   */
  static sealedFetch(env) {
    if (!env.IAM_SEALED_INBOX_URL && !env.IAM_SEALED_PUBLIC_KEY) {
      return undefined;
    }
    if (!env.IAM_SEALED_INBOX_URL || !env.IAM_SEALED_PUBLIC_KEY) {
      throw new Error(
        'IAM_SEALED_INBOX_URL and IAM_SEALED_PUBLIC_KEY are set together or not at all'
      );
    }
    return new SealedFetch({
      inboxUrl: env.IAM_SEALED_INBOX_URL,
      recipientPublicKey: env.IAM_SEALED_PUBLIC_KEY,
    }).fetch;
  }
}

export { IdentityGateway, IdentityError, RemoteIdentityGateway };
