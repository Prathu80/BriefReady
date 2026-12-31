# ScopeGuard comparison: 2.1 Part 2 test report (31 December 2026)
`npm test`: 167 of 167 passed (35 new cases in `tests/match.test.ts`).
Run with a local zod 3.25 `zod/v4` stand-in and TypeScript 6.0, not the project's locked packages (no registry access).
Type errors: none reported for scope.ts or match.ts; the full project type check could not run (React/Next types missing).
NOT run: `npm run build`, `npm run e2e`, any real Gemini call.

The 35 cases were written alongside the rules, so passing them is **not** an accuracy measure.

## 8 extra phrasings, not tuned for
| Approved | Update | Result |
| --- | --- | --- |
| reset their password | recover a forgotten password | modified (acceptable, noisy) |
| book appointments | schedule visits | new (wrong) |
| Show product prices | Display the cost of each item | nothing detected (wrong) |
| upload documents | attach files | new (wrong) |
| Contact form | send us a message | new (wrong) |
| pay online | Accept UPI | nothing detected (wrong) |
| sign in | Allow social login | expanded (right) |
| Photo gallery | Scrap the pictures section | nothing detected (wrong) |

## Limits
- Meaning is matched from a short hand-written synonym list and shared words. No embeddings, no AI comparison.
- English only.
- Removal needs explicit wording; leaving something out of an update is not treated as removal.
- Short instructions without words such as add, need or want can be skipped silently.
