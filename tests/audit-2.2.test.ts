/** Demo rules, not AI. Regressions found in the 2.2 Part 1 audit. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/lib/analyze.ts';

const run = async (request: string) => (await analyze({ title: 'T', projectType: 'website', mode: 'demo', request })).items.filter((i) => i.quote);

test('a ruled-out thing is not read as needed', async () => {
  const items = await run('We do not need a mobile app. We want a website.');
  assert.ok(!items.some((i) => ['objective', 'projectType'].includes(i.category) && /mobile app/.test(i.quote!)));
  assert.ok(items.some((i) => i.category === 'constraints' && /do not need a mobile app/.test(i.quote!)));
  assert.ok(items.some((i) => i.category === 'projectType' && i.quote === 'website') || items.some((i) => i.category === 'objective' && /website/.test(i.quote!)));
});
test('a photo gallery is not supplied content', async () => {
  assert.ok(!(await run('We need a website with a photo gallery.')).some((i) => i.category === 'contentAssets'));
  assert.ok((await run('We will send our logo and photos.')).some((i) => i.category === 'contentAssets'));
});
test('a disputed statement is not confirmed under another category', async () => {
  const items = await run('The site must have 5 pages. Keep it to one page.');
  assert.ok(!items.some((i) => i.status === 'confirmed' && /5 pages/.test(i.quote!)), JSON.stringify(items.map((i) => [i.status, i.quote])));
});
test('quotes are exact slices of the request', async () => {
  const text = 'हमें website चाहिए. Budget is ₹30,000 and we want a “simple” design.';
  for (const i of await run(text)) assert.equal(text.slice(i.start, i.end), i.quote);
});
