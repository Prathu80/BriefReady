/** Server only. Capability links for one Node server with a persistent disk. There are no user accounts. */
import { createHash, randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { lockFile } from './filelock.ts';
import { z } from 'zod';

const s = (max: number) => z.string().trim().min(1).max(max);
export const Snapshot = z.object({
  name: s(200), original: z.string().max(20000), requirements: z.array(s(2000)).max(100),
  questions: z.array(z.object({ id: s(200), text: s(1000), hi: z.string().max(1500).optional(), mr: z.string().max(1500).optional() })).max(60),
});
export type Snapshot = z.infer<typeof Snapshot>;
import { STATUS } from './i18n.ts';
const Submit = z.object({ kind: z.enum(['answer', 'requirement', 'correction', 'confirm', 'comment', 'approve', 'reject']), text: s(2000), question: z.string().max(200).optional() });
export interface Response extends z.infer<typeof Submit> { id: string; at: string; decision?: 'accepted' | 'rejected' }
export interface Share { id: string; clientHash: string; ownerHash: string; expires: string; revoked: boolean; status: keyof typeof STATUS; note: string; snapshot: Snapshot; responses: Response[]; history: string[] }

const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), snapshot: Snapshot, days: z.number().int().min(1).max(30) }),
  z.object({ action: z.literal('view'), token: s(100) }),
  z.object({ action: z.literal('submit'), token: s(100), response: Submit }),
  z.object({ action: z.literal('owner'), key: s(100) }),
  z.object({ action: z.literal('decide'), key: s(100), response: s(50), decision: z.enum(['accepted', 'rejected']) }),
  z.object({ action: z.literal('status'), key: s(100), status: z.enum(['awaiting', 'review', 'changes', 'approved', 'rejected']), note: z.string().max(1000) }),
  z.object({ action: z.literal('update'), key: s(100), snapshot: Snapshot }),
  z.object({ action: z.literal('revoke'), key: s(100) }),
]);

const hash = (t: string) => createHash('sha256').update(t).digest('hex');
const token = () => randomBytes(32).toString('base64url');

// In memory, per server process. The per-link limit is separate for each link; failed guesses and new links are shared unless a trusted proxy identifies callers.
const hits = new Map<string, number>();
let minute = 0;
const over = (bucket: string, max: number, now: Date) => {
  const m = Math.floor(now.getTime() / 60000);
  if (m !== minute) { minute = m; hits.clear(); }
  const n = (hits.get(bucket) ?? 0) + 1;
  hits.set(bucket, n);
  return n > max;
};
const SECRET = /^[A-Za-z0-9_-]{43}$/;

type Result = { status: number; body: any };
/** Every change reads and writes the file while holding the lock, so parallel processes cannot overwrite each other. */
export function handle(input: unknown, file: string, now = new Date(), caller = 'shared'): Result {
  const action = (input as { action?: unknown } | null)?.action;
  if (action === 'view' || action === 'owner') return run(input, file, now, caller);
  let release: (() => void) | null;
  try { mkdirSync(dirname(file), { recursive: true }); release = lockFile(file); }
  catch { return { status: 500, body: { error: 'Nothing was saved. The server could not write its data.' } }; }
  if (!release) return { status: 503, body: { error: 'Nothing was saved. The server is busy. Try again.' } };
  try { return run(input, file, now, caller); } finally { release(); }
}

function run(input: unknown, file: string, now: Date, caller: string): Result {
  const fail = (status: number, error: string) => ({ status, body: { error } });
  const parsed = Body.safeParse(input);
  if (!parsed.success) return fail(400, 'That request was not valid.');
  const b = parsed.data, at = now.toISOString();
  let all: Share[] = [];
  try { all = JSON.parse(readFileSync(file, 'utf8')); if (!Array.isArray(all)) throw new Error('shape'); } catch (e: any) { if (e.code !== 'ENOENT') return fail(500, 'Shared data could not be read.'); }
  const write = () => {
    try {
      const tmp = `${file}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify(all), { mode: 0o600, flush: true }); // on disk before it replaces the old file
      if (existsSync(file)) copyFileSync(file, `${file}.bak`);
      renameSync(tmp, file);
      return true;
    }
    catch { return false; }
  };
  const unsaved = () => fail(500, 'Nothing was saved. The server could not write its data.');

  if (b.action === 'create') {
    if (over(`create:${caller}`, 10, now)) return fail(429, 'Too many new links. Wait a minute.');
    // Expired records stay for 30 days so the developer keeps the history.
    all = all.filter((x) => x.expires > new Date(now.getTime() - 30 * 864e5).toISOString());
    if (all.filter((x) => !x.revoked && x.expires > at).length >= 500 || all.length >= 2000) return fail(429, 'Too many active links.');
    const client = token(), key = token();
    all.push({ id: token().slice(0, 12), clientHash: hash(client), ownerHash: hash(key), expires: new Date(now.getTime() + b.days * 864e5).toISOString(), revoked: false, status: 'awaiting', note: '', snapshot: b.snapshot, responses: [], history: [`${at}: Shared with client`] });
    if (!write()) return unsaved();
    return { status: 200, body: { token: client, key } };
  }
  const isClient = b.action === 'view' || b.action === 'submit';
  const secret = 'token' in b ? b.token : b.key, digest = hash(secret);
  const x = SECRET.test(secret) ? all.find((y) => ('token' in b ? y.clientHash : y.ownerHash) === digest) : undefined;
  // One message for unknown, expired and revoked links, so nothing is revealed to a guesser.
  if (!x || (isClient && (x.revoked || x.expires <= at))) return over(`failed:${caller}`, 30, now) ? fail(429, 'Too many failed attempts. Wait a minute.') : fail(404, 'This link is not valid, has expired or was revoked.');
  if (over(digest, 60, now)) return fail(429, 'Too many requests for this link. Wait a minute.');
  if ((b.action === 'status' || b.action === 'update') && (x.revoked || x.expires <= at)) return fail(409, 'This link is revoked or expired. Create a new link.');
  if (b.action === 'submit') {
    if (['approved', 'rejected'].includes(x.status)) return fail(409, 'This review is closed.');
    if (x.responses.length >= 200) return fail(429, 'Response limit reached.');
    const same = x.responses.some((r) => !r.decision && r.kind === b.response.kind && r.text === b.response.text && r.question === b.response.question);
    if (!same) {
    x.responses.push({ ...b.response, id: token().slice(0, 12), at });
    x.status = 'review'; x.history.push(`${at}: Client sent ${b.response.kind}`);
    }
  } else if (b.action === 'decide') {
    const r = x.responses.find((y) => y.id === b.response);
    if (!r) return fail(404, 'Response not found.');
    r.decision = b.decision; x.history.push(`${at}: Developer ${b.decision} a ${r.kind}`);
  } else if (b.action === 'status') {
    x.status = b.status; x.note = b.note; x.history.push(`${at}: Status set to ${STATUS[b.status]}${b.note ? ` (${b.note})` : ''}`);
  } else if (b.action === 'update') {
    x.snapshot = b.snapshot; x.status = 'awaiting'; x.history.push(`${at}: Shared requirements and questions updated`);
  } else if (b.action === 'revoke') {
    x.revoked = true; x.history.push(`${at}: Access revoked`);
  }
  x.history = x.history.slice(-500);
  if (b.action !== 'view' && b.action !== 'owner' && !write()) return unsaved();
  const { clientHash, ownerHash, id, ...safe } = x;
  // The client never sees developer decisions or history.
  return { status: 200, body: isClient ? { snapshot: x.snapshot, status: x.status, note: x.note, responses: x.responses.map(({ decision, ...r }) => r) } : safe };
}
