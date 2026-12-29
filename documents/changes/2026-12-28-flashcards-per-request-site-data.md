# FlashCards: site data per request (task-492)

- Fault: one `siteData` object served every request, so a signed-in person's name could appear on another page
  (overlapping requests, or a failed name lookup).
- Fix: `userContextMiddleware` creates the site data for each request; the page routes use `res.locals.siteData`.
- Check: `npm run test:site-data`. No schema, configuration or API change.
- Rollback: release the previous version (v0.13.0).
- Release: not released.
