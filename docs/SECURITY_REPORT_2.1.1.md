# BriefReady 2.1.1 security report (31 December 2026)
**Not production ready:** dependencies could not be installed, so the app was never built or run. No independent review.

## Fixed (tested)
| Issue | Fix |
| --- | --- |
| Parallel processes overwrote shared data (21 of 48 responses survived before) | Lock file around each read-change-write; unique temp file, flushed; previous version kept as `.bak` |
| Invalid, negative or fractional `TRUSTED_PROXY_HOPS` accepted | 0 to 5 only; otherwise the three API routes return 500 |
| Ports and IPv4-mapped addresses split or distorted client identity | Normalised |
| Shared limits could be mistaken for per-user | `/api/health` reports `rateLimitScope`; documented |

Multi-proxy `X-Forwarded-For` reading was already correct; tests for 1, 2 and 3 proxies were added.

## Cross-site check is not authentication
It only refuses requests a browser labels `cross-site`. Scripts, older browsers and same-site subdomains are accepted. Access to shared data depends only on holding a link token.

## Remaining limitations
- No accounts or verified identity.
- With `TRUSTED_PROXY_HOPS=0` (and not on Vercel) all users share one rate limit. A hop count set with no real proxy lets callers forge addresses.
- Limits are per process and reset on restart.
- Storage: one machine and local disk only, **not multi-server safe** (network disks and containers sharing a volume are unsupported). Clearing a stale lock has a small race; a reused process ID can block writes until `<file>.lock` is deleted. Writes wait up to about 2 s, blocking that process, then return 503.
- `.bak` holds only one earlier version and is restored by hand.
- Not tested: real proxy, HTTP server, power loss, load, dependency audit, real Gemini.

## Command results
| Command | Clean copy (as delivered) | With local stand-in `zod` and TypeScript |
| --- | --- | --- |
| `npm ci` | Failed: `npm error Exit handler never called!` (no registry access here) | not applicable |
| `npm test` | 35 passed, 20 failed (no dependencies) | 247 passed, 0 failed, five runs |
| `npm run typecheck` | Failed, exit 2 (missing type packages) | not clean for the same reason |
| `npm run build` | Failed: `next: not found` | not run |
