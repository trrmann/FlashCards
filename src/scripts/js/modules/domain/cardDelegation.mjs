/**
 * Acting on behalf of a card owner: the owner lets another account manage their cards, and that account names the
 * owner with `?onBehalfOf=<username>`. Cards it creates belong to the owner. The grant is an IAM resource grant, and
 * only an explicit one counts (being an administrator is not enough).
 */
export class CardDelegation {
  static RESOURCE_TYPE = 'card-owner';
  /** What the owner gives, in the IAM's action words; never `delete`. */
  static ACTIONS = Object.freeze(['create', 'read', 'update']);
  static PARAMETER = 'onBehalfOf';

  /** What may be done for someone else, by method and path under /api/entries. Never delete, share or import. */
  static ALLOWED = Object.freeze({
    GET: /^\/($|metadata\/|[0-9a-f-]{36}(\/options)?$)/,
    POST: /^\/($|labels\/(rename|remove)$)/,
    PUT: /^\/[0-9a-f-]{36}$/,
  });

  /** Whether a delegate may call `method` on `path`. */
  static allows(method, path) {
    return this.ALLOWED[method]?.test(path) ?? false;
  }

  /** The delegate's unexpired grant among those on one owner's cards, or undefined. */
  static grantFor(grants, delegateId, now = Date.now()) {
    return grants.find(
      (grant) =>
        grant.user_id === delegateId &&
        this.ACTIONS.every((action) => grant.actions.includes(action)) &&
        (!grant.expires_at || new Date(grant.expires_at).getTime() > now)
    );
  }
}

export default CardDelegation;
