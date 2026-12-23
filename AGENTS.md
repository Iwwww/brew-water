# Brew Water

## Structure and data

- Static React/Vite app; `src/main.tsx` owns hash routes. `src/domain.ts` implements water chemistry and dosing; `src/state.ts` defines the Zod backup schema and connects calculations to saved state. `src/ui.tsx` holds the shared mutable store, dialogs and form controls; changes to `app` require `update()` or `save()`.
- Preserve existing backups and local data: the storage key is `tea-water-lab:v1:` plus the deployment pathname, despite the Brew Water name. Empty measurements are unknown, not zero. Demo doses and safety/solubility warnings must remain distinguishable from real preparation instructions.
- The specification and calculation assumptions are documented in `TEA_WATER_SPEC.md` and `README.md`; use executable code and tests to resolve discrepancies.

## Checks and deployment

- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Run one unit test with `npx vitest run tests/core.test.ts -t 'test name'`.
- Browser tests require a separately running production preview: `npm run build && npm run preview -- --base /tea/`, then `npm run e2e`. Defaults: `http://localhost:4173/tea/` and `/usr/bin/chromium`; override with `TEST_URL` and `CHROMIUM`. The test uses an isolated browser context and writes artifacts to the system temporary directory.
- GitHub Pages serves the committed `docs/` directory, not `dist/`. After site changes run `npm run build:pages` and include the resulting `docs/` assets. Vite uses a relative base for project-path deployment.
- This repository currently tracks both `node_modules/` and `dist/`. `npm ci` replaces installed dependencies, and builds rewrite output directories; inspect Git status and avoid discarding existing changes in these paths.
