# Multilingual test report: 2.1 Part 3 (31 December 2026)
**Multilingual support is NOT verified as complete. No real Gemini call was made (no key, no network).**

| What | Type | Result |
| --- | --- | --- |
| `tests/multilingual.test.ts`, 35 cases: detection, tentative/firm wording, fact checks | Offline rules | passed |
| Whole `npm test`, 202 tests | Offline, mocks | passed |
| `tests/live/gemini.live.ts`: Hindi, Marathi, mixed Hindi, mixed Marathi, English | Real Gemini | NOT run |
| Translation quality | Real Gemini | NOT tested |
| Build, browser tests, full type check | | NOT run |

Tests used a local zod 3.25 `zod/v4` stand-in, not the locked packages. Cases were written with the rules, so they do not measure accuracy.

## Unseen tentative phrases
First try: 2 of 8 were held back (6 would have passed as firm). Some patterns were then added; that is not a new measurement.
`बघू, ब्लॉग लागेल का ते` is one kind of phrasing the rules still miss.

## Limits
- Offline demo mode does not extract requirements from Hindi or Marathi.
- Offline conflict, budget and deadline rules are English only. Romanised Hindi/Marathi is only partly recognised.
- Language detection is a heuristic.
- The fact check compares numbers, currency signs and some product names, not meaning. It can reject a good translation (for example ₹ written as रुपये, or a number written in words).
