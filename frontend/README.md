# B2E Products — Web

React 19 + TypeScript + Vite front end for the product catalog. See the repository root README for running the whole project and `docs/ARQUITETURA.md` for the design decisions.

| Script | What it does |
|---|---|
| `pnpm dev` | Dev server at http://localhost:5173 (expects the API at `VITE_API_URL`) |
| `pnpm build` | Type check (`tsc -b`) and production build |
| `pnpm lint` | Biome: lint, formatting and import order |
| `pnpm lint:fix` | Same, applying the safe fixes and formatting |
| `pnpm test` | Unit and component tests (Vitest + Testing Library) |
| `pnpm test:e2e` | End-to-end tests (Playwright) against a running API and database |
