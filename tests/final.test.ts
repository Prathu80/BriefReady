import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composeBrief, usedDemo } from '../src/lib/brief.ts';
import { demoProject, SAMPLE_REPLY } from '../src/lib/demo.ts';
import { demoExtract } from '../src/lib/demoExtract.ts';
import { verify } from '../src/lib/verify.ts';
import { applyReply, proposeChanges } from '../src/lib/reply.ts';
import { extractWithGemini } from '../src/lib/gemini.ts';

const reply = () => {
  const p = demoProject();
  const changes = proposeChanges(p, SAMPLE_REPLY, verify(SAMPLE_REPLY, demoExtract(SAMPLE_REPLY)).items, 'r1');
  return applyReply(p, { id: 'r1', text: SAMPLE_REPLY, mode: 'demo' }, changes);
};

test('the sample reply resolves both conflicts and keeps the original request', () => {
  const next = reply();
  assert.equal(next.items.filter((i) => !i.superseded && i.status === 'conflicting').length, 0);
  assert.equal(next.request, demoProject().request);
  assert.match(composeBrief(next), /Definition of Done\n• The principal will approve/);
});
test('a demo-mode reply labels an AI-analysed project', () => {
  const live = { ...reply(), demo: false, analysis: { ...reply().analysis!, mode: 'live' as const } };
  assert.ok(usedDemo(live));
  assert.match(composeBrief(live), /DEMO MODE/);
});
test('"the design" as a noun is not read as the objective', () => {
  assert.ok(!demoExtract('The principal will approve the design.').some((r) => r.category === 'objective'));
});
test('the schema sent to Gemini has no size limits, and answers are still validated', async () => {
  let sent = '';
  const fetcher = (async (_u: unknown, init: RequestInit) => {
    sent = String(init.body);
    const text = JSON.stringify({ requirements: [{ category: 'features', description: 'x'.repeat(401), quote: 'a', classification: 'confirmed', confidence: 1, explanation: '', question: '' }] });
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] });
  }) as typeof fetch;
  await assert.rejects(extractWithGemini('Build a site', 'website', { GEMINI_API_KEY: 'k' }, fetcher), { code: 'BAD_RESPONSE' });
  assert.doesNotMatch(sent, /maxLength|maxItems|minLength/);
});
