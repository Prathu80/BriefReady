/** Calls the real route handlers with web Request objects. No Next server and no real Gemini. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { mock } from 'node:test';

const src = new URL('../src/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => next(s.startsWith('@/') ? '${src}' + s.slice(2) + '.ts' : s, c);`));
const route = async (n: string) => (await import(`../src/app/api/${n}/route.ts`)).POST as (r: Request) => Promise<Response>;
const analyze = await route('analyze'), translate = await route('translate'), share = await route('share');
process.env.SHARING_ENABLED = 'true';
process.env.SHARE_FILE = '/tmp/routes-test/shares.json';
delete process.env.GEMINI_API_KEY;
mock.timers.enable({ apis: ['Date'], now: Date.UTC(2027, 0, 1, 0, 0, 1) }); // rate windows must not roll over mid-test

const req = (body: any, headers: Record<string, string> = {}) => new Request('http://x/api', { method: 'POST', body, headers, duplex: 'half' } as any);
const demo = JSON.stringify({ title: 'T', projectType: 'website', mode: 'demo', request: 'We need a website with a contact form.' });
const word = JSON.stringify({ text: 'hello', lang: 'hi' });
const endless = (seen: { n: number }) => new ReadableStream({ pull(c) { if (++seen.n > 200) return c.close(); c.enqueue(new Uint8Array(16384).fill(97)); } }, { highWaterMark: 0 });

for (const [name, post] of [['analyze', analyze], ['translate', translate], ['share', share]] as const) {
  test(`${name}: an undeclared huge body is cut off early`, async () => {
    const seen = { n: 0 };
    assert.equal((await post(req(endless(seen)))).status, 413);
    assert.ok(seen.n < 40, `read ${seen.n} chunks`);
  });
  test(`${name}: malformed JSON and bad UTF-8 give 400`, async () => {
    for (const body of ['{oops', new Uint8Array([0x22, 0xff, 0x22]), 'null']) assert.equal((await post(req(body))).status, 400);
  });
  test(`${name}: other websites are refused`, async () => assert.equal((await post(req('{}', { 'sec-fetch-site': 'cross-site' }))).status, 403));
}
test('valid demo analysis still works', async () => assert.equal((await analyze(req(demo))).status, 200));
test('forged forwarding headers do not create new allowances', async () => {
  const codes: number[] = [];
  for (let i = 0; i < 12; i++) codes.push((await translate(req(word, { 'x-forwarded-for': `10.0.0.${i}` }))).status);
  assert.ok(codes.includes(429), codes.join());
});
test('behind a trusted proxy each client has its own limit', async () => {
  process.env.TRUSTED_PROXY_HOPS = '1';
  const from = async (xff: string) => (await translate(req(word, { 'x-forwarded-for': xff }))).status;
  for (let i = 0; i < 10; i++) await from(`9.9.9.${i}, 203.0.113.7`);
  assert.equal(await from('1.2.3.4, 203.0.113.7'), 429);
  assert.notEqual(await from('203.0.113.8'), 429);
  delete process.env.TRUSTED_PROXY_HOPS;
});
test('the key is not sent to an insecure address', async () => {
  const { extractWithGemini } = await import('../src/lib/gemini.ts');
  let calls = 0;
  const spy = (async () => { calls++; return new Response('{}'); }) as typeof fetch;
  await assert.rejects(extractWithGemini('x', 'website', { GEMINI_API_KEY: 'secret', GEMINI_API_BASE: 'http://evil.example' }, spy));
  assert.equal(calls, 0);
});
test('client address: only trusted values count', async () => {
  const { clientId, limiter } = await import('../src/lib/http.ts');
  const r = (v: string) => new Request('http://x', { headers: { 'x-forwarded-for': v, 'x-real-ip': '198.51.100.2' } });
  assert.equal(clientId(r('1.1.1.1'), {}), 'shared');
  assert.equal(clientId(r('not-an-ip'), { TRUSTED_PROXY_HOPS: '1' }), '');
  assert.equal(clientId(r('2001:db8:1:2::1'), { TRUSTED_PROXY_HOPS: '1' }), clientId(r('2001:db8:1:2:ffff::9'), { TRUSTED_PROXY_HOPS: '1' }));
  assert.equal(clientId(r('1.1.1.1'), { VERCEL: '1' }), '198.51.100.2');
  const l = limiter(1, 2);
  assert.deepEqual(['a', 'a', 'b', 'c'].map((c) => l(c, 0)), [false, true, false, true]);
  assert.equal(l('a', 60000), false);
});
test('a slow body times out; unsafe model names are refused', async () => {
  const { readJson } = await import('../src/lib/http.ts');
  const slow = await readJson(req(new ReadableStream({ start() {} })), 100, 50);
  assert.deepEqual(slow, { ok: false, status: 408 });
  const { apiTarget } = await import('../src/lib/gemini.ts');
  assert.throws(() => apiTarget({ GEMINI_MODEL: '../x?key=1' }));
  assert.match(apiTarget({ GEMINI_API_BASE: 'http://localhost:4000' }), /^http:\/\/localhost:4000\/models\//);
});
test('share: one client’s failed guesses do not block another', async () => {
  process.env.TRUSTED_PROXY_HOPS = '1';
  const guess = async (ip: string) => (await share(req(JSON.stringify({ action: 'view', token: 'guess' }), { 'x-forwarded-for': ip }))).status;
  for (let i = 0; i < 31; i++) await guess('203.0.113.20');
  assert.equal(await guess('203.0.113.20'), 429);
  assert.equal(await guess('203.0.113.21'), 404);
  delete process.env.TRUSTED_PROXY_HOPS;
});
test('an invalid proxy setting is refused, not guessed', async () => {
  process.env.TRUSTED_PROXY_HOPS = '-1';
  for (const post of [analyze, translate, share]) assert.equal((await post(req('{}'))).status, 500);
  delete process.env.TRUSTED_PROXY_HOPS;
});
test('health reports whether limits are shared', async () => {
  const { GET } = await import('../src/app/api/health/route.ts');
  assert.deepEqual(await GET().json(), { status: 'ok', rateLimitScope: 'shared' });
});
test('the cross-site check is not authentication', async () => {
  for (const h of [{}, { 'sec-fetch-site': 'same-site' }] as Record<string, string>[]) assert.equal((await analyze(req(demo, h))).status, 200);
});
test('a broken chain is refused by every route instead of joining the shared limit', async () => {
  process.env.TRUSTED_PROXY_HOPS = '2';
  for (const post of [analyze, translate, share]) assert.equal((await post(req(demo, { 'x-forwarded-for': '203.0.113.7' }))).status, 400);
  delete process.env.TRUSTED_PROXY_HOPS;
});
