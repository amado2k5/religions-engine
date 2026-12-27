// Nothing in the code or the workflows of this engine may still name what belonged to the engine that it was copied from: its repository, its two
// buckets, a country museum, or the deploy of all countries. A leftover name is how one museum writes into another.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ENGINE } from '../../tools/lib/config.mjs';

const COUNTRIES = ['egypt', 'morocco', 'turkey', 'iraq', 'syria', 'indonesia', 'pakistan', 'yemen', 'sudan', 'algeria'];
const NAMES = new RegExp(['museum-engine', 'islam-museum-search', 'islam-museum-uat', 'deploy-countries', 'COUNTRIES_TOKEN', '/Volumes/(?:country|egypt|morocco)-build', `(?:${COUNTRIES.join('|')})(?:-museum\\b|\\.islam\\.museum)`].join('|'), 'g');
/** The workflow that only tells the founder what the token may do, in the words that session 1 gave it, is not changed. */
const READ = ['bin', 'tools', 'site', 'workers', 'schema', 'registry', 'museum-template', 'common-worker', '.github', 'package.json', 'package-lock.json'];
/** Lines that must name a country museum, each with its reason. */
const ALLOWED = new Set([
  'tools/deploy/countries.mjs: deploy-countries', // the first line of a tool that turns a list of museums into a matrix; it starts nothing
  'common-worker/test/handler.test.mjs: egypt.islam.museum', // the test that a country's host gets nothing from our Worker
]);

test('no tool, Worker, workflow or template names the old engine, its buckets or a country museum', () => {
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', ...READ], { cwd: ENGINE, encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter((f) => /\.(?:ts|js|mjs|json|ya?ml|toml|py|html|css|md)$/.test(f) && !f.startsWith('registry/designs/'));
  assert.ok(files.length > 250, String(files.length));
  const found = new Set(files.flatMap((f) => (readFileSync(join(ENGINE, f), 'utf8').match(NAMES) ?? []).map((n) => `${f}: ${n}`)));
  assert.deepEqual([...found].filter((x) => !ALLOWED.has(x)).sort(), []);
});

test('no workflow that runs here deploys by itself, and none is one of the parked ones', () => {
  const dir = join(ENGINE, '.github', 'workflows');
  const files = readdirSync(dir).filter((f) => f.endsWith('.yml'));
  for (const f of files) {
    const text = readFileSync(join(dir, f), 'utf8');
    if (!/wrangler\s+deploy|wrangler deploy|r2 object put|versions deploy/.test(text)) continue;
    assert.match(text, /\non:\n {2}workflow_dispatch:/, `${f} deploys and must be started by hand`);
    assert.doesNotMatch(text, /\n {2}(push|pull_request|schedule|workflow_run|repository_dispatch):/, f);
  }
  // media.yml and neo4j-sync.yml came back, adapted, with order R-13 (S68); workflows.test.js holds their protections.
  for (const parked of ['deploy-countries.yml', 'deploy.yml', 'deploy-uat.yml', 'keep-awake.yml']) assert.ok(!files.includes(parked), `${parked} is parked under docs/upstream/workflows`);
});
