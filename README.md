# BriefReady
Nothing assumed. Nothing lost.

Turns vague client requests into clear project briefs. **Version 1.0** (all six parts).

Guides: [Demo walkthrough](docs/DEMO.md) · [Deployment](docs/DEPLOYMENT.md) · [Testing report](docs/TESTING.md)

## Run it
Needs Node.js 22.6 or newer.

    npm install
    cp .env.example .env.local   # optional (Windows: copy .env.example .env.local)
    npm run dev                  # http://localhost:3000

Other commands: `npm test`, `npm run typecheck`, `npm run build` then `npm start`, `npm run e2e`, `npm run accuracy`.

## Environment variables
| Name | Needed | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | For live AI | Server only. Without it, demo mode and the sample still work. |
| `GEMINI_MODEL` | No | Default `gemini-3.8-flash` |
| `GEMINI_TIMEOUT_MS` | No | Default 45000 |
| `NEXT_PUBLIC_MAX_REQUEST_CHARS` | No | Default 5000. Read at build time. |
| `GEMINI_API_BASE` | Leave unset | Used only by tests to point at a local stand-in. |

## Turn on live AI
1. Create a key at https://aistudio.google.com/apikey
2. Put it in `.env.local` as `GEMINI_API_KEY=...` and restart the server. Never commit this file.

Without a key, use **demo mode**: keyword rules, not AI, always labelled.

On Google's unpaid tier, submitted text may be used to improve products and seen by human reviewers. Use invented or anonymised requests.

## How analysis works
1. `POST /api/analyze` validates the input (title, category, 10 to 5,000 characters).
2. Gemini returns JSON that must match a Zod schema (one retry if it does not).
3. Points whose quote is not in the request are removed.
4. Commitment Check reads the clause around each quote. Tentative, conditional, optional, future, approval-dependent, preference, question or vague wording becomes Unclear. A clear "No ..." stays Confirmed.
5. Contradictions are marked Conflicting with both statements.
6. Categories with no evidence are added as Missing.

The label never depends on the model's confidence score alone.

## Managing requirements
Change a label, edit the description, add a note, mark resolved (removes it from open questions; the label stays) or undo. Changes you make are marked as yours in the brief.

Errors handled: missing or rejected key, unknown model, timeout, rate limit, blocked content, invalid answer, empty or over-long input.

## Checklist and client questions
The checklist adapts to the project category and reads both the requirements and the request text, so supplied details are not asked again. Questions are ranked Critical to Low and can be edited, deleted, added, answered and copied. Recording an answer does not change a requirement's label. The report can be copied or printed.

## Brief, trace and replies
1. **Brief tab:** edit any of 19 sections, add or remove sections, preview, copy, or **Export as PDF** (choose "Save as PDF" in the print dialog). Missing information reads "Not provided"; open points read "Awaiting client confirmation".
2. **Two-way trace tab:** see which sentences support the brief and which were not used, and jump from a requirement to its source.
3. **Client reply tab:** paste the reply, review the proposed changes, apply them. The original request is kept and every change is logged.
4. **Approval:** record that the client agreed. This is your note, not a signature.

## Other features
Dashboard statistics, project search and delete, checklist, editable briefs, settings with backup, responsive layout.

## Project intelligence (2.0 part 1)
Each project page shows risks, suggested considerations and dependencies, and each requirement shows its kind and whether a person should check it.
Risks and dependencies come from rules in `src/lib/intelligence.ts`. Suggestions come from the same rules and, in live mode, from the same single Gemini call. They are never counted as requirements and are kept only if their quote is in the request.

## Architecture
    browser ── localStorage (projects, draft, backup)
       │ POST /api/analyze  {title, category, request, mode}
    server ── Zod input check ── rate limit
       ├─ live: Gemini ── Zod output check
       └─ demo: keyword rules
                 └── quote verification + Commitment Check + conflict rules ── requirements

Checklist, questions, brief, trace and reply comparison run in the browser from the saved project.

## Structure
    src/app            pages, /api/analyze, /api/health
    src/components     shell, request form, requirement view, shared UI, store
    src/lib            schema, gemini client, verification, commitment rules, manual edits, demo rules, brief composer
    tests, e2e         unit and engine tests; browser and API tests
    scripts            accuracy check

## Data and privacy
Projects stay in the browser's localStorage. The request text goes to the server when analysed and, in live mode, to Google. The server does not store it and does not log request text. Settings can delete all browser data.

Security headers (content policy, no framing, no referrer) are set in `next.config.mjs`. The policy allows inline scripts, which Next.js needs.

## Limitations
- Live Gemini calls have not been verified with a real key.
- Demo rules recognise a fixed list of words and miss many requests.
- No login or sync; anyone using the same browser profile can see saved projects.
- The guard rules are heuristics. They can over-flag, and they cannot catch every wrong meaning.
- Rules are written for English.
- The rate limit (10 per minute) is per server process and relies on the forwarded IP header.

## Disclosure
Built with significant AI assistance (Claude, by Anthropic). Uses Next.js, React, Tailwind CSS, Zod, Source Sans 3 and the Google Gemini API.

## ScopeGuard (2.0 part 2)
Record client approval on the Brief tab, open the **ScopeGuard** tab and set the baseline (confirmed requirements only). Paste new instructions to see changes, suggested impact and a report. Decisions never edit a baseline; **Create version** adds a new one from accepted changes.
Change detection and impact use rules in `src/lib/scope.ts`. In live mode Gemini only helps identify categories.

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

## 2.1 final: status
Not production ready: build, type check, browser, device and real Gemini tests are incomplete. See `docs/TESTING.md`, `docs/DEPLOYMENT.md`, `docs/SECURITY_REPORT.md`.

## 2.1.1 final
See docs/SECURITY_REPORT_2.1.1.md. Next: npm ci, typecheck, build, e2e on a connected computer.

## 2.2 Part 1: Gemini reliability
Run `npm run check:gemini` to test the key and model with real requests. Real verification is still outstanding: see docs/TESTING.md.
