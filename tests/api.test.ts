// The open API of the test museum: made by a build, held against its own description, and the check `api` finds each fault that is put into it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { after, test } from 'node:test';
import { build } from '../site/build.ts';
import { withFootLinks, footLinks } from '../site/lib/foot-links.ts';
import { apiFiles, apiIds, publicLine } from '../site/lib/api.ts';
import { IM_TEXT_LICENCE, licenceName, termsOf } from '../site/lib/licence.ts';
import { load as loadStore } from '../site/lib/store.ts';
import { fromPack, PACKS, packOf } from '../workers/site/src/route.js';
import { closedFaults } from '../tools/check/records.ts';
import { apiFaults, apiTraces, packedRecords, type Built } from '../tools/check/api.ts';
import { ENGINE, MUSEUMS } from '../tools/lib/config.mjs';
import { openapiFaults, schemaFaults } from '../tools/check/json-schema.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';

const tmp = mkdtempSync(join(tmpdir(), 'open-api-'));
after(() => rmSync(tmp, { recursive: true, force: true }));
const say = console.log;
console.log = () => {};
await build({ out: join(tmp, 'one') });
await build({ out: join(tmp, 'two') });
console.log = say;
const files = (dir: string) => readdirSync(join(tmp, dir), { recursive: true }).map(String).filter((f) => statSync(join(tmp, dir, f)).isFile()).sort();
const text = new Map(files('one').filter((f) => /\.(json|ndjson|txt|html)$|api-catalog$/.test(f)).map((f) => [f, readFileSync(join(tmp, 'one', f), 'utf8')]));
const unpack = (f: string) => gunzipSync(readFileSync(join(tmp, 'one', 'data', f))).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const packs = files('one').filter((f) => /^data\/.*\.jsonl\.gz$/.test(f)).map((f) => f.slice(5));
const redirects = JSON.parse(text.get('_meta/redirects.json')!).map as Record<string, string>;
const built = (change: Record<string, string | undefined> = {}, more: Partial<Built> = {}): Built => {
  const now = new Map(text);
  for (const [f, body] of Object.entries(change)) if (body === undefined) now.delete(f); else now.set(f, body);
  return {
    read: (f) => now.get(f), files: [...now.keys()], lines: new Map(packs.filter((f) => f !== 'texts.jsonl.gz').flatMap(unpack).map((r) => [r.id, r as Rec])),
    stories: unpack('texts.jsonl.gz').map((w) => w.id).filter((id: string) => id.startsWith('story/')), waiting: [], leads: (p) => now.has(`${p.slice(1)}index.html`) || p in redirects,
    origin: 'https://testland.islam.museum', ...more,
  };
};
const json = (f: string) => JSON.parse(text.get(f)!);

test('the built API is what its description says, and a second build writes the same bytes', () => {
  assert.deepEqual(apiFaults(built()), []);
  const names = files('one').filter((f) => f.startsWith('api/') || f.startsWith('openapi/') || f.startsWith('.well-known/'));
  assert.ok(names.length > 60);
  for (const f of names) assert.ok(readFileSync(join(tmp, 'one', f)).equals(readFileSync(join(tmp, 'two', f))), f);
});

test('a record says its page, its sources, its connections in both directions, its text and its terms', () => {
  const r = json('api/v1/object/test-cup.json');
  assert.deepEqual([r.id, r.class, r.slug, r.label.en, r.url, r.stub], ['object/test-cup', 'object', 'test-cup', 'Test Cup', 'https://testland.islam.museum/object/test-cup/', false]);
  assert.ok(r.sources.length > 0 && r.sources.every((s: { id: string }) => s.id.startsWith('source/')));
  const media = json('api/v1/media/test-cup.json');
  assert.ok(media.connections.some((c: { to: string; inverse: boolean }) => c.to === 'object/test-cup' && !c.inverse));
  assert.ok(r.connections.some((c: { to: string; inverse: boolean; type: string }) => c.to === 'media/test-cup' && c.inverse && c.type === 'depicts'));
  assert.deepEqual([media.pictures[0].credit, media.pictures[0].files.length > 0, media.url], ['Test Maker, Test Holder One', true, r.url]);
  assert.match(media.pictures[0].licence, /^CC BY/);
  const texts = unpack('texts.jsonl.gz');
  for (const w of texts) assert.equal(json(`api/v1/${w.id}.json`).prose.en.text, w.text);
  // The terms are not the same everywhere.
  assert.ok(new Set([...built().lines.keys()].map((id) => json(`api/v1/${id}.json`).license.terms)).size > 1);
});

test('nothing withheld comes out: no hidden picture, no file of a veiled one, no word of the harvest', () => {
  const all = [...text].filter(([f]) => f.startsWith('api/')).map(([, body]) => body).join('\n');
  // test-5 is never shown, test-6 waits for its review mark, test-4 stands behind a notice.
  for (const id of ['test-5', 'test-6']) assert.equal(new RegExp(`media/${id}\\b|test/${id.slice(5)}\\b`).test(all), false, id);
  const veiled = json('api/v1/media/test-4.json');
  assert.deepEqual([veiled.pictures[0].files, typeof veiled.pictures[0].notice], [[], 'string']);
  assert.doesNotMatch(all, /pictures\/cup\.png|890d0b2aa9c8|selected-first|"prov"|test\/4\b/);
  assert.deepEqual(publicLine({ id: 'media/a', kind: 'x', label: 'A', src: [], prov: { by: 'ingest/x', v: 1 }, x: { sha256: 'a', original: 'b', set: 'c', reviewed: {}, alt: 'words' } }), { id: 'media/a', kind: 'x', label: 'A', src: [], x: { alt: 'words' } });
  assert.deepEqual(publicLine({ id: 'media/a', kind: 'x', label: 'A', src: [], prov: { by: 'ingest/x', v: 1 }, x: { set: 'c' } }), { id: 'media/a', kind: 'x', label: 'A', src: [] });
});

test('a year keeps its precision in the record, in the list and in the graph; a card is named when it has been read', () => {
  const made = (lines: ReadonlyMap<string, Rec>, cards?: ReadonlySet<string>) => apiFiles({ store: loadStore(), lines, origin: 'https://testland.islam.museum', leads: built().leads, cards });
  const change = new Map<string, Rec>([...built().lines] as [string, Rec][]);
  const person = [...change.keys()].find((id) => id.startsWith('person/'))!;
  change.set('object/test-cup', { ...change.get('object/test-cup')!, start: { y: 232, p: 'circa' }, end: { y: 300, p: 'century' }, x: { conjectured: true, tensions: ['read', 'waits', 7] } } as unknown as Rec);
  change.set(person, { ...change.get(person)!, start: { y: 700, p: 'decade' }, end: { y: 760 } } as Rec);
  const out = made(change, new Set(['read']));
  const get = (f: string) => JSON.parse(String(out.get(f)));
  const doc = json('openapi/v1.json');
  for (const [id, want] of [['object/test-cup', { start: 232, end: 300, start_precision: 'circa', end_precision: 'century' }], [person, { born: 700, died: 760, start_precision: 'decade' }]] as const) {
    const nodes = String(out.get('api/v1/graph/nodes.ndjson')).trim().split('\n').map((l) => JSON.parse(l));
    const places = [get(`api/v1/${id}.json`), get(`api/v1/${id.split('/')[0]}/index.json`).items.find((r: Rec) => r.id === id), nodes.find((r) => r.id === id)];
    for (const [i, r] of places.entries()) {
      assert.deepEqual(Object.fromEntries(['start', 'end', 'born', 'died', 'start_precision', 'end_precision'].filter((k) => r[k] !== undefined).map((k) => [k, r[k]])), want, `${id} ${i}`);
      assert.deepEqual(schemaFaults({ $ref: `#/components/schemas/${i ? 'Row' : 'Record'}` }, r, doc), []);
    }
  }
  assert.deepEqual(get('api/v1/object/test-cup.json').data.x, { conjectured: true, tensions: ['read'] });
  assert.deepEqual(JSON.parse(String(made(change).get('api/v1/object/test-cup.json'))).data.x, { conjectured: true });
});

test('the text of a source that asks for credit stands in the file of the record with its licence, and in no list; a text of islam.museum says its own', () => {
  const store = loadStore();
  const id = 'object/test-cup';
  const source = [...store.byId.values()].find((s) => s.id.startsWith('source/') && s.lic && store.schema.licences[s.lic]?.attribution)!;
  const lines = new Map<string, Rec>([...built().lines] as [string, Rec][]);
  const made = (change: object) => {
    const line = { ...lines.get(id)!, ...change } as unknown as Rec;
    Object.assign(store.byId.get(id)!, { own: undefined, x: undefined, ...change });
    const out = apiFiles({ store, lines: new Map([...lines, [id, line]]), origin: 'https://testland.islam.museum', leads: built().leads });
    const get = (f: string) => JSON.parse(String(out.get(f)));
    return { record: get(`api/v1/${id}.json`), row: get('api/v1/object/index.json').items.find((r: Rec) => r.id === id), node: String(out.get('api/v1/graph/nodes.ndjson')).split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((r) => r.id === id) };
  };
  const credited = made({ desc: 'Words of the holder.', src: [{ id: source.id }], x: { ds: [0] } });
  assert.deepEqual([credited.record.summary, credited.row.summary, credited.node.summary], [{ en: 'Words of the holder.' }, {}, {}]);
  assert.equal(credited.record.license.description, licenceName(store, source));
  assert.ok(credited.record.license.credit.some((c: { source: string }) => c.source === source.id));
  const im = made({ desc: 'Words of islam.museum.', own: 'im', prov: { by: 'ingest/im', v: 1 } });
  assert.deepEqual([im.record.license.description, im.record.summary, im.row.summary], [IM_TEXT_LICENCE, { en: 'Words of islam.museum.' }, {}]);
  assert.deepEqual([im.record.license.terms, im.row.terms, im.node.terms], ['by-sa', 'by-sa', 'by-sa']);
  assert.match(im.record.license.data, /CC BY-SA 4\.0/);
  const credit = im.record.license.credit.find((c: { name: string }) => c.name === 'islam.museum');
  assert.deepEqual([credit.source, credit.licence, new URL(credit.url).host], ['source/islam-museum', IM_TEXT_LICENCE, 'islam.museum']);
  assert.deepEqual(schemaFaults({ $ref: '#/components/schemas/Record' }, im.record, json('openapi/v1.json')), []);
  // A tool copied the words and did not say so with x.ds: they still do not go out without the credit.
  const copied = made({ desc: 'Words that a tool copied.', src: [{ id: source.id }], prov: { by: 'ingest/x', v: 1 } });
  assert.deepEqual([copied.record.summary, copied.row.summary, copied.record.license.terms === 'cc0'], [{ en: 'Words that a tool copied.' }, {}, false]);
});

test('a source whose licence is not known, or closed, never gives free data: the build stops, and the check says the same', () => {
  const id = 'object/test-cup';
  const tool = { by: 'ingest/x', v: 1 };
  const writer = { by: 'x', v: 1, model: 'a model' };
  const of = (lic: string | undefined, kind: string, change: object) => {
    const store = loadStore();
    const source = [...store.byId.values()].find((s) => s.id.startsWith('source/'))!;
    Object.assign(source, { kind, lic, x: undefined });
    const r = Object.assign(store.byId.get(id)!, { own: undefined, x: undefined, facts: [], rel: [], desc: undefined, src: [{ id: source.id }], ...change });
    let terms: string;
    try { terms = termsOf(store, r); } catch (e) { terms = (e as Error).message; }
    return { terms, check: closedFaults(r as unknown as Rec, store.byId as unknown as Map<string, Rec>) };
  };
  const closed: [string | undefined, string, object][] = [
    ...[undefined, 'unknown', 'withdrawn', 'no-such-class'].flatMap((l): [string | undefined, string, object][] => [[l, 'dataset', { prov: tool }], [l, 'dataset', { prov: writer }], [l, 'book', { prov: writer, desc: 'Copied.', x: { ds: [0] } }], [l, 'book', { prov: tool, desc: 'Copied.' }]]),
    ...['read-only', 'nc', 'link-only'].flatMap((l): [string, string, object][] => [[l, 'dataset', { prov: tool }], [l, 'book', { prov: writer, desc: 'Copied.', x: { ds: 0 } }], [l, 'book', { prov: tool, desc: 'Copied.' }]]),
  ];
  for (const [lic, kind, change] of closed) {
    const { terms, check } = of(lic, kind, change);
    const label = `${lic} ${kind} ${JSON.stringify(change)}`;
    assert.match(terms, /and that is closed/, label);
    assert.deepEqual(check, [terms], label);
  }
  // Facts in the museum's own words, from a page that may be read; and what is free.
  for (const [lic, kind, change] of [['read-only', 'museum-collection', { prov: writer, desc: 'Own words.' }], ['unknown', 'book', { prov: writer, desc: 'Own words.' }], ['cc0', 'dataset', { prov: tool, desc: 'Free words.' }], ['pd', 'book', { prov: tool, desc: 'Free words.' }]] as const) assert.deepEqual(of(lic, kind, change), { terms: 'cc0', check: [] }, `${lic} ${kind}`);
  assert.equal(of('cc-by', 'book', { prov: tool, desc: 'Copied.' }).terms, 'by');
  assert.equal(of('odbl', 'dataset', { prov: tool }).terms, 'odbl');
});

test('a note of a date, a doubt of the point and a doubt of the area go out with them, in the record, the list and the graph', () => {
  const lines = new Map<string, Rec>([...built().lines] as [string, Rec][]);
  const id = 'object/test-cup';
  const area = [...lines.keys()].find((x) => x.startsWith('area/'))!;
  const make = (change: object) => {
    const out = apiFiles({ store: loadStore(), lines: new Map([...lines, [id, { ...lines.get(id)!, ...change } as unknown as Rec]]), origin: 'https://testland.islam.museum', leads: built().leads });
    const get = (f: string) => JSON.parse(String(out.get(f)));
    return [get(`api/v1/${id}.json`), get('api/v1/object/index.json').items.find((r: Rec) => r.id === id), String(out.get('api/v1/graph/nodes.ndjson')).split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((r) => r.id === id)];
  };
  const doc = json('openapi/v1.json');
  const made = make({ start: { y: 1800, note: 'before' }, end: { y: 1900, p: 'circa', note: 'at the latest' }, geo: [30, 31], geop: 'centroid', rel: [['in_area', area, { cert: 'possible', note: 'disputed' }]] });
  for (const [i, r] of made.entries()) {
    assert.deepEqual([r.start, r.start_note, r.start_precision, r.end, r.end_note, r.end_precision], [1800, 'before', undefined, 1900, 'at the latest', 'circa'], String(i));
    assert.deepEqual([r.coordinates, r.coordinates_precision], [[30, 31], 'centroid']);
    assert.deepEqual([r.regions, r.doubts], [[area], [{ type: 'in_area', to: area, qualifiers: { cert: 'possible', note: 'disputed' } }]]);
    assert.deepEqual(schemaFaults({ $ref: `#/components/schemas/${i ? 'Row' : 'Record'}` }, r, doc), []);
  }
  assert.equal(make({ geo: [30, 31], geop: 'exact', flags: ['doubtful-position'] })[1].coordinates_precision, 'doubtful');
  assert.equal(make({ geo: [30, 31], geop: 'exact', flags: ['rough-position'] })[1].coordinates_precision, 'approx');
  assert.equal(make({ rel: [['in_area', area]] })[1].doubts, undefined);
  // The row of a picture: the terms of its data are not the licence of the picture.
  const picture = json('api/v1/media/index.json').items.find((r: Rec) => r.id === 'media/test-cup');
  assert.deepEqual([picture.picture.licence, picture.picture.credit], [json('api/v1/media/test-cup.json').pictures[0].licence, 'Test Maker, Test Holder One']);
});

test('the page says what differs, what a missing record means and where a doubt stands; its lists have marks', () => {
  const page = text.get('about/api/index.html')!;
  assert.match(page, /follow those of/);
  assert.match(page, /Some things differ from museum to museum/);
  assert.doesNotMatch(page, /can read this one/);
  assert.match(page, /missing is not recorded yet/);
  assert.match(page, /<code>start_precision<\/code>/);
  assert.match(page, /<div class="api-part"><ul/);
  assert.match(readFileSync(join(tmp, 'one', 'assets/site.css'), 'utf8'), /\.api-part ul\{list-style:disc/);
});

test('a museum of many records keeps them in packs, with the same words in them', () => {
  const store = loadStore();
  const lines = built().lines as ReadonlyMap<string, Rec>;
  const input = { store, lines, origin: 'https://testland.islam.museum', leads: built().leads };
  const single = apiFiles(input);
  const packed = apiFiles({ ...input, packFrom: 10 });
  const links = packedRecords([...packed.keys()], (path) => packed.get(path) as string);
  assert.ok(links.size > 0);
  assert.equal(links.has('api/v1/place/missing.json'), false);
  const wrong = 'api/v1/packs/000.txt';
  const id = packOf('place/test') === wrong ? 'place/other' : 'place/test';
  assert.equal(packedRecords([wrong], () => `\n${id}\t{}\n`).size, 0);
  const packs = [...packed.keys()].filter((f) => f.startsWith('api/v1/packs/'));
  assert.equal(packs.length, PACKS);
  const ids = apiIds(store);
  for (const id of ids) {
    assert.equal(packed.has(`api/v1/${id}.json`), false);
    assert.equal(`${fromPack(packed.get(packOf(id)) as string, id)}\n`, single.get(`api/v1/${id}.json`), id);
  }
  // The lists are the same in both forms.
  assert.deepEqual([...packed.keys()].filter((f) => !f.includes('/packs/')), [...single.keys()].filter((f) => !ids.includes(f.slice('api/v1/'.length, -'.json'.length))));
});

test('the check finds each fault', () => {
  const path = 'api/v1/object/test-cup.json';
  const cup = json(path);
  const says = (change: Record<string, string | undefined>, want: RegExp, more: Partial<Built> = {}) => {
    const found = apiFaults(built(change, more)).map((p) => `${p.file}: ${p.message}`).join('\n');
    assert.match(found, want);
  };
  const edit = (x: object) => ({ [path]: JSON.stringify({ ...cup, ...x }) });
  says({ [path]: undefined }, /test-cup\.json: the open API has no such file/);
  says({ 'api/v1/object/ghost.json': JSON.stringify(cup) }, /ghost\.json: a record that is not in the open data/);
  says(edit({ data: { ...cup.data, label: 'Another' } }), /not the one of the open data/);
  says(edit({ extra: 1 }), /has "extra", which the description does not name/);
  says(edit({ license: undefined }), /has no "license"/);
  says(edit({ data: { ...cup.data, prov: { by: 'x' } } }), /belongs to the harvest/);
  says(edit({ summary: { en: 'see /Volumes/disk/x' } }), /belongs to the harvest or to this machine/);
  says(edit({ url: 'https://testland.islam.museum/object/none/' }), /which the build did not make/);
  says(edit({ connections: [{ ...cup.connections[0], to: 'person/ghost' }] }), /leads to person\/ghost/);
  says({}, /names object\/test-cup, which waits for its second reader/, { waiting: ['object/test-cup'] });
  says({ 'api/v1/object/index.json': JSON.stringify({ ...json('api/v1/object/index.json'), items: [] }) }, /records, and the open data has/);
  says({ 'about/api/index.html': undefined }, /has no page about the open API/);
  says({ 'robots.txt': 'User-agent: *\n' }, /robots\.txt: it does not name/);
  says({ 'index.html': text.get('index.html')!.replaceAll('/about/api/', '/about/') }, /the footer does not lead/);
  says({ '.well-known/api-catalog': '{"linkset":[]}' }, /the catalogue does not lead/);
  const veiled = json('api/v1/media/test-4.json');
  says({ 'api/v1/media/test-4.json': JSON.stringify({ ...veiled, pictures: [{ ...veiled.pictures[0], files: ['https://testland.islam.museum/media/x.avif'] }] }) }, /stands behind a notice/);
});

test('the head of a record names its file; another page names the API alone; robots.txt stays valid', () => {
  const alternate = (f: string) => /<link rel="alternate" type="application\/json" href="([^"]+)">/.exec(text.get(f)!)?.[1];
  assert.equal(alternate('object/test-cup/index.html'), '/api/v1/object/test-cup.json');
  // A record that has its page at an address of the museum's own.
  assert.equal(alternate('shire/test-north/index.html'), '/api/v1/area/test-north.json');
  for (const f of ['index.html', 'about/index.html', '404.html']) assert.equal(alternate(f), undefined, f);
  for (const line of text.get('robots.txt')!.split('\n')) assert.match(line, /^$|^#|^[A-Za-z-]+: \S/);
  assert.match(text.get('llms.txt')!, /\/v1\/graph\/mcp/);
});

test('the links at the foot: after the open data, or at the end of the list of the pages about the museum; once; and a footer without a list stops the build', () => {
  const page = (foot: string) => `<main></main><footer class="site-foot">${foot}</footer>`;
  const data = '<li><a href="/about/data/">Data</a></li>';
  const last = '<li><a href="/x/">X</a></li>';
  assert.equal(withFootLinks('a', page(`<ul>${data}${last}</ul>`)), page(`<ul>${data}${footLinks()}${last}</ul>`));
  const about = '<ul><li><a href="/about/">About</a></li><li><a href="/x/">X</a></li>';
  assert.equal(withFootLinks('a', page(`${about}</ul><ul>${last}</ul>`)), page(`${about}${footLinks()}</ul><ul>${last}</ul>`));
  const own = page('<p><a href="/about/api/">API</a></p>');
  assert.equal(withFootLinks('a', own), own);
  assert.throws(() => withFootLinks('a/index.html', page('<p><a href="/about/">About</a></p>')), /a\/index\.html: the footer has no list/);
  for (const [f, html] of text) if (f.endsWith('.html')) assert.equal(html.split('href="/about/api/#mcp"').length, f === 'about/api/index.html' ? 2 : 2, f);
});

test('the reader of the schemas refuses what it does not know, and a document with a hole', () => {
  assert.throws(() => schemaFaults({ oneOf: [] }, 1, {}), /does not know/);
  assert.deepEqual(schemaFaults({ type: 'integer' }, 1.5, {}), ['$: must be integer, not number']);
  const doc = json('openapi/v1.json');
  assert.deepEqual(openapiFaults(doc), []);
  assert.match(openapiFaults({ ...doc, paths: { '/x/{y}': { get: { operationId: 'a', responses: { 200: { description: 'x', content: { a: { schema: { $ref: '#/components/schemas/None' } } } } } } } } }).join('\n'), /parameters of the path[\s\S]*leads nowhere/);
});

test('a museum without the API (docs/decisions.md, S71) builds no file of it and speaks of it on no page, and the check finds what does', () => {
  // The records of the test museum under the name of one of ours, which has no API yet.
  const dir = join(tmp, 'without'), root = join(dir, 'museum');
  cpSync(join(ENGINE, 'fixture'), root, { recursive: true, filter: (f) => !f.startsWith(join(ENGINE, 'fixture', 'dist')) });
  symlinkSync(join(ENGINE, 'site'), join(dir, 'site'));
  const { slug, name, wikidata } = MUSEUMS.judaism!;
  const settings = join(root, 'museum.json');
  writeFileSync(settings, JSON.stringify({ ...JSON.parse(readFileSync(settings, 'utf8')), country: { slug, name, wikidata } }));
  const run = spawnSync(process.execPath, [join(ENGINE, 'bin', 'museum.ts'), 'build'], { cwd: root, env: { ...process.env, MUSEUM_ROOT: root, MUSEUM_EDITION_DAY: '2026-12-26' }, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const dist = join(root, 'dist');
  const names = readdirSync(dist, { recursive: true }).map(String).filter((f) => statSync(join(dist, f)).isFile());
  assert.ok(names.includes('index.html') && names.includes('robots.txt') && names.includes('llms.txt'));
  const b = { files: names, read: (f: string) => readFileSync(join(dist, f), 'utf8') };
  assert.deepEqual(apiTraces(b), []);
  const redirects = Object.keys(JSON.parse(b.read('_meta/redirects.json')).map);
  assert.deepEqual(redirects.filter((from) => /api|developers/.test(from)), []);
  for (const [f, body] of [['about/index.html', '<a href="/about/api/">'], ['robots.txt', '# MCP server: https://x/v1/graph/mcp'], ['api/v1/index.json', '{}'], ['.well-known/api-catalog', '{}']] as const) {
    assert.equal(apiTraces({ files: [f], read: () => body }).length, 1, f);
  }
});
