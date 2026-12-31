# Sharing: deployment and future design

## Option A: one persistent Node server (implemented)
Set `SHARING_ENABLED=true` and `SHARE_FILE=/persistent-disk/shares.json`, run `npm run build && npm start` behind HTTPS, one instance only. Back up the file. The free plan in `render.yaml` has no persistent disk, so links there would be lost on restart.

## Option B: serverless with PostgreSQL (design only, not built)
The JSON file does **not** work on Vercel or with several servers. Needed:
1. A managed PostgreSQL database; `DATABASE_URL` as a server-only secret.
2. Apply `docs/schema.sql` through a migration tool (Prisma Migrate or similar).
3. Rewrite the storage part of `src/lib/share.ts` as async queries, each scoped by the link hash, using transactions.
4. Move rate limits to a shared store (database or Redis).
5. Existing JSON links: import them or let them expire.

Browser Local Storage projects keep working either way.

## Authentication (design only, not built)
No one's identity is verified today: whoever holds a link acts with its permission. To add accounts, use a maintained auth provider, map its user to `users`, check `memberships.role` on every server request (owner: share and revoke; developer: decide; client: answer), and keep links for invited guests, labelled as unverified.
