# BriefReady: handoff (31 December 2026)

## Paste this with the ZIP and this file
> Continue the BriefReady project. Read HANDOFF.md, PROJECT_PROGRESS.md and README.md, inspect the code, then run the tests before changing anything. Do not rebuild it or remove working features. Do only the part I give you next, test it, update the docs and HANDOFF.md, and give me a new ZIP. Never claim something works unless you tested it. If no next part is given, tell me the current state and wait.

## Project
Hackathon app, tagline "Nothing assumed. Nothing lost." It turns vague client requests into clear project briefs.
Stack: Next.js, TypeScript, Tailwind CSS, Zod, Google Gemini (server only), browser Local Storage.

## Where work stopped
| Stage | State |
| --- | --- |
| Version 1, Parts 1 to 6 | Built |
| 2.0 Part 1: project intelligence | Built |
| 2.0 Part 2: ScopeGuard | Built |
| 2.0 Part 3: Smart Project Estimator | Built |
| 2.0 Part 4: Relationship graph | Built |
| 2.0 Part 5: Languages and collaboration | Built |
| 2.0 Part 6: Health and final integration | Built (latest: briefready-2.0-final.zip) |

## 2.1 Part 2 (latest: briefready-2.1-part2.zip)
Rule-based semantic matching in `src/lib/match.ts`; see `docs/SCOPE_TEST_REPORT.md`. To verify: `npm install`, `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e`. Not done: AI-assisted comparison. Real Gemini is still unverified.

## 2.1 Part 3 (latest: briefready-2.1-part3.zip)
Hindi/Marathi tentative rules, better detection, translate request/questions/brief. See `docs/MULTILINGUAL_TEST_REPORT.md`. Next: run `npm run test:live` with a key and record the output; then build and e2e.

## 2.1 Part 4 (latest: briefready-2.1-part4.zip)
Harder sharing, client approval/rejection requests and comments, 30 s refresh. See `docs/SECURITY_REPORT.md` and `docs/SHARING_DEPLOYMENT.md`. Database and accounts are design only. Build, e2e and two-browser test still to run.

## 2.1 Part 5 (latest: briefready-2.1-part5.zip)
`src/lib/deps.ts` (dependencies), `src/lib/suggestions.ts` (review), graph checks, dependency view, exact-sentence links. Dependency rules are English only and not AI. Build, e2e, rendering and clicking through the UI are untested.

## 2.1 final (latest: briefready-2.1-final.zip)
All planned parts written. 222 offline tests pass. Outstanding: the commands in `docs/TESTING.md`, device checks, real Gemini.

## Run it
Node.js 22.6 or newer.

    npm install
    cp .env.example .env.local     # Windows: copy .env.example .env.local
    # add GEMINI_API_KEY in .env.local
    npm run dev

The ZIP has no API key. Each person creates their own at https://aistudio.google.com/apikey. Never share `.env.local`.

## Check before changing anything
| Command | Result at handoff |
| --- | --- |
| `npm test` | 132 passed |
| `npm run typecheck` | passed |
| `npm run build` | passed |
| `npm run e2e` | 41 passed (needs Python: `pip install playwright pypdf`, `playwright install chromium`) |

## Where the code is
| Path (in src/) | Purpose |
| --- | --- |
| app/api/analyze | AI analysis, validation and rate limit |
| app/api/translate, app/api/share | AI translation; client sharing |
| lib/gemini.ts, analyze.ts, schema.ts | Gemini call and Zod schemas |
| lib/verify.ts, commitment.ts | Quote checks, Commitment Check, conflicts |
| lib/demoExtract.ts, demo.ts | Demo rules and sample project |
| lib/checklist.ts, questions.ts | Checklist and client questions |
| lib/brief.ts, trace.ts, reply.ts, edit.ts | Brief, Two-way Trace, replies, manual edits |
| lib/intelligence.ts | Risks, suggestions, dependencies |
| lib/scope.ts, components/ScopeGuard.tsx | ScopeGuard |
| lib/estimate.ts, components/Estimator.tsx | Estimator |
| lib/graph.ts, components/RelationshipGraph.tsx | Relationship graph |

## Rules to keep
- AI output or suggestions never become Confirmed without evidence in the client's words.
- Demo (rule-based) results are always labelled as not AI.
- The API key stays on the server.
- A scope baseline is never edited; changes make a new version.

## Not done or not verified
- No real Gemini call has been confirmed in development. Do this first.
- Vercel deployment has not been confirmed. No real-phone, Safari or Firefox testing.
- The browser tests do not specifically check the intelligence panel.
- ScopeGuard matches shared English words, so synonyms show as new changes. Its counts are not on the main dashboard.
- Intelligence: no dependency diagram, and suggestions cannot be accepted into requirements.
- Demo rules know a limited set of words.
- Older docs: README's version line and docs/TESTING.md still show version 1 figures. The table above is current.

## 2.0 Part 3: Smart Project Estimator (31 December 2026)
Estimator tab on each project. Uses the latest scope baseline, or confirmed requirements if there is none. Fixed keyword and hour rules in `src/lib/estimate.ts` (no AI, no market data): complexity, effort by area, editable team, hours and rate, phase timeline with dependencies and critical path, unsaved what-if, and a copyable report.

Limits: English keywords only; hour values are uncalibrated planning defaults; database, security and similar areas are shown as feature tags, not separate hour lines; no estimation-specific test in `npm run e2e`; team changes use a simple rule (each extra person counts as 0.8).

## 2.0 Part 4: Requirement Relationship Graph (31 December 2026)
Graph tab on each project (cytoscape 3.35.1). `src/lib/graph.ts` builds it from the project's statements, requirements, questions, dependency rules, acceptance criteria and approval. Zoom, pan, filters, search, node details, neighbour highlight, verify suggested links, PNG export and a print report.

Limits: dependencies come only from the existing keyword rules, so chains appear only where those rules connect features (the graph does not invent a registration to dashboard chain); "implemented by" and "validated by" are suggestions from matching wording; feature, dependency and question nodes follow the rules, not AI; source evidence opens the Two-way trace page without scrolling to the sentence; over 250 nodes uses a grid layout; no graph test in `npm run e2e`.

## 2.0 Part 5: Languages and client collaboration (31 December 2026)
Collaborate tab (developer), `/client#token` page (client), `/api/share`, `/api/translate`.

Turn sharing on with `SHARING_ENABLED=true` (optional `SHARE_FILE`, default `.data/shares.json`). It needs ONE Node server with a persistent disk and HTTPS. It does not work on Vercel or across several servers.

Security: random 256-bit tokens, only hashes stored server side, separate client and developer keys, expiry 1 to 30 days, revocation, sharing only on request. There are no accounts: whoever holds a link has its access. The developer key lives in the browser; if it is lost or "Forget link" is used before revoking, the link lasts until expiry. Rate limits are global and in memory. No security review done.

For multi-user or serverless use: add sign-in and a database (e.g. Postgres) behind `src/lib/share.ts`.

Limits: live Gemini translation and Hindi/Marathi analysis never tested; demo (rule) analysis understands English only; offline Hindi/Marathi covers client-page labels and unedited standard questions, not requirements, custom questions or the brief; custom question translation is not offered; language detection is a word heuristic; notifications appear only on the Collaborate tab after load or Refresh; accepted answers are copied by hand to Client reply; "Draft" means no link yet. Translation checks numbers and names, not meaning.

## 2.0 Part 6: Project health and final integration (31 December 2026)
Health tab: readiness, explained score, Definition of Ready, risk radar, decision tracker, links to all tools, final report download. See docs/ARCHITECTURE.md, TESTING.md, DEMO.md, DEPLOYMENT.md. These supersede older figures above.

Incomplete: no accounts or database; client sharing does not run on Vercel; accepted answers are applied by hand via Client reply; demo analysis is English only; Gemini untested; no broad redesign of older screens; scoring weights are uncalibrated.

## 2.1 Part 1: Gemini reliability (31 December 2026)
Retry and error handling improved; mocked tests added; `npm run test:live` added. Real Gemini is still NOT verified: see docs/GEMINI_VERIFICATION.md. Part 1 stays open until the live test passes. Do not start Part 2 before that.

## 2.1.1 security fix
See docs/SECURITY_FIX_2.1.1.md. New setting TRUSTED_PROXY_HOPS.

## 2.1.1 final
See docs/SECURITY_REPORT_2.1.1.md. Next: npm ci, typecheck, build, e2e on a connected computer.

## 2.1.2
Proxy identity fix: docs/PROXY_FIX_2.1.2.md.

## 2.2 Part 1: Gemini reliability
Run `npm run check:gemini` to test the key and model with real requests. Real verification is still outstanding: see docs/TESTING.md.

## 2.3 (2.2 Part 2)
See docs/PART2_REPORT.md.
