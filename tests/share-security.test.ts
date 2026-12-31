import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { handle } from '../src/lib/share.ts';

const dir = mkdtempSync(join(tmpdir(), 'sec-'));
const file = join(dir, 's.json');
const snapshot = { name: 'P', original: 'Need a site', requirements: [], questions: [] };
let day = 0; // each test starts in its own minute, so rate counters do not leak between tests
const at = (d = 0) => new Date(Date.UTC(2027, 0, 1 + d, 0, ++day));
const make = (now: Date) => handle({ action: 'create', snapshot, days: 1 }, file, now).body as { token: string; key: string };
const say = (token: string, text = 'hello') => ({ action: 'submit', token, response: { kind: 'comment', text } });

test('malformed and unknown tokens get the same answer', () => {
  const now = at();
  const bad = ['x', 'a'.repeat(43), '../../etc'].map((token) => handle({ action: 'view', token }, file, now));
  assert.ok(bad.every((r) => r.status === 404 && r.body.error === bad[0].body.error));
});
test('guessing is limited without locking out a valid link', () => {
  const now = at(), { token } = make(now);
  for (let i = 0; i < 30; i++) handle({ action: 'view', token: 'guess' }, file, now);
  assert.equal(handle({ action: 'view', token: 'guess' }, file, now).status, 429);
  assert.equal(handle({ action: 'view', token }, file, now).status, 200);
});
test('one link is limited to 60 requests a minute', () => {
  const now = at(), { token } = make(now);
  for (let i = 0; i < 60; i++) handle({ action: 'view', token }, file, now);
  assert.equal(handle({ action: 'view', token }, file, now).status, 429);
});
test('new links are limited', () => {
  const now = at();
  for (let i = 0; i < 10; i++) make(now);
  assert.equal(handle({ action: 'create', snapshot, days: 1 }, file, now).status, 429);
});
test('one project cannot touch another; no hashes or tokens are exposed', () => {
  const now = at(), a = make(now), b = make(now);
  handle(say(a.token), file, now);
  const id = handle({ action: 'owner', key: a.key }, file, now).body.responses[0].id;
  assert.equal(handle({ action: 'decide', key: b.key, response: id, decision: 'accepted' }, file, now).status, 404);
  const seen = JSON.stringify([handle({ action: 'owner', key: a.key }, file, now).body, handle({ action: 'view', token: a.token }, file, now).body]);
  assert.ok(!/Hash/.test(seen) && !seen.includes(a.token) && !seen.includes(a.key));
  assert.ok(!readFileSync(file, 'utf8').includes(a.key));
});
test('repeat submissions are stored once', () => {
  const now = at(), a = make(now);
  handle(say(a.token), file, now); handle(say(a.token), file, now);
  assert.equal(handle({ action: 'owner', key: a.key }, file, now).body.responses.length, 1);
});
test('a client approval request does not approve anything', () => {
  const now = at(), a = make(now);
  handle({ action: 'submit', token: a.token, response: { kind: 'approve', text: 'fine' } }, file, now);
  assert.equal(handle({ action: 'owner', key: a.key }, file, now).body.status, 'review');
});
test('revoked and expired links stay closed; history survives', () => {
  const now = at(), a = make(now);
  handle({ action: 'revoke', key: a.key }, file, now);
  assert.equal(handle(say(a.token), file, now).status, 404);
  assert.equal(handle({ action: 'status', key: a.key, status: 'awaiting', note: '' }, file, now).status, 409);
  const b = make(now), later = at(5);
  make(later);
  assert.equal(handle({ action: 'view', token: b.token }, file, later).status, 404);
  assert.equal(handle({ action: 'owner', key: b.key }, file, later).status, 200);
});
test('damaged or unwritable storage gives an error, not a crash', () => {
  const broken = join(dir, 'broken.json');
  writeFileSync(broken, '{}');
  assert.equal(handle({ action: 'create', snapshot, days: 1 }, broken, at()).status, 500);
  assert.equal(handle({ action: 'create', snapshot, days: 1 }, join(broken, 'x.json'), at()).status, 500);
});
