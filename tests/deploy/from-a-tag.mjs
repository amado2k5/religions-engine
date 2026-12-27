// Proves that a museum which is pinned to a version of the engine can fetch it, install it and run it: on a Mac with `npm run engine`, and in CI in the way of
// museum-validate.yml. The version exists only in a copy of this repository in a temporary folder: no tag is made here, and nothing is pushed.
//   node tests/deploy/from-a-tag.mjs
// The museum is the test museum with the files of museum-template/. It begins as the first museums stand today, pinned to a commit, and tools/roll/roll.mjs moves it.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rollOne } from '../../tools/roll/roll.mjs';

const ENGINE = fileURLToPath(new URL('../../', import.meta.url));
const VERSION = 'v999.0.0';
const root = mkdtempSync(join(tmpdir(), 'museum-from-a-tag-'));
const dir = join(root, 'testland-museum');
const remote = join(root, 'engine.git');
const env = Object.fromEntries(Object.entries({ ...process.env, MUSEUM_ENGINE_URL: `file://${remote}` }).filter(([k]) => !['MUSEUM_ROOT', 'MUSEUM_ENGINE_DEV'].includes(k)));
const git = (at, ...args) => execFileSync('git', ['-C', at, '-c', 'user.name=Test', '-c', 'user.email=test@example.org', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const run = (cwd, command, ...args) => {
  const got = spawnSync(command, args, { cwd, env, encoding: 'utf8' });
  if (got.status !== 0) throw new Error(`${command} ${args.join(' ')} ended with ${got.status}:\n${got.stdout}${got.stderr}`);
  // What the command says, without the notices that npm writes beside it (a newer npm, for example).
  return got.stdout.trim();
};
const last = (out) => out.split('\n').at(-1);
const must = (ok, what) => { if (!ok) throw new Error(what); console.log(`ok  ${what}`); };

try {
  execFileSync('git', ['clone', '--quiet', '--bare', `file://${ENGINE}`, remote], { stdio: ['ignore', 'ignore', 'pipe'] });
  const sha = git(ENGINE, 'rev-parse', 'HEAD');
  cpSync(join(ENGINE, 'museum-template'), dir, { recursive: true });
  renameSync(join(dir, 'gitignore-additions'), join(dir, '.gitignore'));
  for (const f of git(ENGINE, 'ls-files', 'fixture').split('\n')) cpSync(join(ENGINE, f), join(dir, f.slice('fixture/'.length)));
  // The test museum names the engine beside it; a museum names the one that it fetched.
  const site = join(dir, 'site/museum.ts');
  writeFileSync(site, readFileSync(site, 'utf8').replaceAll("'../../site/", "'#engine/site/"));
  // As the first museums stand: the pin and every `uses:` line name a commit.
  const old = 'abcdef0123'.repeat(4);
  const pin = join(dir, 'museum.json');
  writeFileSync(pin, readFileSync(pin, 'utf8').replace(/("ref": ")[^"]*"/, `$1${old}"`));
  for (const f of ['deploy', 'deploy-uat', 'media', 'neo4j-sync', 'validate']) { const at = join(dir, `.github/workflows/${f}.yml`); writeFileSync(at, readFileSync(at, 'utf8').replace(/(religions-engine\/\S+@)v[\d.]+/g, `$1${old}`)); }
  execFileSync('git', ['init', '--quiet', '--initial-branch=main', dir]);
  // The machine of CI has no name for git, and roll.mjs makes a commit in this repository.
  for (const [key, value] of [['user.name', 'Test'], ['user.email', 'test@example.org'], ['commit.gpgsign', 'false']]) git(dir, 'config', key, value);
  git(dir, 'add', '.');
  git(dir, 'commit', '--quiet', '-m', 'A museum that is pinned to a commit');

  for (const kind of ['lightweight', 'annotated']) {
    git(remote, 'tag', '--force', ...(kind === 'annotated' ? ['-a', '-m', 'A version'] : []), VERSION, sha);
    rmSync(join(dir, '.engine'), { recursive: true, force: true });
    if (kind === 'lightweight') {
      const moved = rollOne('testland', dir, { ref: VERSION, sha, date: '2026-12-26', write: true, log: () => {} });
      if (moved.state !== 'committed') throw new Error(`roll.mjs: ${moved.state}: ${moved.detail}`);
      git(dir, 'switch', '--quiet', `engine-${VERSION}`);
    }
    const said = last(run(dir, 'npm', 'run', 'engine'));
    must(said === `.engine is ${VERSION} (${sha.slice(0, 7)}).`, `npm run engine fetches and installs a version with a ${kind} tag${said.startsWith('.engine is') ? '' : `: its last line is "${said}"`}`);
    must(git(join(dir, '.engine'), 'rev-parse', 'HEAD') === sha, 'the commit is the one that museum.json names');
  }
  must(last(run(dir, 'npm', 'run', 'engine')) === `.engine is ${VERSION} (${sha.slice(0, 7)}).`, 'a second run finds the version there and ends the same');
  must(/ok +engine-pin/.test(run(dir, 'npm', 'run', 'check', '--', 'engine-pin')), 'the check engine-pin passes: the engine, museum.json and every workflow name one version');
  run(dir, 'npm', 'run', 'build');
  must(true, 'npm run build builds the museum with the fetched engine');

  // CI: the step of museum-validate.yml that reads the pin, then what actions/checkout does with it, then `npm ci`.
  const workflow = readFileSync(join(ENGINE, '.github/workflows/museum-validate.yml'), 'utf8');
  const step = /- name: Read which engine the museum is pinned to\n[\s\S]*?run: \|\n((?: {10}.*\n)+)/.exec(workflow)?.[1].replace(/^ {10}/gm, '');
  if (!step) throw new Error('museum-validate.yml has no step that reads the pin');
  env.GITHUB_OUTPUT = join(root, 'output');
  appendFileSync(env.GITHUB_OUTPUT, '');
  run(dir, 'bash', '-c', step);
  const ref = /^ref=(\S+)$/m.exec(readFileSync(env.GITHUB_OUTPUT, 'utf8'))?.[1];
  must(ref === sha, 'the step of museum-validate.yml reads the commit of the version');
  rmSync(join(dir, '.engine'), { recursive: true });
  const checkout = join(dir, '.engine');
  execFileSync('git', ['init', '--quiet', checkout]);
  git(checkout, 'fetch', '--quiet', '--no-tags', '--depth=1', `file://${remote}`, ref);
  git(checkout, 'checkout', '--quiet', '--detach', 'FETCH_HEAD');
  run(checkout, 'npm', 'ci', '--no-audit', '--no-fund');
  must(/ok +engine-pin/.test(run(dir, 'node', '.engine/bin/museum.ts', 'check', 'engine-pin')), 'the checkout of CI passes engine-pin');
  console.log(`A museum that is pinned to a version runs with the engine of ${sha.slice(0, 7)}.`);
} finally {
  rmSync(root, { recursive: true, force: true });
}
