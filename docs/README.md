# Ramis.js Documentation

The documentation site is a separate Next.js / Fumadocs application. It has its own dependencies and does not change the library's published API.

## Local development

From the repository root:

```bash
npm ci
npm run build
cd docs
npm ci --no-audit --no-fund
npm run dev
```

The site uses the local package through `ramisjs: file:..`. Build the library before starting the site or validating it, so the previews resolve the current public exports and stylesheet from `dist/`. The home page and guides include live presentations.

## Checks

```bash
npm run build
npm run typecheck
```

GitHub Actions runs the documentation build separately from library CI.

The site currently uses server rendering and Fumadocs' default search. Static export with client-side search is a follow-up improvement, not enabled by this foundation.

## Deploy to Vercel

Import the GitHub repository and configure the project:

- Framework preset: Next.js.
- Root Directory: `docs`.
- Include source files outside the Root Directory: enabled.
- Node.js version: 24.x.
- Production branch: `main`.
- Install and build commands: use the defaults from `docs/vercel.json` (do not override them in the dashboard).
- Environment variable `SITE_URL`: the canonical production origin, for example `https://ramisjs.vercel.app`. Set it for Production and Preview.

The install command installs and builds the library from the repository root before installing documentation dependencies. The site uses the local library rather than the npm registry. Preview deployments are excluded from indexing. Changes to `main` deploy to production; other branches can be deployed as previews.
