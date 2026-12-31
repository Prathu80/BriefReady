# Deploy to Vercel (not yet tried)

## Status (2.1 final): NOT deployed, not production ready
The build has not been run. Choose one:
- **Vercel:** analysis and local projects only. Client links are refused (no persistent disk; database adapter not built).
- **One persistent Node server with disk and HTTPS:** needed for client links. See `SHARING_DEPLOYMENT.md`.

Variables: `GEMINI_API_KEY` (server only), `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS`, `NEXT_PUBLIC_MAX_REQUEST_CHARS`, `SHARING_ENABLED`, `SHARE_FILE`. Set a quota on the key.

1. Push this folder to a Git repository. `.env.local` must not be in it.
2. Import it in Vercel. The Next.js defaults apply.
3. Add the environment variable `GEMINI_API_KEY` for live AI (optional `GEMINI_MODEL`).
4. Leave `SHARING_ENABLED` unset: Vercel has no persistent disk, so client links will show as off.
5. Deploy, then check the sample project and one live analysis.

Rate limits are kept in memory per server instance, so they do not strictly cap API use. Set a quota on your Gemini key.

For client links, run on one Node server with a persistent disk and HTTPS: `npm ci && npm run build && SHARING_ENABLED=true npm start`.

## Deploy to Render from GitHub
`render.yaml` configures a free web service (New > Blueprint). Enter `GEMINI_API_KEY` when asked. Client links stay off: the free plan has no persistent disk. For links, use a paid plan, add a disk at `/var/data`, and set `SHARING_ENABLED=true` and `SHARE_FILE=/var/data/shares.json`.
