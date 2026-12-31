# Gemini verification report (31 December 2026)
**Status: NOT verified against the real API.** No key was available and the build machine could not reach Google.

| Test | Real API or mock | Result |
| --- | --- | --- |
| `tests/live/gemini.live.ts` (3 tests) | Real | SKIPPED, not run |
| `tests/gemini.test.ts` (6 tests) | Mock | passed |
| Rest of `npm test` (126, includes earlier Gemini mocks) | Mock or no API | passed |
| `npm run e2e` (41) | Stand-in server | passed |

Also run: typecheck and build passed.

## Checked against documentation only
Model `gemini-3.8-flash` and the `generationConfig.responseFormat.text` request shape appear in Google's structured output page (https://ai.google.dev/gemini-api/docs/generate-content/structured-output, stored copy dated 2 November 2026).

## Changes
- One retry for a 5xx answer or dropped connection; clear "busy" message.
- Translation reports quota and key errors.
- Total cap of 30 live analyses a minute per server process (translation keeps its own 10).

## To verify
Put `GEMINI_API_KEY` in `.env.local`, run `npm run test:live`, and record the output here. It makes three or more calls. Then try `npm run accuracy` (not run in this part).

## Limits
Classification accuracy is unmeasured. Live model output varies, so a live test can fail on one run and pass on another. Retries can use extra quota. Live tests cover only English and Hindi, not Marathi.
