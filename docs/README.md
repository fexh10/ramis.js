# Ramis.js Documentation

The documentation site is a separate Next.js / Fumadocs application. It has its own dependencies and does not change the library's published API.

## Local development

From the repository root:

```bash
npm ci
npm run build
cd docs
npm install
npm run dev
```

The site installs the local built package via `ramisjs: file:..`. Keep the library's `dist/` available before installing dependencies. For now the site does not render a live Ramis presentation; interactive examples will be introduced in a later phase.

## Checks

```bash
npm run typecheck
npm run build
```

GitHub Actions runs the documentation build separately from library CI. Set Vercel's Root Directory to `docs` when deploying this app; the local library dependency requires the repository root during installation, so a deployment build must be configured accordingly.

The site currently uses server rendering and Fumadocs' default search. Static export with client-side search is a follow-up improvement, not enabled by this foundation.
