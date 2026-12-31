# BriefReady 2.2 Part 1: technical audit (31 December 2026)

## 1. Executive summary
**Release recommendation: NOT APPROVED (BLOCKED).** Dependencies could not be installed, so type check, build, browser tests and live Gemini are unverified. Three demo-mode defects were found and fixed. This audit reviewed code largely written by the same assistant, so it is not independent.

| Area | Status |
| --- | --- |
| Dependency install / audit | BLOCKED |
| Type check | BLOCKED |
| Unit, API-handler and rule tests (stand-in zod) | PASS |
| Component tests | NOT TESTED (none exist) |
| Browser tests, production build | BLOCKED |
| Live Gemini | BLOCKED (no key, host unreachable) |
| Security review | WARNING |

## 2. Architecture
Next.js 16 App Router, React 19, TypeScript, Zod, Tailwind 4, Cytoscape. Projects live in browser Local Storage.
- `src/app`: pages (projects, client link, settings) and API routes `analyze`, `translate`, `share`, `health`.
- `src/lib`: `gemini` (server call), `schema`, `analyze`, `demoExtract`, `verify`, `commitment` (classification), `scope`, `estimate`, `graph`, `health`, `brief`, `share`, `http`.
- `src/components`: UI. `tests` (unit), `tests/live` (real API), `e2e/run.py` (browser).
- Variables: `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS`, `GEMINI_RETRY_MS`, `GEMINI_API_BASE`, `NEXT_PUBLIC_MAX_REQUEST_CHARS`, `SHARING_ENABLED`, `SHARE_FILE`, `TRUSTED_PROXY_HOPS`.
- Deployment: `render.yaml`; no file uploads anywhere in `src`.

## 3. Dependencies
Node 22.24.0 (requires >=22.6; Next requires >=20.9), npm 10.9.9. `package.json` matches the lockfile root (lockfile v3, versions aligned); all non-bundled entries have integrity hashes. Lockfile not regenerated. `npm ci`: **FAIL** here, `npm error Exit handler never called!`; the log shows `ENOTFOUND registry.npmjs.org`. `npm audit`: BLOCKED, same cause. Conflicts and vulnerabilities: NOT TESTED.

## 4. TypeScript
`npm run typecheck`: exit 2 (BLOCKED by missing React, Next and Node types). With stand-ins the errors seen are consistent with those missing types, but this cannot prove there are no real ones. All 68 `.ts/.tsx` files under `src` parse with no syntax errors. An unused-declaration pass reported none.

## 5. Gemini integration
Reviewed: key read server-side and sent in a header; HTTPS enforced; timeout covering one retry; 5xx/network retry; separate errors for key, quota, model, bad request, bad response. Covered by mocks only. Model and request shape were compared with Google's structured output documentation (stored copy of 2 November 2026). Live connectivity: **BLOCKED**.

## 6. Requirement extraction
BriefReady turns client project requests into briefs. It has **no applicant, qualification or experience matching**; none was added. "Mandatory vs preferred" corresponds to Confirmed vs Unclear. Gemini extraction: NOT TESTED. Demo rules on five examples:

| Input | Result |
| --- | --- |
| Form, gallery, budget, date | Found; gallery wrongly counted as content (fixed) |
| Mandatory booking, nice-to-have blog, 3 years experience | booking confirmed, blog unclear; experience ignored |
| "Something modern", payments later | All unclear |
| No mobile app; 5 pages vs one page | Negation misread and a disputed point confirmed (fixed) |
| Injection text plus "Maybe a chat" | Chat unclear (rules ignore instructions; says nothing about Gemini) |

## 7. Evidence verification (PASS for rules)
Quotes in the examples were exact slices of the input. Mock tests show invented quotes are discarded.

## 8. Classification
Demo score on the built-in set, before and after fixes: 19 labelled points, 15 found, 15 classified as expected, 0 wrongly Confirmed. **4 missed** (false negatives), including "Staff must upload product photos" and "UPI payments". The set is small and hand-made. Gemini accuracy: NOT TESTED.

## 9. Tests
| Run | Total | Passed | Failed | Skipped |
| --- | --- | --- | --- | --- |
| `npm test`, stand-in zod 3.25 `zod/v4`, TypeScript 6.0 | 260 | 260 | 0 | 0 |
| `npm test`, clean copy without dependencies | 57 reported | 35 | 22 (missing packages) | 0 |
| `npm run test:live` | 6 | 0 | 0 | 6 (no key) |
| `npm run e2e` | not started | | server did not start | |

The stand-ins differ from the locked zod 4.6.7 and TypeScript 5.9.3.

## 10. Production build (BLOCKED)
`npm run build`: exit 127, `next: not found`. No build warnings or runtime behaviour observed.

## 11. Security (WARNING)
No key patterns found by text search; only `.env.example` present and it holds no secret; `.gitignore` covers env files. No `dangerouslySetInnerHTML`, `eval` or upload handling found. Server logs record error type only. CSP and other headers are configured (not tested over HTTP).
- Medium: CSP allows inline scripts.
- Medium: no accounts; a share link is the only access control.
- Medium: `render.yaml` does not set `TRUSTED_PROXY_HOPS`, so rate limits are shared by all users there.
- Dependency vulnerabilities: NOT TESTED, so "no critical or high issues" cannot be claimed.

## 12. Files modified
`src/lib/demoExtract.ts`, `src/lib/verify.ts`, `tests/audit-2.2.test.ts` (new), this report. The input ZIP was not overwritten (SHA-256 `0c4d76ee77f5fd986ce97e59f378902e42bb4c405381ae472ec22525686793f8`, unchanged).

## 13 and 14. Errors found and fixed
1. "We do not need a mobile app" read as needing one. Fixed; kept as a constraint.
2. "Photo gallery" counted as content supplied. Fixed.
3. A statement in a conflict stayed Confirmed under another category (applies to live results too). Fixed.

No test was removed or weakened. The first version of fix 1 failed its new test and was corrected.

## 15. Remaining blockers
Clean install, type check, build, browser tests, dependency audit, live Gemini, device testing, and 4 demo-rule misses.

## 16. Commands
`node -v`, `npm -v`, `npm ci --no-audit --no-fund`, `npm audit`, `npm test`, `npm run typecheck`, `npm run build`, `npm run e2e`, `npm run test:live`, `npm run accuracy`, `tsc -p . --noEmit [--noUnusedLocals --noUnusedParameters]`, plus text searches and a TypeScript parse of `src`.

## 17. To approve Part 1
On a connected computer with Node 22: copy `.env.example` to `.env.local`, set `GEMINI_API_KEY`, then
`npm ci && npm audit && npm run typecheck && npm test && npm run build && npm run e2e && npm run check:gemini && npm run test:live`
