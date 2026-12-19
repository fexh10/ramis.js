# Ramis.js Documentation

The documentation site is a separate Next.js / Fumadocs application. It has its own dependencies and does not change the library's published API.

## Local development

From the repository root:

```bash
npm ci
npm run build
cd docs
npm install --no-audit --no-fund
npm run dev
```

The site uses the local package through `ramisjs: file:..`. Build the library before starting the site or validating it, so the previews resolve the current public exports and stylesheet from `dist/`. The home page and guides include live presentations.

## Checks

```bash
npm run build
npm run typecheck
```

GitHub Actions runs the documentation build separately from library CI. Set Vercel's Root Directory to `docs` when deploying this app; the local library dependency requires the repository root during installation, so a deployment build must be configured accordingly.

The site currently uses server rendering and Fumadocs' default search. Static export with client-side search is a follow-up improvement, not enabled by this foundation.
