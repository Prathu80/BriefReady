import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composeBrief, slotStatus, stats } from '../src/lib/brief.ts';
import { demoProject } from '../src/lib/demo.ts';
import { parseProjects } from '../src/lib/storage.ts';

const p = demoProject();

test('every demo quote exists in the request', () => {
  for (const i of p.items) if (i.quote) assert.ok(p.request.includes(i.quote), i.quote);
});
test('brief never states unclear points as confirmed', () => {
  const b = composeBrief(p);
  const features = b.split('Confirmed features')[1].split('Functional requirements')[0];
  assert.match(features, /contact form/);
  assert.doesNotMatch(features, /online payment/);
  assert.match(b.split('Timeline')[1].split('Missing information')[0], /Awaiting client confirmation/);
});
test('sending a logo is not a Definition of Done, and repeated lines are merged', () => {
  const b = composeBrief(p);
  assert.match(b, /Definition of Done\nNot provided/);
  assert.match(b, /Responsibility: We will send the logo/);
  const unclear = b.split('Unclear requirements\n')[1].split('\n\n')[0].split('\n');
  assert.equal(new Set(unclear).size, unclear.length);
});
test('counts and slot status', () => {
  const s = stats([p]);
  assert.ok(s.confirmed > 0 && s.unclear > 0 && s.missing > 0 && s.conflicting === 4);
  assert.equal(slotStatus([], 'budget'), 'missing');
});
test('bad saved entries are dropped', () => {
  assert.equal(parseProjects(JSON.stringify([p, { id: 1 }, null])).length, 1);
  assert.throws(() => parseProjects('{}'));
});
