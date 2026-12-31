import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/lib/analyze.ts';
import { buildChecklist } from '../src/lib/checklist.ts';
import { generateQuestions, managedQuestions, report, setQuestion } from '../src/lib/questions.ts';
import { composeBrief } from '../src/lib/brief.ts';
import { updateItem } from '../src/lib/edit.ts';
import type { Project, ProjectType } from '../src/lib/types.ts';

async function make(type: ProjectType, request: string): Promise<Project> {
  const r = await analyze({ title: 'P', projectType: type, request, mode: 'demo' }, {});
  return { id: '1', name: 'P', type, request, createdAt: '', ...r };
}
const state = (p: Project, key: string) => buildChecklist(p).find((r) => r.topic.key === key)?.state;

const CASES: [ProjectType, string, string[], string[], string[]][] = [
  // type, request, supplied, missing, not applicable
  ['website', 'Build a website for our clinic. Patients need a contact page. We will send the logo. Budget is ₹30,000 and we need it within 3 weeks.',
    ['audience', 'pages', 'content', 'budget', 'timeline'], ['acceptance'], ['authentication', 'payment', 'roles']],
  ['mobile', 'We want an Android app for students. Teachers log in to mark attendance. No online payment.',
    ['audience', 'authentication', 'payment', 'technology'], ['budget', 'timeline', 'hosting'], []],
  ['ecommerce', 'We want to sell shoes online with UPI payments and a cart. Customers are students.',
    ['payment', 'audience'], ['budget', 'timeline', 'security', 'hosting'], []],
  ['general', 'Need software to track stock. Staff add items. It must run on Windows.',
    ['roles'], ['budget', 'timeline', 'acceptance'], ['payment']],
];

for (const [type, request, supplied, missing, absent] of CASES) {
  test(`${type}: supplied details are not reported missing`, async () => {
    const p = await make(type, request);
    for (const k of supplied) assert.notEqual(state(p, k), 'missing', k);
    for (const k of missing) assert.equal(state(p, k), 'missing', k);
    for (const k of absent) assert.equal(state(p, k), undefined, k);
    const qs = generateQuestions(p);
    assert.equal(new Set(qs.map((q) => q.text)).size, qs.length, 'no repeated questions');
    assert.ok(qs.every((q) => q.reason && q.related && q.priority));
    const order = ['critical', 'high', 'medium', 'low'];
    const ranks = managedQuestions(p).open.map((q) => order.indexOf(q.priority));
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
  });
}
test('e-commerce treats payment as critical when missing', async () => {
  const p = await make('ecommerce', 'We want to sell shoes online.');
  assert.equal(buildChecklist(p).find((r) => r.topic.key === 'payment')!.priority, 'critical');
});
test('conflicts and tentative payment are high-risk', async () => {
  const p = await make('ecommerce', 'Launch in 30 days. We need delivery in 60 days. Maybe online payments.');
  const rows = buildChecklist(p);
  for (const k of ['timeline', 'payment']) assert.ok(rows.find((r) => r.topic.key === k)!.highRisk, k);
  assert.match(generateQuestions(p).find((q) => q.id === 'q:timeline')!.text, /30 days.*60 days/);
});
test('edit, delete, answer, custom and report', async () => {
  let p = await make('website', 'Build a modern website quickly.');
  const [a, b, c] = managedQuestions(p).open;
  p = setQuestion(p, a, { text: 'My wording' });
  p = setQuestion(p, b, { deleted: true });
  p = setQuestion(p, c, { answered: true, answer: 'Next Friday' });
  p = setQuestion(p, { id: 'c:1', text: 'Do you need Marathi?', reason: 'r', related: 'Custom', priority: 'critical', options: [], custom: true }, {});
  const m = managedQuestions(p);
  assert.ok(m.open.some((q) => q.text === 'My wording'));
  assert.ok(!m.open.some((q) => q.id === b.id || q.id === c.id));
  assert.equal(m.deleted.length, 1);
  const text = report(p);
  assert.match(text, /Marathi/);
  assert.match(text, /Answer: Next Friday/);
  assert.ok(!text.includes(b.text) && !/critical/i.test(text));
  assert.match(composeBrief(p), /My wording/);
});
test('confirming an item removes its question', async () => {
  const p = await make('website', 'Maybe add a contact page.');
  assert.equal(state(p, 'pages'), 'incomplete');
  const done = p.items.reduce((acc, i, n) => (i.quote ? updateItem(acc, n, { status: 'confirmed' }) : acc), p);
  assert.equal(state(done, 'pages'), 'covered');
});
test('one statement does not leak into unrelated topics', async () => {
  const p = await make('website', 'Need a 5-page site by 15 January. Keep it to one page.');
  const timeline = generateQuestions(p).find((q) => q.id === 'q:timeline');
  assert.ok(!timeline || !/page count/.test(timeline.text));
});
test('clear exclusions, offline wishes and plain actions are read correctly', async () => {
  const app = await make('mobile', 'Students see attendance. No payments. It should work offline if possible.');
  assert.equal(state(app, 'payment'), 'covered');
  assert.equal(state(app, 'security'), 'missing');
  assert.notEqual(state(await make('general', 'Staff should add items.'), 'features'), 'missing');
});
test('tentative statements get a now-or-later question', async () => {
  const p = await make('ecommerce', 'Maybe cash on delivery later.');
  assert.match(generateQuestions(p).find((q) => q.id === 'q:payment')!.text, /first version, or something for later/);
});
