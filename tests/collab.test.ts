import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { detectLanguage, keepsFacts, standardQuestion, STANDARD_KEYS } from '../src/lib/i18n.ts';
import { handle } from '../src/lib/share.ts';
import { TOPICS } from '../src/lib/checklist.ts';
import { sentences } from '../src/lib/commitment.ts';
import { locate } from '../src/lib/verify.ts';

const HI = 'हमें एक वेबसाइट चाहिए और बजट ₹25,000 है।', MR = 'आम्हाला एक वेबसाइट पाहिजे आणि बजेट ₹25,000 आहे.';
test('language detection', () => {
  assert.deepEqual(['We need a site', HI, MR, 'हमें Razorpay payment gateway चाहिए'].map(detectLanguage), ['en', 'hi', 'mr', 'mixed']);
});
test('every standard question has Hindi and Marathi; edited ones do not', () => {
  for (const t of TOPICS) for (const l of ['hi', 'mr'] as const) assert.ok(standardQuestion(`q:${t.key}`, t.ask, t.ask, l), t.key);
  assert.equal(STANDARD_KEYS.length, TOPICS.length);
  assert.equal(standardQuestion('q:budget', 'edited', 'x', 'hi'), undefined);
});
test('translation must keep numbers and names', () => {
  assert.ok(keepsFacts('Budget ₹25,000 for Razorpay API', 'Razorpay API के लिए बजट ₹२५,०००'));
  assert.ok(!keepsFacts('Ready in 30 days', '20 दिन में तैयार'));
});
test('Devanagari evidence is located and split', () => {
  assert.ok(locate(HI, 'बजट ₹25,000'));
  assert.equal(sentences('लॉगिन चाहिए। पेमेंट बाद में।').length, 2);
});
test('workflow in three languages, permissions, expiry, revoke', () => {
  const file = join(mkdtempSync(join(tmpdir(), 's-')), 's.json');
  for (const original of ['We need a website.', HI, MR]) {
    const snapshot = { name: 'P', original, requirements: [], questions: [{ id: 'q:budget', text: 'Budget?' }] };
    const { token, key } = handle({ action: 'create', snapshot, days: 1 }, file).body;
    assert.equal(handle({ action: 'view', token }, file).body.snapshot.original, original);
    handle({ action: 'submit', token, response: { kind: 'answer', text: original, question: 'q:budget' } }, file);
    const owner = handle({ action: 'owner', key }, file).body;
    assert.equal(owner.status, 'review'); assert.equal(owner.responses[0].text, original);
    assert.equal(handle({ action: 'decide', key: token, response: owner.responses[0].id, decision: 'accepted' }, file).status, 404);
    assert.equal(handle({ action: 'view', token: key }, file).status, 404);
    handle({ action: 'decide', key, response: owner.responses[0].id, decision: 'accepted' }, file);
    assert.equal(handle({ action: 'view', token }, file).body.responses[0].decision, undefined);
    assert.equal(handle({ action: 'view', token }, file, new Date(Date.now() + 2 * 864e5)).status, 404);
    handle({ action: 'status', key, status: 'approved', note: '' }, file);
    assert.equal(handle({ action: 'submit', token, response: { kind: 'confirm', text: 'ok' } }, file).status, 409);
    handle({ action: 'revoke', key }, file);
    assert.equal(handle({ action: 'view', token }, file).status, 404);
    assert.ok(!readFileSync(file, 'utf8').includes(token));
  }
});
