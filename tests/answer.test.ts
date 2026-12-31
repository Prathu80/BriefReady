import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/lib/analyze.ts';
import { alreadyApplied, answerDraft } from '../src/lib/answer.ts';
import { chunks } from '../src/lib/i18n.ts';
import { managedQuestions } from '../src/lib/questions.ts';
import { applyReply, proposeChanges } from '../src/lib/reply.ts';
import type { Project } from '../src/lib/types.ts';

const make = async (): Promise<Project> => {
  const request = 'We need a website with online booking.';
  const r = await analyze({ title: 'P', projectType: 'website', mode: 'demo', request });
  return { id: 'p', name: 'P', type: 'website', createdAt: '', request, items: r.items, analysis: r.analysis };
};
test('an answer to an open question is numbered; others are untouched', async () => {
  const p = await make(), q = managedQuestions(p).open[1];
  assert.equal(answerDraft(p, { text: 'Next month', question: q.id }), '2. Next month');
  assert.equal(answerDraft(p, { text: 'Next month' }), 'Next month');
});
test('proposing changes nothing; a saved answer is not applied twice', async () => {
  const p = await make(), before = JSON.stringify(p), text = 'Maybe we will add a blog later.';
  const r = await analyze({ title: 'P', projectType: 'website', mode: 'demo', request: text });
  const changes = proposeChanges(p, text, r.items, 'r1');
  assert.equal(JSON.stringify(p), before);
  assert.ok(changes.every((c) => c.item.status !== 'confirmed' || !/blog/.test(c.item.quote ?? '')));
  const saved = applyReply(p, { id: 'r1', text, mode: 'demo' }, changes);
  assert.ok(alreadyApplied(saved, `3. ${text}`) && !alreadyApplied(saved, 'Something else entirely'));
  assert.equal(saved.request, p.request);
});
test('long text is split without losing words', () => {
  const text = Array.from({ length: 900 }, (_, i) => `line ${i} ₹${i} word word`).join('\n');
  const parts = chunks(text);
  assert.ok(parts.length > 1 && parts.every((x) => x.length <= 7500));
  assert.equal(parts.join('\n'), text);
  assert.deepEqual(chunks('short'), ['short']);
});
