# 2.1.1 security fix report (31 December 2026)

## Fixed (each covered in `tests/routes.test.ts`, calling the real route handlers)
1. Bodies were read in full before the size check: now counted as they stream; 413 past the limit, 408 after 10 s.
2. Cross-site browser requests could reach the routes: refused when `Sec-Fetch-Site: cross-site`.
3. Analyze limit trusted any `x-forwarded-for`: forwarded addresses now count only with `TRUSTED_PROXY_HOPS` or on Vercel.
4. Translate and share had no per-client limit: added. Failed guesses and link creation are per client.
5. The key could be sent to any `GEMINI_API_BASE`, including plain HTTP: HTTPS or localhost only; model name checked.
6. Invalid UTF-8, non-object JSON and unexpected share errors give a plain error response; logs hold only the error type.

Existing Zod schemas were kept for field validation.

## Behaviour changes
- `TRUSTED_PROXY_HOPS` (new). Set 1 on Render. A wrong value weakens or merges limits.
- With no trusted proxy everyone shares one allowance: analyze 30, translate 10 a minute.
- Non-HTTPS custom Gemini addresses (other than localhost) are refused.

## Remaining limitations
- No accounts; anyone holding a link can use it.
- Limits are in memory per process, reset on restart, and the shared total can be used up by one caller without a trusted proxy (or by many addresses).
- Vercel address header behaviour is taken from its documentation, not tested.
- Cross-site check relies on the browser header; scripts are unaffected.
- Not run: build, type check of the whole app, e2e, real proxy, load test, dependency audit, independent review.
