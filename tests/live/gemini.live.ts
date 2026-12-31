/** REAL API calls. Uses your quota and sends only the made-up text below. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../../src/lib/analyze.ts';

const skip = process.env.GEMINI_API_KEY?.trim() ? false : 'no GEMINI_API_KEY: nothing was verified';
const run = (request: string, env = process.env) => analyze({ title: 'Live check', projectType: 'website', mode: 'live', request }, env);
const EN = 'Our goal is to get more bookings for our salon. The site must have online booking. It must load quickly on phones. Deliver the source code and a user guide. Budget is Rs 40,000. Launch by 15 March. Staff manage bookings and customers book. We will accept it when a test booking sends an email. Booking emails depend on our email provider. Customers must log in to book. Customers can book without logging in.';

test('real: structured English analysis', { skip, timeout: 120000 }, async (t: any) => {
  const { items, analysis } = await run(EN);
  t.diagnostic(`model ${analysis.model}, discarded ${analysis.discarded}, downgraded ${analysis.downgraded}`);
  for (const i of items) t.diagnostic(`${i.status} | ${(i as any).category} | ${i.text}`);
  assert.equal(analysis.mode, 'live');
  for (const i of items.filter((x) => x.status === 'confirmed')) assert.ok(i.quote && EN.includes(i.quote), i.text);
  for (const c of ['budget', 'deadline', 'acceptance']) assert.ok(items.some((i: any) => i.category === c && i.status !== 'missing'), c);
  assert.ok(items.some((i) => i.status === 'conflicting'), 'login contradiction');
  assert.ok(items.some((i) => i.status === 'missing'), 'gaps');
});
test('real: Hindi evidence stays in Hindi', { skip, timeout: 120000 }, async () => {
  const hi = 'हमें एक वेबसाइट चाहिए जिसमें ऑनलाइन बुकिंग हो। बजट ₹25,000 है।';
  const { items } = await run(hi);
  const quoted = items.filter((i) => i.quote);
  assert.ok(quoted.length > 0 && quoted.every((i) => hi.includes(i.quote!)));
});
test('real: a wrong key is reported as AUTH', { skip, timeout: 60000 }, async () => {
  await assert.rejects(run(EN, { ...process.env, GEMINI_API_KEY: 'invalid-key-for-test' }), (e: any) => e.code === 'AUTH');
});
for (const [name, text] of [
  ['Marathi', 'आम्हाला ऑनलाइन बुकिंग असलेली वेबसाइट पाहिजे. कदाचित ब्लॉग जोडू. बजेट ₹25,000 आहे.'],
  ['mixed Hindi', 'हमें salon website चाहिए with online booking. शायद बाद में blog. Budget ₹25,000 है।'],
  ['mixed Marathi', 'आम्हाला salon website पाहिजे with online booking. कदाचित नंतर blog. Budget ₹25,000 आहे.'],
]) test(`real: ${name} evidence and tentative wording`, { skip, timeout: 120000 }, async (t: any) => {
  const { items } = await run(text);
  for (const i of items) t.diagnostic(`${i.status} | ${i.text} | ${i.quote}`);
  assert.ok(items.some((i) => i.quote) && items.every((i) => !i.quote || text.includes(i.quote)));
  assert.ok(!items.some((i) => i.status === 'confirmed' && /blog|ब्लॉग/i.test(i.quote ?? '')));
});
