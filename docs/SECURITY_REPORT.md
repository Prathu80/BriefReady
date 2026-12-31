# Sharing security review: 2.1 Part 4 (31 December 2026)
Own code review and offline unit tests. **Not an independent audit.** No HTTP, browser or load tests were run.

| Area | State |
| --- | --- |
| Token guessing | 256-bit tokens, format check, failed lookups limited (tested) |
| Cross-project access | Blocked (tested) |
| Exposure | Hashes and tokens not returned or stored raw (tested); client does not see decisions or history |
| Revoked / expired | Client blocked (tested); open client page clears on next refresh (not tested) |
| Rate limits | 60/min per link, 10 new links/min, 30 failures/min (tested) |
| Logging | The share route has no logging. Host or proxy logs are outside the app |
| Token leakage | Client token is in the URL fragment, so it is not sent in the request address |

## Open risks
- Anyone who reaches an enabled server can create links (10/min, 500 active).
- Developer key is in Local Storage; client link stays in browser history. Anyone holding either can use it.
- Limits are in memory and reset on restart. Failed-lookup and creation limits are shared by all callers, so they can be exhausted.
- A request with no declared length is read in full before the size check.
- The file is not encrypted; concurrent processes can overwrite each other.

## Final check (Part 6)
- No `dangerouslySetInnerHTML`/`innerHTML` or hardcoded Google key found by text search in `src`, `tests`, `scripts`, `.env.example`.
- The Gemini key is read only in server code.
- Sharing is now refused on Vercel (not tested at HTTP level).
- Dependency audit and HTTP/browser security tests: not run.
