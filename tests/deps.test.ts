import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cycles, dependencies, indirect } from '../src/lib/deps.ts';
import { buildGraph, validate } from '../src/lib/graph.ts';
import { decideSuggestion, undoSuggestion } from '../src/lib/suggestions.ts';
import { carryOver } from '../src/lib/edit.ts';
import type { Project } from '../src/lib/types.ts';

const p = (request: string): Project => ({ id: 'p', name: 'P', type: 'webapp', createdAt: '', request, items: [] });
const pairs = (t: string) => dependencies(p(t)).map((d) => `${d.from}<${d.to}:${d.stated ? 'stated' : 'suggested'}`);

test('rule chain is only suggested', () => assert.deepEqual(pairs('Users register, login and see a dashboard.'), ['Login<Registration:suggested', 'Dashboard<Login:suggested']));
test('client wording is stated', () => assert.ok(pairs('The dashboard requires login.').includes('Dashboard<Login:stated')));
test('before and after', () => {
  assert.ok(pairs('Before checkout, users must login.').includes('Checkout<Login:stated'));
  assert.ok(pairs('After checkout, send an order confirmation.').includes('Order confirmation<Checkout:stated'));
});
test('no invented links', () => {
  assert.deepEqual(pairs('We need a photo gallery and a dashboard.'), []);
  assert.deepEqual(pairs('The dashboard does not require login.'), []);
  assert.ok(!pairs('Maybe the dashboard requires login.').some((x) => x.endsWith('stated')));
});
test('cycles and indirect needs', () => {
  const links = [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'a' }];
  assert.equal(cycles(links).length, 1);
  assert.deepEqual(indirect(links, 'a'), ['c']);
});
test('a stated loop is reported by graph checks', () => assert.equal(validate(buildGraph(p('The cart requires checkout. Checkout requires the cart.')))['Circular dependencies'].length, 1));
const s = { title: 'Password recovery', question: 'Needed?', quote: 'login', from: 'rule' as const };
test('accepted suggestion is unclear, unquoted and survives re-analysis', () => {
  const once = decideSuggestion(p('login'), s, 'accepted', 'Reset by email');
  const [i] = once.items;
  assert.deepEqual([i.status, i.quote, i.text, i.suggestion?.promptedBy], ['unclear', undefined, 'Reset by email', 'login']);
  assert.equal(decideSuggestion(once, s, 'accepted').items.length, 1);
  assert.equal(carryOver(once.items, []).length, 1);
});
test('rejecting and asking add nothing and can be undone', () => {
  for (const d of ['rejected', 'clarify'] as const) {
    const x = decideSuggestion(p('login'), s, d);
    assert.equal(x.items.length, 0);
    assert.deepEqual(undoSuggestion(x, s.title).suggestions, {});
  }
});
test('large graph builds and validates quickly', () => {
  const big = { ...p('Login and dashboard.'), items: Array.from({ length: 1000 }, (_, n) => ({ slot: null, category: 'features', status: 'confirmed' as const, text: `Item ${n}` })) };
  const t = Date.now();
  validate(buildGraph(big));
  assert.ok(Date.now() - t < 3000);
});
test('your own wording is never treated as client wording', () => {
  const x = decideSuggestion(p('We need a dashboard.'), s, 'accepted', 'The dashboard requires login');
  assert.ok(dependencies(x).every((d) => !d.stated));
});
