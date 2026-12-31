import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carryOver, refuse, undo, updateItem } from '../src/lib/edit.ts';
import { composeBrief } from '../src/lib/brief.ts';
import { verify } from '../src/lib/verify.ts';
import { commitmentFlags } from '../src/lib/commitment.ts';
import type { ModelRequirement } from '../src/lib/schema.ts';
import type { Project } from '../src/lib/types.ts';

const req = (category: string, quote: string, extra: Partial<ModelRequirement> = {}): ModelRequirement =>
  ({ category, quote, description: quote, classification: 'confirmed', confidence: 0.9, explanation: 'x', question: '', ...extra });
const project = (request: string, proposed: ModelRequirement[]): Project =>
  ({ id: '1', name: 'P', type: 'website', request, createdAt: '', items: verify(request, proposed).items });
const base = () => project('We need a gallery. Maybe a blog.', [req('features', 'gallery'), req('features', 'blog')]);

test('every commitment pattern is detected', () => {
  for (const s of ['Maybe x', 'Perhaps x', 'It might x', 'We could x', 'x if possible', 'Preferably x', 'x subject to approval', 'Not sure about x', 'x is optional', 'x is a future requirement', 'If it rains, x', 'We may add x'])
    assert.ok(commitmentFlags(s).length, s);
  assert.deepEqual(commitmentFlags('We do not want x'), ['negation']);
  assert.deepEqual(commitmentFlags('The site must have x'), []);
});
test('manual change is recorded, undoable and marked in the brief', () => {
  const p = base();
  const changed = updateItem({ ...p, briefText: 'mine' }, 1, { status: 'confirmed' });
  assert.equal(changed.items[1].statusByUser, true);
  assert.equal(changed.changes!.length, 1);
  assert.match(composeBrief(changed), /blog \(marked confirmed by you\)/);
  assert.equal(undo(changed).items[1].status, 'unclear');
});
test('a missing item cannot be confirmed without content', () => {
  const p = base();
  const n = p.items.findIndex((i) => i.status === 'missing');
  assert.ok(refuse(p.items[n], { status: 'confirmed' }));
  const written = updateItem(p, n, { text: 'Budget is 20000' });
  assert.equal(updateItem(written, n, { status: 'confirmed' }).items[n].status, 'confirmed');
});
test('resolved items leave the question list', () => {
  const p = updateItem(base(), 1, { resolved: true });
  assert.ok(!composeBrief(p).includes(p.items[1].question!) || p.items.some((i, n) => n !== 1 && !i.resolved && i.question === p.items[1].question));
});
test('re-analysis keeps manual work and explains a changed label', () => {
  const p = base();
  const edited = updateItem(p, 0, { note: 'asked Ravi' });
  assert.equal(carryOver(edited.items, base().items)[0].note, 'asked Ravi');
  assert.equal(carryOver(edited.items, []).length, 1);
  const flipped = base().items.map((i, n) => (n === 0 ? { ...i, status: 'unclear' as const } : i));
  assert.match(carryOver(p.items, flipped)[0].explanation!, /previous analysis said Confirmed/);
});
test('model conflicts need two pieces of evidence', () => {
  const k = { classification: 'conflicting' as const, conflictKey: 'colour' };
  const two = verify('Use blue. Use only green.', [req('design', 'Use blue', k), req('design', 'Use only green', k)]);
  assert.equal(two.items.filter((i) => i.status === 'conflicting').length, 2);
  assert.equal(verify('Use blue.', [req('design', 'Use blue', k)]).items[0].status, 'unclear');
});
test('repeated points keep the more cautious label', () => {
  const r = verify('We need a gallery.', [req('features', 'gallery'), req('features', 'gallery', { classification: 'unclear' })]);
  assert.equal(r.items.filter((i) => i.quote).length, 1);
  assert.equal(r.items[0].status, 'unclear');
});
