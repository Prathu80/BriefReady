# Testing: actual results, 31 December 2026
| Command | Result |
| --- | --- |
| `npm test` | **Passed**, 222/222 (offline and mocked), using a local zod 3.25 `zod/v4` stand-in and Node 22 |
| `npm run typecheck` | **Failed to complete**: React, Next and Node type packages not installed |
| `npm run build` | **Failed**: `next` not installed |
| `npm run e2e` | **Failed**: no build, server did not start |
| `npm run test:live` (real Gemini) | **Not run**: no key, no network |
| `npm audit` | Not run |

## Real Gemini: nothing verified
English, Hindi, Marathi, mixed, contradiction, missing-item, question and translation behaviour are all unverified against the real API. `tests/live` covers analysis; translation has no live test.

## Devices: nothing tested
Check by hand on Android Chrome, iPhone Safari, desktop Chrome, Firefox and a tablet: menu/sidebar, forms, stat tables, graph pan/pinch/tap, confirm dialogs, Print/PDF, button size, sideways scrolling, client link page.

## To finish
`npm install && npm run typecheck && npm test && npm run build && npm run e2e && npm run test:live`, then record results here. No browser tests were added for the features from 2.1 Parts 2 to 5.

## 2.2 Part 1: Gemini (31 December 2026)
**Real Gemini integration is NOT verified. No request reached Gemini.**

| Test | Type | Result |
| --- | --- | --- |
| `npm test` | Mocked and offline, stand-in `zod` | 256 passed, 0 failed |
| `npm run test:live` | Real | 6 skipped (no key) |
| `npm run check:gemini` without a key | Real | Failed: key not set |
| `npm run check:gemini` with a dummy key | Real attempt | Failed: host not reachable |
| `npm ci`, `typecheck`, `build`, `e2e` | | Not rerun for this part |

Mocked "classification" tests check the app's rules, not Gemini's accuracy.
Model name and request shape match Google's page https://ai.google.dev/gemini-api/docs/generate-content/structured-output (stored copy of 2 November 2026).
To verify: put the key in `.env.local`, then `npm ci && npm run check:gemini && npm run test:live && npm run accuracy`.
