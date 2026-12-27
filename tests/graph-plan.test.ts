// The stored plan of the graph (derived/graph-plan.json) is as new as the records: pages print its count.
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { TestMuseum } from './lib/ingest-museum.ts';

test('a stored plan that is older than the records fails with the command that renews it; a museum without the file passes, unless its site reads it', (t) => {
  const m = new TestMuseum(t, { fresh: false });
  const check = () => m.museum(['check', 'graph']);
  assert.equal(check().code, 0, check().text);
  const file = 'data/person/test-00.jsonl';
  m.write(file, m.read(file).split('\n').filter(Boolean).slice(0, -1).join('\n') + '\n');
  const old = check();
  assert.equal(old.code, 1);
  assert.match(old.text, /derived\/graph-plan\.json: the stored plan is older than the records \(.*\); run "museum graph:plan"/);
  assert.equal(m.museum(['graph:plan']).code, 0);
  assert.equal(check().code, 0);
  m.write('derived/graph-plan.json', '{');
  assert.match(check().text, /derived\/graph-plan\.json: the file is not JSON; run "museum graph:plan"/);
  rmSync(join(m.root, 'derived/graph-plan.json'));
  assert.equal(check().code, 0, 'a museum without a graph has no plan');
  m.write('site/graph-page.ts', "export const file = 'derived/graph-plan.json';\n");
  assert.match(check().text, /derived\/graph-plan\.json: site\/graph-page\.ts reads the plan, and it is not there; run "museum graph:plan"/);
});

test('an import renews a stored plan and makes none', (t) => {
  const m = new TestMuseum(t);
  const rev = () => m.json<{ rev: string }>('derived/graph-plan.json').rev;
  const before = rev();
  m.write('derived/graph-plan.json', { ...m.json<object>('derived/graph-plan.json'), rev: 'old' });
  const got = m.ingest();
  assert.doesNotMatch(got.text, /FAIL +graph/);
  assert.equal(rev() !== 'old' && before.length > 0, true);
  rmSync(join(m.root, 'derived/graph-plan.json'));
  m.ingest();
  assert.equal(m.has('derived/graph-plan.json'), false);
});
