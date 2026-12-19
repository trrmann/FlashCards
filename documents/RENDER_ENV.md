# Render environment management

The `render-env` command from the [server-service-management](https://github.com/trrmann/server-service-management) package (a dev dependency; its tests live there) is a small Node.js CLI for checking and managing Render service environment variables. It reads `RENDER_API_KEY` (or `RENDER_API_TOKEN`) from the project-root `.env` file, the process environment, or the local `secret-tool` keyring entry (`service=render-api`, `key=render-api`). Keep the API key in the ignored local `.env`; never commit it or put it in a Render service's own environment.

Run commands from this project directory:

```sh
npm run render:setup
npm run render:env -- check-token
npm run render:env -- services
npm run render:env -- list
npm run render:env -- check
```

`list` masks values. This project defaults to the `FlashCards` Render service; select another service by name or ID with `--service`.

```sh
npm run render:env -- get --key SESSION_SECRET
npm run render:env -- set --key SOME_KEY --value "$SOME_VALUE"
npm run render:env -- remove --key UNUSED_KEY --service service-name
npm run render:env -- generate-secret --bytes 32
```

`set` and `remove` write to Render. Check the target service and key before using them; environment changes can affect a running deployment. Avoid placing secret values directly in shell history. `generate-secret` prints a value to stdout and does not upload it. `check` uses this project's configured required-key list; use `--required-key KEY` to check additional keys.

This project's service name and required keys are in the `renderEnv` section of `package.json`.

## Working copy (task-476)

With `WORKING_COPY=on` the data is a copy in the application's own PostgreSQL (started inside the instance), loaded from master data on shelondra at start and
sent back every few seconds; the Render database is not used. Off by default. See platform-master-data `documents/WORKING_COPY.md` and platform-framework
`documents/APP_DATA_MOVE_DESIGN.md`.

| Variable                  | Value                                                                             |
| ------------------------- | --------------------------------------------------------------------------------- |
| `WORKING_COPY`            | `on`                                                                              |
| `WORKING_COPY_TOKEN`      | this application's data copy token (secret; KeePass "FlashCards data copy token") |
| `WORKING_COPY_INBOX_URL`  | `https://request-queue.onrender.com`                                              |
| `WORKING_COPY_PUBLIC_KEY` | master data's sealed public key                                                   |

Turn it off by removing `WORKING_COPY`; the application then reads the Render database again (changes made while it was on are only at master data). Request bodies are limited to 3 MB while it is on.

## Presence and the idle timeout (iam-service task-501)

No setting here. The pages of a signed-in user load `/iam-ui/iam-activity.js`, which posts the page path to `/api/presence` while the person is working; the app
sends those reports to the IAM in one batch about every 30 seconds. The IAM decides the idle timeout (default 1 hour, set under Active users in the management
site; unlimited allowed). Sessions are rolling: any request renews the 24-hour cookie. Nothing is stored in this database.
