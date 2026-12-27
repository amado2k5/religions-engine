// The founder's decision of 27 December 2026, "Allow in filter only": the names of banned groups stand in the safety filter and its tests, and nowhere else in
// this repository. The museums' own files are held by the check `hard-block`.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { findBlocked } from '../../tools/safety/blocked.ts';
import { ENGINE } from '../../tools/lib/config.mjs';

const ALLOWED = new Set(['tools/safety/blocked.ts', 'tests/safety.test.ts']);

test('no other file of the engine holds a name that the filter blocks', () => {
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ENGINE, encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter((f) => /\.(?:ts|js|mjs|json|jsonl|md|ya?ml|py|toml|css|html|tsv|txt|svg)$/.test(f) && existsSync(join(ENGINE, f)));
  assert.ok(files.length > 500);
  const hits = files.filter((f) => !ALLOWED.has(f)).flatMap((f) => { const n = findBlocked(readFileSync(join(ENGINE, f), 'utf8')).length + findBlocked(f).length; return n ? [`${f}: ${n}`] : []; });
  assert.deepEqual(hits, []);
});
