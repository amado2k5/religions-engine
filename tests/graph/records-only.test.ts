// The checks that a load of the graph waits for: the same as those of `museum check`, and with Node alone.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { RECORD_CHECKS } from '../../tools/check/records-only.ts';
import { CHECKS } from '../../tools/check/run.ts';
import { ENGINE } from '../../tools/lib/paths.ts';
import { BLOCKED, findBlocked } from '../../tools/safety/blocked.ts';

test('they are checks of `museum check`, and the ones that a record must pass are among them', () => {
  for (const check of RECORD_CHECKS) assert.ok(CHECKS.sources.includes(check), check.name);
  for (const name of ['safety', 'ids', 'schema', 'sources', 'depiction', 'honorifics', 'quran', 'graph']) assert.ok(RECORD_CHECKS.some((c) => c.name === name), name);
});

test('`museum check:records` runs with no package installed, and a listed name in a record stops it', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'records-only-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  // The files of the engine as a checkout gives them: without node_modules.
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ENGINE, encoding: 'utf8' }).trim().split('\n').filter((f) => existsSync(join(ENGINE, f)));
  for (const f of files) cpSync(join(ENGINE, f), join(root, f), { recursive: true });
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, stdio: 'pipe' });
  git('init', '-q');
  git('add', '-A');
  const env = { ...process.env, MUSEUM_ROOT: join(root, 'fixture') };
  const run = () => spawnSync(process.execPath, [join(root, 'bin/museum.ts'), 'check:records'], { cwd: root, encoding: 'utf8', env });
  const good = run();
  assert.equal(good.status, 0, good.stdout + good.stderr);
  assert.match(good.stdout, new RegExp(`All ${RECORD_CHECKS.length} checks passed`));
  const name = BLOCKED.map((b) => b.label).find((label) => findBlocked(label).length === 1)!;
  const file = join(root, 'fixture/data', files.find((f) => /^fixture\/data\/object\/.*\.jsonl$/.test(f))!.slice('fixture/data/'.length));
  const [first] = readFileSync(file, 'utf8').split('\n');
  appendFileSync(file, `${JSON.stringify({ ...JSON.parse(first!), id: 'object/test-listed', label: name })}\n`);
  const bad = run();
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /FAIL {2}safety/);
  assert.ok(!(bad.stdout + bad.stderr).includes(name));
});
