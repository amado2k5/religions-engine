import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { sourceFaults } from '../tools/check/records.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { ENGINE } from '../tools/lib/paths.ts';

test('a chapter whose years come from sources says for every statement which source it has', () => {
  const dir = mkdtempSync(join(tmpdir(), 'base-'));
  try {
    cpSync(join(ENGINE, 'fixture'), dir, { recursive: true, filter: (f) => !/\/(?:dist|\.cache|node_modules)$/.test(f) });
    const file = join(dir, 'schema/periods.json');
    const periods = JSON.parse(readFileSync(file, 'utf8'));
    const by = (wikidata: string) => ({ wikidata, label: `Age ${wikidata}` });
    periods.chapters[0].src = { start: by('Q1'), end: by('Q2') };
    periods.chapters[1].src = { start: by('Q2') };
    writeFileSync(file, JSON.stringify(periods));
    execFileSync(process.execPath, [join(ENGINE, 'tools/ingest/base.ts')], { cwd: dir, env: { ...process.env, MUSEUM_ROOT: dir }, stdio: 'pipe' });
    const lines = readdirSync(join(dir, 'data/period')).flatMap((f) => readFileSync(join(dir, 'data/period', f), 'utf8').trim().split('\n'));
    const [one, two] = ['one', 'two'].map((n) => lines.map((l) => JSON.parse(l) as Rec).find((r) => r.id === `period/test-chapter-${n}`)!);
    const known = new Set(['source/testland-museum', 'source/wikidata']);
    assert.equal(one!.src.length, 3);
    assert.deepEqual([one!.start!.s, one!.end!.s, two!.start!.s], [1, 2, 1]);
    for (const r of [one!, two!]) assert.deepEqual(sourceFaults(r, known), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
