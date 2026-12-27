#!/usr/bin/env node
// Moves the museums to a new version of the engine: one branch, one commit and, with --push, one pull request for each.
//
//   node tools/roll/roll.mjs --ref v0.2.0 --sha <commit> [--repos <folder>] [--countries turkey,iraq]
//        [--date <YYYY-MM-DD>] [--write | --push]
//   node tools/roll/roll.mjs --ref <commit> …     a museum can be pinned to a full commit too; --sha is then the same commit and may be left out
//
// Without --write or --push it changes nothing: it prints the difference that each museum would get.
//   --write   makes the branch engine-<ref> from the branch that is checked out, and commits there
//   --push    does the same, pushes the branch and opens a pull request with `gh`. It never merges.
// In each museum it changes the pin of museum.json (engine.ref and engine.sha), the version of every
// `uses: amado2k5/religions-engine/…@v1.2.3` line, and adds changelog.d/<date>-engine-<ref>.md.
// It changes a line that names a full commit in the same way. A line of the engine that names anything else but `@main` stops the museum: nothing is written there.
// `tools/engine.mjs` is the same file in every museum: a copy that differs is brought back to the engine's own.
// A caller that follows `@main` (the read-only checks; tools/workflows/callers.mjs) names no version and stays as it is.
// A museum that has changes of its own in the working folder is left alone and named; so is one without museum.json.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { matrixOf } from '../deploy/countries.mjs';
import { isMain, parseArgs } from '../deploy/lib/args.mjs';
import { MUSEUMS } from '../lib/config.mjs';

export const REPOS = '/Volumes/religions-build';
const USES = /^(\s*(?:-\s+)?uses:\s*amado2k5\/religions-engine\/[^@\s]+@)(?:v\d+\.\d+\.\d+|[0-9a-f]{40})(?=\s|$)/gm;
/** Every call of the engine, whatever it names; a comment is none. */
const CALL = /^\s*(?:-\s+)?uses:\s*['"]?amado2k5\/religions-engine\/[^@\s'"]+@?([^\s'"#]*)/gm;
const VERSION = /^v\d+\.\d+\.\d+$/, COMMIT = /^[0-9a-f]{40}$/;
/** The version as a branch and a sentence name it: a commit by its first digits. */
const short = (ref) => (COMMIT.test(ref) ? ref.slice(0, 7) : ref);
const usage = (message) => Object.assign(new Error(message), { usage: true });

/** museum.json with a new pin. Only the two values change: the rest of the file keeps its bytes. */
export function repin(text, { ref, sha }) {
  const { engine } = JSON.parse(text);
  if (typeof engine?.ref !== 'string') throw new Error('museum.json has no engine.ref');
  const block = /("engine"\s*:\s*\{)([^{}]*)(\})/;
  const next = text.replace(block, (_, open, body, close) => {
    let inner = body.replace(/("ref"\s*:\s*)"[^"]*"/, (__, name) => `${name}"${ref}"`);
    inner = /"sha"\s*:/.test(inner) ? inner.replace(/("sha"\s*:\s*)"[^"]*"/, (__, name) => `${name}"${sha}"`) : inner.replace(/("ref"\s*:\s*"[^"]*")/, (__, pair) => `${pair}, "sha": "${sha}"`);
    return open + inner + close;
  });
  const after = JSON.parse(next);
  if (after.engine.ref !== ref || after.engine.sha !== sha) throw new Error('the pin of museum.json could not be changed: write it by hand');
  if (JSON.stringify({ ...after, engine: 0 }) !== JSON.stringify({ ...JSON.parse(text), engine: 0 })) throw new Error('museum.json would lose something: write the pin by hand');
  return next;
}

/** A workflow whose calls of the engine name the new version. A call that names neither a version, nor a commit, nor `@main` is an error: it would stay behind without a word. */
export function reuse(text, ref, file = 'a workflow') {
  const next = text.replace(USES, (_, before) => `${before}${ref}`);
  const behind = [...next.matchAll(CALL)].filter((m) => m[1] !== ref && m[1] !== 'main').map((m) => m[0].trim());
  if (behind.length) throw new Error(`${file}: ${behind.join('; ')} would stay as it is: it names no version, no full commit and not the main branch. Write it by hand`);
  return next;
}

/** The files that change in the museum at `dir`: [{ path, before, after }]. */
export function changesOf(dir, { ref, sha, date }) {
  const out = [];
  const add = (path, change) => {
    const before = existsSync(join(dir, path)) ? readFileSync(join(dir, path), 'utf8') : null;
    const after = change(before);
    if (after !== before) out.push({ path, before, after });
  };
  add('museum.json', (text) => repin(text, { ref, sha }));
  const tool = 'tools/engine.mjs';
  if (existsSync(join(dir, tool))) add(tool, () => readFileSync(new URL(`../../museum-template/${tool}`, import.meta.url), 'utf8'));
  const workflows = '.github/workflows';
  if (existsSync(join(dir, workflows))) for (const name of readdirSync(join(dir, workflows)).filter((n) => /^[^.].*\.ya?ml$/.test(n)).sort()) add(`${workflows}/${name}`, (text) => reuse(text, ref, `${workflows}/${name}`));
  const said = COMMIT.test(ref) ? `the shared engine at commit ${short(ref)}` : `version ${ref} of the shared engine (commit ${sha.slice(0, 7)})`;
  if (out.length) add(`changelog.d/${date}-engine-${short(ref)}.md`, () => `The museum is built and deployed with ${said}.\n`);
  return out;
}

const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/** The difference between two texts, as `git diff` prints it. */
function difference(path, before, after) {
  const dir = mkdtempSync(join(tmpdir(), 'museum-roll-'));
  try {
    writeFileSync(join(dir, 'a'), before ?? '');
    writeFileSync(join(dir, 'b'), after);
    try {
      execFileSync('git', ['diff', '--no-index', '--no-color', '-U0', 'a', 'b'], { cwd: dir, encoding: 'utf8', stdio: 'pipe' });
      return '';
    } catch (error) {
      if (error.status !== 1) throw error;
      const at = error.stdout.indexOf('@@');
      return `--- ${before === null ? '(new file)' : path}\n+++ ${path}\n${error.stdout.slice(at).trimEnd()}`;
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Rolls one museum. Returns { slug, state, detail }: state is "left", "same", "plan", "committed" or "opened". */
export function rollOne(slug, dir, { ref, sha, date, write = false, push = false, trailer = '', gh = (args, cwd) => execFileSync('gh', args, { cwd, encoding: 'utf8' }).trim(), log = console.log }) {
  const left = (detail) => ({ slug, state: 'left', detail });
  if (!existsSync(join(dir, '.git'))) return left('no clone here');
  if (!existsSync(join(dir, 'museum.json'))) return left('it has no museum.json yet');
  const named = JSON.parse(readFileSync(join(dir, 'museum.json'), 'utf8')).country?.slug;
  if (named !== slug) return left(`its museum.json is the museum "${named}"`);
  const changes = changesOf(dir, { ref, sha, date });
  if (!changes.length) return { slug, state: 'same', detail: `already at ${ref}` };
  for (const change of changes) log(difference(change.path, change.before, change.after));
  if (!write && !push) return { slug, state: 'plan', detail: `${changes.length} file(s) would change` };
  if (git(dir, 'status', '--porcelain')) return left('its working folder has changes of its own');
  const branch = `engine-${short(ref)}`;
  const title = `Move to ${COMMIT.test(ref) ? 'commit' : 'version'} ${short(ref)} of the engine`;
  const from = git(dir, 'rev-parse', '--abbrev-ref', 'HEAD');
  if (git(dir, 'branch', '--list', branch)) return left(`the branch ${branch} is there already`);
  git(dir, 'switch', '--quiet', '--create', branch);
  try {
    for (const { path, after } of changes) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), after);
    }
    git(dir, 'add', '--', ...changes.map((c) => c.path));
    git(dir, 'commit', '--quiet', '-m', title, ...(trailer ? ['-m', trailer] : []));
    if (!push) return { slug, state: 'committed', detail: `branch ${branch}` };
    git(dir, 'push', '--quiet', '--set-upstream', 'origin', branch);
    const url = gh(['pr', 'create', '--base', 'main', '--head', branch, '--title', title, '--body', `The pin of \`museum.json\` and the \`uses:\` lines of the workflows name \`${ref}\` (${sha}). Made by \`tools/roll/roll.mjs\` of the engine. The checks of this pull request build the museum with that version.`], dir);
    return { slug, state: 'opened', detail: url };
  } finally {
    // The clone stands where it stood: the branch waits beside it.
    if (!git(dir, 'status', '--porcelain')) git(dir, 'switch', '--quiet', from);
  }
}

export function main(argv, { log = console.log, gh } = {}) {
  const options = parseArgs(argv, { values: ['ref', 'sha', 'repos', 'countries', 'date', 'trailer'], flags: ['write', 'push'] });
  if (!VERSION.test(options.ref ?? '') && !COMMIT.test(options.ref ?? '')) throw usage('--ref is a version like v1.2.3, or a full commit');
  if (COMMIT.test(options.ref)) options.sha ??= options.ref;
  if (!COMMIT.test(options.sha ?? '')) throw usage('--sha is the full commit of that version');
  if (COMMIT.test(options.ref) && options.ref !== options.sha) throw usage('--ref is a commit, and --sha names another one');
  const date = options.date ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw usage('--date is YYYY-MM-DD');
  const slugs = matrixOf(options.countries ?? Object.keys(MUSEUMS).filter((slug) => MUSEUMS[slug].order > 0).join(',')).map((one) => one.country);
  const results = slugs.map((slug) => {
    log(`\n== ${slug}`);
    let result;
    try {
      result = rollOne(slug, join(options.repos ?? REPOS, `${slug}-museum`), { ref: options.ref, sha: options.sha, date, write: Boolean(options.write), push: Boolean(options.push), trailer: options.trailer ?? '', log, ...(gh ? { gh } : {}) });
    } catch (error) {
      // One museum that cannot be moved does not stop the others, and the run still ends red.
      result = { slug, state: 'failed', detail: `${error.message}`.split('\n')[0] };
    }
    log(`${slug}: ${result.state} (${result.detail})`);
    return result;
  });
  if (!options.write && !options.push) log('\nA dry run: nothing was changed. Add --write to commit on a branch, or --push to open the pull requests too.');
  return results;
}

if (isMain(import.meta.url)) {
  try {
    if (main(process.argv.slice(2)).some((one) => one.state === 'failed')) process.exitCode = 1;
  } catch (error) {
    console.error(error.usage ? `${error.message}\nusage: node tools/roll/roll.mjs --ref v1.2.3 --sha <commit> [--repos <folder>] [--countries a,b] [--date <YYYY-MM-DD>] [--write | --push]` : error.message);
    process.exit(error.usage ? 2 : 1);
  }
}
