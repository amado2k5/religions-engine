// UAT is closed (docs/decisions.md, S56 and S70): `closed_environments` of registry/countries.json says so, and every tool that builds, uploads or deploys for our
// museums stops at it, before a key is read or a bucket is asked. The test museum keeps both environments, so that the tools stay tested.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { main as countries } from '../../tools/deploy/countries.mjs';
import { main as facts } from '../../tools/deploy/facts.mjs';
import { assertOpenEnvironment, targetOf } from '../../tools/deploy/lib/environments.mjs';
import { main as publishMedia } from '../../tools/deploy/publish-media.mjs';
import { main as publishTiles } from '../../tools/deploy/publish-tiles.mjs';
import { main as publish } from '../../tools/deploy/publish.mjs';
import { main as wrangler } from '../../tools/deploy/wrangler-config.mjs';
import { CLOSED_ENVIRONMENTS, ENGINE, MUSEUMS } from '../../tools/lib/config.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'closed-environment-'));
after(() => rmSync(tmp, { recursive: true, force: true }));
const says = /^The founder closed UAT on 27 December 2026\. Nothing was uploaded and nothing was deployed: choose production\. A later decision opens it again in one place, "closed_environments" in registry\/countries\.json of the engine$/;
const refused = (error) => says.test(error.message);
const quiet = { env: {}, log: () => {} };
const FOUR = Object.keys(MUSEUMS).filter((slug) => slug !== 'testland');

/** Runs `work` inside a folder with the settings of one of our museums. */
async function inMuseum(slug, work) {
  const { name, wikidata } = MUSEUMS[slug];
  writeFileSync(join(tmp, 'museum.json'), JSON.stringify({ ...JSON.parse(readFileSync(join(ENGINE, 'fixture', 'museum.json'), 'utf8')), country: { slug, name, wikidata } }));
  const before = [process.cwd(), process.env.MUSEUM_ROOT];
  process.chdir(tmp); process.env.MUSEUM_ROOT = tmp;
  try { await work(); } finally { process.chdir(before[0]); if (before[1] === undefined) delete process.env.MUSEUM_ROOT; else process.env.MUSEUM_ROOT = before[1]; }
}

test('UAT is closed for each of the four museums, and production is open', () => {
  assert.deepEqual(Object.keys(CLOSED_ENVIRONMENTS), ['uat']);
  assert.equal(FOUR.length, 4);
  for (const slug of FOUR) {
    assert.throws(() => assertOpenEnvironment('uat', slug), refused);
    assert.throws(() => targetOf('uat', { slug, config: null }), refused);
    assert.doesNotThrow(() => assertOpenEnvironment('production', slug));
  }
  assert.doesNotThrow(() => assertOpenEnvironment('uat', 'testland'));
});

test('every tool that leads to UAT stops with the founder\'s day, before a bucket is asked or a file is fetched', async () => {
  assert.throws(() => countries(['--countries', 'judaism,hinduism', '--environment', 'uat'], quiet), refused);
  assert.throws(() => countries(['--countries', 'judaism', '--environment', 'staging'], quiet), /unknown environment/);
  const never = { ...quiet, makeStore: () => assert.fail('a bucket was asked'), download: () => assert.fail('a file was fetched') };
  await inMuseum('judaism', async () => {
    assert.throws(() => facts(['--repository', 'amado2k5/judaism-museum', '--environment', 'uat'], quiet), refused);
    for (const tool of [publish, publishMedia, publishTiles]) await assert.rejects(async () => tool(['--environment', 'uat'], never), refused);
    for (const worker of ['common', 'graph']) assert.throws(() => wrangler(['--environment', 'uat', '--worker', worker, '--out', join(tmp, 'x.toml')], quiet), refused);
  });
});
