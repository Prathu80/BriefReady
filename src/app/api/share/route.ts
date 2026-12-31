import { CHAIN_ERROR, clientId, limiter, PROXY_ERROR, readJson } from '@/lib/http';
import { handle } from '@/lib/share';

const requests = limiter(120, 1200);

export async function POST(req: Request) {
  // Vercel has no persistent disk, so the file store is refused there even if enabled by mistake.
  if (process.env.SHARING_ENABLED !== 'true' || process.env.VERCEL) return Response.json({ error: 'Sharing is off. Set SHARING_ENABLED=true on a server with a persistent disk.' }, { status: 503 });
  const say = (error: string, status: number) => Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
  const client = clientId(req);
  if (client === '') return say(CHAIN_ERROR, 400);
  if (client === null) return say(PROXY_ERROR, 500);
  if (requests(client)) return say('Too many requests. Wait a minute.', 429);
  const read = await readJson(req, 300_000);
  if (!read.ok) return say(read.status === 413 ? 'Too large.' : 'That request was not valid.', read.status);
  try {
    const r = handle(read.data, process.env.SHARE_FILE || '.data/shares.json', new Date(), client);
    return Response.json(r.body, { status: r.status, headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('Sharing failed:', e instanceof Error ? e.name : 'unknown'); // never log tokens or text
    return say('Something went wrong. Try again.', 500);
  }
}
