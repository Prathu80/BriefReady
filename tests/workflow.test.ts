import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/lib/analyze.ts';
import { addSection, approvalState, approve, buildBrief, composeBrief, editSection, generateSections, removeSection, stats } from '../src/lib/brief.ts';
import { managedQuestions } from '../src/lib/questions.ts';
import { buildChecklist } from '../src/lib/checklist.ts';
import { applyReply, proposeChanges } from '../src/lib/reply.ts';
import { trace } from '../src/lib/trace.ts';
import type { Project } from '../src/lib/types.ts';

const run = async (request: string) => (await analyze({ title: 'P', projectType: 'website', request, mode: 'demo' }, {})).items;
const make = async (request: string): Promise<Project> => ({ id: '1', name: 'Shop', type: 'website', request, createdAt: '', items: await run(request) });
const reply = async (p: Project, text: string) => {
  const changes = proposeChanges(p, text, await run(text), `r${(p.replies?.length ?? 0) + 1}`);
  return { changes, next: applyReply(p, { id: `r${(p.replies?.length ?? 0) + 1}`, text, mode: 'demo' }, changes) };
};
const REQUEST = 'We like blue. Need a website by 15 January. Maybe a blog later. Our cat is called Milo.';

test('brief has all 19 sections and invents nothing', async () => {
  const s = generateSections(await make('Build a modern website quickly.'));
  assert.equal(s.length, 19);
  for (const id of ['budget', 'userRoles', 'acceptance', 'done', 'features']) assert.equal(s.find((x) => x.id === id)!.body, 'Not provided');
  assert.match(s.find((x) => x.id === 'timeline')!.body, /Awaiting client confirmation/);
});
test('edits, removal, custom sections and approval', async () => {
  let p = await make(REQUEST);
  p = editSection(p, buildBrief(p).find((s) => s.id === 'budget')!, 'To discuss on Monday');
  p = removeSection(p, buildBrief(p).find((s) => s.id === 'design')!, true);
  p = addSection(p, 'Payment terms', 'Half in advance');
  const text = composeBrief(p);
  assert.match(text, /To discuss on Monday/);
  assert.match(text, /Payment terms\nHalf in advance/);
  assert.ok(!text.includes('Design expectations'));
  p = approve(p, 'Asha');
  assert.equal(approvalState(p), 'current');
  assert.equal(approvalState(addSection(p, 'x', 'y')), 'outdated');
});
test('trace shows used, open and unused sentences and links them to items', async () => {
  const p = await make(REQUEST);
  const s = trace(p).sources[0].sentences;
  assert.equal(s.find((x) => x.text.includes('15 January'))!.use, 'used');
  assert.equal(s.find((x) => x.text.includes('blog'))!.use, 'open');
  assert.equal(s.find((x) => x.text.includes('Milo'))!.use, 'unused');
  for (const sec of generateSections(p)) for (const n of sec.refs) assert.ok(p.items[n]);
});
test('reply fills gaps, settles open points and keeps the original', async () => {
  const p = await make(REQUEST);
  const { changes, next } = await reply(p, 'Our budget is ₹30,000. The blog must be included.');
  assert.ok(changes.some((c) => c.kind === 'resolves' && c.item.category === 'budget'));
  assert.ok(changes.some((c) => c.kind === 'confirms' && c.item.category === 'features'));
  assert.equal(next.request, REQUEST);
  assert.equal(next.replies!.length, 1);
  assert.equal(buildChecklist(next).find((r) => r.topic.key === 'budget')!.state, 'covered');
  assert.ok(!managedQuestions(next).open.some((q) => q.id === 'q:budget'));
  assert.match(composeBrief(next), /₹30,000/);
  assert.ok(next.changes!.every((c) => c.previous && c.updated && c.reason && c.source && c.at));
  assert.equal(trace(next).sources.length, 2);
  assert.equal(stats([next]).unclear, 0);
});
test('a changed date becomes a conflict, a repeat does nothing', async () => {
  const p = await make(REQUEST);
  const { changes, next } = await reply(p, 'Please deliver the website by 20 January.');
  assert.ok(changes.some((c) => c.kind === 'conflict' && c.item.category === 'deadline'));
  assert.equal(next.items.filter((i) => i.category === 'deadline' && i.status === 'conflicting').length, 2);
  const repeat = await reply(p, 'Yes, we need it by 15 January.');
  assert.ok(!repeat.changes.some((c) => c.item.category === 'deadline'));
});
test('numbered short answers use the question they answer', async () => {
  const p = await make('Need a website for our clinic.');
  const open = managedQuestions(p).open;
  const n = open.findIndex((q) => q.id === 'q:budget') + 1;
  const { changes, next } = await reply(p, `Hello,\n${n}. Around twenty thousand rupees`);
  assert.equal(changes.find((c) => c.questionId === 'q:budget')!.item.category, 'budget');
  assert.ok(managedQuestions(next).answered.some((q) => q.id === 'q:budget'));
});
test('tentative replies stay unclear and rejected changes are not applied', async () => {
  const p = await make(REQUEST);
  const changes = proposeChanges(p, 'Maybe our budget is ₹10,000.', await run('Maybe our budget is ₹10,000.'), 'r1');
  assert.ok(changes.every((c) => c.item.status !== 'confirmed'));
  const next = applyReply(p, { id: 'r1', text: 'Maybe our budget is ₹10,000.', mode: 'demo' }, []);
  assert.deepEqual(next.items, p.items);
});
test('resolved points are not "awaiting", and constraints are not technology', async () => {
  const p = await make('Deliver by 10 March. Launch by 25 March. The blog must be included.');
  const n = p.items.findIndex((i) => i.quote?.includes('10 March') && i.category === 'deadline');
  p.items[n] = { ...p.items[n], resolved: true };
  const s = generateSections(p);
  assert.match(s.find((x) => x.id === 'timeline')!.body, /Marked resolved by you, not confirmed: “Deliver by 10 March/);
  assert.equal(s.find((x) => x.id === 'technology')!.body, 'Not provided');
});
