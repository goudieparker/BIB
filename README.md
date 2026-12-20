# bibregistry.com

The website for BIB Race Alerts. `node web/build.mjs` reads the public race list and writes the finished site to `web/dist`.
GitHub rebuilds and publishes it every night (`.github/workflows/site.yml`). To refresh it right away: Actions, "Publish website", Run workflow.

The pages in `docs/` are copied as they are, at the same addresses.
