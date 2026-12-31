import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composeBrief } from '../src/lib/brief.ts';
import { demoProject } from '../src/lib/demo.ts';
import { finalReport, health } from '../src/lib/health.ts';
import type { Project } from '../src/lib/types.ts';

const empty: Project = { id: 'e', name: 'E', type: 'website', createdAt: '', request: '', items: [] };
test('nothing recorded earns nothing', () => {
  const h = health(empty);
  assert.equal(h.total, 0); assert.equal(h.state, 'NOT READY');
});
test('review alone cannot make a project ready', () => {
  assert.notEqual(health({ ...empty, reviewed: composeBrief(empty) }).state, 'READY FOR DEVELOPMENT');
});
test('a conflict blocks readiness', () => {
  const h = health({ ...empty, items: [{ slot: null, category: 'features', status: 'conflicting', text: 'x' }] });
  assert.equal(h.state, 'NOT READY'); assert.ok(h.risks.some((r) => r.severity === 'High' && r.area === 'Ambiguity'));
});
test('sample report is labelled demo and bounded', () => {
  const p = demoProject(), h = health(p);
  assert.ok(h.total >= 0 && h.total <= 100); assert.match(finalReport(p), /DEMO DATA/);
});
