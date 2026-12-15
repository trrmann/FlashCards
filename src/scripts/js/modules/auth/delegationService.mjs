/** Who may manage whose cards (CardDelegation), kept in the IAM through the identity gateway. */

import { CardDelegation } from '../domain/cardDelegation.mjs';

/** Who may manage an owner's cards on the owner's behalf. */
export class DelegationService {
  /** The accounts that may manage this owner's cards: `[{ username }]`. */
  async delegates(identity, ownerId) {
    return (await this.#grants(identity, ownerId))
      .filter((grant) => CardDelegation.grantFor([grant], grant.user_id))
      .map((grant) => ({ username: grant.username }));
  }

  /** Let `username` manage the owner's cards. */
  async allow(identity, ownerId, username) {
    const delegate = await this.#user(identity, username);
    if (delegate.user_id === ownerId) {
      this.#refuse(400, 'You already manage your own cards');
    }
    await identity.grantResource({
      principal: { type: 'user', id: delegate.user_id },
      resource_type: CardDelegation.RESOURCE_TYPE,
      resource_id: ownerId,
      actions: [...CardDelegation.ACTIONS],
      granted_by: ownerId,
    });
  }

  /** Take that permission back. */
  async withdraw(identity, ownerId, username) {
    const delegate = await this.#user(identity, username);
    const grant = CardDelegation.grantFor(await this.#grants(identity, ownerId), delegate.user_id);
    if (!grant) {
      this.#refuse(404, 'That account has no access to your cards');
    }
    await identity.revokeResourceGrant(grant.resource_grant_id, ownerId);
  }

  /**
   * The owner's user id, when the delegate may act for them; otherwise refuses. The answer is the same for an
   * unknown owner and a missing grant, so usernames cannot be probed.
   */
  async ownerFor(identity, delegateId, username) {
    const owner = await identity.lookupUser(username);
    const allowed =
      owner && CardDelegation.grantFor(await this.#grants(identity, owner.user_id), delegateId);
    if (!allowed) {
      this.#refuse(403, 'You may not act on behalf of that user');
    }
    return owner.user_id;
  }

  #grants(identity, ownerId) {
    return identity.resourceGrants({
      resource_type: CardDelegation.RESOURCE_TYPE,
      resource_id: ownerId,
    });
  }

  async #user(identity, username) {
    const name = typeof username === 'string' ? username.trim() : '';
    const user = name ? await identity.lookupUser(name) : null;
    if (!user) {
      this.#refuse(404, 'User not found');
    }
    return user;
  }

  #refuse(statusCode, message) {
    throw Object.assign(new Error(message), { statusCode });
  }
}

export const delegationService = new DelegationService();
export default delegationService;
