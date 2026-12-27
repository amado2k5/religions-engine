// No message of a check, no error of a build and no line of a tool holds a name of the hard block. The names of this test come from
// the list itself, so this file holds none.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { listLaunchPoints, CHECKS, runChecks } from '../tools/check/run.ts';
import { ENGINE } from '../tools/lib/paths.ts';
import { BLOCKED, findBlocked, redact } from '../tools/safety/blocked.ts';

/** Labels of the list that the list finds, with their numbers. */
const NAMES = BLOCKED.map((b, i) => ({ name: b.label, entry: i + 1 })).filter(({ name, entry }) => findBlocked(name).some((h) => h.entry === entry));
/** Two names that are one entry each, and hold no name of another. */
const [first, second] = NAMES.filter(({ name }) => findBlocked(name).length === 1).slice(2) as [typeof NAMES[0], typeof NAMES[0]];
const clean = (text: string, what: string) => assert.deepEqual(findBlocked(text), [], what);

test('redact: every name becomes its number, the rest of the line stays, and a clean line is not touched', () => {
  assert.ok(NAMES.length > 70);
  for (const { name, entry } of NAMES) for (const [form, text] of [['plain', name], ['address', encodeURIComponent(name)], ['slug', name.toLowerCase().replaceAll(' ', '-')]] as const) {
    if (!findBlocked(text).length) continue;
    const got = redact(`data/a.jsonl:7: the value "${text}" is not in the list`);
    clean(got, `entry ${entry}, ${form}`);
    assert.match(got, /^data\/a\.jsonl:7: the value "?.*\[blocked entry \d+\]/, `entry ${entry}, ${form}`);
    assert.match(got, /is not in the list$/, `entry ${entry}, ${form}`);
  }
  assert.equal(redact(`x "${first.name}", y "${second.name}" z`), `x "[blocked entry ${first.entry}]", y "[blocked entry ${second.entry}]" z`);
  for (const line of ['', 'ok    safety          no file (12 ms)', 'person/a: "b" is not a value\n', '[blocked entry 3]']) assert.equal(redact(line), line);
});

test('a check, a check that stops and a launch point that try to print a name print its number', async () => {
  const lines: string[] = [];
  const say = (line: string) => { lines.push(line); };
  const loud = { name: 'loud', about: `says ${first.name}`, note: second.name, run: () => [{ file: `data/${second.name}.jsonl`, line: 3, message: `the occupation "${first.name}" is not in the list` }] };
  const stops = { name: 'stops', about: 'stops', run: () => { throw new Error(`cannot read ${first.name}`); } };
  const passes = { ...loud, name: 'passes', run: () => [] };
  CHECKS.sources.push(loud, stops, passes);
  try { assert.equal(await runChecks('sources', ['loud', 'stops', 'passes'], say), 1); } finally { CHECKS.sources.splice(-3); }
  await listLaunchPoints(say, [loud, stops]);
  assert.equal(lines.filter((l) => l.includes(`[blocked entry ${first.entry}]`)).length, 5);
  for (const l of lines) clean(l, 'a line of the runner');
});

test('the output, the error output and an error that nothing caught are redacted in every program that imports the guard', () => {
  const dir = mkdtempSync(join(tmpdir(), 'redact-'));
  try {
    const run = (body: string) => {
      const file = join(dir, 'tool.ts');
      writeFileSync(file, `import ${JSON.stringify(join(ENGINE, 'tools/safety/guard.ts'))};\nconst name = ${JSON.stringify(first.name)};\n${body}\n`);
      const env = { ...process.env };
      delete env.NODE_TEST_CONTEXT;
      const r = spawnSync(process.execPath, [file], { encoding: 'utf8', env });
      clean(r.stdout + r.stderr, body);
      return { text: r.stdout + r.stderr, status: r.status };
    };
    const mark = `[blocked entry ${first.entry}]`;
    assert.equal(run('console.log("a", name); console.error("b", name); process.stdout.write(name);').text.split(mark).length, 4);
    for (const body of ['throw new Error(name);', 'await Promise.reject(new Error(name));', 'setTimeout(() => { throw new Error(name); });']) {
      const r = run(body);
      assert.equal(r.status, 1, body);
      assert.ok(r.text.includes(mark), body);
    }
  } finally { rmSync(dir, { recursive: true }); }
});

test('every program of the engine that prints reaches the guard by its imports', () => {
  const files = execFileSync('git', ['ls-files', 'bin', 'tools', 'site'], { cwd: ENGINE, encoding: 'utf8' }).trim().split('\n').filter((f) => /\.(?:ts|mjs)$/.test(f) && !f.endsWith('.d.mts'));
  const seen = new Map<string, string[]>();
  const importsOf = (file: string): string[] => {
    if (!seen.has(file)) seen.set(file, [...readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s(?:[^;]*?from\s+)?'(\.[^']+)';/gm)].map((m) => resolve(dirname(file), m[1]!)).filter(existsSync));
    return seen.get(file)!;
  };
  const guardFile = join(ENGINE, 'tools/safety/guard.ts');
  const reaches = (file: string, done = new Set<string>()): boolean => file === guardFile || (!done.has(file) && (done.add(file), importsOf(file).some((f) => reaches(f, done))));
  const printing = files.filter((f) => !['tools/safety/guard.ts', 'tools/safety/redact-lines.ts'].includes(f) && !f.startsWith('tools/deploy/lib/') && /\bconsole\.|process\.std(?:out|err)|import\.meta\.main|process\.argv/.test(readFileSync(join(ENGINE, f), 'utf8')));
  assert.ok(printing.length > 25);
  assert.deepEqual(printing.filter((f) => !reaches(join(ENGINE, f))), []);
  const python = execFileSync('git', ['ls-files', 'tools/*.py'], { cwd: ENGINE, encoding: 'utf8' }).trim().split('\n').filter((f) => /^def main\(/m.test(readFileSync(join(ENGINE, f), 'utf8')));
  assert.ok(python.length >= 5);
  for (const f of python) assert.match(readFileSync(join(ENGINE, f), 'utf8'), /(?:sys\.exit|SystemExit)\((?:citelib\.)?guarded\(main\)\)/, f);
});

test('a tool in Python prints through the same redactor', () => {
  const code = `import sys; sys.path.insert(0, 'tools/lib'); import museum\ndef main():\n    print(sys.argv[1]); print('b', sys.argv[1], file=sys.stderr); sys.exit(sys.argv[1])\nsys.exit(museum.guarded(main))`;
  const r = spawnSync('python3', ['-c', code, first.name], { cwd: ENGINE, encoding: 'utf8', env: { ...process.env, MUSEUM_ROOT: join(ENGINE, 'fixture') } });
  assert.equal(r.status, 1);
  clean(r.stdout + r.stderr, 'python');
  assert.equal((r.stdout + r.stderr).split(`[blocked entry ${first.entry}]`).length, 4);
});
