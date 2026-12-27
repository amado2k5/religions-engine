// The workflows, read as text: who may start them, what they may touch, and how they handle secrets. The museums call
// the reusable ones, so a protection that is lost here is lost for eight museums at once.
// Every workflow that holds a secret starts by hand only, and its first step asks who started it. No timer starts one
// of them. A workflow cannot be run in a test; what a test can do is refuse a change that removes a protection.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { matrixOf, oneMuseum } from '../../tools/deploy/countries.mjs';
import { CLOSED_PREFIXES, MUSEUMS } from '../../tools/lib/config.mjs';
import { SLUG } from './helpers.js';

const folder = (path) => {
  const url = new URL(`../../${path}/`, import.meta.url);
  return Object.fromEntries(readdirSync(url).filter((name) => /^[^.].*\.ya?ml$/.test(name)).sort().map((name) => [name, readFileSync(new URL(name, url), 'utf8')]));
};
const EVERY = folder('.github/workflows');
const CALLERS = folder('museum-template/.github/workflows');
/** These belong to another set of the engine, with tests of their own. */
const ELSEWHERE = ['cloudflare-check.yml', 'keep-awake.yml', 'neo4j-check.yml'];
/** The reusable workflows of this set that hold a secret. */
const CALLED = ['deploy.yml', 'deploy-uat.yml', 'media.yml', 'neo4j-sync.yml'];
const REUSABLE = [...CALLED, 'validate.yml'];
const OWN = [...REUSABLE, 'deploy-countries.yml', 'engine-ci.yml'];

const R2 = ['CLOUDFLARE_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'];
const SHARED = [...R2, 'CLOUDFLARE_API_TOKEN'];
const NEO4J = ['NEO4J_DATABASE', 'NEO4J_PASSWORD', 'NEO4J_URI', 'NEO4J_USERNAME'];
/** The token that starts a workflow in a museum's repository. Only the job `graph` of the list deploy reads it. */
const TOKEN = 'MUSEUMS_ACTIONS_TOKEN';
/** The secrets that each workflow may name, and must name: no more and no fewer. */
const SECRETS = {
  'deploy.yml': [...SHARED, 'INDEXNOW_KEY', ...NEO4J], 'deploy-uat.yml': [...SHARED, ...NEO4J], 'media.yml': R2, 'neo4j-sync.yml': NEO4J,
  'deploy-countries.yml': [...SHARED, TOKEN], 'validate.yml': [], 'engine-ci.yml': [],
};
const KEY_OF_MUSEUM = "${{ secrets[format('{0}_INDEXNOW_KEY', steps.museum.outputs.upper)] || secrets.INDEXNOW_KEY }}";
const ACTIONS = {
  'actions/checkout': ['3d3c42e5aac5ba805825da76410c181273ba90b1', 'v7.0.1'],
  'actions/setup-node': ['8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce', 'v7.2.0'],
  'docker://rhysd/actionlint': ['sha256:b1934ee5f1c509618f2508e6eb47ee0d3520686341fec936f3b79331f9315667', '1.7.12'],
};
const PLAN_ONLY = '${{ inputs.plan_only }}';
const REAL = '${{ !inputs.plan_only }}';
const REAL_IN_MUSEUM = "${{ !inputs.plan_only && github.repository != 'amado2k5/museum-engine' }}";

/** The steps of a workflow: [{ name, text, run, if, goesOn }]. `run` is the text of the step's script. */
function stepsOf(text) {
  return text.slice(text.indexOf('\n    steps:\n')).split(/\n      - name: /).slice(1).map((raw) => {
    const chunk = raw.replace(/\n\n {6}#[\s\S]*$/, '\n').replace(/\n\n {2}[a-z][\s\S]*$/, '\n');
    const at = chunk.search(/\n        run: /);
    return {
      name: chunk.slice(0, chunk.indexOf('\n')), text: chunk,
      run: at < 0 ? '' : chunk.slice(at + '\n        run: '.length).trim(),
      if: /\n        if: (.*)\n/.exec(chunk)?.[1] ?? null,
      goesOn: /\n        continue-on-error: (.*)\n/.exec(chunk)?.[1] ?? null,
    };
  });
}
/** A workflow without its comment lines. */
const bare = (text) => text.split('\n').filter((line) => !line.trim().startsWith('#')).join('\n');
const headOf = (text) => bare(text.slice(0, text.indexOf('\njobs:\n') + 1));
const eventsOf = (text) => [.../\non:\n([\s\S]*?)\n(?=[a-z])/.exec(bare(text))[1].matchAll(/^  ([a-z_]+):/gm)].map((m) => m[1]);
const inputsOf = (text) => [.../\n {4}inputs:\n((?: {6}.*\n)+)/.exec(`${headOf(text)}\n`)[1].matchAll(/^ {6}([a-z_]+):/gm)].map((m) => m[1]);
const run = (steps, name) => steps.find((s) => s.name === name)?.run ?? assert.fail(`no step "${name}"`);

test('the workflows of the engine: a new one is added here with a reason', () => {
  assert.deepEqual(Object.keys(EVERY).filter((name) => !ELSEWHERE.includes(name)), [...OWN].sort());
});

for (const file of OWN) {
  const text = EVERY[file];

  test(`${file}: pinned actions, least permissions, a queue and a time limit`, () => {
    const uses = [...bare(text).matchAll(/^\s*(?:- )?uses: (\S+?)(?:@(\S+))?( # (\S+))?$/gm)];
    assert.equal([...bare(text).matchAll(/uses:/g)].length, uses.length);
    for (const [, action, ref, , version] of uses) {
      if (file === 'deploy-countries.yml' && action.startsWith('./')) assert.match(action, /^\.\/\.github\/workflows\/(deploy|deploy-uat|media)\.yml$/);
      else assert.deepEqual([ref, version], ACTIONS[action], `${action} is not a known pin`);
    }
    assert.equal([...text.matchAll(/actions\/checkout@/g)].length, [...text.matchAll(/persist-credentials: false/g)].length);
    assert.match(headOf(text), /\npermissions:\n  contents: read\n/);
    assert.equal([...text.matchAll(/^\s*permissions:/gm)].length, 1);
    assert.doesNotMatch(text, /: write\b|write-all/);
    assert.match(headOf(text), /\nconcurrency:\n  group: \S.*\n  cancel-in-progress: (true|false)/);
    assert.equal([...text.matchAll(/^    runs-on:/gm)].length, [...text.matchAll(/^    timeout-minutes: \d+$/gm)].length);
  });

  test(`${file}: secrets are named, passed through the environment of one step, and never printed`, () => {
    const body = bare(text);
    const named = [...body.matchAll(/secrets\.([A-Za-z0-9_]+)/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(named)].sort(), [...SECRETS[file]].sort());
    for (const line of body.split('\n').filter((l) => /secrets[.[]/.test(l)).map((l) => l.trimEnd())) {
      const [, name, value] = /^\s+([A-Z0-9_]+): (\$\{\{ .* \}\})$/.exec(line) ?? assert.fail(`not a plain entry: ${line.trim()}`);
      // gh reads its token under one name, GH_TOKEN. In the list deploy, and nowhere else, that is the token for the museums.
      const wanted = name === 'INDEXNOW_KEY' ? [KEY_OF_MUSEUM, "${{ secrets[format('{0}_INDEXNOW_KEY', matrix.upper)] }}"]
        : name === 'GH_TOKEN' && file === 'deploy-countries.yml' ? [`\${{ secrets.${TOKEN} }}`] : [`\${{ secrets.${name} }}`];
      assert.ok(wanted.includes(value), line.trim());
    }
    // In a job with steps, a secret stands only in the env of one step.
    if (file !== 'deploy-countries.yml') for (const [line] of body.matchAll(/^.*secrets[.[].*$/gm)) assert.match(line, /^ {10}[A-Z]/, line);
    for (const step of stepsOf(text)) {
      assert.doesNotMatch(step.run, /\$\{\{/, `${step.name}: an expression inside a script`);
      assert.doesNotMatch(step.run, /set -[a-z]*x|xtrace|printenv|\benv\b\s*$|declare -p|export -p/m, `${step.name}: the script could print its environment`);
      for (const line of step.run.split('\n').map((l) => l.trim()).filter((l) => /CLOUDFLARE_|R2_ACCESS|R2_SECRET|INDEXNOW_KEY|NEO4J_|\$\{!/.test(l))) {
        assert.ok([
          /^for name in [A-Z0-9_ ]+; do$/, /^if \[ -z "\$\{!name\}" \]; then echo "::error::\$GH_REPO: the secret \$name is not set"; missing=1; fi$/,
          /^if \[ -z "\$INDEXNOW_KEY" \]; then echo "::error::\$GH_REPO: the secret \$\{UPPER\}_INDEXNOW_KEY is not set"; exit 1; fi$/,
          /^if ! printf '%s' "\$INDEXNOW_KEY" \| grep -qE '\^\[A-Za-z0-9-\]\{8,128\}\$'; then echo "::error::\$GH_REPO: the secret \$\{UPPER\}_INDEXNOW_KEY is not a key that IndexNow takes: 8 to 128 letters, digits and dashes"; exit 1; fi$/,
          /^node -e 'process\.stdout\.write\(JSON\.stringify\(\{ (([A-Z0-9_]+): process\.env\.\2(, )?)+ \}\)\)' \\$/,
        ].some((shape) => shape.test(line)), `${step.name}: ${line}`);
      }
      // No package but the ones of the lock file, and nothing that is fetched and run.
      assert.doesNotMatch(step.run, /pip install|npm (install|i)\b|npx (?!playwright )|curl |wget |aws /, step.name);
    }
    assert.doesNotMatch(text, /\b[0-9a-f]{32}\b/);
  });

  test(`${file}: no museum, no bucket, no purge and no DNS record is written in it`, () => {
    for (const name of [...Object.keys(MUSEUMS), ...CLOSED_PREFIXES.map((p) => p.slice(0, -1))]) {
      // The two examples in the help of an input are not a setting.
      assert.doesNotMatch(text.replace('with commas between them: turkey,iraq', ''), new RegExp(`\\b${name}\\b`, 'i'), name);
    }
    assert.doesNotMatch(text, /islam-museum-search|islam-museum-uat|r2\.cloudflarestorage|--bucket|--endpoint/);
    // The token of the workflows can do neither, and the engine downloads no source and reads no scan.
    assert.doesNotMatch(text, /purge_cache|\/purge|dns_records|harvest|tesseract|\bocr\b/i);
  });
}

test('the reusable workflows are called and never start by themselves', () => {
  for (const file of REUSABLE) {
    assert.deepEqual(eventsOf(EVERY[file]), ['workflow_call'], file);
    assert.deepEqual(inputsOf(EVERY[file]).slice(0, 3), ['country', 'repository', 'ref'], file);
    // Every secret that a workflow reads is declared, and none is demanded before the first step can name it.
    const declared = /\n    secrets:\n([\s\S]*?)\n(?=[a-z])/.exec(headOf(EVERY[file]))?.[1] ?? '';
    assert.deepEqual([...declared.matchAll(/^ {6}([A-Z0-9_]+):/gm)].map((m) => m[1]).sort(), [...SECRETS[file]].sort(), file);
    assert.equal([...declared.matchAll(/required: false/g)].length, SECRETS[file].length, file);
  }
  assert.deepEqual(eventsOf(EVERY['deploy-countries.yml']), ['workflow_dispatch']);
  assert.deepEqual(eventsOf(EVERY['engine-ci.yml']), ['pull_request', 'push']);
  // Not in a comment either: no timer is written down, ready to be switched on.
  for (const file of OWN) assert.doesNotMatch(EVERY[file], /schedule:|pull_request_target|workflow_run|repository_dispatch|^\s*(#\s*)?-?\s*cron\s*:/m, file);
});

test('the inputs of the reusable workflows', () => {
  const extra = (file) => inputsOf(EVERY[file]).slice(3);
  assert.deepEqual(extra('deploy.yml'), ['plan_only', 'max_writes', 'allow_deletes', 'announce_all']);
  assert.deepEqual(extra('deploy-uat.yml'), ['plan_only', 'max_writes', 'allow_deletes']);
  assert.deepEqual(extra('media.yml'), ['environment', 'plan_only', 'max_writes']);
  assert.deepEqual(extra('neo4j-sync.yml'), ['dry_run', 'allow_large_delete', 'min_nodes']);
  assert.deepEqual(extra('validate.yml'), []);
  // A number of one museum is never the number of another: no workflow brings one.
  for (const file of OWN) {
    for (const name of ['max_writes', 'min_nodes', 'min_pages']) {
      for (const [, value] of headOf(EVERY[file]).matchAll(new RegExp(`^ {6}${name}:\\n(?: {8}.*\\n)*? {8}default: (.*)$`, 'gm'))) assert.equal(value, '""', `${file} ${name}`);
    }
  }
  assert.match(headOf(EVERY['neo4j-sync.yml']), / {6}dry_run:\n.*\n {8}type: boolean\n {8}default: true/);
  assert.match(headOf(EVERY['deploy-countries.yml']), / {6}plan_only:\n.*\n {8}type: boolean\n {8}default: true/);
});

const GUARDED = [...CALLED, 'deploy-countries.yml'];

/** The commands of a script, split where the shell splits them. Quoted text stays whole. */
function commandsOf(script) {
  const text = script.replaceAll('\\\n', ' ').split('\n').filter((line) => !line.trim().startsWith('#')).join('\n');
  const out = [];
  let quote = '';
  let word = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = '';
      // A command inside "$( … )" is a command of its own.
      else if (quote === '"' && c === '$' && text[i + 1] === '(') { out.push(word); word = ''; quote = ''; i++; continue; }
      word += c;
    } else if (c === '\\') { word += c + (text[++i] ?? ''); } else if (c === "'" || c === '"') { quote = c; word += c; } else if (/[|;&\n(){}]/.test(c) && !(c === '{' && text[i - 1] === '$') && !(c === '}' && /\$\{[^}]*$/.test(word))) { out.push(word); word = ''; } else word += c;
  }
  return [...out, word].map((command) => command.trim().replace(/^(?:(?:if|then|else|elif|do|while|until|!|time)\s+)+/, '')).filter(Boolean);
}
/** What is a part of the shell itself: its arguments are on no command line that another process can read. */
const BUILTIN = /^(?:printf|\[|\[\[|test|case|export|local|[A-Za-z_][A-Za-z0-9_]*\+?=)(?:\s|\(|$|["'$A-Za-z0-9])/;

/** The commands of a workflow that carry a secret among their arguments. */
function exposed(text) {
  // The variables that hold a secret, under whatever name, and those that are made from one.
  const holders = new Set([...bare(text).matchAll(/^\s+([A-Za-z_][A-Za-z0-9_]*): .*\bsecrets\s*[.[]/gm)].map((m) => m[1]));
  const uses = (command) => [...holders].some((name) => new RegExp(`\\$(?:${name}\\b|\\{#?${name}\\b)`).test(command.replace(/'[^']*'/g, '')));
  const scripts = [...bare(text).matchAll(/^( *)(?:- )?run: (?:[|>]-?\n((?:\1 .*\n|\n)+)|(.+)$)/gm)].map((m) => m[2] ?? m[3]);
  const commands = scripts.flatMap(commandsOf);
  for (let size = -1; size !== holders.size;) {
    size = holders.size;
    for (const command of commands) { const made = /^(?:export |local )?([A-Za-z_][A-Za-z0-9_]*)=/.exec(command)?.[1]; if (made && uses(command)) holders.add(made); }
  }
  // An expression inside a script is put into the text of the script, so it is wrong in every command.
  return [...scripts.filter((script) => /\$\{\{[^}]*\bsecrets\b/.test(script)), ...commands.filter((command) => uses(command) && !BUILTIN.test(command))];
}

test('no secret stands on any command line, in any workflow and in the template of a museum', () => {
  let held = 0;
  for (const [file, text] of [...Object.entries(EVERY), ...Object.entries(CALLERS).map(([name, t]) => [`museum-template/${name}`, t])]) {
    assert.deepEqual(exposed(text), [], file);
    held += [...bare(text).matchAll(/^\s+[A-Za-z_][A-Za-z0-9_]*: .*\bsecrets\s*[.[]/gm)].length;
    // curl reads its address and its headers from standard input.
    for (const script of bare(text).split('\n')) for (const [call] of script.matchAll(/\bcurl\b[^|;}]*/g)) assert.match(call.trim(), /^curl -s --config -$/, file);
    // The connection of a database is in no file, no output and no summary.
    for (const line of bare(text).split('\n')) if (/GITHUB_(OUTPUT|ENV|STEP_SUMMARY)|>>? /.test(line)) assert.doesNotMatch(line, /\$\{?(NEO4J_|INDEXNOW|CLOUDFLARE_|R2_|AWS_)/, `${file}: ${line.trim()}`);
  }
  assert.ok(held > 40);
  // The test finds what it looks for: each secret by its own name, under another name, inside another value, and in a pipe.
  const flow = (name, script) => `jobs:\n  a:\n    steps:\n      - name: x\n        env:\n          HELD: \${{ secrets.${name} }}\n          ${name}: \${{ secrets.${name} }}\n        run: |\n${script.split('\n').map((l) => `          ${l}`).join('\n')}\n`;
  for (const name of new Set(Object.values(SECRETS).flat())) {
    for (const bad of [`curl -s "https://example.org/$${name}/x"`, `curl -H "Authorization: Bearer \${${name}}" x`, 'aws s3 ls --endpoint-url "https://$HELD.example.org"', `ep="https://$${name}.example.org"\naws s3 ls --endpoint-url "$ep"`, `x=$(tool --key "$${name}" | jq .)`, `if ! tool $HELD; then exit 1; fi`, `echo "$${name}"`, `tool \${{ secrets.${name} }}`, `true && \\\n  tool \\\n  --key=$${name}`]) {
      assert.notDeepEqual(exposed(flow(name, bad)), [], bad);
    }
    for (const good of [`if [ -z "$${name}" ]; then echo "$name is not set"; fi`, `printf 'header = "%s"' "$${name}" | curl -s --config -`, `export AWS_ENDPOINT_URL="https://$${name}.example.org"\naws s3 ls`, `node -e 'process.stdout.write(process.env.${name})' | tool`]) assert.deepEqual(exposed(flow(name, good)), [], good);
  }
});

test('cloudflare-check.yml: only a museum of the registry, with its own secret, before any call', () => {
  const steps = stepsOf(EVERY['cloudflare-check.yml']);
  assert.deepEqual(steps.slice(0, 3).map((s) => s.name), ['Check out the engine', 'Set up Node', 'Only a museum of the registry, with its own secret']);
  assert.equal(steps[2].run, 'node .engine/tools/deploy/countries.mjs --country "$MUSEUM" --indexnow-secret "$INDEXNOW_SECRET"');
  // No secret is in reach of the steps before the guard, and the bucket is asked for the name that the guard gave.
  for (const step of steps.slice(0, 3)) assert.doesNotMatch(step.text, /secrets[.[]/, step.name);
  assert.doesNotMatch(bare(EVERY['cloudflare-check.yml']).slice(0, bare(EVERY['cloudflare-check.yml']).indexOf('\n    steps:\n')), /secrets[.[]/);
  assert.match(steps.at(-1).text, /\n {10}MUSEUM: \$\{\{ steps\.museum\.outputs\.country \}\}\n/);
  for (const step of steps.slice(3)) assert.doesNotMatch(step.text, /inputs\.museum/, step.name);
  assert.equal(oneMuseum('turkey', 'TURKEY_INDEXNOW_KEY'), 'turkey');
  for (const slug of ['', ' turkey', 'turkey,iraq', 'Turkey', 'turkey/', '../egypt', 'egypt', 'testland', 'constructor', 'turkey turkey']) assert.throws(() => oneMuseum(slug, 'TURKEY_INDEXNOW_KEY'), Error, slug);
  for (const secret of ['CLOUDFLARE_API_TOKEN', 'IRAQ_INDEXNOW_KEY', '', undefined]) assert.throws(() => oneMuseum('turkey', secret), /is TURKEY_INDEXNOW_KEY: no other secret is read/, String(secret));
});

test('a Python package is installed with an exact version and its hash, from the file in the engine', () => {
  const installs = Object.entries({ ...EVERY, ...CALLERS }).flatMap(([file, text]) => bare(text).split('\n').filter((line) => /\bpip3?"? install\b|\bpipx\b|\buv\b/.test(line)).map((line) => [file, line.trim()]));
  assert.deepEqual(installs, [
    ['engine-ci.yml', '"$RUNNER_TEMP/fonts/bin/pip" install --quiet --require-hashes --only-binary :all: -r tools/fonts/ci-requirements.txt'],
    ['neo4j-check.yml', '"$RUNNER_TEMP/venv/bin/pip" install --quiet --require-hashes --only-binary :all: -r .engine/tools/deploy/neo4j-requirements.txt'],
  ]);
  const lines = readFileSync(new URL('../../tools/deploy/neo4j-requirements.txt', import.meta.url), 'utf8').split('\n').filter((line) => line && !line.startsWith('#'));
  assert.deepEqual(lines.map((line) => line.split('==')[0]), ['neo4j', 'pytz']);
  for (const line of lines) assert.match(line, /^[a-z0-9]+==\d+(\.\d+)+ --hash=sha256:[0-9a-f]{64}$/);
  // The packages that cut typefaces: the versions of the tool itself, with the hashes of the wheels of more than one Python.
  const rows = (file) => readFileSync(new URL(`../../tools/fonts/${file}`, import.meta.url), 'utf8').split('\n').filter((line) => line && !line.startsWith('#'));
  assert.deepEqual(rows('ci-requirements.txt').map((line) => line.split(' ')[0]), rows('requirements.txt'));
  for (const line of rows('ci-requirements.txt')) assert.match(line, /^[a-z0-9]+==\d+(\.\d+)+( --hash=sha256:[0-9a-f]{64})+$/);
});

test('the first step lets only the owner or an admin go on, with the same script everywhere', () => {
  const decide = (text) => /allowed\(\) \{[\s\S]*?\n {10}done\n/.exec(stepsOf(text)[0].text)?.[0];
  for (const file of GUARDED) {
    const first = stepsOf(EVERY[file])[0];
    assert.match(first.name, /^Only the repository owner or an admin may start this workflow/, file);
    assert.match(first.text, /ACTOR: \$\{\{ github\.actor \}\}/);
    assert.match(first.text, /TRIGGERING_ACTOR: \$\{\{ github\.triggering_actor \}\}/);
    assert.match(first.text, /OWNER: \$\{\{ github\.repository_owner \}\}/);
    assert.match(first.run, /^\|\n\s+set -euo pipefail/);
    assert.match(first.run, /for who in "\$ACTOR" "\$TRIGGERING_ACTOR"; do\n\s+if ! allowed "\$who"; then\n\s+echo "::error::[^\n]*\n\s+exit 1/);
    assert.match(first.run, /if \[ "\$1" = "\$OWNER" \]; then return 0; fi/);
    assert.match(first.run, /gh api "repos\/\$GH_REPO\/collaborators\/\$1\/permission" --jq \.permission 2>\/dev\/null \|\| echo unknown\)\n\s+\[ "\$perm" = "admin" \]/);
    assert.equal(first.if, null);
    assert.equal(first.goesOn, null);
    assert.doesNotMatch(first.text, /uses:|secrets\./);
    assert.equal(decide(EVERY[file]), decide(EVERY['deploy.yml']), file);
    assert.doesNotMatch(EVERY[file], /always\(\)|failure\(\)/, 'a step after a failure of the guard');
  }
  // One job in each called workflow, so nothing runs beside the guard.
  for (const file of CALLED) {
    assert.equal([...EVERY[file].matchAll(/^ {4}runs-on:/gm)].length, 1, file);
    assert.doesNotMatch(EVERY[file], /^ {4}(if|needs):/m, file);
  }
});

/** Runs the guard script of a workflow with invented people. `gh` says that nobody is an admin. */
function guard(file, env) {
  const script = stepsOf(EVERY[file])[0].run.replace(/^\|\n/, '');
  try {
    execFileSync('bash', ['-c', `gh() { echo read; }\n${script}`], { env: { PATH: process.env.PATH, GH_REPO: 'o/x', OWNER: 'o', ACTOR: 'o', TRIGGERING_ACTOR: 'o', REF: 'refs/heads/main', MUSEUM_REPOSITORY: 'o/x', MUSEUM_REF: '', ...env }, encoding: 'utf8', stdio: 'pipe' });
    return null;
  } catch (error) {
    return error.stdout.trim();
  }
}

test('the guards, run as a shell runs them', () => {
  for (const file of GUARDED) {
    const env = file === 'media.yml' ? { ENVIRONMENT: 'uat' } : {};
    assert.equal(guard(file, env), null, file);
    for (const who of ['ACTOR', 'TRIGGERING_ACTOR']) assert.match(guard(file, { ...env, [who]: 'stranger' }), /stranger may not start this workflow/, `${file} ${who}`);
  }
  for (const [file, env] of [['deploy.yml', {}], ['media.yml', { ENVIRONMENT: 'production' }]]) {
    assert.equal(guard(file, { ...env, MUSEUM_REF: 'main' }), null);
    assert.match(guard(file, { ...env, REF: 'refs/heads/work' }), /only from main, not from refs\/heads\/work/);
    assert.match(guard(file, { ...env, REF: 'refs/tags/main' }), /only from main/);
    // A run on main may not fetch another branch of the museum.
    assert.match(guard(file, { ...env, MUSEUM_REPOSITORY: 'o/y', MUSEUM_REF: 'work' }), /only from main of o\/y, not from work/);
  }
  assert.match(guard('deploy-countries.yml', { REF: 'refs/heads/work' }), /only from main/);
  assert.equal(guard('deploy-uat.yml', { REF: 'refs/heads/work', MUSEUM_REF: 'work' }), null);
  assert.equal(guard('media.yml', { ENVIRONMENT: 'uat', REF: 'refs/heads/work' }), null);
  assert.match(guard('media.yml', { ENVIRONMENT: 'staging' }), /production or uat, not "staging"/);
});

test('a missing secret stops the run in its second step, with its name and the repository', () => {
  for (const file of CALLED) {
    const steps = stepsOf(EVERY[file]);
    assert.equal(steps[1].name, 'Check that the secrets are set', file);
    const names = file === 'neo4j-sync.yml' ? NEO4J : file === 'media.yml' ? R2 : SHARED;
    const say = (script, env) => {
      try {
        execFileSync('bash', ['-c', script.replace(/^\|\n/, '')], { env: { PATH: process.env.PATH, GH_REPO: 'o/x', ...env }, encoding: 'utf8', stdio: 'pipe' });
        return '';
      } catch (error) {
        return error.stdout.trim();
      }
    };
    const all = Object.fromEntries(names.map((name) => [name, 'invented']));
    assert.equal(say(steps[1].run, all), '', file);
    for (const name of names) assert.equal(say(steps[1].run, { ...all, [name]: '' }), `::error::o/x: the secret ${name} is not set`, file);
    for (const name of names) assert.ok(steps[1].text.includes(`${name}: \${{ secrets.${name} }}`), `${file} ${name}`);
    if (file.startsWith('deploy')) {
      assert.equal(steps[2].name, 'Check that the secrets of the graph database are set');
      assert.equal(steps[2].if, "${{ github.repository != 'amado2k5/museum-engine' }}");
      assert.equal(say(steps[2].run, Object.fromEntries(NEO4J.map((n) => [n, 'x']))), '');
      // A secret that is not set reaches a step as an empty text.
      assert.match(say(steps[2].run, Object.fromEntries(NEO4J.map((n) => [n, '']))), /o\/x: the secret NEO4J_URI is not set/);
    }
  }
  assert.match(run(stepsOf(EVERY['deploy.yml']), 'Check that the IndexNow key is set'), /\$GH_REPO: the secret \$\{UPPER\}_INDEXNOW_KEY is not set"; exit 1/);
});

test('every workflow of a museum fetches the museum first, then the engine that it is pinned to', () => {
  for (const file of REUSABLE) {
    const steps = stepsOf(EVERY[file]);
    const at = (name) => steps.findIndex((s) => s.name === name);
    const order = ['Check out the museum', 'Read which engine the museum is pinned to', 'Check out the engine', 'Set up Node'].map(at);
    assert.ok(order.every((n, i) => n >= 0 && (i === 0 || n === order[i - 1] + 1)), `${file} ${order}`);
    assert.match(steps[order[0]].text, /repository: \$\{\{ inputs\.repository \|\| github\.repository \}\}\n {10}ref: \$\{\{ inputs\.ref \|\| \(inputs\.repository && inputs\.repository != github\.repository && 'main'\) \|\| '' \}\}/);
    assert.match(steps[order[2]].text, /repository: amado2k5\/museum-engine\n {10}ref: \$\{\{ steps\.pin\.outputs\.ref \}\}\n {10}path: \.engine/);
    assert.match(steps[order[3]].text, /node-version-file: \.engine\/\.nvmrc/);
    // The museum is compared with the repository before any tool of a deploy runs.
    assert.match(run(steps, 'Read the facts of the museum'), /node \.engine\/tools\/deploy\/facts\.mjs "\$\{args\[@\]\}"$/);
  }
  // No package of another author runs in the job that holds only the connection of a database.
  assert.doesNotMatch(bare(EVERY['neo4j-sync.yml']), /npm |cache:/);
});

test('the pin is a full commit or a version, and nothing else', () => {
  const script = run(stepsOf(EVERY['deploy.yml']), 'Read which engine the museum is pinned to').replace(/^\|\n/, '');
  const pin = (engine) => {
    try {
      return execFileSync('bash', ['-c', `jq() { command jq "$1" "$2" <<< "$JSON"; }\n${script.replace('jq -r', 'printf "%s" "$JSON" | command jq -r').replace(' museum.json)', ')').replace('>> "$GITHUB_OUTPUT"', '')}`], { env: { PATH: process.env.PATH, JSON: JSON.stringify({ engine }) }, encoding: 'utf8', stdio: 'pipe' }).trim();
    } catch (error) {
      return error.stdout.trim();
    }
  };
  const sha = 'ab'.repeat(20);
  assert.equal(pin({ ref: 'v0.1.0', sha }), `ref=${sha}`);
  assert.equal(pin({ ref: 'v0.1.0', sha: '' }), 'ref=v0.1.0');
  for (const bad of [{ ref: 'main' }, { ref: '' }, { ref: 'v1.0.0', sha: 'abc' }, { ref: 'v1.0.0; echo hi' }, null]) assert.match(pin(bad), /^::error::museum\.json: engine\.sha must be/, JSON.stringify(bad));
});

const BEFORE = (prod) => [
  `Only the repository owner or an admin may start this workflow${prod ? ', and only from main' : ''}`,
  'Check that the secrets are set', 'Check that the secrets of the graph database are set',
  'Check out the museum', 'Read which engine the museum is pinned to', 'Check out the engine', 'Set up Node', 'Install the dependencies of the engine', 'Read the facts of the museum',
  'Check that the cleanup of islam.museum spares the folder of the museum', 'Check that the graph database belongs to this museum',
  ...(prod ? ['Check that the IndexNow key is set'] : []),
  'Check that the commit holds the files that the smoke test reads', 'Fetch the published version', 'Run the checks of the records and the sources', 'Run the tests of the museum',
  'Build the site', 'Run the checks of the built site', prod ? 'Run the launch check' : 'List what stands between the museum and its launch',
  'Check that every media file of the index is in the bucket', 'Check that the land under the atlas is in the bucket', 'List the media that no page names any more',
  'Write the configuration of both Workers, and bundle them without a deploy',
];
const PUBLISH = 'Publish the changed files to R2 (or print the plan)';
const AFTER = (prod) => [
  'Say that the graph Worker is left as it is', "Set the graph Worker's secrets (the Neo4j connection)", 'Deploy the graph Worker',
  ...(prod ? ["Set the site Worker's secret (the IndexNow key)"] : []),
  'Deploy the site Worker', 'Smoke test the live site', 'Write the deploy record to the run summary', ...(prod ? ['Tell IndexNow which pages changed'] : []),
];

for (const [file, name] of [['deploy.yml', 'production'], ['deploy-uat.yml', 'uat']]) {
  const prod = name === 'production';
  const text = EVERY[file];
  const steps = stepsOf(text);
  const publish = steps.findIndex((s) => s.name === PUBLISH);

  test(`${file}: the steps come in the order of a deploy`, () => {
    assert.deepEqual(steps.map((s) => s.name), [...BEFORE(prod), PUBLISH, ...AFTER(prod)]);
    assert.equal(run(steps, 'Install the dependencies of the engine'), 'npm ci --no-audit --no-fund');
    assert.equal(run(steps, 'Check that the commit holds the files that the smoke test reads'), 'node .engine/tools/deploy/smoke.mjs --files-only --media-index derived/media');
    assert.equal(run(steps, 'Fetch the published version'), 'git fetch --no-tags --depth=1 origin main:refs/remotes/origin/main');
    assert.equal(run(steps, 'Run the checks of the records and the sources'), 'node .engine/bin/museum.ts check');
    assert.equal(run(steps, 'Build the site'), 'node .engine/bin/museum.ts build');
    assert.equal(run(steps, 'Run the checks of the built site'), 'node .engine/bin/museum.ts check:built');
    if (prod) assert.equal(run(steps, 'Run the launch check'), 'node .engine/bin/museum.ts check:launch');
    assert.equal(run(steps, 'Check that every media file of the index is in the bucket'), `node .engine/tools/deploy/publish-media.mjs --environment ${name} --require-complete`);
    assert.equal(run(steps, 'Check that the land under the atlas is in the bucket'), `node .engine/tools/deploy/publish-tiles.mjs --environment ${name} --require-complete`);
    const script = run(steps, PUBLISH);
    assert.ok(script.includes(`args=(--environment ${name} --dist dist)`));
    assert.match(script, /--commit "\$\(git rev-parse HEAD\)" --time "\$\(date -u \+%Y-%m-%dT%H:%M:%SZ\)" --run "\$GITHUB_RUN_ID"/);
    assert.match(script, /if \[ "\$PLAN_ONLY" = "true" \]; then args\+=\(--plan-only\); fi\n\s+if \[ "\$ALLOW_DELETES" = "true" \]; then args\+=\(--allow-deletes\); fi\n/);
    assert.match(script, /node \.engine\/tools\/deploy\/publish\.mjs "\$\{args\[@\]\}"$/);
    // A wait of ten minutes: the first deploy of a museum waits for the certificate of its host.
    assert.match(run(steps, 'Smoke test the live site'), new RegExp(`args=\\(--environment ${name} --dist dist --wait-seconds 600\\)\\n\\s+args\\+=\\(--changed "\\$RUNNER_TEMP/changed-pages\\.txt" --media-index derived/media\\)\\n\\s+node \\.engine/tools/deploy/smoke\\.mjs "\\$\\{args\\[@\\]\\}"$`));
  });

  test(`${file}: both Workers are configured and bundled before anything is published, and each has its secrets before its deploy`, () => {
    const names = steps.map((s) => s.name);
    const configure = 'Write the configuration of both Workers, and bundle them without a deploy';
    assert.match(run(steps, configure), new RegExp(`for worker in graph site; do\\n\\s+node \\.engine/tools/deploy/wrangler-config\\.mjs --environment ${name} --worker "\\$worker" --out "\\$RUNNER_TEMP/\\$worker\\.toml"\\n\\s+\\.engine/node_modules/\\.bin/wrangler deploy --dry-run --outdir "\\$RUNNER_TEMP/bundle-\\$worker" --config "\\$RUNNER_TEMP/\\$worker\\.toml"\\n\\s+done$`));
    // The dry run is the only deploy without a secret in its step, and no configuration is written after the publisher.
    for (const step of steps.slice(publish)) assert.doesNotMatch(step.run, /wrangler-config|--dry-run/, step.name);
    for (const step of ['Check that the cleanup of islam.museum spares the folder of the museum', 'Check that the graph database belongs to this museum', configure]) {
      assert.ok(names.indexOf(step) < publish, step);
      assert.equal(steps.find((s) => s.name === step).goesOn, null, step);
    }
    assert.match(run(steps, "Set the graph Worker's secrets (the Neo4j connection)"), /\\\n\s+\| \.engine\/node_modules\/\.bin\/wrangler secret bulk --config "\$RUNNER_TEMP\/graph\.toml"$/);
    assert.equal(run(steps, 'Deploy the graph Worker'), '.engine/node_modules/.bin/wrangler deploy --config "$RUNNER_TEMP/graph.toml"');
    assert.equal(run(steps, 'Deploy the site Worker'), '.engine/node_modules/.bin/wrangler deploy --config "$RUNNER_TEMP/site.toml"');
    // A Worker that is deployed before its secrets runs without them for a while: on the first deploy, for a visitor to see.
    const orders = [["Set the graph Worker's secrets (the Neo4j connection)", 'Deploy the graph Worker'], ['Deploy the graph Worker', 'Deploy the site Worker'], ...(prod ? [["Set the site Worker's secret (the IndexNow key)", 'Deploy the site Worker']] : [])];
    for (const [first, then] of orders) assert.ok(names.indexOf(first) > publish && names.indexOf(first) < names.indexOf(then), `${first}, then ${then}`);
    // The connection is not in the engine's repository: a run from there leaves the graph Worker alone, and says so.
    for (const step of ['Deploy the graph Worker', "Set the graph Worker's secrets (the Neo4j connection)"]) assert.equal(steps.find((s) => s.name === step).if, REAL_IN_MUSEUM);
    assert.equal(steps.find((s) => s.name === 'Say that the graph Worker is left as it is').if, "${{ !inputs.plan_only && github.repository == 'amado2k5/museum-engine' }}");
  });

  test(`${file}: a plan-only run stops after the plan, and only it goes on past a missing file`, () => {
    for (const step of steps.slice(publish + 1)) assert.ok(step.if?.startsWith(REAL.slice(0, -3)), `"${step.name}" would run in a plan-only run`);
    for (const step of steps.slice(0, publish + 1)) {
      assert.ok(step.if === null || ['Check that the secrets of the graph database are set', 'Check that the graph database belongs to this museum'].includes(step.name), step.name);
      // Before the publisher nothing writes to Cloudflare: only the check for its presence sees the token.
      if (step.name !== 'Check that the secrets are set') assert.doesNotMatch(step.text, /CLOUDFLARE_API_TOKEN/, step.name);
    }
    const goOn = steps.filter((s) => s.goesOn !== null);
    assert.deepEqual(goOn.map((s) => [s.name, s.goesOn]), [
      'Check that the commit holds the files that the smoke test reads', ...(prod ? ['Run the launch check'] : []),
      'Check that every media file of the index is in the bucket', 'Check that the land under the atlas is in the bucket', 'List the media that no page names any more',
    ].map((step) => [step, PLAN_ONLY]));
    assert.doesNotMatch(text, /hashFiles/);
  });

  test(`${file}: it has a queue for each museum, and a running deploy is never cancelled`, () => {
    assert.ok(text.includes(`\nconcurrency:\n  group: deploy-\${{ inputs.country || github.event.repository.name }}-${name}\n  cancel-in-progress: false\n`));
  });
}

test('deploy-uat.yml: UAT is never announced and has no IndexNow key; deploy.yml never names UAT', () => {
  assert.doesNotMatch(bare(EVERY['deploy-uat.yml']), /indexnow|--environment production|announce/i);
  assert.doesNotMatch(bare(EVERY['deploy.yml']), /--environment uat|uat_origin/);
  assert.equal(run(stepsOf(EVERY['deploy.yml']), 'Tell IndexNow which pages changed'), 'node .engine/tools/deploy/indexnow.mjs --paths "$RUNNER_TEMP/changed-pages.txt"');
  assert.match(run(stepsOf(EVERY['deploy.yml']), PUBLISH), /if \[ "\$ANNOUNCE_ALL" = "true" \]; then args\+=\(--announce-all\); fi/);
});

test('media.yml: the two uploads, the land first, and no Cloudflare token', () => {
  const text = EVERY['media.yml'];
  const steps = stepsOf(text);
  assert.deepEqual(steps.slice(-6).map((s) => s.name), ['Check that the cleanup of islam.museum spares the folder of the museum', 'Fetch the published version', 'Run the checks of the records and the sources', 'Run the tests of the museum', 'Upload the land under the atlas (or print the plan)', 'Upload the media that the bucket does not hold (or print the plan)']);
  assert.match(steps.at(-2).run, /args=\(--environment "\$ENVIRONMENT" --list derived\/tiles\/tiles\.json\)[\s\S]*if \[ "\$PLAN_ONLY" = "true" \]; then args\+=\(--plan-only\); fi\n\s+node \.engine\/tools\/deploy\/publish-tiles\.mjs "\$\{args\[@\]\}"$/);
  assert.match(steps.at(-1).run, /args=\(--environment "\$ENVIRONMENT" --index derived\/media\)[\s\S]*if \[ "\$PLAN_ONLY" = "true" \]; then args\+=\(--plan-only\); fi\n\s+node \.engine\/tools\/deploy\/publish-media\.mjs "\$\{args\[@\]\}"$/);
  // The checks run before the first upload, and nothing lets the run go on after a check that failed.
  const checks = steps.find((s) => s.name === 'Run the checks of the records and the sources');
  assert.equal(checks.run, 'node .engine/bin/museum.ts check');
  assert.doesNotMatch(checks.text, /continue-on-error|\n\s+if:/);
  assert.ok(steps.findIndex((s) => /publish-(?:tiles|media)\.mjs/.test(s.run ?? '')) > steps.indexOf(checks));
  // Both uploads are held to the write budget of the run.
  for (const step of steps.slice(-2)) {
    assert.match(step.text, /\n {10}MAX_WRITES: \$\{\{ inputs\.max_writes \}\}\n/, step.name);
    assert.match(step.run, /if \[ -n "\$MAX_WRITES" \]; then args\+=\(--max-writes "\$MAX_WRITES"\); fi\n/, step.name);
  }
  assert.doesNotMatch(text, /CLOUDFLARE_API_TOKEN|wrangler/);
  assert.match(text, /\n  group: media-\$\{\{ inputs\.country \|\| github\.event\.repository\.name \}\}-\$\{\{ inputs\.environment \}\}\n  cancel-in-progress: false/);
});

test('neo4j-sync.yml: a dry run unless a person cleared the box, a write only on main, and no number of its own', () => {
  const script = run(stepsOf(EVERY['neo4j-sync.yml']), 'Sync');
  assert.match(script, /write=false\n\s+if \[ "\$EVENT" = "workflow_dispatch" \] && \[ "\$DRY_RUN" = "false" \]; then write=true; fi/);
  assert.match(script, /if \[ "\$write" = "true" \] && \[ "\$GITHUB_REF" != "refs\/heads\/main" \]; then\n\s+echo "::error::[^\n]*\n\s+exit 1/);
  assert.match(script, /if \[ "\$write" = "true" \]; then args\+=\(--write --at "\$\(date -u \+%Y-%m-%dT%H:%M:%SZ\)" --commit "\$\(git rev-parse HEAD\)"\); echo "This run writes\."; else args\+=\(--plan-only\)/);
  assert.match(script, /node \.engine\/tools\/graph\/sync\.ts "\$\{args\[@\]\}"$/);
  assert.match(script, /jq -r '\.floors\.min_nodes \/\/ empty' museum\.json/);
  assert.match(script, /The number min_nodes is not known[^\n]*\n\s+exit 1/);
  assert.doesNotMatch(script, /--min-nodes \d|MIN_NODES=\d/);
});

test('neo4j-sync.yml: a dry run holds no secret, a run that writes holds them on main only, and the checks of the records come before', () => {
  const steps = stepsOf(EVERY['neo4j-sync.yml']);
  const names = steps.map((s) => s.name);
  const real = "${{ github.event_name == 'workflow_dispatch' && !inputs.dry_run && github.ref == 'refs/heads/main' && (inputs.ref == '' || inputs.ref == 'main') && (inputs.repository == '' || inputs.repository == github.repository) }}";
  // Two steps see a secret. Each has the whole condition, and the first of them runs no tool.
  const holders = steps.filter((s) => /secrets[.[]/.test(s.text));
  assert.deepEqual(holders.map((s) => s.name), ['Check that the secrets are set', 'Sync']);
  for (const step of holders) { assert.equal(step.if, real, step.name); assert.equal(step.goesOn, null); }
  assert.doesNotMatch(holders[0].run, /\bnode\b|\.engine/);
  // The plan is a step of its own, always, and can only plan.
  const plan = steps.find((s) => s.name === 'Print the plan');
  assert.equal(plan.if, null);
  assert.match(plan.run, /\n\s+node \.engine\/tools\/graph\/sync\.ts --plan-only --min-nodes "\$MIN_NODES" --summary "\$GITHUB_STEP_SUMMARY"$/);
  assert.doesNotMatch(plan.run, /--write/);
  // The checks stop the run: nothing lets it go on, and the writing step is the last.
  const checks = steps.find((s) => s.name === 'Run the checks of the records');
  assert.deepEqual([checks.run, checks.if, checks.goesOn], ['node .engine/bin/museum.ts check:records', null, null]);
  assert.ok(names.indexOf('Check out the engine') < names.indexOf(checks.name) && names.indexOf(checks.name) < names.indexOf('Sync'));
  assert.equal(names.at(-1), 'Sync');
  assert.doesNotMatch(bare(EVERY['neo4j-sync.yml']), /always\(\)|failure\(\)|cancelled\(\)|continue-on-error/);
  // A run that writes from another place is told so, and does not end green without having written.
  const refuse = steps[2];
  assert.equal(refuse.name, 'Refuse a run that writes and is not on main');
  const tried = (env) => {
    try {
      execFileSync('bash', ['-c', refuse.run.replace(/^\|\n/, '')], { env: { PATH: process.env.PATH, EVENT: 'workflow_dispatch', DRY_RUN: 'false', GITHUB_REF: 'refs/heads/main', HERE: 'o/x', MUSEUM_REPOSITORY: 'o/x', MUSEUM_REF: 'main', ...env }, stdio: 'pipe' });
      return true;
    } catch { return false; }
  };
  assert.equal(tried({}), true);
  assert.equal(tried({ DRY_RUN: 'true', GITHUB_REF: 'refs/heads/work', MUSEUM_REF: 'work' }), true);
  for (const wrong of [{ GITHUB_REF: 'refs/heads/work' }, { MUSEUM_REF: 'work' }, { MUSEUM_REPOSITORY: 'o/y' }]) assert.equal(tried(wrong), false, JSON.stringify(wrong));
});

test('every tool of the engine that a workflow calls is there, and every command of the museum is one that it knows', () => {
  const root = new URL('../../', import.meta.url);
  const known = readFileSync(new URL('bin/museum.ts', root), 'utf8');
  const missing = new Set();
  for (const text of Object.values(EVERY)) {
    for (const [, path, word] of bare(text).matchAll(/\bnode (?:\.engine\/)?((?:bin|tools|site)\/[\w./-]+)(?: ([a-z:]+))?/g)) {
      if (!existsSync(new URL(path, root))) missing.add(path);
      else if (path === 'bin/museum.ts') assert.ok(known.includes(`case '${word}'`), word);
      // A module without a command of its own prints nothing and ends green.
      else assert.match(readFileSync(new URL(path, root), 'utf8'), /isMain\(import\.meta\.url\)/, path);
    }
  }
  assert.deepEqual([...missing], []);
});

test('validate.yml: every check, the tests of the museum, two equal builds, and the browser', () => {
  const steps = stepsOf(EVERY['validate.yml']);
  assert.equal(run(steps, 'Check that the museum and its workflows name one engine'), 'node .engine/bin/museum.ts check engine-pin');
  assert.equal(run(steps, 'Run the checks of the records and the sources'), 'node .engine/bin/museum.ts check');
  assert.match(run(steps, 'Run the tests of the museum'), /if \[ -d tests \]; then node --test /);
  assert.match(run(steps, 'Build a sample twice and compare'), /diff -r "\$RUNNER_TEMP\/a" "\$RUNNER_TEMP\/b"/);
  assert.match(EVERY['validate.yml'], /fetch-depth: 2/);
  for (const file of ['validate.yml', 'engine-ci.yml']) {
    const install = stepsOf(EVERY[file]).find((s) => s.name === 'Install the test browser');
    assert.match(install.text, /PLAYWRIGHT_SKIP_BROWSER_GC: "1"\n/, file);
    assert.match(install.run, /playwright install --with-deps chromium$/, file);
  }
  assert.equal(run(stepsOf(EVERY['engine-ci.yml']), 'Run the types, the tests, the checks and the build'), 'npm run ci');
  assert.equal(run(stepsOf(EVERY['engine-ci.yml']), 'Run the tests of the browser check'), 'node --test tests/browser.test.ts');
  // The check of the addresses needs the published version, and a checkout of GitHub does not bring it.
  for (const [file, before] of [['engine-ci.yml', 'Run the types, the tests, the checks and the build'], ['validate.yml', 'Run the checks of the records and the sources']]) {
    const steps = stepsOf(EVERY[file]);
    assert.equal(run(steps, 'Fetch the published version'), 'git fetch --no-tags --depth=1 origin main:refs/remotes/origin/main', file);
    const names = steps.map((s) => s.name);
    assert.ok(names.indexOf('Fetch the published version') < names.indexOf(before), file);
  }
});

/** The jobs of a workflow, by name. The comment above a job stands at the end of the job before it. */
const jobsOf = (text) => Object.fromEntries(text.slice(text.indexOf('\njobs:\n') + 7).split(/\n(?=  [a-z]+:\n)/).map((job) => [/^\s*([a-z]+):/.exec(job)[1], job]));
/** The one input that names the graph. */
const INPUT_GRAPH = `      graph:\n        description: "Production only: also start each museum's own graph sync when its deploy has ended. Needs the secret ${TOKEN}"\n        type: boolean\n        default: false\n`;

test('deploy-countries.yml: one matrix from the registry, two at a time, and no graph but in the one input and the one job that start a sync', () => {
  const text = EVERY['deploy-countries.yml'];
  assert.equal(run(stepsOf(text), 'Check every museum of the list'), 'node tools/deploy/countries.mjs --countries "$COUNTRIES"');
  // No connection of a graph database is here, in any job.
  assert.doesNotMatch(bare(text), /NEO4J/);
  const jobs = jobsOf(text);
  assert.deepEqual(Object.keys(jobs), ['countries', 'media', 'uat', 'production', 'graph']);
  // The graph is named in the input `graph` and in the job `graph`, and in no other line.
  const others = jobsOf(bare(text));
  delete others.graph;
  assert.doesNotMatch([headOf(text).replace(INPUT_GRAPH, ''), ...Object.values(others)].join('\n'), /NEO4J|neo4j|graph/);
  for (const [name, file, upstream] of [['media', 'media.yml', 'countries'], ['uat', 'deploy-uat.yml', '[countries, media]'], ['production', 'deploy.yml', '[countries, media]']]) {
    const job = jobs[name];
    assert.ok(job.includes(`\n    uses: ./.github/workflows/${file}\n`), name);
    assert.ok(job.includes(`\n    needs: ${upstream}\n`), name);
    assert.match(job, /\n      fail-fast: false\n      max-parallel: 2\n      matrix:\n        include: \$\{\{ fromJSON\(needs\.countries\.outputs\.matrix\) \}\}\n/);
    assert.match(job, /\n      country: \$\{\{ matrix\.country \}\}\n      repository: \$\{\{ matrix\.repository \}\}\n      ref: main\n/);
    // Every input that the called workflow takes is given, and no other.
    const given = [.../\n    with:\n([\s\S]*?)\n    secrets:/.exec(job)[1].matchAll(/^ {6}([a-z_]+):/gm)].map((m) => m[1]);
    assert.deepEqual(given.sort(), inputsOf(EVERY[file]).sort(), name);
    const secrets = [...job.slice(job.indexOf('\n    secrets:\n')).matchAll(/^ {6}([A-Z0-9_]+):/gm)].map((m) => m[1]);
    assert.deepEqual(secrets.sort(), SECRETS[file].filter((s) => !NEO4J.includes(s)).sort(), name);
    assert.doesNotMatch(job, /secrets: inherit/);
  }
  assert.match(jobs.media, /\n    if: \$\{\{ inputs\.media \}\}\n/);
  // A list that was refused, or an upload that failed, deploys nothing.
  for (const name of ['uat', 'production']) assert.ok(jobs[name].includes(`\n    if: \${{ !cancelled() && needs.countries.result == 'success' && (needs.media.result == 'success' || needs.media.result == 'skipped') && inputs.environment == '${name}' }}\n`), name);
});

// ---- The job `graph` of deploy-countries.yml. It holds a token that can start workflows in eight repositories, so
// each rule of the job is a function that lists what is wrong. The tests ask the workflow as it is, and then the
// same workflow with one thing broken, so that a rule that finds nothing is seen.

const GRAPH_IF = "${{ !cancelled() && inputs.graph && inputs.environment == 'production' && needs.countries.result == 'success' && needs.production.result == 'success' }}";
const TOKEN_ENTRY = `          GH_TOKEN: \${{ secrets.${TOKEN} }}`;
const GRAPH_STEPS = ['Check that the token for the museums is set', 'Start the graph sync of the museum and wait for its end'];
const NOT_SET = (slug) => `The secret ${TOKEN} is not set. The graph sync of ${slug} was not started: start neo4j-sync.yml in amado2k5/${slug}-museum by hand.`;
const START = 'if ! gh api --method POST "repos/$repo/actions/workflows/$workflow/dispatches" -f "ref=$ref" -f "inputs[dry_run]=$PLAN_ONLY" --silent; then';
const SLUG_CHECK = 'if ! [[ "$SLUG" =~ ^[a-z]+$ ]]; then';

const graphSteps = (text) => stepsOf(jobsOf(text).graph ?? '');
/** The environment of a step: name -> value, as written. */
const envOf = (step) => Object.fromEntries([...(/\n {8}env:\n((?: {10}.*\n)+)/.exec(step.text)?.[1] ?? '').matchAll(/^ {10}([A-Za-z0-9_]+): (.*)$/gm)].map((m) => [m[1], m[2]]));
/** The lines of a script, without its comments and without the sign that opens it. */
const linesOf = (script) => script.replace(/^\|\n/, '').split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
/** The permissions that a job runs with: its own block, or else the block of the workflow. */
function permissionsOf(text, name) {
  const block = (part, indent) => {
    const found = new RegExp(`^${indent}permissions:(.*)\\n((?:${indent} +.*\\n)*)`, 'm').exec(`${part}\n`);
    return found ? [found[1], ...found[2].split('\n')].map((line) => line.trim()).filter(Boolean) : null;
  };
  return block(jobsOf(bare(text))[name] ?? '', '    ') ?? block(headOf(text), '');
}

const RULES = {
  /** The input exists once, is a boolean, and is off. */
  input(text) {
    const faults = [];
    if (!headOf(text).includes(INPUT_GRAPH)) faults.push('the input graph is not a boolean that is off, with its description');
    if ([...headOf(text).matchAll(/^ {6}graph:/gm)].length !== 1) faults.push('the input graph is not written once');
    return faults;
  },
  /** The job runs only when asked, in production, after deploys that all succeeded, for each museum, two at a time. */
  condition(text) {
    const job = bare(jobsOf(text).graph ?? '');
    const faults = [];
    if (!job.includes(`\n    if: ${GRAPH_IF}\n`)) faults.push('the condition of the job');
    if ([...job.matchAll(/^\s+if:/gm)].length !== 1) faults.push('a second condition in the job');
    if (/always\(\)|failure\(\)|continue-on-error/.test(job)) faults.push('the job goes on after a failure');
    if (!job.includes('\n    needs: [countries, production]\n')) faults.push('the job does not wait for the list and the production deploys');
    if (!job.includes('\n    strategy:\n      fail-fast: false\n      max-parallel: 2\n      matrix:\n        include: ${{ fromJSON(needs.countries.outputs.matrix) }}\n    steps:\n')) faults.push('the matrix is not that of the deploys');
    if (!/\n {4}name: "Graph sync of \$\{\{ matrix\.country \}\} \(production only: a UAT run never starts it\)"\n/.test(job)) faults.push('the name does not say that a UAT run never starts a sync');
    if (!/\n {4}runs-on: ubuntu-latest\n {4}timeout-minutes: 75\n/.test(job)) faults.push('the time limit');
    if (/\n {4}(uses|env|environment|container|services|outputs):/.test(job)) faults.push('a key that the job must not have');
    if (JSON.stringify(graphSteps(text).map((s) => s.name)) !== JSON.stringify(GRAPH_STEPS)) faults.push('the steps of the job');
    return faults;
  },
  /** The secret is read in the environment of the two steps of the job, and nowhere else in any workflow. */
  token(text, others = {}) {
    const faults = [];
    for (const [file, other] of Object.entries(others)) if (other.includes(TOKEN)) faults.push(`${file} names the token`);
    const steps = graphSteps(text);
    const say = `say="${NOT_SET('$SLUG').replace('amado2k5/$SLUG-museum', '$repo')}"`;
    const allowed = [TOKEN_ENTRY, INPUT_GRAPH.split('\n')[1], `            ${say}`];
    for (const line of bare(text).split('\n').filter((l) => l.includes(TOKEN))) if (!allowed.includes(line)) faults.push(`the token is named in: ${line.trim()}`);
    const inSteps = steps.filter((step) => envOf(step).GH_TOKEN === `\${{ secrets.${TOKEN} }}`).length;
    const inAll = bare(text).split('\n').filter((line) => line === TOKEN_ENTRY).length;
    if (inSteps !== 2 || inAll !== inSteps) faults.push(`the token is in the environment of ${inSteps} steps of the job and is read ${inAll} times in the workflow`);
    // No other way to a secret: not the whole set, not a name that is computed, not all of them to a called workflow.
    for (const [found] of bare(text).matchAll(/\bsecrets\b.{0,48}/g)) {
      if (!/^secrets(\.[A-Z0-9_]+ \}\}|\[format\('\{0\}_INDEXNOW_KEY', matrix\.upper\)\] \}\}|:$)/.test(found)) faults.push(`secrets are read in another way: ${found}`);
    }
    return faults;
  },
  /** No expression inside a script, no trace, and the token on no line but the one that asks whether it is set. */
  scripts(text) {
    const faults = [];
    for (const step of graphSteps(text)) {
      if (!step.run.startsWith('|\n          set -euo pipefail\n')) faults.push(`${step.name}: the script does not stop at the first failure`);
      if (step.run.includes('${{')) faults.push(`${step.name}: an expression inside the script`);
      if (/\bset\s+[-+][A-Za-z]*x|\bset\s+[-+]o\s+xtrace|xtrace|\bbash\s+-[a-z]*x|printenv|\benv\b\s*$|declare -p|export -p|\bset\s*$/m.test(step.run)) faults.push(`${step.name}: the script could print its environment`);
      for (const line of linesOf(step.run)) {
        if (/echo\s+"?\$\{?GH_TOKEN/.test(line) || /\b(echo|printf|cat|tee|print)\b.*(GH_TOKEN|\$\{?MUSEUMS_ACTIONS_TOKEN)/.test(line)) faults.push(`${step.name}: the token is printed: ${line}`);
        if (/GH_TOKEN|\$\{?MUSEUMS_ACTIONS_TOKEN/.test(line) && line !== 'if [ -z "$GH_TOKEN" ]; then') faults.push(`${step.name}: the token is used in: ${line}`);
      }
    }
    if (exposed(text).length) faults.push(`the token is an argument: ${exposed(text).join(' / ')}`);
    return faults;
  },
  /** The repository is made from a slug of small letters; the workflow file, the branch and the fields are fixed. */
  target(text) {
    const faults = [];
    const [check, start] = graphSteps(text);
    if (!check || !start) return ['the job has not its two steps'];
    if (JSON.stringify(envOf(check)) !== JSON.stringify({ GH_TOKEN: `\${{ secrets.${TOKEN} }}`, SLUG: '${{ matrix.country }}' })) faults.push('the environment of the first step');
    if (JSON.stringify(envOf(start)) !== JSON.stringify({ GH_TOKEN: `\${{ secrets.${TOKEN} }}`, SLUG: '${{ matrix.country }}', PLAN_ONLY: '${{ inputs.plan_only }}' })) faults.push('the environment of the second step');
    for (const step of [check, start]) {
      const lines = linesOf(step.run);
      const made = lines.filter((line) => /^repo=/.test(line));
      if (made.length !== 1 || made[0] !== 'repo="amado2k5/${SLUG}-museum"') faults.push(`${step.name}: the repository is not amado2k5/<slug>-museum`);
      if (lines[1] !== 'LC_ALL=C' || lines[2] !== SLUG_CHECK || !/^echo "::error::[^$]*"$/.test(lines[3] ?? '') || lines[4] !== 'exit 1' || lines[5] !== 'fi') faults.push(`${step.name}: the slug is not checked first, or a wrong one is printed`);
      if (lines.findIndex((line) => /^repo=/.test(line)) < 6) faults.push(`${step.name}: the repository is named before the slug is checked`);
      if (lines.some((line) => /\bSLUG=|\brepo\+=|\bunset\b|\beval\b|\bsource\b|^\. /.test(line))) faults.push(`${step.name}: a name is changed after its check`);
    }
    const lines = linesOf(start.run);
    for (const [name, value] of [['workflow', 'neo4j-sync.yml'], ['ref', 'main']]) {
      const made = lines.filter((line) => new RegExp(`^${name}=`).test(line));
      if (made.length !== 1 || made[0] !== `${name}=${value}`) faults.push(`the ${name} is not the fixed text ${value}`);
    }
    if (!lines.includes(START)) faults.push('the start is not the one call, with main, neo4j-sync.yml and dry_run alone');
    const calls = lines.filter((line) => /\bgh\b/.test(line));
    const reads = ['if ! before=$(gh api "$newest" --jq \'.[] | arrays | .[0].id // 0\') || ! [[ "$before" =~ ^[0-9]+$ ]]; then', 'found=$(gh api "$newest" --jq \'.[] | arrays | .[0].id // 0\') || continue', 'state=$(gh api "repos/$repo/actions/runs/$run" --jq \'.status + " " + (.conclusion // "none")\') || state="unknown none"'];
    if (JSON.stringify(calls) !== JSON.stringify([reads[0], START, reads[1], reads[2]])) faults.push('the step makes another call than the start and the three questions');
    if (!lines.includes('newest="repos/$repo/actions/workflows/$workflow/runs?event=workflow_dispatch&branch=$ref&per_page=1"')) faults.push('the run is not looked for among the runs that a person or a token started on main');
    if (/allow_large_delete|min_nodes|--method (?!POST "repos\/\$repo\/actions\/workflows\/\$workflow\/dispatches")|-X\b|DELETE|PUT|PATCH|rerun|cancel/.test(start.run)) faults.push('the step asks for more than a start');
    if ([...start.run.matchAll(/inputs\[/g)].length !== 1) faults.push('another field of the sync is given');
    if (/\bgh\b/.test(check.run)) faults.push('the first step makes a call');
    return faults;
  },
  /** The job runs with `contents: read` and with nothing else. */
  permissions(text) {
    const faults = [];
    if (JSON.stringify(permissionsOf(text, 'graph')) !== JSON.stringify(['contents: read'])) faults.push(`the permissions of the job are ${JSON.stringify(permissionsOf(text, 'graph'))}`);
    if (/: write\b|write-all|read-all|id-token/.test(text)) faults.push('a permission that is not contents: read');
    return faults;
  },
};

/** The workflow with one thing broken, and the rule that must see it. A change that changes nothing is a fault of the test. */
const BROKEN = [
  ['input', 'the input is on by default', (t) => t.replace(INPUT_GRAPH, INPUT_GRAPH.replace('default: false', 'default: true'))],
  ['input', 'the input is a text', (t) => t.replace(INPUT_GRAPH, INPUT_GRAPH.replace('type: boolean', 'type: string'))],
  ['input', 'the input is gone', (t) => t.replace(INPUT_GRAPH, '')],
  ['condition', 'the job does not ask for the input', (t) => t.replace('!cancelled() && inputs.graph && ', '!cancelled() && ')],
  ['condition', 'the job runs for UAT too', (t) => t.replace("inputs.graph && inputs.environment == 'production' && ", 'inputs.graph && ')],
  ['condition', 'the job does not ask whether the deploys succeeded', (t) => t.replace(" && needs.production.result == 'success' }}\n    runs-on", ' }}\n    runs-on')],
  ['condition', 'the job runs after a failure', (t) => t.replace('if: ${{ !cancelled() && inputs.graph', 'if: ${{ always() && inputs.graph')],
  ['condition', 'the job has no condition', (t) => t.replace(`    if: ${GRAPH_IF}\n`, '')],
  ['condition', 'a step goes on after the check of the token', (t) => t.replace(`      - name: ${GRAPH_STEPS[1]}\n`, `      - name: ${GRAPH_STEPS[1]}\n        if: \${{ !cancelled() }}\n`)],
  ['condition', 'eight museums at a time', (t) => t.replace(/max-parallel: 2(?=\n {6}matrix:\n.*\n {4}steps:\n {6}# A run that was asked)/, 'max-parallel: 8')],
  ['condition', 'no time limit that fits the wait', (t) => t.replace('timeout-minutes: 75', 'timeout-minutes: 360')],
  ['token', 'the token is in the environment of the whole job', (t) => t.replace('    timeout-minutes: 75\n', `    timeout-minutes: 75\n    env:\n      GH_TOKEN: \${{ secrets.${TOKEN} }}\n`)],
  ['token', 'the token is in the environment of the whole workflow', (t) => t.replace('\npermissions:\n', `\nenv:\n  GH_TOKEN: \${{ secrets.${TOKEN} }}\n\npermissions:\n`)],
  ['token', 'the token is in a step of another job', (t) => t.replace('          COUNTRIES: ${{ inputs.countries }}\n', `          COUNTRIES: \${{ inputs.countries }}\n${TOKEN_ENTRY}\n`)],
  ['token', 'the token is given to a called workflow', (t) => t.replace('      INDEXNOW_KEY: ${{ secrets[format(', `      ${TOKEN}: \${{ secrets.${TOKEN} }}\n      INDEXNOW_KEY: \${{ secrets[format(`)],
  ['token', 'the token is under another name', (t) => t.replace(TOKEN_ENTRY, `          OTHER: \${{ secrets.${TOKEN} }}`)],
  ['token', 'the token is in one step only, and a step has an empty token', (t) => t.replace(`${TOKEN_ENTRY}\n          SLUG: \${{ matrix.country }}\n          PLAN_ONLY`, '          SLUG: ${{ matrix.country }}\n          PLAN_ONLY')],
  ['token', 'every secret is given to a called workflow', (t) => t.replace('    secrets:\n      CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}\n      R2_ACCESS_KEY_ID: ${{ secrets.R2_ACCESS_KEY_ID }}\n      R2_SECRET_ACCESS_KEY: ${{ secrets.R2_SECRET_ACCESS_KEY }}\n\n  uat:', '    secrets: inherit\n\n  uat:')],
  ['token', 'the whole set of secrets is read', (t) => t.replace('          SLUG: ${{ matrix.country }}\n          PLAN_ONLY', '          SLUG: ${{ matrix.country }}\n          ALL: ${{ toJSON(secrets) }}\n          PLAN_ONLY')],
  ['token', 'the name of the secret is computed', (t) => t.replace(TOKEN_ENTRY, "          GH_TOKEN: ${{ secrets[format('MUSEUMS_{0}_TOKEN', 'ACTIONS')] }}")],
  ['scripts', 'an expression in a script', (t) => t.replace('repo="amado2k5/${SLUG}-museum"\n          if [ -z', 'repo="amado2k5/${{ matrix.country }}-museum"\n          if [ -z')],
  ['scripts', 'an input in a script', (t) => t.replace('case "$PLAN_ONLY" in', 'case "${{ inputs.plan_only }}" in')],
  ['scripts', 'set -x', (t) => t.replace('          set -euo pipefail\n          # In the C locale', '          set -euo pipefail\n          set -x\n          # In the C locale')],
  ['scripts', 'set -euxo pipefail', (t) => t.replace('          set -euo pipefail\n          # In the C locale', '          set -euxo pipefail\n          # In the C locale')],
  ['scripts', 'set -o xtrace', (t) => t.replace('          echo "The secret is set."', '          set -o xtrace\n          echo "The secret is set."')],
  ['scripts', 'echo "$GH_TOKEN"', (t) => t.replace('          echo "The secret is set."', '          echo "$GH_TOKEN"')],
  ['scripts', 'echo of a part of the token', (t) => t.replace('          echo "The secret is set."', '          echo "The secret starts with ${GH_TOKEN:0:4}."')],
  ['scripts', 'printf of the token into a file', (t) => t.replace('          echo "The secret is set."', '          printf \'%s\' "$GH_TOKEN" > "$RUNNER_TEMP/token"')],
  ['scripts', 'cat of the token', (t) => t.replace('          echo "The secret is set."', '          cat <<< "$GH_TOKEN"')],
  ['scripts', 'the token is an argument', (t) => t.replace('          echo "Started $workflow', '          gh auth status --hostname github.com --token "$GH_TOKEN"\n          echo "Started $workflow')],
  ['scripts', 'the token is copied', (t) => t.replace('          echo "The secret is set."', '          copy="$GH_TOKEN"')],
  ['scripts', 'the script goes on after a failure', (t) => t.replace('          set -euo pipefail\n          # In the C locale', '          set -uo pipefail\n          # In the C locale')],
  ['target', 'the branch is an input', (t) => t.replace('          ref=main\n', '          ref="$GITHUB_REF_NAME"\n')],
  ['target', 'another branch', (t) => t.replace('          ref=main\n', '          ref=work\n')],
  ['target', 'another workflow', (t) => t.replace('          workflow=neo4j-sync.yml\n', '          workflow=deploy.yml\n')],
  ['target', 'the workflow is a variable of the environment', (t) => t.replace('          workflow=neo4j-sync.yml\n', '          workflow="$WORKFLOW"\n')],
  ['target', 'the repository is the one of the matrix', (t) => t.replace('          SLUG: ${{ matrix.country }}\n          PLAN_ONLY', '          SLUG: ${{ matrix.country }}\n          REPOSITORY: ${{ matrix.repository }}\n          PLAN_ONLY')],
  ['target', 'the repository of another owner', (t) => t.replaceAll('repo="amado2k5/${SLUG}-museum"', 'repo="$GITHUB_REPOSITORY_OWNER/${SLUG}-museum"')],
  ['target', 'the slug is not checked', (t) => t.replaceAll(SLUG_CHECK, 'if [ -z "$SLUG" ]; then')],
  ['target', 'the slug check lets other signs in', (t) => t.replaceAll(SLUG_CHECK, 'if ! [[ "$SLUG" =~ ^[a-z/.-]+$ ]]; then')],
  ['target', 'the slug check is not anchored', (t) => t.replaceAll(SLUG_CHECK, 'if ! [[ "$SLUG" =~ [a-z]+ ]]; then')],
  ['target', 'a wrong slug is printed', (t) => t.replaceAll('echo "::error::The slug of a museum is small letters only. No graph sync was started."', 'echo "::error::$SLUG is not a slug."')],
  ['target', 'the sync always writes', (t) => t.replace('-f "inputs[dry_run]=$PLAN_ONLY"', '-f "inputs[dry_run]=false"')],
  ['target', 'the sync may delete much', (t) => t.replace('-f "inputs[dry_run]=$PLAN_ONLY"', '-f "inputs[dry_run]=$PLAN_ONLY" -f "inputs[allow_large_delete]=true"')],
  ['target', 'the plan-only field is another input', (t) => t.replace('          PLAN_ONLY: ${{ inputs.plan_only }}\n', '          PLAN_ONLY: ${{ inputs.media }}\n')],
  ['target', 'a second call', (t) => t.replace('          echo "Started $workflow', '          gh api --method DELETE "repos/$repo/actions/runs/$before"\n          echo "Started $workflow')],
  ['permissions', 'the job may write to the Actions of the engine', (t) => t.replace('    timeout-minutes: 75\n', '    timeout-minutes: 75\n    permissions:\n      contents: read\n      actions: write\n')],
  ['permissions', 'the job may read more', (t) => t.replace('    timeout-minutes: 75\n', '    timeout-minutes: 75\n    permissions:\n      contents: read\n      actions: read\n')],
  ['permissions', 'the job has every permission', (t) => t.replace('    timeout-minutes: 75\n', '    timeout-minutes: 75\n    permissions: write-all\n')],
  ['permissions', 'the workflow may read more', (t) => t.replace('\npermissions:\n  contents: read\n', '\npermissions:\n  contents: read\n  actions: read\n')],
  ['permissions', 'the workflow names no permission', (t) => t.replace('\npermissions:\n  contents: read\n', '\n')],
];

for (const [rule, title] of [
  ['input', 'the input graph is a boolean that is off'],
  ['condition', 'the job graph runs only with the input, in production, after deploys that all succeeded'],
  ['token', 'the token for the museums is in the environment of the two steps of the job graph, and nowhere else in any workflow'],
  ['scripts', 'no script of the job graph holds an expression, a trace or a line that prints the token'],
  ['target', 'the job graph starts neo4j-sync.yml on main of amado2k5/<slug>-museum, with dry_run alone'],
  ['permissions', 'the job graph runs with contents: read and nothing more'],
]) {
  test(`deploy-countries.yml: ${title}`, () => {
    const text = EVERY['deploy-countries.yml'];
    const others = Object.fromEntries([...Object.entries(EVERY).filter(([file]) => file !== 'deploy-countries.yml'), ...Object.entries(CALLERS).map(([file, t]) => [`museum-template/${file}`, t])]);
    assert.deepEqual(RULES[rule](text, others), []);
    // The rule finds what it looks for.
    const broken = BROKEN.filter(([name]) => name === rule);
    assert.ok(broken.length >= 3, rule);
    for (const [, what, change] of broken) {
      const changed = change(text);
      assert.notEqual(changed, text, `"${what}" changes nothing: the test is out of date`);
      assert.notDeepEqual(RULES[rule](changed, others), [], what);
    }
    if (rule === 'token') assert.notDeepEqual(RULES.token(text, { ...others, 'deploy.yml': `${others['deploy.yml']}\n# ${TOKEN}\n` }), [], 'another workflow names the token');
  });
}

/** Runs a script of the job `graph` as a shell runs it. `gh` and `sleep` are stand-ins: no call leaves this machine. */
function graphStep(index, env) {
  const folder = mkdtempSync(join(tmpdir(), 'graph-step-'));
  const stand = [
    'gh() {',
    '  printf \'%s\\n\' "$*" >> "$CALLS"',
    '  local expr="" path="" prev="" a',
    '  for a in "$@"; do',
    '    if [ "$prev" = "--jq" ]; then expr="$a"; fi',
    '    case "$a" in repos/*) path="$a" ;; esac',
    '    prev="$a"',
    '  done',
    '  case "$path" in',
    '    */dispatches) [ "$REFUSE" != "start" ] ;;',
    '    */runs\\?*)',
    '      if [ "$REFUSE" = "list" ]; then return 1; fi',
    '      if grep -q "/dispatches" "$CALLS"; then printf \'%s\' "$AFTER"; else printf \'%s\' "$BEFORE"; fi | jq -r "$expr" ;;',
    '    */actions/runs/*)',
    '      if [ "$(grep -c "/actions/runs/" "$CALLS")" -le "$BUSY" ]; then printf \'%s\' \'{"status":"in_progress","conclusion":null}\'; else printf \'%s\' "$END"; fi | jq -r "$expr" ;;',
    '    *) return 1 ;;',
    '  esac',
    '}',
    'sleep() { printf \'sleep %s\\n\' "$1" >> "$CALLS"; }',
  ].join('\n');
  const list = (...ids) => JSON.stringify({ total_count: ids.length, workflow_runs: ids.map((id) => ({ id, event: 'workflow_dispatch', head_branch: 'main' })) });
  try {
    const script = graphSteps(EVERY['deploy-countries.yml'])[index].run.replace(/^\|\n/, '');
    const done = spawnSync('bash', ['-c', `${stand}\n${script}`], {
      env: {
        PATH: process.env.PATH, CALLS: join(folder, 'calls'), GITHUB_STEP_SUMMARY: join(folder, 'summary'), GH_TOKEN: 'an-invented-token', SLUG: 'turkey', PLAN_ONLY: 'true',
        REFUSE: '', BUSY: '2', BEFORE: list(41, 40), AFTER: list(57, 41, 40), END: JSON.stringify({ status: 'completed', conclusion: 'success' }), ...env,
      },
      encoding: 'utf8',
    });
    const read = (name) => (existsSync(join(folder, name)) ? readFileSync(join(folder, name), 'utf8') : '');
    const all = { status: done.status, out: done.stdout, err: done.stderr, summary: read('summary'), calls: read('calls').split('\n').filter(Boolean) };
    assert.ok(!JSON.stringify(all).includes('an-invented-token'), 'the token is in what the script wrote');
    return all;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
const WRONG_SLUGS = ['', 'Turkey', 'turkey-museum', 'turkey/x', '../turkey', 'turkey x', 'turkey\nx', 'x\nturkey', 'turkey;id', '$(id)', 'türkiye', 'turkey2', '*'];

test('the job graph, first step: without the secret it says so in the log and in the summary, and fails', () => {
  const without = graphStep(0, { GH_TOKEN: '', SLUG: 'iraq' });
  assert.equal(without.status, 1);
  assert.equal(without.out, `::error::${NOT_SET('iraq')}\n`);
  assert.equal(without.summary, `${NOT_SET('iraq')}\n`);
  const set = graphStep(0, {});
  assert.deepEqual([set.status, set.out, set.summary, set.calls], [0, 'The secret is set.\n', '', []]);
  // A slug that is not small letters names no repository, with the secret and without it, and is not printed.
  for (const slug of WRONG_SLUGS) {
    for (const token of ['', 'an-invented-token']) {
      const wrong = graphStep(0, { SLUG: slug, GH_TOKEN: token });
      assert.deepEqual([wrong.status, wrong.out, wrong.summary, wrong.calls], [1, '::error::The slug of a museum is small letters only. No graph sync was started.\n', '', []], JSON.stringify(slug));
    }
  }
});

test('the job graph, second step: it starts the sync of the museum on main, finds the new run, and waits for its end', () => {
  const runs = 'repos/amado2k5/turkey-museum/actions/workflows/neo4j-sync.yml/runs?event=workflow_dispatch&branch=main&per_page=1';
  const ask = `api ${runs} --jq .[] | arrays | .[0].id // 0`;
  const start = (dry) => `api --method POST repos/amado2k5/turkey-museum/actions/workflows/neo4j-sync.yml/dispatches -f ref=main -f inputs[dry_run]=${dry} --silent`;
  const state = 'api repos/amado2k5/turkey-museum/actions/runs/57 --jq .status + " " + (.conclusion // "none")';
  const address = 'https://github.com/amado2k5/turkey-museum/actions/runs/57';

  // A plan-only run starts a dry run. The run is 57: the newest one that was not there before the start.
  const plan = graphStep(1, {});
  assert.equal(plan.status, 0, plan.out + plan.err);
  assert.deepEqual(plan.calls, [ask, start('true'), 'sleep 5', ask, state, 'sleep 20', state, 'sleep 20', state]);
  assert.equal(plan.summary, `The graph sync of turkey, a dry run: ${address}\n`);
  assert.match(plan.out, /^Started neo4j-sync\.yml in amado2k5\/turkey-museum on main, as a dry run\.\n/);
  assert.match(plan.out, /The graph sync of turkey ended as success\.\n$/);
  // A real run starts a sync that writes. A museum without an earlier run is counted from 0.
  const real = graphStep(1, { PLAN_ONLY: 'false', BEFORE: JSON.stringify({ total_count: 0, workflow_runs: [] }), BUSY: '0' });
  assert.equal(real.status, 0, real.out + real.err);
  assert.deepEqual(real.calls, [ask, start('false'), 'sleep 5', ask, state]);
  assert.equal(real.summary, `The graph sync of turkey, a run that writes: ${address}\n`);

  // A sync that does not end as success fails this job, with the address of the run.
  for (const conclusion of ['failure', 'cancelled', 'timed_out', 'skipped', 'neutral', 'action_required', null]) {
    const failed = graphStep(1, { END: JSON.stringify({ status: 'completed', conclusion }) });
    assert.equal(failed.status, 1, String(conclusion));
    assert.match(failed.out, new RegExp(`::error::The graph sync of turkey ended as ${conclusion ?? 'none'}, not as success: ${address}\\n$`));
    assert.equal(failed.summary, `The graph sync of turkey, a dry run: ${address}\n`);
  }
  // A sync that never ends is asked 180 times, 20 seconds apart: 60 minutes. Then the job fails.
  const never = graphStep(1, { BUSY: '100000' });
  assert.equal(never.status, 1);
  assert.equal(never.calls.filter((call) => call === state).length, 180);
  assert.equal(never.calls.filter((call) => call === 'sleep 20').length, 180);
  assert.match(never.out, new RegExp(`::error::The graph sync of turkey did not end in 60 minutes\\. It can still be at work: ${address}\\n$`));
  // A run that GitHub does not list is looked for 24 times, 5 seconds apart, and no older run is taken for it.
  const lost = graphStep(1, { AFTER: JSON.stringify({ total_count: 2, workflow_runs: [{ id: 41 }, { id: 40 }] }) });
  assert.equal(lost.status, 1);
  assert.deepEqual(lost.calls, [ask, start('true'), ...Array.from({ length: 24 }, () => ['sleep 5', ask]).flat()]);
  assert.match(lost.out, /::error::The graph sync of turkey was started, and its run was not found in two minutes\. Look for it: https:\/\/github\.com\/amado2k5\/turkey-museum\/actions\/workflows\/neo4j-sync\.yml\n$/);
  assert.equal(lost.summary, '');

  // A token that has expired, or that does not reach the repository, starts nothing and waits for nothing.
  const expired = graphStep(1, { REFUSE: 'list' });
  assert.deepEqual([expired.status, expired.calls, expired.summary], [1, [ask], '']);
  assert.match(expired.out, /^::error::amado2k5\/turkey-museum did not answer about neo4j-sync\.yml\. The token may have expired, or it does not reach this repository\. The graph sync of turkey was not started\.\n$/);
  const refused = graphStep(1, { REFUSE: 'start' });
  assert.deepEqual([refused.status, refused.calls, refused.summary], [1, [ask, start('true')], '']);
  assert.match(refused.out, /^::error::amado2k5\/turkey-museum refused the start of neo4j-sync\.yml\./);
  // An answer that is not a number is not a run.
  const odd = graphStep(1, { BEFORE: JSON.stringify({ total_count: 1, workflow_runs: [{ id: '41; id' }] }) });
  assert.deepEqual([odd.status, odd.calls], [1, [ask]]);

  // A wrong slug, or a field that is not true or false, makes no call at all.
  for (const slug of WRONG_SLUGS) {
    const wrong = graphStep(1, { SLUG: slug });
    assert.deepEqual([wrong.status, wrong.out, wrong.summary, wrong.calls], [1, '::error::The slug of a museum is small letters only. No graph sync was started.\n', '', []], JSON.stringify(slug));
  }
  for (const field of ['', 'True', 'yes', '0', 'true -f inputs[allow_large_delete]=true', 'false\ntrue']) {
    const wrong = graphStep(1, { PLAN_ONLY: field });
    assert.deepEqual([wrong.status, wrong.out, wrong.calls], [1, '::error::The field plan_only is neither true nor false. No graph sync was started.\n', []], JSON.stringify(field));
  }
});

test('the list of museums that the job graph gets: every slug is of the registry and of small letters', () => {
  // The job `countries` makes the matrix, and one wrong name stops the run before any job that deploys or starts a sync.
  for (const slug of Object.keys(MUSEUMS).filter((s) => s !== SLUG)) {
    assert.match(slug, /^[a-z]+$/);
    assert.deepEqual(matrixOf(slug), [{ country: slug, upper: slug.toUpperCase(), repository: `amado2k5/${slug}-museum` }]);
  }
  for (const list of ['', 'turkey,', ',', 'turkey,egypt', 'turkey,morocco', 'turkey,testland', 'turkey,turkey', 'Turkey', 'turkey/../iraq', 'turkey;iraq', 'turkey iraq', '__proto__', 'constructor']) {
    if (list === 'turkey,') continue;
    assert.throws(() => matrixOf(list), Error, JSON.stringify(list));
  }
});

test('the template of a museum: thin callers that start by hand and mirror every input', () => {
  assert.deepEqual(Object.keys(CALLERS).filter((name) => !ELSEWHERE.includes(name)), [...REUSABLE].sort());
  for (const file of REUSABLE) {
    const text = CALLERS[file];
    assert.ok(text.trimEnd().split('\n').length <= 25, file);
    assert.match(text, new RegExp(`\\n    uses: amado2k5/museum-engine/\\.github/workflows/${file.replace('.', '\\.')}@v\\d+\\.\\d+\\.\\d+\\n`));
    assert.equal([...text.matchAll(/uses:/g)].length, 1);
    assert.match(text, /\npermissions:\n  contents: read\n/);
    // The queue is in the called workflow. A queue of the same name in the caller would wait for itself.
    assert.doesNotMatch(text, /concurrency|schedule|cron|runs-on|^\s*(- )?run:/m);
    if (file === 'validate.yml') {
      assert.deepEqual(eventsOf(text), ['pull_request', 'push']);
      assert.doesNotMatch(text, /secrets/);
      continue;
    }
    assert.deepEqual(eventsOf(text), ['workflow_dispatch'], file);
    const own = inputsOf(EVERY[file]).slice(3);
    assert.deepEqual(inputsOf(text), own, file);
    for (const name of own) assert.ok(text.includes(`\n      ${name}: \${{ inputs.${name} }}\n`), `${file} ${name}`);
    assert.match(text, /\n    secrets: inherit\n$/);
  }
  assert.match(CALLERS['neo4j-sync.yml'], /dry_run: \{ type: boolean, default: true,/);
});

test('the template of a museum names no museum and brings no dependency', () => {
  const read = (path) => readFileSync(new URL(`../../museum-template/${path}`, import.meta.url), 'utf8');
  const pkg = JSON.parse(read('package.json'));
  assert.deepEqual([pkg.type, pkg.imports, pkg.dependencies, pkg.devDependencies], ['module', { '#engine/*': './.engine/*' }, undefined, undefined]);
  assert.deepEqual(Object.keys(pkg.scripts), ['engine', 'build', 'check', 'check:built', 'check:browser', 'check:launch', 'serve', 'test']);
  assert.equal(read('.nvmrc'), readFileSync(new URL('../../.nvmrc', import.meta.url), 'utf8'));
  assert.match(read('gitignore-additions'), /^\/\.engine$/m);
  for (const text of [read('package.json'), read('gitignore-additions'), read('tools/engine.mjs'), ...Object.values(CALLERS)]) {
    for (const name of [...Object.keys(MUSEUMS), ...CLOSED_PREFIXES.map((p) => p.slice(0, -1)), SLUG]) assert.doesNotMatch(text, new RegExp(`\\b${name}\\b`, 'i'));
  }
});

test('actionlint finds nothing in any workflow', { skip: ['/opt/homebrew/bin/actionlint', '/usr/local/bin/actionlint'].some(existsSync) ? false : 'actionlint is not on this machine; Engine CI runs it' }, () => {
  const root = new URL('../../', import.meta.url).pathname;
  const files = [...Object.keys(EVERY).map((f) => `.github/workflows/${f}`), ...Object.keys(CALLERS).map((f) => `museum-template/.github/workflows/${f}`)];
  execFileSync('actionlint', files, { cwd: root, encoding: 'utf8', stdio: 'pipe' });
});
