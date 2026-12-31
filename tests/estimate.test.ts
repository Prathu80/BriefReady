import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyse, defaultPlan, estimate, estimateReport, planOf } from '../src/lib/estimate.ts';
import { demoProject } from '../src/lib/demo.ts';
import type { Project } from '../src/lib/types.ts';

const make = (...texts: string[]): Project => ({ id: 'p', name: 'P', type: 'website', createdAt: '', request: '', items: texts.map((text, n) => ({ id: `${n}`, category: 'features', slot: null, status: 'confirmed', text })) });
const small = make('contact form');
const medium = make('contact form', 'user login', 'admin dashboard', '5 pages');
const large = make('contact form', 'user login', 'admin dashboard', '20 pages', 'online payment', 'real-time chat', 'AI chatbot');

test('complexity levels', () => {
  assert.deepEqual(['contact form', 'export data', 'user login', 'online payment'].map((t) => analyse(t).level), ['Simple', 'Moderate', 'Complex', 'Very Complex']);
});
test('effort and duration grow with project size', () => {
  const [a, b, c] = [small, medium, large].map((p) => estimate(p));
  assert.ok(a.total < b.total && b.total < c.total && a.duration < b.duration && b.duration < c.duration);
  assert.equal(c.total, Object.values(c.effort).reduce((x, y) => x + y, 0));
  assert.ok(c.effort['AI integration'] > 0 && c.roles.includes('AI Engineer') && !a.roles.includes('AI Engineer'));
});
test('empty, negated, budget and unconfirmed items add no work', () => {
  const p = make('No online payment');
  p.items.push({ slot: 'budget', category: 'budget', status: 'confirmed', text: '50000' }, { slot: null, category: 'features', status: 'unclear', text: 'maybe chat' });
  const e = estimate(p);
  assert.equal(e.total, 0); assert.equal(e.duration, 0); assert.equal(e.unresolved.length, 1);
});
test('team size changes duration, not effort', () => {
  const plan = defaultPlan(); plan.team['Frontend Developer'] = 3; plan.team['Backend Developer'] = 3;
  assert.equal(estimate(large, plan).total, estimate(large).total);
  assert.ok(estimate(large, plan).duration < estimate(large).duration);
});
test('edits, additions, removals, rate and deadline', () => {
  const plan = { ...defaultPlan(), overrides: { '0': { hours: 40 } }, rate: 10, deadline: 1 };
  const e = estimate(small, plan);
  assert.equal(Math.round(e.features[0].hours), 40); assert.ok(e.cost![0] < e.total * 10); assert.ok(e.risks.some((r) => r.includes('deadline')));
  assert.equal(estimate(small, { ...plan, removed: ['0'] }).total, 0);
  assert.ok(estimate(small, { ...plan, added: ['online payment'] }).total > e.total);
});
test('phase order and critical path', () => {
  const e = estimate(large);
  for (const x of e.phases) for (const d of x.after) { const y = e.phases.find((z) => z.name === d)!; assert.ok(x.start >= y.start + y.days); }
  assert.ok(e.phases.some((x) => x.critical && x.start === 0));
});
test('bad saved plan falls back; report never promises', () => {
  assert.deepEqual(planOf({ estimate: { hoursPerDay: -1 } }), defaultPlan());
  const r = estimateReport(demoProject());
  assert.match(r, /Not a guaranteed/); assert.match(r, /Unresolved requirements/);
});
