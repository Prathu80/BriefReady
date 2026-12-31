import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('lockfile versions match their download files', () => {
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  assert.equal(lock.version, JSON.parse(readFileSync('package.json', 'utf8')).version);
  for (const [name, p] of Object.entries<any>(lock.packages)) if (name && p.resolved) assert.ok(p.resolved.endsWith(`-${p.version}.tgz`), name);
});
