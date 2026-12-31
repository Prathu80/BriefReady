import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/lib/analyze.ts';
import { analyseIntelligence } from '../src/lib/intelligence.ts';
import type { Project } from '../src/lib/types.ts';

/** request, then text expected in "considerations | conflict sentences | risk types" (! = must be absent). */
const CASES: [string, string[]][] = [
  ['I want customers to order products online.', ['Cart', 'Checkout', 'Order tracking']],
  ['We need online fee payment for parents.', ['Payment gateway', 'Security']],
  ['No online payment is needed. Just show our menu.', ['!Payment gateway', '!Security']],
  ['Students must log in to see marks.', ['Password recovery', 'Security']],
  ['Patients should book appointments.', ['Availability calendar', 'Cancellation rules']],
  ['Staff should upload invoices.', ['Allowed types and size limits']],
  ['The app must work offline.', ['Data sync', 'Technical']],
  ['Send reminders to members.', ['Delivery channel']],
  ['Launch in 30 days. We need delivery in 60 days.', ['30 days', 'Timeline']],
  ['Our budget is ₹20,000. The total budget is ₹50,000.', ['₹50,000', 'Budget']],
  ['Keep it minimal. We also want lots of animations.', ['Keep it minimal', 'Scope']],
  ['The app is Android only. It should also run on iPhone.', ['iPhone', 'Scope']],
  ['Only the admin can add products. Customers can add products too.', ['Customers can add', 'Scope']],
  ['We need a website urgently.', ['Timeline', 'Business']],
  ['It must integrate with our existing software.', ['Technical']],
  ['Build a simple portfolio website.', ['Budget', '!Security', '!Cart']],
];

for (const [request, expected] of CASES) {
  test(request, async () => {
    const r = await analyze({ title: 't', projectType: 'general', request, mode: 'demo' });
    const x = analyseIntelligence({ id: '1', name: 't', type: 'general', request, createdAt: '', ...r } as Project);
    const text = [...x.considerations.map((c) => c.title), ...r.items.filter((i) => i.status === 'conflicting').map((i) => i.sentence), ...x.risks.map((k) => k.type)].join(' | ');
    for (const e of expected) assert.equal(text.includes(e.replace('!', '')), !e.startsWith('!'), `${e} in: ${text}`);
  });
}

test('AI suggestions need a real quote and never become requirements', async () => {
  const idea = (title: string, quote: string) => ({ title, quote, why: 'w', question: 'q' });
  const fetcher = (async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ requirements: [], considerations: [idea('Stock alerts', 'sell sweets'), idea('Invented', 'not said')] }) }] } }] })) as typeof fetch;
  const r = await analyze({ title: 't', projectType: 'general', request: 'We sell sweets.', mode: 'live' }, { GEMINI_API_KEY: 'k' }, fetcher);
  assert.deepEqual(r.analysis.considerations?.map((c) => c.title), ['Stock alerts']);
  assert.ok(r.items.every((i) => i.status === 'missing'));
});
