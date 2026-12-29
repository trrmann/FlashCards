# FlashCards: site data per request (task-492)

- Fault: one `siteData` object served every request, so a signed-in person's name could appear on another page
  (overlapping requests, or a failed name lookup).
- Fix: `userContextMiddleware` creates the site data for each request; the page routes use `res.locals.siteData`.
- Check: `npm run test:site-data`. No schema, configuration or API change.
- Rollback: release the previous version (v0.13.0).
- Release: v0.13.1 on 2026-12-28 22:14 ET, standing "Activate" approval (owner). Platform backup first. Health 200, login
  page 200, anonymous entries 401. Signed-in checks with both Claude logins passed (login, entries, admin users, logout).
