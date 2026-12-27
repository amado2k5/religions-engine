// The hold list of the religion museums joins the three shared private lists. Only made-up numbers stand here, and no test reads the real file.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { privateHit, readHold, readPrivateLists } from '../../tools/safety/private/lists.ts';
import { ENGINE } from '../../tools/lib/config.mjs';

test('an item of the hold list is refused in each of our museums, and a missing or broken list stops the import', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'hold-'));
  t.after(() => { rmSync(dir, { recursive: true, force: true }); delete process.env.MUSEUM_HOLD; });
  const put = (name: string, v: unknown) => writeFileSync(join(dir, name), typeof v === 'string' ? v : JSON.stringify(v));
  put('hard-block-ids.json', ['Q900000001']); put('office-only-ids.json', ['Q900000002']);
  put('removed-biographies.json', { v: 1, commit: 'a'.repeat(40), wikidata: ['Q900000003'], names: [] });
  process.env.MUSEUM_HOLD = join(dir, 'hold.json');
  for (const slug of ['christianity', 'judaism', 'hinduism', 'buddhism']) {
    rmSync(join(dir, 'hold.json'), { force: true });
    assert.throws(() => readPrivateLists(dir, slug), /private hold list .* is not there/);
    for (const bad of ['{', '[]', '{}', '{"leave_out":["Q1"]}', '{"leave_out":{}}', '{"leave_out":{"secret name":1}}']) { put('hold.json', bad); assert.throws(() => readPrivateLists(dir, slug), (e: Error) => /private hold list/.test(e.message) && !e.message.includes('secret name')); }
    put('hold.json', { about: 'made up', leave_out: { Q900000009: 'a reason' }, tell_with_care: { Q900000010: 'a reason' } });
    const lists = readPrivateLists(dir, slug);
    assert.equal(privateHit({ id: 'topic/x', ext: { wikidata: 'Q900000009' } }, lists)?.why, 'tied by a link');
    assert.equal(privateHit({ id: 'topic/x', ext: { wikidata: 'Q900000010' } }, lists), undefined);
  }
  assert.deepEqual(readHold(join(dir, 'hold.json')), ['Q900000009']);
});

test('no tool writes into, or takes its place from, the drive image of a country museum', () => {
  for (const f of ['tools/lib/paths.ts', 'tools/lib/museum.py', 'tools/roll/roll.mjs']) assert.doesNotMatch(readFileSync(join(ENGINE, f), 'utf8'), /\/Volumes\/(?:country|egypt|morocco)-build/, f);
});
