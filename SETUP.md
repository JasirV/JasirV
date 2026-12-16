# JasirV animated GitHub profile cards

All profile copy, stack items, projects, URLs and links are configured in `profile/config.json`.

## Local setup

```bash
npm install --no-audit --no-fund
npm run fetch
npm run render
npm run preview
```

Open http://localhost:4173. `npm run fetch` uses the `GITHUB_TOKEN` environment variable. Without it, fetching is skipped cleanly and cards that depend on live GitHub metrics are labelled **SAMPLE DATA**.

## GitHub Actions

Add the project to the repository named `JasirV` (the special repository that powers your profile README). The first install creates `package-lock.json`; commit it with the generated files. The workflow uses the built-in `GITHUB_TOKEN`; no personal token secret is needed. Ensure Actions are allowed to write repository contents in the repository's Actions settings.

## Photo

Add a square portrait at `profile/photo.jpg`. The renderer uses `sharp` to crop it to a 40×40 pixel grid. If no photo is present, it draws a neutral geometric placeholder.

## Before publishing

- Set `links.instagram` and `links.email` in `profile/config.json` to your actual public destinations.
- Replace the High Hydration repository-list URL with its exact repository URL when you confirm the repo name.
- Run `npm install` once in an internet-connected environment to create/refresh the exact `package-lock.json`, then commit it. This build environment had no package-registry network access, so a truthful full lockfile could not be resolved here.
