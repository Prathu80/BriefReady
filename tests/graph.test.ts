import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approve } from '../src/lib/brief.ts';
import { demoProject } from '../src/lib/demo.ts';
import { analytics, buildGraph, neighbours } from '../src/lib/graph.ts';
import type { Project } from '../src/lib/types.ts';

const valid = (p: Project) => {
  const g = buildGraph(p), ids = new Set(g.nodes.map((n) => n.id));
  assert.equal(ids.size, g.nodes.length);
  assert.ok(g.edges.every((e) => ids.has(e.source) && ids.has(e.target)));
  return g;
};
test('small: sample project traces both ways', () => {
  const g = valid(demoProject());
  const e = g.edges.find((x) => x.rel === 'extracted from')!;
  assert.ok(neighbours(g, e.target).some((n) => n.other.id === e.source));
  assert.ok(g.edges.some((x) => x.rel === 'requires clarification'));
});
test('empty project gives no requirements', () => {
  const g = valid({ id: 'e', name: 'E', type: 'general', createdAt: '', request: '', items: [] });
  assert.equal(analytics(g)['Total requirements'], 0);
});
test('conflicts, missing evidence, superseded and approval', () => {
  const base = { slot: null, category: 'features', status: 'conflicting' as const, conflictId: 'c' };
  const p: Project = { id: 'c', name: 'C', type: 'website', createdAt: '', request: '', items: [{ ...base, text: 'A' }, { ...base, text: 'B' }, { ...base, text: 'old', superseded: true }] };
  const a = analytics(valid(p));
  assert.equal(a['Total requirements'], 2); assert.equal(a['Conflicting relationships'], 1); assert.equal(a['Without source evidence'], 2);
  const ok = approve({ ...p, items: [{ slot: null, category: 'features', status: 'confirmed', text: 'form' }] }, 'Client');
  assert.ok(valid(ok).edges.some((e) => e.rel === 'approved by'));
});
test('dependencies start suggested and can be verified', () => {
  const p: Project = { id: 'd', name: 'D', type: 'webapp', createdAt: '', request: 'Users must log in. We need online payment.', items: [] };
  const dep = valid(p).edges.find((e) => e.rel === 'depends on')!;
  assert.equal(dep.suggested, true);
  assert.equal(buildGraph({ ...p, verifiedLinks: [dep.id] }).edges.find((e) => e.id === dep.id)!.suggested, false);
});
test('large: 600 requirements build quickly', () => {
  const p: Project = { id: 'l', name: 'L', type: 'website', createdAt: '', request: '', items: Array.from({ length: 600 }, (_, n) => ({ slot: null, category: 'features', status: 'confirmed', text: `Feature ${n}` })) };
  const t = Date.now();
  assert.equal(analytics(valid(p))['Total requirements'], 600);
  assert.ok(Date.now() - t < 3000);
});
