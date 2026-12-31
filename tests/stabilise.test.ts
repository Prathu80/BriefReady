import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { clientId, proxyHops } from '../src/lib/http.ts';
import { handle } from '../src/lib/share.ts';

const at = (xff: string, hops: string) => clientId(new Request('http://x', { headers: { 'x-forwarded-for': xff } }), { TRUSTED_PROXY_HOPS: hops });
// Each proxy appends the address it received the request from. Anything further left was sent by the caller.
test('one, two and three trusted proxies', () => {
  assert.equal(at('6.6.6.6, 203.0.113.7', '1'), '203.0.113.7');
  assert.equal(at('6.6.6.6, 203.0.113.7, 10.0.0.1', '2'), '203.0.113.7');
  assert.equal(at('203.0.113.7, 10.0.0.1, 10.0.0.2', '3'), '203.0.113.7');
  assert.equal(at('203.0.113.7', '2'), ''); // shorter than the setting
  for (const [x, h] of [['203.0.113.7, junk', '1'], ['203.0.113.7, junk', '2'], ['203.0.113.7,', '1'], ['203.0.113.7,,10.0.0.1', '2'], ['', '1'], ['unknown', '1'], ['999.1.1.1', '1']]) assert.equal(at(x, h), '', `${x} / ${h}`);
  assert.equal(at('junk, 203.0.113.7', '1'), '203.0.113.7'); // untrusted part is ignored
});
test('ports and IPv4-mapped forms give one identity', () => {
  for (const v of ['203.0.113.7:5123', '::ffff:203.0.113.7', '[::ffff:203.0.113.7]:80']) assert.equal(at(v, '1'), '203.0.113.7', v);
  assert.equal(at('[2001:db8:1:2::5]:443', '1'), '2001:db8:1:2');
});
test('hop settings are validated', () => {
  for (const [v, n] of [[undefined, 0], ['', 0], ['0', 0], ['1', 1], ['5', 5]] as const) assert.equal(proxyHops({ TRUSTED_PROXY_HOPS: v }), n);
  for (const v of ['-1', '1.5', 'abc', '6', '100', '1e1', '0x2']) assert.equal(proxyHops({ TRUSTED_PROXY_HOPS: v }), null, v);
});

const snapshot = { name: 'P', original: 'Need a site', requirements: [], questions: [] };
const setup = () => {
  const file = join(mkdtempSync(join(tmpdir(), 'c-')), 's.json');
  return { file, ...(handle({ action: 'create', snapshot, days: 1 }, file).body as { token: string; key: string }) };
};
test('several processes writing at once lose nothing', { timeout: 60000 }, async () => {
  const { file, token, key } = setup();
  const lib = new URL('../src/lib/share.ts', import.meta.url).href;
  const child = (n: number) => promisify(execFile)(process.execPath, ['--experimental-strip-types', '--input-type=module', '-e',
    `import { handle } from '${lib}';
     for (let i = 0; i < 12; i++) { let r; do r = handle({ action: 'submit', token: '${token}', response: { kind: 'comment', text: '${n}-' + i } }, ${JSON.stringify(file)}); while (r.status === 503);
       if (r.status !== 200) throw new Error(String(r.status)); }`]);
  await Promise.all([0, 1, 2, 3].map(child));
  assert.equal(handle({ action: 'owner', key }, file).body.responses.length, 48);
});
test('a lock left by a dead process is cleared; a live one is respected', () => {
  const { file, key } = setup();
  writeFileSync(`${file}.lock`, '999999999');
  assert.equal(handle({ action: 'revoke', key }, file).status, 200);
  assert.ok(!existsSync(`${file}.lock`));
  writeFileSync(`${file}.lock`, String(process.ppid));
  assert.equal(handle({ action: 'revoke', key }, file).status, 503);
});
test('the previous version is kept as a backup', () => {
  const { file, key } = setup();
  const before = readFileSync(file, 'utf8');
  handle({ action: 'revoke', key }, file);
  assert.equal(readFileSync(`${file}.bak`, 'utf8'), before);
});

test('different clients keep different identities', () => {
  const list = ['::1', '::ffff:cb00:7107', '::ffff:c633:6409', '64:ff9b::cb00:7107', '64:ff9b::c633:6409', '2001:db8:1:2::1', '2001:db8:1:3::1'];
  assert.equal(new Set(list.map((v) => at(v, '1'))).size, list.length);
  for (const v of ['::ffff:cb00:7107', '0:0:0:0:0:ffff:203.0.113.7']) assert.equal(at(v, '1'), '203.0.113.7', v);
});
