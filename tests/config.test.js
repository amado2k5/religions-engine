// The hosting of every museum, compared for all of them at once (Egypt's handover, sections 2 and 7): the bucket
// folder, the Worker names, the hosts, the name of the IndexNow secret, the rate-limit namespace and the heartbeat.
// A wrong value here would let one museum overwrite another, so nothing in this table may repeat.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { BUCKETS, CLOSED_PREFIXES, ENGINE, FLOORS, MUSEUMS, checkConfig, family, hosting, ownsKey } from '../tools/lib/config.mjs';

const CLOSED = ['egypt/', 'morocco/', 'turkey/', 'iraq/', 'syria/', 'indonesia/', 'pakistan/', 'yemen/', 'sudan/', 'algeria/'].sort();
const REGISTRY = JSON.parse(readFileSync(join(ENGINE, 'registry', 'countries.json'), 'utf8'));
const EIGHT = ['christianity', 'judaism', 'hinduism', 'buddhism'];
// What the two sisters with engines of their own hold in the shared account (their Wrangler files, 26 December 2026).
const SISTERS = {
  prefixes: ['egypt/', 'morocco/'],
  workers: ['egypt-museum', 'egypt-museum-uat', 'egypt-museum-graph', 'egypt-museum-graph-uat', 'morocco-museum', 'morocco-museum-uat', 'morocco-museum-graph', 'morocco-museum-graph-uat'],
  hosts: ['egypt.islam.museum', 'uat-egypt.islam.museum', 'morocco.islam.museum', 'uat-morocco.islam.museum', 'islam.museum', 'uat.islam.museum'],
  namespaces: ['7311', '7312', '7321', '7322'],
};

test('the registry names exactly the four museums, each once', () => {
  assert.deepEqual(REGISTRY.museums.map((m) => m.slug), EIGHT);
  assert.equal(new Set(REGISTRY.museums.map((m) => m.wikidata)).size, 4);
  assert.equal(new Set([...REGISTRY.museums, ...REGISTRY.sisters].map((m) => m.order)).size, 4);
});

test('every value of the hosting follows from the slug', () => {
  for (const slug of EIGHT) {
    const h = hosting(slug);
    assert.equal(h.prefix, `${slug}/`);
    assert.equal(h.repository, `amado2k5/${slug}-museum`);
    assert.equal(h.indexnowSecret, `${slug.toUpperCase()}_INDEXNOW_KEY`);
    const { production: p, uat: u } = h.environments;
    assert.equal(p.bucket, 'religion-museums');
    assert.equal(u.bucket, 'religion-museums-test');
    assert.equal(p.host, `${slug}.islam.museum`);
    assert.equal(u.host, `uat-${slug}.islam.museum`);
    assert.equal(p.origin, `https://${slug}.islam.museum`);
    assert.deepEqual([p.worker, u.worker, p.graphWorker, u.graphWorker], ['religion-museums', 'religion-museums-test', `${slug}-museum-graph`, `${slug}-museum-graph-uat`]);
    assert.equal(p.prefix, h.prefix);
    assert.equal(u.prefix, h.prefix);
    assert.equal(p.robots, 'allow', 'the founder let all robots and AI agents in on 27 December 2026');
    assert.equal(h.stamp, `${slug}-museum`);
    assert.equal(u.robots, 'noindex');
    assert.match(p.rateLimitNamespace, /^75[1-4][12]$/);
    assert.match(p.heartbeatCron, /^\d{1,2} 4 \* \* \*$/);
    assert.ok(Number(p.heartbeatCron.split(' ')[0]) < 60 && Number(u.heartbeatCron.split(' ')[0]) < 60);
  }
});

test('no two museums share a folder, a host, a Worker or a rate-limit namespace, and none takes a sister\'s', () => {
  const seen = { prefixes: [...SISTERS.prefixes], workers: [...SISTERS.workers], hosts: [...SISTERS.hosts], namespaces: [...SISTERS.namespaces] };
  for (const slug of EIGHT) {
    const h = hosting(slug);
    seen.prefixes.push(h.prefix);
    for (const e of Object.values(h.environments)) {
      seen.workers.push(e.graphWorker);
      assert.ok(!SISTERS.workers.includes(e.worker));
      seen.hosts.push(e.host);
      seen.namespaces.push(e.rateLimitNamespace);
    }
  }
  for (const [kind, list] of Object.entries(seen)) assert.equal(new Set(list).size, list.length, `a ${kind} value repeats: ${list.join(' ')}`);
  // No folder is the beginning of another: "judaism/" must never match a key of "judaism-…/".
  for (const a of seen.prefixes) for (const b of seen.prefixes) if (a !== b) assert.ok(!b.startsWith(a), `${a} begins ${b}`);
});

test('the folders of the sisters with their own engines are closed', () => {
  assert.deepEqual([...CLOSED_PREFIXES].sort(), CLOSED);
  for (const slug of ['egypt', 'morocco', 'islam', 'site', '', 'Christianity', 'christianity/', '../christianity']) assert.throws(() => hosting(slug), /serves no museum|belongs to a sister/);
  assert.equal(MUSEUMS.egypt, undefined);
  assert.equal(MUSEUMS.morocco, undefined);
});

test('a museum owns only the keys of its own folder', () => {
  assert.ok(ownsKey('christianity/site/index.html', 'christianity'));
  assert.ok(ownsKey('christianity/_meta/manifest.json', 'christianity'));
  for (const key of ['egypt/site/index.html', 'morocco/site/index.html', 'judaism/site/index.html', 'site/index.html', 'christianity', 'christianity/', '/christianity/site/x', 'christianity/../egypt/site/x', 'christianity-uat/site/x', 'Christianity/site/x', '', undefined, null, 7]) {
    assert.equal(ownsKey(key, 'christianity'), false, `christianity must not own ${String(key)}`);
  }
  for (const a of EIGHT) for (const b of EIGHT) assert.equal(ownsKey(`${b}/site/index.html`, a), a === b);
});

test('the two buckets are our own two, and never those of islam.museum', () => {
  assert.deepEqual({ ...BUCKETS }, { production: 'religion-museums', uat: 'religion-museums-test' });
});

test('museum.json cannot name a museum into another museum\'s place', () => {
  const good = { country: { slug: 'judaism', name: 'Judaism', wikidata: 'Q9268' }, engine: { ref: 'v0.1.0' }, lang: 'en', title: 't', short_title: 's', tagline: 'g', themes: { dark: 'd', light: 'l' }, scripts: [{ id: 'arab', lang: 'ar' }], map: { frame: [38, 29, 49, 38] } };
  assert.equal(checkConfig(structuredClone(good)).country.slug, 'judaism');
  assert.throws(() => checkConfig({ ...good, country: { ...good.country, slug: 'egypt' } }), /serves no museum/);
  assert.throws(() => checkConfig({ ...good, country: { ...good.country, wikidata: 'Q43' } }), /registry says/);
  assert.throws(() => checkConfig({ ...good, lang: 'ar' }), /English/);
  assert.throws(() => checkConfig({ ...good, map: { frame: [49, 29, 38, 38] } }), /frame/);
  assert.throws(() => checkConfig({ ...good, engine: {} }), /engine/);
});

const HOME = { country: { slug: 'judaism', name: 'Judaism', wikidata: 'Q9268' }, engine: { ref: 'v0.1.0' }, lang: 'en', title: 't', short_title: 's', tagline: 'g', themes: { dark: 'd', light: 'l' }, scripts: [{ id: 'arab', lang: 'ar' }], map: { frame: [38, 29, 49, 38] } };
const withMap = (outside) => checkConfig({ ...HOME, map: { ...HOME.map, outside } });
const withLetters = (letters, id = 'latn') => checkConfig({ ...HOME, scripts: [...HOME.scripts, { id, lang: 'x-Latn', letters }] });
const withFloors = (floors) => checkConfig({ ...HOME, floors });

test('map.outside is a list of record ids, each once', () => {
  assert.deepEqual(withMap(['place/a-town', 'monument/b2']).map.outside, ['place/a-town', 'monument/b2']);
  assert.deepEqual(withMap([]).map.outside, []);
  for (const bad of ['place/a-town', { a: 1 }, null]) assert.throws(() => withMap(bad), /"map\.outside" must be a list/, JSON.stringify(bad));
  for (const bad of ['a-town', 'Place/a', 'place/', '/place/a/', 'place/a/b', 7, null]) assert.throws(() => withMap([bad]), /is no record id/, JSON.stringify(bad));
  assert.throws(() => withMap(['place/a', 'place/a']), /twice/);
});

test('letters belong to the script latn alone, and are Latin letters outside a to z', () => {
  assert.equal(withLetters('ɣḍṭʷʿ\u0323').scripts[1].letters, 'ɣḍṭʷʿ\u0323');
  assert.throws(() => withLetters('ɣ', 'grek'), /"latn" alone/);
  for (const bad of ['', 7, null, ['ɣ']]) assert.throws(() => withLetters(bad), /one or more letters/, JSON.stringify(bad));
  for (const bad of ['ɣ ', 'aɣ', 'γ', 'ɣ,ḍ', 'ɣ]', '1']) assert.throws(() => withLetters(bad), /Latin letters outside a–z/, bad);
  assert.throws(() => withLetters('ɣɣ'), /twice/);
});

test('floors have the names that a tool reads, and numbers that can be a floor', () => {
  assert.deepEqual(withFloors({ min_pages: 5, major_accounts: 0.5 }).floors, { min_pages: 5, major_accounts: 0.5 });
  for (const name of ['min_page', 'Stories', 'constructor']) assert.throws(() => withFloors({ [name]: 1 }), new RegExp(`"floors\\.${name}" is no floor.*min_pages`), name);
  for (const bad of [-1, 1.5, '5', null]) assert.throws(() => withFloors({ stories: bad }), /a whole number/, JSON.stringify(bad));
  for (const bad of [-0.1, 1.1, 20, '1']) assert.throws(() => withFloors({ cornerstone_accounts: bad }), /a share from 0 to 1/, JSON.stringify(bad));
  for (const bad of [[], 5, null]) assert.throws(() => withFloors(bad), /"floors" must be an object/, JSON.stringify(bad));
});

test('the list of floors names every number that a tool asks for, and no other', () => {
  const asked = new Set();
  const walk = (dir) => { for (const e of readdirSync(join(ENGINE, dir), { withFileTypes: true })) {
    if (e.isDirectory()) walk(join(dir, e.name));
    else if (/\.(ts|mjs|js)$/.test(e.name)) {
      const text = readFileSync(join(ENGINE, dir, e.name), 'utf8');
      for (const m of text.matchAll(/\b(?:floorNumber|floor)\('([a-z_]+)'|numberOf\([^\n]*?, '([a-z_]+)', museum\)|\['([a-z_]+)', '[12]', '[a-z]+ records'\]/g)) asked.add(m[1] ?? m[2] ?? m[3]);
      const ways = /export type Ways = \{([^}]+)\}/.exec(text);
      for (const m of ways?.[1].matchAll(/([a-z_]+): number/g) ?? []) asked.add(m[1]);
    }
  } };
  for (const dir of ['tools', 'site']) walk(dir);
  assert.deepEqual([...asked].sort(), Object.keys(FLOORS).sort());
});

test('a museum links only to sisters that are live', () => {
  const live = family('christianity').sisters.map((s) => s.slug);
  const expected = [...REGISTRY.sisters, ...REGISTRY.museums].filter((m) => m.live && m.slug !== 'christianity').sort((a, b) => a.order - b.order).map((m) => m.slug);
  assert.deepEqual(live, expected);
  assert.ok(!live.includes('christianity'));
});
