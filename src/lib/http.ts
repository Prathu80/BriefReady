/** Server only: bounded body reading, client identity and rate limits for the API routes. */
import { isIP } from 'node:net';

export type Body = { ok: true; data: unknown } | { ok: false; status: 400 | 403 | 408 | 413 };

/** Counts bytes as they arrive and stops reading at the limit, before anything is parsed. */
export async function readJson(req: Request, maxBytes: number, timeoutMs = 10_000): Promise<Body> {
  // Another website must not be able to spend this server's quota through a visitor's browser.
  if (req.headers.get('sec-fetch-site') === 'cross-site') return { ok: false, status: 403 };
  if (Number(req.headers.get('content-length')) > maxBytes) return { ok: false, status: 413 };
  const reader = req.body?.getReader();
  if (!reader) return { ok: false, status: 400 };
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; reader.cancel().catch(() => {}); }, timeoutMs);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { reader.cancel().catch(() => {}); return { ok: false, status: 413 }; }
      chunks.push(value);
    }
    if (timedOut) return { ok: false, status: 408 };
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
    return data && typeof data === 'object' ? { ok: true, data } : { ok: false, status: 400 };
  } catch {
    return { ok: false, status: timedOut ? 408 : 400 };
  } finally {
    clearTimeout(timer);
  }
}

/** 0 to 5 trusted proxies. Anything else returns null, so a typing mistake is reported instead of guessed. */
export function proxyHops(env: Record<string, string | undefined> = process.env) {
  const v = env.TRUSTED_PROXY_HOPS?.trim() || '0';
  return /^[0-5]$/.test(v) ? Number(v) : null;
}
export const PROXY_ERROR = 'The server’s TRUSTED_PROXY_HOPS setting is invalid. Use a whole number from 0 to 5.';
/** 'shared' means everyone uses one allowance. It is NOT per-user protection. */
export const rateLimitScope = (env: Record<string, string | undefined> = process.env) =>
  env.VERCEL || (proxyHops(env) ?? 0) > 0 ? 'per-forwarded-address' as const : 'shared' as const;

export const CHAIN_ERROR = 'The forwarding headers for this request are not valid.';
const dotted = (hi: number, lo: number) => [hi >> 8, hi & 255, lo >> 8, lo & 255].join('.');

/** One header entry to a rate-limit identity, or '' if it is not an address. */
function identity(entry: string) {
  const v = entry.trim().toLowerCase().replace(/^\[([^\]]*)\](:\d+)?$/, '$1').replace(/^([\d.]+):\d+$/, '$1').replace(/%.*$/, '');
  if (isIP(v) !== 6) return isIP(v) === 4 ? v : '';
  // URL writes every IPv6 form the same way, with any embedded IPv4 as two hex groups.
  const [head, tail] = new URL(`http://[${v}]`).hostname.slice(1, -1).split('::');
  const a = head ? head.split(':') : [], b = tail ? tail.split(':') : [];
  const g = (tail === undefined ? a : [...a, ...Array(8 - a.length - b.length).fill('0'), ...b]).map((x) => parseInt(x, 16));
  if (g.slice(0, 5).every((x) => !x) && g[5] === 0xffff) return dotted(g[6], g[7]); // IPv4-mapped
  const hex = g.map((x) => x.toString(16));
  // One customer usually holds a whole /64. Loopback and translated (NAT64) ranges are not like that, so they stay whole.
  const special = g.slice(0, 4).every((x) => !x) || (g[0] === 0x64 && g[1] === 0xff9b);
  return (special ? hex : hex.slice(0, 4)).join(':');
}

/**
 * Returns the client's identity, 'shared' when no proxy is trusted, null when TRUSTED_PROXY_HOPS is invalid,
 * or '' when the headers do not fit the setting (the request should be refused).
 */
export function clientId(req: Request, env: Record<string, string | undefined> = process.env) {
  const hops = proxyHops(env);
  if (hops === null) return null;
  if (env.VERCEL) return identity(req.headers.get('x-real-ip') ?? '');
  if (!hops) return 'shared';
  // Each trusted proxy appends one entry. The client is `hops` from the right; anything further left came from the caller and is ignored.
  const trusted = (req.headers.get('x-forwarded-for') ?? '').split(',').slice(-hops).map(identity);
  return trusted.length === hops && trusted.every(Boolean) ? trusted[0] : '';
}

/** Fixed one-minute window. A known client has its own allowance inside a total cap. */
export function limiter(perClient: number, total: number) {
  const seen = new Map<string, number>();
  let minute = 0, all = 0;
  return (client: string, now = Date.now()) => {
    if (Math.floor(now / 60000) !== minute) { minute = Math.floor(now / 60000); seen.clear(); all = 0; }
    if (client !== 'shared') {
      const n = seen.get(client) ?? 0;
      if (n >= perClient || (!n && seen.size >= 10_000)) return true;
      seen.set(client, n + 1);
    }
    return ++all > total;
  };
}
