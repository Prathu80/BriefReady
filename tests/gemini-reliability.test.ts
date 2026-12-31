/** MOCKED. No request leaves this machine. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { analyze } from '../src/lib/analyze.ts';
import { generateQuestions } from '../src/lib/questions.ts';

const env = { GEMINI_API_KEY: 'k', GEMINI_RETRY_MS: '0', GEMINI_TIMEOUT_MS: '30' };
const input = { title: 'T', projectType: 'website' as const, mode: 'live' as const, request: 'We need online booking. The budget is small. Maybe a blog later.' };
const req = (quote: string, extra: object = {}) => ({ category: 'features', description: quote, quote, classification: 'confirmed', confidence: 0.9, explanation: 'x', question: '', ...extra });
const answer = (requirements: unknown[]) => (async () => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ requirements, considerations: [] }) }] } }] })) as typeof fetch;
const fails = (f: typeof fetch, code: string) => assert.rejects(analyze(input, env, f), (e: any) => e.code === code);

test('timeout', async () => {
  const hang = ((_u: any, o: any) => new Promise((_r, no) => { const t = setTimeout(no, 5000); o.signal.addEventListener('abort', () => { clearTimeout(t); no(new Error('aborted')); }); })) as typeof fetch;
  await fails(hang, 'TIMEOUT');
});
test('missing key and rejected request', async () => {
  await assert.rejects(analyze(input, {}), (e: any) => e.code === 'MISSING_KEY');
  await fails((async () => Response.json({ error: { message: 'bad schema' } }, { status: 400 })) as typeof fetch, 'REJECTED');
});
test('missing field, invalid classification and unexpected shapes', async () => {
  const { quote: _q, ...noQuote } = req('online booking');
  await fails(answer([noQuote]), 'BAD_RESPONSE');
  await fails(answer([req('online booking', { classification: 'certain' })]), 'BAD_RESPONSE');
  await fails((async () => Response.json({ candidates: [] })) as typeof fetch, 'BAD_RESPONSE');
});
test('only invented evidence is an error; an empty answer shows gaps, nothing confirmed', async () => {
  await fails(answer([req('accept card payments')]), 'NO_EVIDENCE');
  const { items } = await analyze(input, env, answer([]));
  assert.ok(items.length && items.every((i) => i.status === 'missing'));
});
test('the app’s rules override a model that claims certainty', async () => {
  const { items } = await analyze(input, env, answer([req('We need online booking'), req('Maybe a blog later'), req('We need online booking', { category: 'budget', description: 'Budget is 5000' })]));
  const status = (c: string, q: string) => items.find((i) => i.category === c && i.quote?.includes(q))?.status;
  assert.deepEqual([status('features', 'booking'), status('features', 'blog'), status('budget', 'booking')], ['confirmed', 'unclear', 'unclear']);
});
test('a specific AI question is used once', async () => {
  const q = 'Which booking calendar should visitors see?';
  const r = await analyze(input, env, answer([req('We need online booking', { category: 'deliverables', classification: 'unclear', question: q })]));
  const texts = generateQuestions({ id: 'p', name: 'P', type: 'website', createdAt: '', request: input.request, items: r.items, analysis: r.analysis }).map((x) => x.text);
  assert.equal(texts.filter((t) => t.includes(q)).length, 1, texts.join('\n'));
  assert.equal(new Set(texts).size, texts.length);
});
test('browser code never touches the key or the Gemini module', () => {
  const files = readdirSync('src', { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f));
  const client = files.filter((f) => /^\s*['"]use client['"]/.test(readFileSync(`src/${f}`, 'utf8')));
  assert.ok(client.length > 5);
  for (const f of client) assert.ok(!/GEMINI_API_KEY\s*[\]=)]|process\.env\.GEMINI|lib\/gemini|\.\/gemini/.test(readFileSync(`src/${f}`, 'utf8')), f);
});
