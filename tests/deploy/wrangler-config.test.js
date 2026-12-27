// The configuration file of each Worker, written for every museum, both environments and both Workers, and compared
// with what the museum must have. A copied configuration is how one museum answers for another: every value that names
// a museum is checked here by itself, and none may appear twice in the family.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { assertNoInstance, commonConfig, main, wranglerConfig } from '../../tools/deploy/wrangler-config.mjs';
import { BUCKETS, CLOSED_PREFIXES, MUSEUMS } from '../../tools/lib/config.mjs';
import { MUSEUM, SLUG } from './helpers.js';

const EIGHT = ['christianity', 'judaism', 'hinduism', 'buddhism'];
/** What the older museums hold in the same account. No file of this engine may ever carry one of these. */
const TAKEN = { namespaces: ['7311', '7312', '7321', '7322'], crons: ['23 4 * * *', '53 4 * * *'] };

/** The values of a configuration file that a museum is known by, read without a TOML library. */
function factsOf(text) {
  const lines = text.split('\n').filter((line) => !line.trim().startsWith('#')).join('\n');
  const value = (pattern) => pattern.exec(lines)?.[1] ?? null;
  const variable = (name) => value(new RegExp(`^${name}\\s*=\\s*"([^"]*)"`, 'm'));
  return {
    lines,
    name: variable('name'),
    main: variable('main'),
    date: variable('compatibility_date'),
    route: value(/^routes = \[\{ pattern = "([^"]+)", custom_domain = true \}\]$/m),
    bucket: value(/^\[\[r2_buckets\]\]\nbinding = "SITE_BUCKET"\nbucket_name = "([^"]+)"$/m),
    service: value(/^\[\[services\]\]\nbinding = "GRAPH"\nservice = "([^"]+)"$/m),
    cron: value(/^\[triggers\]\ncrons = \["([^"]+)"\]$/m),
    namespace: value(/^\[\[ratelimits\]\]\nname = "RATE_LIMITER"\nnamespace_id = "([^"]+)"$/m),
    workersDev: value(/^workers_dev = (\w+)$/m),
    previewUrls: value(/^preview_urls = (\w+)$/m),
    PREFIX: variable('PREFIX'), HOST: variable('HOST'), ROBOTS: variable('ROBOTS'), MUSEUM: variable('MUSEUM'), ENVIRONMENT: variable('ENVIRONMENT'),
    ALLOWED_ORIGINS: variable('ALLOWED_ORIGINS'),
  };
}
const graphOf = (slug, environmentName) => wranglerConfig({ slug, environmentName, worker: 'graph' });

test('the four museums of the registry are the four of this test', () => {
  assert.deepEqual(Object.keys(MUSEUMS).filter((slug) => slug !== SLUG), EIGHT);
});

test('every museum, both environments: each value of its graph Worker is the one of that museum', () => {
  for (const [i, slug] of EIGHT.entries()) {
    const order = i + 21;
    for (const [environmentName, suffix, host, n, minute] of [
      ['production', '', `${slug}.islam.museum`, 1, 23],
      ['uat', '-uat', `uat-${slug}.islam.museum`, 2, 53],
    ]) {
      const label = `${slug} ${environmentName}`;
      const texts = { graph: graphOf(slug, environmentName) };
      const graph = factsOf(texts.graph);
      assert.equal(graph.name, `${slug}-museum-graph${suffix}`, label);
      assert.equal(graph.MUSEUM, `${slug}-museum`, label);
      assert.equal(graph.ENVIRONMENT, environmentName, label);
      assert.equal(graph.HOST, host, label);
      assert.equal(graph.cron, `${(minute + order) % 60} 4 * * *`, label);
      assert.equal(graph.namespace, String(7300 + order * 10 + n), label);
      assert.equal(graph.ALLOWED_ORIGINS, `https://${slug}.islam.museum,https://uat-${slug}.islam.museum,localhost`, label);
      // Only the site Worker calls it: no route, no service of its own. Its bucket and its folder are those of the museum, for the files of the open API (S71).
      assert.deepEqual([graph.route, graph.bucket, graph.service], [null, environmentName === 'uat' ? BUCKETS.uat : BUCKETS.production, null], label);
      assert.equal(graph.PREFIX, `${slug}/`, label);
      assert.doesNotMatch(graph.lines, /^\s*(routes?|pattern)\s*=|custom_domain/m);

      for (const [worker, facts] of [['graph', graph]]) {
        // The file may lie anywhere: `main` is the whole path of the Worker in this engine.
        assert.ok(isAbsolute(facts.main) && facts.main.endsWith(`/workers/${worker}/src/index.js`) && existsSync(facts.main), facts.main);
        assert.match(facts.date, /^\d{4}-\d{2}-\d{2}$/);
        // One public address: no workers.dev address and no preview addresses.
        assert.deepEqual([facts.workersDev, facts.previewUrls], ['false', 'false'], label);
        // No key, no account and no connection is ever in a file.
        assert.doesNotMatch(facts.lines, /INDEXNOW_KEY|NEO4J_|INSTANCE|account_id|api_token|[0-9a-f]{32}/i, label);
        assert.doesNotMatch(texts[worker], /\{\{|\}\}/, label);
        // The file says which workflow deploys it.
        assert.ok(texts[worker].includes(environmentName === 'uat' ? 'deploy-uat.yml' : 'deploy.yml'), label);
      }
    }
  }
});

test('no value repeats in the family, and none belongs to a museum with an engine of its own', () => {
  const seen = new Map();
  const claim = (kind, value, who) => {
    const key = `${kind} ${value}`;
    assert.ok(value, `${who} has no ${kind}`);
    assert.ok(!seen.has(key), `${key} is of ${seen.get(key)} and of ${who}`);
    seen.set(key, who);
  };
  for (const slug of EIGHT) {
    const both = ['production', 'uat'].map((name) => [name, ({ graph: graphOf(slug, name) })]);
    for (const [name, texts] of both) {
      const who = `${slug} ${name}`;
      const graph = factsOf(texts.graph);
      claim('Worker', graph.name, who);
      claim('namespace', graph.namespace, who);
      claim('cron', graph.cron, who);
      assert.ok(!TAKEN.namespaces.includes(graph.namespace), who);
      assert.ok(!TAKEN.crons.includes(graph.cron), who);
      // No file names another museum anywhere, comments included.
      for (const text of Object.values(texts)) {
        for (const other of [...EIGHT.filter((s) => s !== slug), SLUG, ...CLOSED_PREFIXES.map((p) => p.slice(0, -1))]) assert.doesNotMatch(text, new RegExp(`\\b${other}\\b`, 'i'), `${who} names ${other}`);
      }
    }
    claim('stamp', factsOf(both[0][1].graph).MUSEUM, slug);
  }
  assert.equal(seen.size, 4 * (2 * 3 + 1));
});

test('a configuration of the site Worker for one museum alone is refused: it would take the other three offline', () => {
  for (const slug of EIGHT) for (const environmentName of ['production', 'uat']) assert.throws(() => wranglerConfig({ slug, environmentName, worker: 'site' }), /answered by the common Worker/);
  // The test museum keeps the Worker of one museum, under a name that is not the real one.
  const site = factsOf(wranglerConfig({ slug: SLUG, environmentName: 'production', worker: 'site' }));
  assert.deepEqual([site.name, site.PREFIX, site.HOST], ['testland-museum', 'testland/', 'testland.islam.museum']);
});

test('egypt and morocco are refused, and so is every other name', () => {
  for (const slug of ['egypt', 'morocco', 'atlantis', '', 'Christianity', '../egypt', 'constructor']) {
    for (const worker of ['site', 'graph']) assert.throws(() => wranglerConfig({ slug, environmentName: 'uat', worker }), Error, `${slug} ${worker}`);
  }
  assert.throws(() => wranglerConfig({ slug: 'christianity', environmentName: 'staging', worker: 'site' }), /--environment is production or uat/);
  assert.throws(() => wranglerConfig({ slug: 'christianity', environmentName: 'uat', worker: 'other' }), /--worker is site or graph/);
});

test('the command: inside a museum, and never with a part of the address of a database', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'museum-wrangler-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const out = join(dir, 'graph.toml');
  const run = (...more) => main(['--environment', 'uat', '--worker', 'graph', '--out', out, ...more], { log: () => {} });
  run();
  assert.equal(factsOf(await readFile(out, 'utf8')).MUSEUM, `${SLUG}-museum`);
  assert.throws(() => run('--country', 'christianity'), /they must agree/);
  assert.throws(() => run('--graph-instance', 'x'), Error);
  assert.throws(() => main(['--environment', 'uat', '--worker', 'graph']), /--out is needed/);
  // Decision E14: a museum.json that names an instance is refused, and the message does not repeat it.
  for (const graph of [{ instance: 'abcd1234' }, { instance: '' }]) {
    assert.throws(() => assertNoInstance({ graph }), (error) => /decision E14/.test(error.message) && !error.message.includes('abcd1234'));
  }
  for (const config of [{}, { graph: {} }, null]) assert.doesNotThrow(() => assertNoInstance(config));
});

test('the command writes the file for a museum named with --country, from the engine', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'museum-wrangler-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const tool = fileURLToPath(new URL('../../tools/deploy/wrangler-config.mjs', import.meta.url));
  const { MUSEUM_ROOT, ...env } = process.env;
  assert.equal(MUSEUM_ROOT, MUSEUM);
  const run = (...argv) => execFileSync(process.execPath, [tool, ...argv], { cwd: dir, env, encoding: 'utf8', stdio: 'pipe' });
  assert.match(run('--country', 'hinduism', '--environment', 'production', '--worker', 'graph', '--out', 'graph.toml'), /the graph Worker of hinduism, production/);
  assert.equal(readFileSync(join(dir, 'graph.toml'), 'utf8'), wranglerConfig({ slug: 'hinduism', environmentName: 'production', worker: 'graph' }));
  assert.match(run('--environment', 'production', '--worker', 'common', '--out', 'common.toml'), /the common Worker of the four museums, production/);
  assert.equal(readFileSync(join(dir, 'common.toml'), 'utf8'), commonConfig({ environmentName: 'production' }));
  assert.throws(() => run('--country', 'morocco', '--environment', 'production', '--worker', 'graph', '--out', 'no.toml'), /serves no museum/);
  assert.equal(existsSync(join(dir, 'no.toml')), false);
});
