// The workflows that write, read as text: who may start them, from where, and which secrets they name. A workflow cannot be run in a test; a test can refuse a
// change that takes a protection away. The founder alone starts them.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const at = new URL('../../.github/workflows/', import.meta.url);
const read = (f) => readFileSync(new URL(f, at), 'utf8');
const R2 = ['CLOUDFLARE_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'];
const NEO4J = ['NEO4J_DATABASE', 'NEO4J_PASSWORD', 'NEO4J_URI', 'NEO4J_USERNAME'];
/** The secrets that each workflow that writes names: no more and no fewer. */
const WRITES = { 'deploy-museums.yml': ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN'], 'media.yml': R2, 'neo4j-sync.yml': NEO4J };
const secretsOf = (t) => [...new Set([...t.matchAll(/\$\{\{ secrets\.([A-Z0-9_]+) \}\}/g)].map((m) => m[1]))].sort();
const code = (t) => t.replace(/^\s*#.*$/gm, '');

test('a workflow that writes starts by hand alone, asks first who started it, and names only its own secrets', () => {
  for (const [f, secrets] of Object.entries(WRITES)) {
    const t = read(f);
    assert.match(t, /^# ONLY THE FOUNDER STARTS THIS/m, f);
    assert.match(code(t), f === 'deploy-museums.yml' ? /^ {2}workflow_dispatch:/m : /^ {2}workflow_call:/m, f);
    assert.doesNotMatch(code(t), /^ {2}(schedule|push|pull_request|pull_request_target|repository_dispatch):/m, f);
    const first = t.slice(t.indexOf('\n    steps:\n')).split('\n      - name: ')[1];
    assert.match(first, /^Only the (repository )?owner or an admin may start this/, f);
    assert.match(first, /TRIGGERING_ACTOR/, f);
    assert.match(t, /refs\/heads\/main/, f);
    assert.deepEqual(secretsOf(t), [...secrets].sort(), f);
  }
});
test('no other workflow names a key that writes, and none asks for more rights than to read', () => {
  for (const f of readdirSync(at).filter((x) => /^[^.].*\.yml$/.test(x))) {
    const t = read(f);
    if (!(f in WRITES) && !['cloudflare-check.yml', 'neo4j-check.yml'].includes(f)) assert.deepEqual(secretsOf(t), [], f);
    assert.match(t, /^permissions:\n {2}contents: read$/m, f);
    assert.doesNotMatch(code(t), /:\s*write\s*$/m, f);
    assert.doesNotMatch(code(t), /amado2k5\/museum-engine|islam-museum-search|islam-museum-uat/, f);
    for (const m of code(t).matchAll(/uses: (?!\.|docker:|amado2k5\/)\S+@(\S+)/g)) assert.match(m[1], /^[0-9a-f]{40}$/, `${f}: ${m[0]}`);
  }
});
test('pictures and graph go only from main, and a sync is a dry run until the founder clears the box', () => {
  assert.match(read('media.yml'), /Pictures are uploaded only from main/);
  assert.doesNotMatch(code(read('media.yml')), /\buat\b/);
  assert.match(read('neo4j-sync.yml'), /dry_run:\n {8}description: [^\n]+\n {8}type: boolean\n {8}default: true/);
});
