# 2.1.2 proxy fix (31 December 2026)
- Selection (`hops` entries from the right) was already correct for proxies that each append one entry.
- Fixed: IPv4-mapped (hex form), `::1` and NAT64 addresses merged different clients.
- Fixed: short or malformed trusted chains fell into the shared limit; now HTTP 400. Junk left of the trusted entries is ignored.
- Still true: IPv6 clients in one /64 share a limit on purpose; users behind one public address share it too.
- The hop count must match the deployment. Too high lets callers choose their address; too low makes users share a proxy's address. Not tested against a real proxy.

## Command results (clean copy)
| Command | Result |
| --- | --- |
| `npm ci` | Failed: `npm error Exit handler never called!` (registry unreachable) |
| `npm test` | 35 passed, 20 failed (dependencies missing) |
| `npm run typecheck` | Failed, exit 2 (type packages missing) |
| `npm run build` | Failed: `next: not found` |

With local stand-in `zod` and TypeScript, `npm test`: 249 passed, 0 failed, three runs.
