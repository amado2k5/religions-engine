import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Out } from '../../site/lib/out.ts';
import { outsideRaw } from '../../tools/lib/raw-guard.ts';

test('the scratch folder cannot be inside a harvest, even through a link', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'museum-work-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const raw = join(dir, 'shared');
  mkdirSync(join(raw, 'manifests'), { recursive: true });
  writeFileSync(join(raw, 'manifests/harvest_manifest-test.jsonl'), '');
  symlinkSync(raw, join(dir, 'alias'), 'dir');
  assert.throws(() => outsideRaw(join(dir, 'alias', 'new')), /read only/);
  assert.throws(() => outsideRaw(join(raw, 'new'), raw), /read only/);
  assert.throws(() => new Out(join(dir, 'alias')), /read only/);
  assert.doesNotThrow(() => outsideRaw(join(dir, 'scratch'), raw));
});
