# Progress

## Part 1: foundation (complete)
- [x] Next.js, TypeScript, Tailwind CSS
- [x] Shell with sidebar and top bar, seven pages, project detail page
- [x] Local storage with validation; loading, error and not-found states
- [x] Environment variable template
- [x] Unit tests, type check, production build, browser check

## Part 2: extraction engine (complete, live Gemini call not yet verified)
- [x] Request form with title, category, samples, clear, edit and re-analyse
- [x] Secure server route and Gemini client with Zod-validated structured output
- [x] 17 categories with ID, evidence, classification, confidence, explanation, location
- [x] Quote verification, assumption guards, gap detection, client questions
- [x] Labelled demo mode
- [x] Unit and engine tests; browser workflow against a local mock of Gemini
- [ ] **To do: run with a real API key and record accuracy on real requests**

## Part 3: classification and Commitment Check (complete)
- [x] Four classes: Confirmed, Unclear, Missing, Conflicting, each with its own panel
- [x] Commitment Check: tentative, conditional, optional, future, approval, preference, question, vague, negation
- [x] Rule-based conflicts (deadline, budget, page count, feature wanted and ruled out) plus evidence-backed model conflicts
- [x] Manual classification, description edits, notes, resolve, undo (15 steps); kept across re-analysis of unchanged text
- [x] 50 tests, including 22 realistic requests; browser run at desktop and mobile widths
- [ ] **Still to do: run with a real Gemini key** (tests use demo rules and hand-written model output)

### Bugs from Part 2 fixed here
- Different delivery times were both Confirmed
- "approx." or "Rs." split a sentence and hid an earlier "Maybe"
- "Preferably" was not detected; a following "Maybe later." was ignored

## Part 4: checklist and client questions (complete)
- [x] 18-topic checklist adapted to category (new: E-commerce store); eight core decisions kept
- [x] Missing essential/optional, incomplete, conflicting, unanswered and high-risk counts; Critical to Low priority
- [x] Questions with reason, related topic, priority and answer options; top five first
- [x] Edit, delete and restore, add, answer, reopen, copy one or all; kept across re-analysis
- [x] Client clarification report with copy and print
- [x] Tests for website, mobile, e-commerce and general requests; browser run at desktop and mobile widths
- [ ] **Still to do: run with a real Gemini key**

### Fixed in this part
- Re-analysis would have discarded new question data
- "Functional requirements: missing" appeared although features were given
- Deadline topic repeated the page-count conflict; "No payments" read as unsettled; "offline" read as a security issue
- Plain actions ("Staff should add items") did not count as features; report repeated lines

## Part 5: brief, Two-way Trace, Reply Round-trip (complete)
- [x] 19-section brief from project data; edit, remove, restore, add custom sections; preview; copy; print to PDF
- [x] User-recorded client approval, flagged when the brief changes afterwards
- [x] Two-way Trace: sentences used, open, replaced or unused; weak-evidence and modified lists; brief links to source
- [x] Client replies: analysed separately, reviewed before applying, original preserved; checklist and questions update
- [x] Change log with previous value, new value, reason, source and time
- [x] Local Storage: rename, delete with confirmation, recent projects, unsent draft kept across refresh
- [x] Unit and workflow tests; full browser run at desktop and mobile widths, including PDF export
- [ ] **Still to do: run with a real Gemini key**

### Fixed in this part
- Unreadable saved data could be overwritten by the next save (now backed up first)
- Re-analysis discarded the edited brief and history
- Resolved conflicts still showed "Awaiting client confirmation"; demo constraints showed as technology

## Part 6: final integration (complete except the items under "Still to do")
- [x] Sample project built by the real demo engine, with a sample client reply; opens from the dashboard
- [x] Security headers, request body size check, smaller Gemini schema
- [x] Skip link, Escape closes the mobile menu
- [x] 74 unit tests, 39 API and browser tests, accuracy script, type check, production build
- [x] README, demo, deployment and testing guides

### Fixed in this part
- "Delete all projects" left the unsent draft and backup copy in the browser
- Demo-mode client replies were not labelled as non-AI
- Definition of Done listed unrelated duties such as sending a logo
- Repeated lines in the brief and repeated Commitment Check warnings
- Demo rules read "approve the design" as a project objective

## Still to do (needs you)
- [ ] Run with a real Gemini key, then `npm run accuracy -- live`
- [ ] Deploy to Vercel and check the live site
- [ ] Try it on a real phone

## Known limitations
- Reply matching uses English word overlap; review proposed changes before applying
- Numbered answers follow the order on the Questions tab at the time the reply is analysed
- Once a reply is saved, the original request cannot be edited
- PDF export uses the browser's print dialog
- Browser-only storage: clearing site data deletes projects; no sync
- English only; heuristic rules; no ESLint setup

## BriefReady 2.0, Part 1: project intelligence
- [x] Hidden requirement suggestions, dependencies, explainable risk priorities, requirement kind and human-check flag
- [x] New conflict rules: design style, target platform, who can add/edit/delete/upload/post
- [x] 16 realistic requests plus an AI-suggestion guard test
- [ ] Not verified with a real Gemini key
- Limits: rules use English keyword lists; inconsistent feature descriptions beyond wanted/ruled out rely on Gemini; suggestions cannot be accepted into requirements yet

## BriefReady 2.0, Part 2: ScopeGuard
- [x] Versioned baseline, comparison, classification, impact suggestions, report, approval workflow, scope counts
- [x] 12 change scenarios, baseline tests, browser checks
- [ ] Not verified with a real Gemini key
- Limits: matching is by shared English words, so synonyms ("pictures" for "gallery") show as new; scope counts are per project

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

## 2.1 Part 2 (31 December 2026)
ScopeGuard matching upgrade, difference/evidence display, overview counts. 167 unit tests pass with stand-in packages; build and browser tests not run.

## 2.1 Part 3 (31 December 2026)
Multilingual rules and translation UI. 202 offline tests; real Gemini not run.

## 2.1 Part 4 (31 December 2026)
Sharing hardening, workspace updates, PostgreSQL and auth design. Build and browser tests not run.

## 2.1 Part 5 (31 December 2026)
Dependency detection, suggestion review, graph checks. 221 offline tests; no build or browser test.

## 2.1 Part 6 (31 December 2026)
Integration test, quieter polling, Vercel sharing guard, final docs. Completed: 2.1 features of Parts 1 to 5 (offline tested). Limits and results: docs/TESTING.md.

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
