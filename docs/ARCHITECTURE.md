# Architecture

## 2.1 modules
Browser Local Storage holds projects. Pure functions in `src/lib`: `analyze`/`verify`/`commitment` (requirements), `scope`/`match` (ScopeGuard), `estimate`, `deps`/`graph`, `suggestions`, `health`, `brief`, `trace`, `reply`, `i18n`. Server routes: `analyze` and `translate` (Gemini, key stays on the server), `share` (JSON file, one server). `docs/schema.sql` is design only.

Next.js app. Projects live in the browser's Local Storage, so each browser has its own data.
- Browser: rules and screens in `src/lib` and `src/components` (requirements, brief, ScopeGuard, estimator, graph, health).
- Server: `/api/analyze` and `/api/translate` hold the Gemini key; `/api/share` stores shared snapshots in one JSON file (off by default).
- There are no accounts and no database. Client links are bearer tokens: whoever holds one has its access.
