// The tool that moves the museums to a new version of the engine, on temporary git repositories, and the small tool of
// a museum that fetches the engine.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { MUSEUMS } from '../../tools/lib/config.mjs';
import { main, repin, reuse } from '../../tools/roll/roll.mjs';

const TEMPLATE = fileURLToPath(new URL('../../museum-template/', import.meta.url));
const SHA = '1234567890'.repeat(4);
const WHO = ['-c', 'user.name=Test', '-c', 'user.email=test@example.org', '-c', 'commit.gpgsign=false'];
const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...WHO, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim();

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'museum-roll-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** A museum repository of the template, with a remote beside it. */
function museum(root, slug, { json = true } = {}) {
  const dir = join(root, 'repos', `${slug}-museum`);
  mkdirSync(dir, { recursive: true });
  cpSync(join(TEMPLATE, '.github'), join(dir, '.github'), { recursive: true });
  if (json) writeFileSync(join(dir, 'museum.json'), `{\n  "country": { "slug": "${slug}", "name": "${MUSEUMS[slug].name}" },\n  "engine": { "ref": "v0.1.0", "sha": "" },\n  "tagline": "ünï"\n}\n`);
  execFileSync('git', ['init', '--quiet', '--initial-branch=main', dir]);
  for (const [name, value] of [['user.name', 'Test'], ['user.email', 'test@example.org'], ['commit.gpgsign', 'false']]) git(dir, 'config', name, value);
  git(dir, 'add', '.');
  git(dir, 'commit', '--quiet', '-m', 'first');
  const remote = join(root, `${slug}.git`);
  execFileSync('git', ['init', '--quiet', '--bare', '--initial-branch=main', remote]);
  git(dir, 'remote', 'add', 'origin', remote);
  git(dir, 'push', '--quiet', '-u', 'origin', 'main');
  return { dir, remote };
}

test('the pin changes, and nothing else in museum.json does', () => {
  const text = '{\n  "title": "x",\n  "engine": { "ref": "v0.1.0", "sha": "old" },\n  "floors": { "min_pages": 5 }\n}\n';
  assert.equal(repin(text, { ref: 'v0.2.0', sha: SHA }), text.replace('v0.1.0', 'v0.2.0').replace('"old"', `"${SHA}"`));
  assert.equal(JSON.parse(repin('{"engine":{"ref":"v0.1.0"}}', { ref: 'v0.2.0', sha: SHA })).engine.sha, SHA);
  assert.throws(() => repin('{"title":"x"}', { ref: 'v0.2.0', sha: SHA }), /no engine\.ref/);
  const yaml = 'uses: amado2k5/religions-engine/.github/workflows/deploy.yml@v0.1.0 # note\n  - uses: actions/checkout@abc\n# uses: amado2k5/religions-engine/x@v0.1.0\n';
  assert.equal(reuse(yaml, 'v0.2.0'), yaml.replace('deploy.yml@v0.1.0', 'deploy.yml@v0.2.0'));
  // A museum that was pinned to a commit, before the engine had a version, gets the version in every line.
  assert.equal(reuse(yaml.replace('deploy.yml@v0.1.0', `deploy.yml@${SHA}`), 'v0.2.0'), yaml.replace('deploy.yml@v0.1.0', 'deploy.yml@v0.2.0'));
  // A call that names anything else would stay behind without a word, so it stops the museum.
  for (const other of ['@points-of-the-slices', '@1234567', '@v0.1', '']) assert.throws(() => reuse(`    uses: amado2k5/religions-engine/.github/workflows/deploy.yml${other}\n`, 'v0.2.0', 'deploy.yml'), /^Error: deploy\.yml: uses: .* would stay as it is/, other);
  assert.throws(() => reuse('    uses: "amado2k5/religions-engine/.github/workflows/deploy.yml@v0.1.0"\n', 'v0.2.0'), /would stay/);
  // The read-only checks follow the engine's main and are not pinned.
  const check = '    uses: amado2k5/religions-engine/.github/workflows/neo4j-check.yml@main\n';
  assert.equal(reuse(check, 'v0.2.0'), check);
});

test('a dry run prints the difference and changes nothing', (t) => {
  const root = scratch(t);
  const { dir } = museum(root, 'christianity');
  const before = git(dir, 'rev-parse', 'HEAD');
  const lines = [];
  const [result] = main(['--ref', 'v0.2.0', '--sha', SHA, '--repos', join(root, 'repos'), '--countries', 'christianity', '--date', '2026-12-26'], { log: (line) => lines.push(line), gh: () => assert.fail('gh was called') });
  assert.deepEqual([result.state, result.detail], ['plan', '7 file(s) would change']);
  const text = lines.join('\n');
  assert.match(text, /\+ {4}uses: amado2k5\/religions-engine\/\.github\/workflows\/deploy\.yml@v0\.2\.0/);
  assert.match(text, /\+\+\+ changelog\.d\/2026-12-26-engine-v0\.2\.0\.md/);
  assert.match(text, /A dry run: nothing was changed/);
  assert.equal(git(dir, 'rev-parse', 'HEAD'), before);
  assert.equal(git(dir, 'status', '--porcelain'), '');
  assert.equal(git(dir, 'branch', '--list', 'engine-*'), '');
});

test('a museum that was pinned to a commit moves to a version whole: the pin, every workflow and the tool that fetches the engine', (t) => {
  const root = scratch(t);
  const { dir } = museum(root, 'hinduism');
  const old = 'abcdef0123'.repeat(4);
  writeFileSync(join(dir, 'museum.json'), readFileSync(join(dir, 'museum.json'), 'utf8').replace('"v0.1.0", "sha": ""', `"${old}", "sha": "${old}"`));
  for (const f of ['deploy', 'validate']) { const at = join(dir, `.github/workflows/${f}.yml`); writeFileSync(at, readFileSync(at, 'utf8').replaceAll('@v0.1.0', `@${old}`)); }
  mkdirSync(join(dir, 'tools'));
  writeFileSync(join(dir, 'tools/engine.mjs'), '// A copy that takes a commit too.\n');
  git(dir, 'add', '.');
  git(dir, 'commit', '--quiet', '-m', 'pinned to a commit');
  main(['--ref', 'v0.2.0', '--sha', SHA, '--repos', join(root, 'repos'), '--countries', 'hinduism', '--date', '2026-12-26', '--write'], { log: () => {} });
  const at = (file) => git(dir, 'show', `engine-v0.2.0:${file}`);
  assert.deepEqual(JSON.parse(at('museum.json')).engine, { ref: 'v0.2.0', sha: SHA });
  for (const f of ['deploy', 'validate']) assert.ok(at(`.github/workflows/${f}.yml`).includes('@v0.2.0') && !at(`.github/workflows/${f}.yml`).includes(old), f);
  assert.equal(at('tools/engine.mjs'), readFileSync(join(TEMPLATE, 'tools/engine.mjs'), 'utf8').trim());
});

test('a museum can be moved to a full commit, and one with a call that cannot be moved is not touched', (t) => {
  const root = scratch(t);
  const [christianity, judaism] = [museum(root, 'christianity'), museum(root, 'judaism')];
  const at = join(judaism.dir, '.github/workflows/media.yml');
  writeFileSync(at, readFileSync(at, 'utf8').replace('@v0.1.0', '@some-branch'));
  git(judaism.dir, 'commit', '--quiet', '-am', 'a branch');
  const all = main(['--ref', SHA, '--repos', join(root, 'repos'), '--countries', 'christianity,judaism', '--date', '2026-12-26', '--write'], { log: () => {} });
  const [one, other] = ['christianity', 'judaism'].map((slug) => all.find((r) => r.slug === slug));
  assert.deepEqual([one.state, one.detail], ['committed', `branch engine-${SHA.slice(0, 7)}`]);
  assert.deepEqual(JSON.parse(git(christianity.dir, 'show', `engine-${SHA.slice(0, 7)}:museum.json`)).engine, { ref: SHA, sha: SHA });
  assert.ok(git(christianity.dir, 'show', `engine-${SHA.slice(0, 7)}:.github/workflows/deploy.yml`).includes(`@${SHA}`));
  assert.equal(other.state, 'failed');
  assert.match(other.detail, /media\.yml: uses: .*@some-branch would stay as it is/);
  assert.deepEqual([git(judaism.dir, 'branch', '--list', 'engine-*'), git(judaism.dir, 'status', '--porcelain')], ['', '']);
  assert.throws(() => main(['--ref', SHA, '--sha', '0'.repeat(40)], { log: () => {} }), (error) => error.usage === true);
});

test('--write commits on a branch and leaves the clone where it stood; --push pushes and opens one pull request', (t) => {
  const root = scratch(t);
  const judaism = museum(root, 'judaism');
  const hinduism = museum(root, 'hinduism');
  const args = (...more) => ['--ref', 'v0.2.0', '--sha', SHA, '--repos', join(root, 'repos'), '--date', '2026-12-26', ...more];
  const [written] = main(args('--countries', 'judaism', '--write'), { log: () => {}, gh: () => assert.fail('gh was called') });
  assert.deepEqual([written.state, git(judaism.dir, 'rev-parse', '--abbrev-ref', 'HEAD')], ['committed', 'main']);
  assert.equal(git(judaism.remote, 'branch', '--list', 'engine-*'), '');
  assert.equal(JSON.parse(git(judaism.dir, 'show', 'engine-v0.2.0:museum.json')).engine.sha, SHA);
  for (const file of ['deploy', 'deploy-uat', 'media', 'neo4j-sync', 'validate']) assert.match(git(judaism.dir, 'show', `engine-v0.2.0:.github/workflows/${file}.yml`), /religions-engine\/\S+@v0\.2\.0$/m);
  assert.match(git(judaism.dir, 'show', 'engine-v0.2.0:changelog.d/2026-12-26-engine-v0.2.0.md'), /version v0\.2\.0 of the shared engine/);

  const calls = [];
  const [opened] = main(args('--countries', 'hinduism', '--push', '--trailer', 'Co-Authored-By: Somebody <a@example.org>'), { log: () => {}, gh: (words, cwd) => { calls.push([words, cwd]); return 'https://example.org/pull/1'; } });
  assert.deepEqual([opened.state, opened.detail], ['opened', 'https://example.org/pull/1']);
  assert.equal(git(hinduism.remote, 'rev-parse', 'engine-v0.2.0'), git(hinduism.dir, 'rev-parse', 'engine-v0.2.0'));
  assert.equal(git(hinduism.remote, 'rev-parse', 'main'), git(hinduism.dir, 'rev-parse', 'main'));
  assert.match(git(hinduism.dir, 'log', '-1', '--format=%B', 'engine-v0.2.0'), /\n\nCo-Authored-By: Somebody <a@example\.org>$/);
  assert.equal(calls.length, 1);
  assert.deepEqual([calls[0][0].slice(0, 6), calls[0][1]], [['pr', 'create', '--base', 'main', '--head', 'engine-v0.2.0'], hinduism.dir]);
  // A second run finds the branch and makes no second one.
  assert.match(main(args('--countries', 'hinduism', '--write'), { log: () => {} })[0].detail, /is there already/);
});

test('a museum that is not ready is left alone and named, and the others go on', (t) => {
  const root = scratch(t);
  const christianity = museum(root, 'christianity');
  museum(root, 'judaism', { json: false });
  const hinduism = museum(root, 'hinduism');
  const buddhism = museum(root, 'buddhism');
  writeFileSync(join(christianity.dir, 'work.txt'), 'not committed');
  writeFileSync(join(hinduism.dir, 'museum.json'), readFileSync(join(christianity.dir, 'museum.json')));
  const results = main(['--ref', 'v0.2.0', '--sha', SHA, '--repos', join(root, 'repos'), '--write'], { log: () => {} });
  const say = Object.fromEntries(results.map((one) => [one.slug, `${one.state}: ${one.detail}`]));
  assert.equal(results.length, 4);
  assert.match(say.christianity, /^left: its working folder has changes/);
  assert.match(say.judaism, /^left: it has no museum\.json yet/);
  assert.match(say.hinduism, /^left: its museum\.json is the museum "christianity"/);
  assert.match(say.buddhism, /^committed/);
  assert.equal(readFileSync(join(christianity.dir, 'work.txt'), 'utf8'), 'not committed');
  assert.equal(git(buddhism.dir, 'status', '--porcelain'), '');
  for (const argv of [['--ref', 'main', '--sha', SHA], ['--ref', 'v1.0.0', '--sha', 'abc'], ['--ref', 'v1.0.0', '--sha', SHA, '--date', 'today']]) assert.throws(() => main(argv, { log: () => {} }), (error) => error.usage === true, argv.join(' '));
  assert.throws(() => main(['--ref', 'v1.0.0', '--sha', SHA, '--countries', 'egypt'], { log: () => {} }), /not a museum of this engine/);
});

test('tools/engine.mjs of a museum: the named version at the named commit, or nothing', (t) => {
  const root = scratch(t);
  const engine = join(root, 'engine');
  mkdirSync(engine);
  writeFileSync(join(engine, 'hello.txt'), 'one');
  execFileSync('git', ['init', '--quiet', '--initial-branch=main', engine]);
  git(engine, 'add', '.');
  git(engine, 'commit', '--quiet', '-m', 'one');
  git(engine, 'tag', 'v0.1.0');
  const sha = git(engine, 'rev-parse', 'HEAD');
  const dir = join(root, 'museum');
  cpSync(join(TEMPLATE, 'tools'), join(dir, 'tools'), { recursive: true });
  const fetchEngine = (pin) => {
    writeFileSync(join(dir, 'museum.json'), JSON.stringify({ engine: pin }));
    return spawnSync(process.execPath, [join(dir, 'tools/engine.mjs'), '--no-install'], { env: { ...process.env, MUSEUM_ENGINE_URL: `file://${engine}` }, encoding: 'utf8' });
  };
  // Another commit under the same tag: nothing stays.
  const wrong = fetchEngine({ ref: 'v0.1.0', sha: SHA });
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /is the commit [0-9a-f]{40}, and museum\.json names 1234567890/);
  assert.equal(existsSync(join(dir, '.engine')), false);
  for (const pin of [{ ref: 'main', sha }, { ref: 'v0.1.0', sha: '' }, undefined]) assert.equal(fetchEngine(pin).status, 1);
  const right = fetchEngine({ ref: 'v0.1.0', sha });
  assert.equal(right.status, 0, right.stderr);
  assert.equal(readFileSync(join(dir, '.engine/hello.txt'), 'utf8'), 'one');
  // An annotated tag, a full commit, and a branch that has the name of a version: only a tag is a version.
  git(engine, 'tag', '-a', '-m', 'A version', 'v0.2.0');
  git(engine, 'branch', 'v0.3.0');
  for (const ref of ['v0.2.0', sha]) { rmSync(join(dir, '.engine'), { recursive: true }); const got = fetchEngine({ ref, sha }); assert.equal(got.status, 0, got.stderr); assert.ok(existsSync(join(dir, '.engine/hello.txt'))); }
  rmSync(join(dir, '.engine'), { recursive: true });
  const branch = fetchEngine({ ref: 'v0.3.0', sha });
  assert.deepEqual([branch.status, /has no version v0\.3\.0/.test(branch.stderr), existsSync(join(dir, '.engine'))], [1, true, false]);
  assert.equal(fetchEngine({ ref: SHA, sha }).status, 1);
  assert.equal(fetchEngine({ ref: 'v0.1.0', sha }).status, 0);
  // Work in the checkout is never thrown away.
  writeFileSync(join(dir, '.engine/hello.txt'), 'my own work');
  assert.match(fetchEngine({ ref: 'v0.1.0', sha: SHA }).stderr, /changes that are not committed/);
  assert.equal(readFileSync(join(dir, '.engine/hello.txt'), 'utf8'), 'my own work');
  // A link to a working copy is left alone.
  rmSync(join(dir, '.engine'), { recursive: true });
  symlinkSync(engine, join(dir, '.engine'));
  const link = fetchEngine({ ref: 'v0.1.0', sha: SHA });
  assert.deepEqual([link.status, /symbolic link/.test(link.stdout)], [0, true]);
  assert.equal(git(engine, 'status', '--porcelain'), '');
});
