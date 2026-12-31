/** MOCKED. These prove the handling code only, not that Gemini is reachable. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/lib/analyze.ts';
import { AnalyzeInput, MAX_CHARS } from '../src/lib/schema.ts';

const env = { GEMINI_API_KEY: 'test-key', GEMINI_RETRY_MS: '0' };
const request = 'The website must have online booking. Maybe add a chat later.';
const input = { title: 'T', projectType: 'website' as const, mode: 'live' as const, request };
const req = (quote: string, classification = 'confirmed') => ({ category: 'features', description: quote, quote, classification, confidence: 0.9, explanation: 'x', question: '' });
const ok = (requirements: unknown[]) => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ requirements, considerations: [] }) }] } }] });
const run = (...replies: (() => Response)[]) => {
  let n = 0;
  return { calls: () => n, result: analyze(input, env, (async () => replies[Math.min(n++, replies.length - 1)]()) as typeof fetch) };
};
const code = (c: string) => (e: any) => e.code === c;

test('busy server is retried once, then succeeds', async () => {
  const r = run(() => new Response('{}', { status: 503 }), () => ok([req('must have online booking')]));
  assert.equal((await r.result).analysis.mode, 'live'); assert.equal(r.calls(), 2);
});
test('still busy gives an error, never demo results', async () => {
  const r = run(() => new Response('{}', { status: 503 }));
  await assert.rejects(r.result, code('BUSY')); assert.equal(r.calls(), 2);
});
test('invalid key and quota are not retried', async () => {
  for (const [status, message, c] of [[400, 'API key not valid', 'AUTH'], [429, 'quota', 'RATE_LIMITED']] as const) {
    const r = run(() => Response.json({ error: { message } }, { status }));
    await assert.rejects(r.result, code(c)); assert.equal(r.calls(), 1);
  }
});
test('network failure, invalid JSON and wrong shape are rejected', async () => {
  await assert.rejects(analyze(input, env, (async () => { throw new TypeError('offline'); }) as typeof fetch), code('UPSTREAM'));
  await assert.rejects(run(() => new Response('not json')).result, code('BAD_RESPONSE'));
  await assert.rejects(run(() => ok([{ category: 'nonsense' }])).result, code('BAD_RESPONSE'));
});
test('invented evidence is discarded and vague wording is not confirmed', async () => {
  const { items, analysis } = await run(() => ok([req('accept card payments'), req('Maybe add a chat later')])).result;
  assert.equal(analysis.discarded, 1);
  assert.ok(items.filter((i) => i.quote?.includes('chat')).every((i) => i.status !== 'confirmed'));
  assert.ok(!items.some((i) => i.quote === 'accept card payments'));
});
test('empty and over-long input are refused', () => {
  for (const r of ['', '   ', 'a'.repeat(MAX_CHARS + 1)]) assert.equal(AnalyzeInput.safeParse({ ...input, request: r }).success, false);
});
