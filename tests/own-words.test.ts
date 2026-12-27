// Every word that a visitor reads is a string that the museum can say in its own way. Here a museum says every string of
// the engine with a sign and its number, and the words of its records are in Cyrillic letters. Any Latin word that is
// left on a page then comes from the code of the engine.
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const ENGINE = join(import.meta.dirname, '..');
const read = (file: string) => JSON.parse(readFileSync(join(ENGINE, file), 'utf8'));
const COUNTRY = read('fixture/museum.json').country.name as string;
const root = mkdtempSync(join(tmpdir(), 'own-words-'));
after(() => rmSync(root, { recursive: true, force: true }));
mkdirSync(join(root, 'site', 'strings'), { recursive: true });
cpSync(join(ENGINE, 'fixture', 'schema'), join(root, 'schema'), { recursive: true });
writeFileSync(join(root, 'museum.json'), JSON.stringify({ ...read('fixture/museum.json'), title: 'Музей', short_title: 'Музей', tagline: 'Музей.' }));

// The words of the museum: each string is "§<number>" with its places kept.
const english = read('site/strings/en.json') as Record<string, string>;
const mark = new Map<string, string>();
const say = (key: string, places = '') => { mark.set(key, `§${mark.size}§${places}`); };
for (const [key, text] of Object.entries(english)) say(key, [...new Set(text.match(/\{\d\}/g) ?? [])].map((p) => ` ${p}`).join(''));
for (const [cls, rows] of Object.entries(read('schema/kinds.json').kinds as Record<string, object>)) for (const kind of Object.keys(rows)) { say(`kind.${cls}.${kind}`); say(`kind.${cls}.${kind}.plural`); }
for (const id of Object.keys(read('schema/predicates.json').predicates)) { say(`relation.${id}`); say(`relation.${id}.in`); }
for (const id of Object.keys(read('schema/licences.json').classes)) say(`licence.${id}`);
for (const key of ['rec.fact.occupation', 'rec.fact.accession number', 'family.judaism']) say(key);
writeFileSync(join(root, 'site', 'strings', 'en.json'), JSON.stringify(Object.fromEntries(mark)));
writeFileSync(join(root, 'schema', 'classes.json'), JSON.stringify({ classes: Object.fromEntries(Object.keys(read('schema/classes.json').classes).map((c, i) => [c, { label: `§c${i}§`, plural: `§cc${i}§` }])) }));
process.env.MUSEUM_ROOT = root;

const { date, span, year, dayWords, commonEraYears } = await import('../site/lib/dates.ts');
const { dayName, officeWords, whenWords, yearsWords } = await import('../site/lib/calendar.ts');
const { holdingsLine, keepersLine } = await import('../site/lib/holdings.ts');
const { figure } = await import('../site/kit/parts.ts');
const { chapterYears, homeOf, listView } = await import('../site/kit/views.ts');
const { recordPage } = await import('../site/reference/record.ts');
const { rows } = await import('../site/reference/lists.ts');
const { classOrder, schemaWords } = await import('../site/lib/store.ts');
const { hintOf } = await import('../site/lib/search.ts');
const { plain, Notes } = await import('../site/lib/prose.ts');
type R = import('../site/lib/store.ts').R;
type Store = import('../site/lib/store.ts').Store;

/** What a visitor sees or hears of a piece of HTML: its text, and the attributes that a screen reader says. */
function said(html: string): string {
  const spoken = [...html.matchAll(/\s(?:aria-label|alt|title|data-alt)="([^"]*)"/g)].map((m) => m[1]);
  return [html.replace(/<[^>]*>/g, ' '), ...spoken].join(' ').replace(/&(?:#\w+|\w+);/g, ' ');
}
/** The Latin words that no string of the museum gave. The web address of a source and the name of the country (museum.json) are data. */
const left = (text: string): string[] => said(text).replace(/https?:\/\/\S+/g, ' ').replace(/§c{0,2}\d+§/g, ' ').replaceAll(COUNTRY, ' ').match(/[A-Za-z]+/g) ?? [];

const RECS: Partial<R>[] = [
  { id: 'source/one', kind: 'dataset', label: 'Источник', lic: 'cc-by' },
  { id: 'source/openstreetmap', kind: 'dataset', label: 'Карта', lic: 'odbl' },
  { id: 'holder/one', kind: 'museum', label: 'Хранитель' },
  { id: 'place/unit', kind: 'province', label: 'Область' },
  {
    id: 'place/town', kind: 'town', label: 'Город', geo: [-31.5, -7.25], geop: 'centroid', within: ['place/unit'], rel: [['located_in', 'place/unit']],
    start: { y: -400, p: 'century', note: 'or later' }, ext: { wikidata: '1', enwiki: '1', trwiki: '2', geonames: '3', pleiades: '4', viaf: '5', whs: '6', im: '7/7' },
  },
  { id: 'place/near', kind: 'village', label: 'Село', geo: [-31.5, -7.3], rel: [['located_in', 'place/unit']] },
  { id: 'topic/office', kind: 'office', label: 'Должность' },
  { id: 'media/one', kind: 'image', label: 'Картина', credit: 'Мастер', lic: 'pd', page: 'https://example.org/1', src: [{ id: 'source/one', url: 'https://example.org/1.jpg' }], file: { base: 'one', w: [400, 960], ow: 960, oh: 640, fmt: 'avif' } },
  { id: 'media/veiled', kind: 'image', label: 'Картина', credit: 'Мастер', lic: 'pd', flags: ['human-remains'], x: { reviewed: { by: 'Кто', at: '2026-12-24' } }, file: { base: 'two', w: [400], ow: 400, oh: 300, fmt: 'avif' } },
  { id: 'media/hidden', kind: 'image', label: 'Картина', flags: ['prophet-depiction'], page: 'https://example.org/2' },
  {
    id: 'person/one', kind: 'person', label: 'Человек', desc: 'Строка.', tie: 'Связь.', start: { y: 1193, m: 3, d: 4, p: 'day', cal: 'julian' }, end: { y: 1250, p: 'century' },
    names: [{ t: 'Имя', lang: 'ru', type: 'throne', s: 0 }, { t: 'اسم', lang: 'ar', type: 'variant', by: 'Кто' }, { t: 'Имя', lang: 'und', type: 'old' }],
    rel: [['born_in', 'place/town', { s: 0, cert: '1' }], ['held_office', 'topic/office', { from: 1210, to: 1220, circa: true, s: 0 }], ['held_office', 'topic/office', { fromd: { y: 1250, p: 'century' } }]],
    facts: [{ k: 'occupation', v: 'Писец', at: '1210/', s: 0 }, { k: 'occupation', v: 'Судья', at: '/1230' }, { k: 'occupation', v: 'Врач', at: '1210/1230' }, { k: 'website', v: 'https://1.2/' }, { k: 'note', v: 'Заметка.' }],
    src: [{ id: 'source/one', loc: 'v.2 p.64', url: 'https://example.org/b', at: '2026-12-24' }, { id: 'source/openstreetmap' }], flags: ['romanised', 'snapped'], x: { ds: 0 },
    img: ['media/one', 'media/veiled', 'media/hidden'],
  },
  {
    id: 'object/one', kind: 'manuscript', label: 'Рукопись', start: { y: -20, p: 'circa' }, end: { y: 40, p: 'year' },
    rel: [['held_by', 'holder/one'], ['found_at', 'place/town'], ['made_in', 'place/town']], facts: [{ k: 'accession number', v: '12.3' }],
    x: { text: [{ role: 'edition', lang: 'ru', t: 'Текст', by: 'Мастер', s: 0 }] },
  },
  { id: 'object/two', kind: 'manuscript', label: 'Рукопись', start: { y: 700, note: 'after' }, rel: [['held_by', 'place/town']] },
  { id: 'route/one', kind: 'road', label: 'Дорога', stops: [{ id: 'place/town', s: 0 }, { t: 'Мост' }], end: { y: 10, p: 'circa', note: 'or earlier' } },
];

function storeOf(): Store {
  const byId = new Map<string, R>();
  const byClass = new Map<string, R[]>();
  for (const x of RECS) {
    const cls = x.id!.slice(0, x.id!.indexOf('/'));
    const r = { src: [{ id: 'source/one' }], prov: { by: 'test', v: 1 }, ...x, cls, slug: x.id!.slice(cls.length + 1), url: `/${x.id}/`, sort: 'a', inb: [] } as R;
    byId.set(r.id, r);
    byClass.set(cls, [...(byClass.get(cls) ?? []), r]);
  }
  for (const r of byId.values()) for (const e of r.rel ?? []) byId.get(e[1])!.inb.push([e[0], r.id, e[2]]);
  return { byId, byClass, chapters: [], areas: [], admin: { levels: [{ kind: 'province', rank: 3 }] }, inChapter: new Map(), inArea: new Map(), inCrossing: new Map(), stories: new Map(), unread: new Map(), texts: [], library: new Map([['person/one', [{ s: 'source/one', v: '1', p: 3, n: 2 }]]]), schema: schemaWords() };
}

test('the page of a record holds no word of the engine', () => {
  const store = storeOf();
  const pages: string[] = [];
  const ctx = { store, page: (_url: string, html: string) => { pages.push(html); } } as unknown as Parameters<typeof recordPage>[0];
  for (const r of store.byId.values()) if (r.cls !== 'media') recordPage(ctx, r);
  assert.equal(pages.length, RECS.length - 3);
  for (const html of pages) assert.deepEqual(left(/<main[\s\S]*<\/main>/.exec(html)![0]), []);
  // The record of the person used what this test is about.
  const person = pages.find((p) => /<h1>(<span[^>]*>)?Человек/.test(p))!;
  for (const key of ['rec.website', 'src.number', 'src.see', 'veil.summary', 'notHere.prophet', 'rec.fact.occupation', 'date.month.3', 'date.calendar.julian', 'relation.born_in']) assert.ok(person.includes(mark.get(key)!.split(' ')[0]!), key);
});

test('a list, a picture, a hint of the search and the lines about the holdings hold no word of the engine', () => {
  const store = storeOf();
  const [page] = listView(store, { base: '/x/', items: [...store.byId.values()].filter((r) => r.cls !== 'media') });
  const html = rows(store, page!.rows).s;
  assert.ok(html.includes('Рукопись'));
  assert.deepEqual(left(html), []);
  for (const id of ['media/one', 'media/veiled', 'media/hidden']) assert.deepEqual(left(String(figure(store, id))), [], id);
  for (const r of store.byId.values()) assert.deepEqual(left(hintOf(store, r)), [], r.id);
  assert.deepEqual(left(holdingsLine(store) + keepersLine(store).s), []);
  const open = [{ slug: 'judaism', name: 'Judaism', url: 'https://judaism.islam.museum/' }];
  assert.deepEqual(left(homeOf({ id: 'person/one', own: 'judaism' })!.name), []);
  // Judaism is public here, and a page of it gets a link only when the registry says so of the subject itself.
  assert.equal(homeOf({ id: 'state/ayyubids', own: 'judaism' }, new Set(), open)!.url, undefined);
  assert.equal(homeOf({ id: 'state/ayyubids', own: 'judaism' }, new Set(['state/ayyubids']), open)!.url, 'https://judaism.islam.museum/state/ayyubids/');
  assert.equal(homeOf({ id: 'state/ottoman-empire', own: 'christianity' }, new Set(['state/ottoman-empire']))!.url, undefined, 'the museum itself is not public');
  assert.deepEqual(left(plain('Текст. {cite:quran 12:21-29} Ещё. {cite:one v.3} {cite:one p.4}', new Notes()).s), []);
});

test('the classes stand in the order of the museum: its schema/classes.json first, then the classes that it does not name', () => {
  const file = join(root, 'schema', 'classes.json');
  const before = readFileSync(file, 'utf8');
  writeFileSync(file, JSON.stringify({ classes: { topic: {}, person: {} } }));
  const order = classOrder();
  writeFileSync(file, before);
  assert.deepEqual(order.slice(0, 4), ['topic', 'person', 'period', 'state']);
  assert.deepEqual(order.toSorted(), Object.keys(read('schema/classes.json').classes).toSorted());
});

test('no date holds a word of the engine: its era, its month, its century, its doubt', () => {
  const years = [-300000, -7500, -3200, -400, -30, 14, 640, 1250, 1957];
  const said: string[] = [];
  for (const y of years) for (const p of ['day', 'month', 'year', 'circa', 'decade', 'century', 'millennium', 'ka'] as const) {
    const d = { y, m: 7, d: 23, p };
    said.push(date(d), span(d), span(undefined, d), span(d, undefined, { from: 'born' }), span(undefined, d, { until: 'died' }), whenWords({ id: 'x', cls: 'person', label: '1', start: d, end: d }));
    for (const z of years) if (z > y) for (const q of ['year', 'circa', 'century', 'millennium', 'ka'] as const) said.push(span(d, { y: z, p: q }), whenWords({ id: 'x', cls: 'state', label: '1', start: d, end: { y: z, p: q } }));
    for (const note of ['after', 'before', 'or later', 'or earlier']) said.push(span({ ...d, note }));
  }
  said.push(...years.map(year), dayWords('2026-12-24'), dayName(2, 29), commonEraYears(1).text, yearsWords(-30, 54), officeWords({ from: 1200 }), officeWords({ to: 1200, circa: true }),
    chapterYears({ start: -300000, end: -3000, deep: true }), chapterYears({ start: -300000, end: -3000, deep: true, shown_start: '1' }), chapterYears({ start: 1956, end: null }));
  for (const text of said) { assert.deepEqual(left(text), [], text); assert.ok(text.trim()); }
});
