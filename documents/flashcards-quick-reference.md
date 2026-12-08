# FlashCards quick reference

See the [architecture index](./OOP_ARCHITECTURE.md) for snapshot, scope and uncommitted prototype warning.

| Concern       | Current source                                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Entry         | `server.js` → `DatabaseFactory.createDatabase()` → `new Server(...).start()`                                                                                                   |
| Listener      | Development `PORT_DEV` or 2010; preview `PORT_PREVIEW` or 5010; production `PORT`, then `PORT_PROD`, then 8010                                                                 |
| Startup       | Identity starts before listen; database preparation then retries until ready or stopped. Requests before readiness receive 503 and `Retry-After: 5`                            |
| Database      | Regular `FlashCardsDatabase` and PostgreSQL session store; target guard checks dev/preview access. The working-copy path is explicitly refused                                 |
| Identity      | Production `IAM_URL` or `IAM_PROD_URL`; dev/preview have separate URLs and loopback defaults. Client secret is required by the gateway factory                                 |
| IAM transport | Direct HTTP by default; `IAM_SEALED_INBOX_URL` and `IAM_SEALED_PUBLIC_KEY` must be set together for sealed queue transport                                                     |
| Session       | Server-side `flashcards.session`, HTTP-only cookie, `sameSite=lax`, secure in production. Source has a development secret fallback; production must configure `SESSION_SECRET` |
| Health        | `/api/health` reports database health once readiness middleware lets the request through; it is not a continuous proof of IAM or all other dependencies                        |
| Files         | Local named SQL and schema; EJS pages, inline page scripts, local browser classes and IAM UI assets                                                                            |

The complete route listing is in [API_ENDPOINTS.md](./API_ENDPOINTS.md); compare the handlers before relying on
historical details. Backup and restore use JSON plus media ZIP and can have an identity step; see
[interactions](./flashcards-interactions.md#backup-and-restore). A working-copy prototype is not a working
offline replica, and current release or live environment state is not established by these documents.
