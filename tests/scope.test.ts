import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approve } from '../src/lib/brief.ts';
import { demoProject } from '../src/lib/demo.ts';
import { addChanges, compare, createBaseline, decide, newVersion, report, scopeStats } from '../src/lib/scope.ts';
import type { Project } from '../src/lib/types.ts';

const item = (category: string, quote: string) => ({ id: quote, category, slot: null, status: 'confirmed' as const, text: quote, quote });
const project = createBaseline(approve({ id: 'p', name: 'P', type: 'website', createdAt: '', request: '', items: [
  item('features', 'contact form'), item('features', 'photo gallery'), item('features', 'No online payment'),
  item('deadline', 'ready in 30 days'), item('budget', 'Budget is ₹25,000'), item('requiredPages', '5 pages'),
] }, 'Client'));

const CASES: [string, string, string][] = [
  ['Please keep the contact form.', 'repeated', 'No scope change'],
  ['Remove the photo gallery.', 'removed', 'Requirement removal'],
  ['We also need online payment.', 'contradiction', 'Potential conflict'],
  ['Add a student login.', 'new', 'Major scope expansion'],
  ['Add a blog section.', 'new', 'New feature'],
  ['We need it ready in 2 weeks.', 'modified', 'Potential conflict'],
  ['We need it ready in 6 weeks.', 'modified', 'Minor modification'],
  ['The budget is ₹15,000 now.', 'modified', 'Potential conflict'],
  ['We want 8 pages.', 'expanded', 'Major scope expansion'],
  ['We want 3 pages.', 'reduced', 'Minor modification'],
  ['The gallery should also have video.', 'expanded', 'Minor modification'],
  ['We don’t need a chat box.', 'repeated', 'No scope change'],
];
for (const [text, type, classification] of CASES) test(text, () => {
  const [c] = compare(project, text, [], 'demo');
  assert.deepEqual([c?.type, c?.classification], [type, classification], c?.reason);
});

test('a baseline needs approval', () => {
  const p = demoProject();
  assert.equal(createBaseline(p), p);
});
test('decisions never change a baseline; a new version is explicit and keeps the old one', () => {
  let p: Project = addChanges(project, compare(project, 'Remove the photo gallery. Add a blog section.', [], 'demo'));
  for (const c of p.scope!.changes) p = decide(p, c.id, { status: 'accepted' });
  assert.deepEqual(p.scope!.baselines, project.scope!.baselines);
  const v2 = newVersion(p, 'Client').scope!.baselines;
  assert.equal(v2.length, 2);
  assert.deepEqual(v2[0], project.scope!.baselines[0]);
  assert.ok(!v2[1].items.some((i) => i.text === 'photo gallery') && v2[1].items.some((i) => /blog/.test(i.text)));
  assert.equal(scopeStats(p)['Approved changes'], 2);
  assert.match(report(p), /suggestions from rules[\s\S]*Requirement removal \(Accepted\) \[demo mode, not AI\]/);
});
