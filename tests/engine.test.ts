import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/lib/analyze.ts';
import { locate, verify } from '../src/lib/verify.ts';
import { extractWithGemini } from '../src/lib/gemini.ts';
import { AnalysisResult, AnalyzeInput, MAX_CHARS, type ModelRequirement } from '../src/lib/schema.ts';
import { composeBrief } from '../src/lib/brief.ts';
import { SAMPLES } from '../src/lib/samples.ts';

const req = (category: string, quote: string, description = quote): ModelRequirement => ({
  category, quote, description, classification: 'confirmed', confidence: 0.9, explanation: 'stated', question: '',
});
const env = { GEMINI_API_KEY: 'test-key' };
const reply = (text: string) => new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] }));
const code = (c: string) => (e: any) => e.code === c;
const good = JSON.stringify({ requirements: [req('deadline', 'by 15 January')] });
const run = (f: () => Response | Promise<Response>, e: Record<string, string> = env) =>
  extractWithGemini('Ready by 15 January.', 'website', e, async () => f());

test('quote locating tolerates case, spacing and curly quotes but not part words', () => {
  const s = 'We  need a “Gallery” page.';
  const at = locate(s, 'a "gallery" PAGE')!;
  assert.equal(s.slice(at.start, at.end), 'a “Gallery” page');
  assert.equal(locate(s, 'allery'), null);
  assert.equal(locate(s, 'online payments'), null);
});
test('unsupported points are removed', () => {
  const r = verify('Build a website.', [req('features', 'online payments')]);
  assert.equal(r.discarded, 1);
  assert.ok(r.items.every((i) => i.status === 'missing'));
});
for (const [name, source, quote, description] of [
  ['tentative', 'Maybe online ordering later.', 'online ordering', 'Online ordering'],
  ['conditional', 'Add a blog if the budget allows.', 'a blog', 'A blog'],
  ['vague', 'Make it modern.', 'modern', 'Modern look'],
  ['negated', 'We do not need payments.', 'payments', 'Payments'],
  ['invented detail', 'We need a shop.', 'shop', 'Shop with card checkout and delivery tracking'],
  ['invented number', 'We need it soonest.', 'We need it', 'Needed within 7 days'],
]) {
  test(`assumption guard: ${name} is not Confirmed`, () => {
    const r = verify(source, [req('features', quote, description)]);
    assert.equal(r.items[0].status, 'unclear');
    assert.equal(r.downgraded, 1);
  });
}
test('a clear statement and a stated exclusion stay Confirmed', () => {
  assert.equal(verify('Ready by 15 January.', [req('deadline', 'by 15 January')]).items[0].status, 'confirmed');
  assert.equal(verify('No payments.', [req('constraints', 'No payments')]).items[0].status, 'confirmed');
});
test('conflicting page counts are Conflicting, with both statements', () => {
  const r = verify('A 5-page site. Or one page.', [req('requiredPages', '5-page')]);
  assert.equal(r.items.filter((i) => i.status === 'conflicting').length, 2);
});
test('input validation', () => {
  const base = { title: 'x', projectType: 'website', mode: 'live' };
  assert.equal(AnalyzeInput.safeParse({ ...base, request: '   ' }).success, false);
  assert.equal(AnalyzeInput.safeParse({ ...base, request: 'a'.repeat(MAX_CHARS + 1) }).success, false);
  assert.equal(AnalyzeInput.safeParse({ ...base, request: 'Build a website' }).success, true);
});
test('missing key', async () => {
  await assert.rejects(run(() => reply(good), {}), code('MISSING_KEY'));
});
test('key goes in a header, not the URL', async () => {
  await extractWithGemini('Ready by 15 January.', 'website', env, async (url, init) => {
    assert.ok(!String(url).includes('test-key'));
    assert.equal((init!.headers as Record<string, string>)['x-goog-api-key'], 'test-key');
    return reply(good);
  });
});
test('malformed JSON is retried once, then reported', async () => {
  let n = 0;
  assert.equal((await run(() => reply(n++ ? good : '{oops'))).requirements.length, 1);
  await assert.rejects(run(() => reply('{"requirements":[{"bad":1}]}')), code('BAD_RESPONSE'));
});
test('rate limit, bad key and server errors', async () => {
  await assert.rejects(run(() => new Response('{}', { status: 429 })), code('RATE_LIMITED'));
  await assert.rejects(run(() => new Response('{}', { status: 403 })), code('AUTH'));
  await assert.rejects(run(() => new Response('oops', { status: 500 })), code('UPSTREAM'));
});
test('timeout', async () => {
  const slow: typeof fetch = (_u, init) => new Promise((_r, reject) => {
    const keep = setTimeout(() => {}, 1000);
    init!.signal!.addEventListener('abort', () => { clearTimeout(keep); reject(new Error('aborted')); });
  });
  await assert.rejects(extractWithGemini('Build a website', 'website', { ...env, GEMINI_TIMEOUT_MS: '20' }, slow), code('TIMEOUT'));
});
test('demo mode is labelled, unrated and valid for every sample', async () => {
  for (const s of SAMPLES) {
    const r = await analyze({ title: s.title, projectType: s.type, request: s.request, mode: 'demo' }, {});
    AnalysisResult.parse(r);
    assert.equal(r.analysis.mode, 'demo');
    assert.ok(r.items.every((i) => i.confidence === null));
    for (const i of r.items) if (i.quote) assert.equal(s.request.slice(i.start, i.end), i.quote);
    const brief = composeBrief({ id: '1', name: s.title, type: s.type, request: s.request, createdAt: '', ...r });
    assert.match(brief, /DEMO MODE/);
  }
});
