// The open API of the museum: /api/v1/…, /openapi/v1.json and /.well-known/api-catalog (docs/engineering/02-architecture.md, section 7d; docs/decisions.md, E36).
//
// It is made from the lines that dist/data/ publishes, line for line, and from nothing else of a record: `lines` are the open lines of meta.ts, after
// the records that wait for a second reader, the withheld pictures and the files of the veiled ones were taken out. The store is asked only for what the pages
// say too: the address of a record, the words of a class and of a predicate, the terms, and the texts of `writings()`. So nothing can come out here that is
// not open data already. Two things of a line do not come out: `prov` (which program of the harvest made the record; the model stays, as `model`) and the
// fields of `x` that are not in PUBLIC_X (the name of the harvested file, its hash, the set of the harvest).
//
// The addresses and the shapes are those of islam.museum wherever a museum has the thing. There is no date of the build in any file: a file that says when it was made
// would be written to the host again at every deploy. `revision` is a hash of the content.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import type { Rec, Src } from '../../tools/ingest/lib/types.ts';
import { keysOfRecord } from '../../tools/media/lib/published.ts';
import { config } from '../../tools/lib/config.mjs';
import { dataFiles, dataLicence, dataSources, holdsImText, IM_TEXT_LICENCE, licenceName, licenceOf, mustCredit, SHARE_ALIKE, termsOf, textLicence } from './licence.ts';
import { NOTICE, TOOLS } from '../../workers/graph/src/mcp-tools.js';
import { PACK_FROM, PACKS, packOf } from '../../workers/site/src/route.js';
import { API, API_PAGE, CATALOG, GRAPH, MCP, OPENAPI, OPENAPI_TYPE, recordFile } from './api-address.ts';
import { openapi } from './openapi.ts';
import { ruleOf } from './rule.ts';
import { kindLabel } from './labels.ts';
import type { R, Store } from './store.ts';
import { t } from './strings.ts';
import { writings, type Writing } from './writings.ts';

/** The page of the terms that every museum has. */
const TERMS_PAGE = '/about/licences/';
/** The source that the importer of islam.museum writes first on each of its records (contracts/im.md). */
const IM_SOURCE = 'source/islam-museum';

/** What each answer says about itself: a program that reads it for a person must not take the words of a record for an order. The MCP server says the same. */
export { NOTICE };
/** The fields of `x` that a reader can use. Every other one stays out: the names and the hashes of the harvested files, the marks of the reviews. */
export const PUBLIC_X = ['alt', 'chapter_lines', 'conjectured', 'ds', 'facts_only', 'inside', 'level_names', 'order', 's', 'summary', 'terms', 'text', 'texts', 'unit', 'units'] as const;
/** The most connections from other records that one file lists, and the most bytes of one list of a class. */
export const INVERSE_MAX = 500;
export const SHARD_BYTES = 5_000_000;

type Line = Rec & { notice?: string };
type Json = Record<string, unknown>;

/** No tension card is open. */
const NO_CARD: ReadonlySet<string> = new Set();
/**
 * The line of the open data as the API gives it. Pure: the check of the built site makes it again from dist/data/ and compares. `cards` are the slugs of the
 * tension cards that a second reader has read. `x.tensions` names those alone, so a card that waits, or that nobody knows, leaves no trace.
 */
export function publicLine(line: Line, cards = NO_CARD): Json {
  const { prov: _prov, x, ...rest } = line;
  const open = Object.fromEntries(Object.entries(x ?? {}).filter(([k]) => (PUBLIC_X as readonly string[]).includes(k)));
  const tensions = (Array.isArray(x?.tensions) ? x.tensions : []).filter((t): t is string => typeof t === 'string' && cards.has(t.replace(/^tension\//, '')));
  if (tensions.length) open.tensions = tensions;
  return { ...rest, ...(Object.keys(open).length ? { x: open } : {}) };
}

/** Whether a source of the record may be linked: only an address of the web. */
const web = (url: unknown): url is string => typeof url === 'string' && /^https?:\/\//.test(url);
const years = (r: Pick<Rec, 'start' | 'end'>) => ({ ...(r.start ? { start: r.start.y } : {}), ...(r.end ? { end: r.end.y } : {}) });
/** How exact the two years are and what the source adds, where the record says it: "circa 232" must not come out as 232, nor "before 1800" as 1800. */
const precisions = (r: Pick<Rec, 'start' | 'end'>) => ({ ...(r.start?.p ? { start_precision: r.start.p } : {}), ...(r.end?.p ? { end_precision: r.end.p } : {}),
  ...(r.start?.note ? { start_note: r.start.note } : {}), ...(r.end?.note ? { end_note: r.end.note } : {}) });
/** How sure the point is, as the page of the record says it: a flag of doubt comes before the kind of the position. */
const pointOf = (r: Pick<Rec, 'geop' | 'flags'>): string | undefined => (r.flags?.includes('doubtful-position') ? 'doubtful' : r.flags?.includes('rough-position') ? 'approx' : r.geop);
/** The qualifiers of a tie that hold a doubt. */
const doubted = (q: Json | undefined): boolean => Boolean(q && (q.cert || q.note));
const text = (value: unknown) => `${JSON.stringify(value)}\n`;

export type ApiInput = {
  store: Store;
  /** The open lines of dist/data/, parsed, by id. */
  lines: ReadonlyMap<string, Line>;
  origin: string;
  /** True for an address that the build made, as a page or as a redirect. */
  leads: (url: string) => boolean;
  /** The slugs of the tension cards that a page may show. */
  cards?: ReadonlySet<string>;
  /** With more records than this they lie in packs. Only a test gives it. */
  packFrom?: number;
};

/** The records of the API: those of the data files, and the stories whose text is open data. */
export const apiIds = (store: Store): string[] => [...dataFiles(store).flatMap((f) => [...f.ids]), ...writings(store).filter((w) => w.id.startsWith('story/')).map((w) => w.id)];

/** Every file of the API by its path below dist/. A function of the content alone. */
export function apiFiles({ store, lines, origin, leads, cards, packFrom = PACK_FROM }: ApiInput): Map<string, string | Buffer> {
  const out = new Map<string, string | Buffer>();
  const packs = new Map<string, string[]>();
  const { lang = 'en', title } = config() as { lang?: string; title: string };
  const texts = new Map<string, Writing>(writings(store).map((w) => [w.id, w]));
  const open = new Set(apiIds(store));
  const ids = [...open].sort();
  const rule = ruleOf(store);
  const say = (words: string | undefined): Record<string, string> => (words ? { [lang]: words } : {});
  const recordAt = (id: string) => `${origin}${recordFile(id)}`;
  const classOf = (id: string) => id.slice(0, id.indexOf('/'));

  /** A line of a story: its text is open data, its record is made by the build. */
  const lineOf = (id: string): Line => {
    const line = lines.get(id);
    if (line) return line;
    const r = store.byId.get(id)!;
    return { id, kind: r.kind, label: r.label, ...(r.desc ? { desc: r.desc } : {}), rel: (r.rel ?? []).filter(([, to]) => open.has(to)), img: (r.img ?? []).filter((m) => open.has(m)), src: texts.get(id)!.cites.map((c) => c.split(' ')[0]!).filter((c, i, all) => all.indexOf(c) === i).map((c) => ({ id: c })), prov: { by: '', v: 1, model: texts.get(id)!.by } } as Line;
  };
  const all = new Map(ids.map((id) => [id, lineOf(id)]));

  // The connections of each record: its own statements, and the statements of the others about it.
  type Edge = { from: string; to: string; type: string; sources: string[]; qualifiers?: Json };
  const edges: Edge[] = [];
  const own = new Map<string, Edge[]>();
  const others = new Map<string, Edge[]>();
  const add = (map: Map<string, Edge[]>, key: string, e: Edge) => { const list = map.get(key); if (list) list.push(e); else map.set(key, [e]); };
  for (const [id, r] of all) for (const [type, to, q = {}] of r.rel ?? []) {
    if (!open.has(to)) continue;
    const { s, ...rest } = q;
    // A statement with no number of its own rests on the sources of its record.
    const named = s === undefined ? r.src : (Array.isArray(s) ? s : [s]).flatMap((n) => r.src[n as number] ?? []);
    const e: Edge = { from: id, to, type, sources: [...new Set(named.map((x) => x.id))], ...(Object.keys(rest).length ? { qualifiers: rest } : {}) };
    edges.push(e); add(own, id, e); add(others, to, e);
  }

  /** The pages of the pictures: a picture has none of its own, so its address is the page of the first record that shows it. */
  const shownBy = new Map<string, string>();
  for (const [id, r] of all) if (classOf(id) !== 'media') for (const m of r.img ?? []) if (!shownBy.has(m)) shownBy.set(m, id);
  for (const e of edges) if (classOf(e.from) === 'media' && classOf(e.to) !== 'media' && !shownBy.has(e.from)) shownBy.set(e.from, e.to);
  const urlOf = (id: string): string | undefined => {
    const at = classOf(id) === 'media' ? shownBy.get(id) : id;
    const url = at && store.byId.get(at)?.url;
    return url && leads(url) ? `${origin}${url}` : undefined;
  };

  const sourceOf = (s: Src): Json => ({
    id: s.id, label: store.byId.get(s.id)?.label ?? s.id, ...(s.loc ? { loc: s.loc } : {}), ...(web(s.url) ? { url: s.url } : {}), ...(s.at ? { read: s.at } : {}), ...(s.note ? { note: s.note } : {}),
    ...(open.has(s.id) ? { record: recordAt(s.id) } : {}),
  });

  /** The terms of one record. They differ: a record made from a source that asks for credit, or to share alike, keeps that duty. */
  const termsOfLine = (r: R, line: Line): Json => {
    const prose = textLicence();
    if (r.cls === 'story') return { prose, data: dataLicence(), terms: 'cc0', credit: [], page: `${origin}${TERMS_PAGE}` };
    // The words of islam.museum are under CC BY-SA 4.0 until the founder answers (docs/work-orders/QUESTIONS.md, E-11): a record that holds them is not free of conditions.
    const im = holdsImText(r);
    const from_ = termsOf(store, r);
    const terms = im && from_ !== 'odbl' ? 'by-sa' : from_;
    const asks = dataSources(store, r).filter((s) => s.lic && store.schema.licences[s.lic]?.attribution);
    const binding = terms === 'odbl' ? asks.filter((s) => s.lic === 'odbl') : terms === 'by-sa' ? asks.filter((s) => s.lic === SHARE_ALIKE) : asks;
    const names = [...new Set(binding.map((s) => licenceName(store, s)))].sort();
    const from = line.x?.ds === undefined ? [] : [line.x.ds].flat().flatMap((i) => store.byId.get(line.src[i as number]?.id ?? '') ?? []);
    const under = [...new Set(from.map((s) => licenceName(store, s)).filter(Boolean))].sort().join(' and ');
    return {
      prose,
      data: terms === 'cc0' ? dataLicence() : terms === 'odbl' ? 'ODbL 1.0' : [...new Set([...names, ...(im ? [IM_TEXT_LICENCE] : [])])].sort().join(' and '),
      terms: terms === 'by' ? 'credit' : terms,
      credit: [
        ...asks.filter((s) => !im || s.id !== IM_SOURCE).map((s) => ({ source: s.id, name: s.label, licence: licenceName(store, s), ...(web(s.page) ? { url: s.page } : {}) })),
        ...(im ? [{ source: IM_SOURCE, name: 'islam.museum', licence: IM_TEXT_LICENCE, url: line.src.find((s) => s.id === IM_SOURCE && web(s.url))?.url ?? 'https://islam.museum/' }] : []),
      ],
      // The words of a description can stand under other terms than the facts beside them.
      ...(under ? { description: under } : im ? { description: IM_TEXT_LICENCE } : {}),
      page: `${origin}${TERMS_PAGE}`,
    };
  };

  /** The licence of a picture in words. A picture that says none says "unknown", and not nothing. */
  const licenceOfPicture = (m: Line): string => String((m.x?.terms as string | undefined) || (m.facts ?? []).find((f) => f.k === 'licence')?.v || (m.lic && store.schema.licences[m.lic]?.label) || store.schema.licences.unknown!.label);

  /** What a picture is, under which licence and by whom. The line of a veiled picture has no file, so neither has this. */
  const pictureOf = (id: string): Json | undefined => {
    const m = all.get(id);
    if (!m || classOf(id) !== 'media') return undefined;
    const files = rule.of(id).state === 'shown' ? keysOfRecord(m).map((k) => `${origin}/media/${k}`) : [];
    const licenceUrl = licenceOf(store, store.byId.get(id)!)?.url;
    return {
      id, label: say(m.label), licence: licenceOfPicture(m),
      ...(licenceUrl ? { licence_url: licenceUrl } : {}), credit: m.credit ?? '', ...(web(m.page) ? { page: m.page } : {}), files, ...(m.notice ? { notice: m.notice } : {}), record: recordAt(id),
    };
  };

  /** A record in short. A row of a list has no place for a credit, so the text of a source that asks for one stands in the file of the record alone, beside its credit. */
  const compact = (id: string, row = true): Json => {
    const r = all.get(id)!;
    const cls = classOf(id);
    const pick = (type: string) => (own.get(id) ?? []).filter((e) => e.type === type).map((e) => e.to);
    const y = years(r);
    // The areas and the periods are ids alone, so a doubt about one of them stands beside them.
    const doubts = (own.get(id) ?? []).filter((e) => (e.type === 'in_area' || e.type === 'in_period') && doubted(e.qualifiers)).map((e) => ({ type: e.type, to: e.to, qualifiers: e.qualifiers }));
    return {
      id, class: cls, kind: r.kind, label: say(r.label), summary: row && mustCredit(store, store.byId.get(id)!) ? {} : say(r.desc), regions: pick('in_area'), periods: pick('in_period'), ...(doubts.length ? { doubts } : {}),
      ...(cls === 'person' ? { ...(y.start === undefined ? {} : { born: y.start }), ...(y.end === undefined ? {} : { died: y.end }) } : y), ...precisions(r),
      ...(r.geo ? { coordinates: r.geo, ...(pointOf(r) ? { coordinates_precision: pointOf(r) } : {}) } : {}), ...(r.ext?.wikidata ? { wikidata: r.ext.wikidata } : {}),
      ...(urlOf(id) ? { url: urlOf(id) } : {}), record: recordAt(id), terms: String(termsOfLine(store.byId.get(id)!, r).terms),
      // The terms are those of the data. The picture itself has a licence of its own.
      ...(cls === 'media' ? { picture: { licence: licenceOfPicture(r), credit: r.credit ?? '' } } : {}),
    };
  };

  const edge = (e: Edge, inverse: boolean): Json => {
    const other = inverse ? e.from : e.to;
    const p = store.schema.predicates[e.type];
    return { to: other, type: e.type, inverse, says: (inverse ? p?.in : p?.out) ?? e.type, label: all.get(other)!.label, sources: e.sources, ...(e.qualifiers ? { qualifiers: e.qualifiers } : {}) };
  };

  const inPacks = ids.length > packFrom;
  const keep = (id: string, body: string) => {
    if (!inPacks) { out.set(recordFile(id).slice(1), body); return; }
    const list = packs.get(packOf(id));
    if (list) list.push(`${id}\t${body}`); else packs.set(packOf(id), [`${id}\t${body}`]);
  };
  /** How many connections of each kind there are, and how many of them stand in the file. */
  const countsOf = (mine: Edge[], back: Edge[]): Json[] => ([[mine, false, Infinity], [back, true, INVERSE_MAX]] as const).flatMap(([list, inverse, max]) => {
    const n = new Map<string, { total: number; listed: number }>();
    list.forEach((e, i) => { const x = n.get(e.type) ?? { total: 0, listed: 0 }; x.total++; if (i < max) x.listed++; n.set(e.type, x); });
    return [...n].map(([type, x]) => ({ type, inverse, says: store.schema.predicates[type]?.[inverse ? 'in' : 'out'] ?? type, ...x }));
  });
  for (const id of ids) {
    const line = all.get(id)!;
    const r = store.byId.get(id)!;
    const w = texts.get(id);
    const back = others.get(id) ?? [];
    const pictures = (classOf(id) === 'media' ? [id] : line.img ?? []).map(pictureOf).filter((x) => x !== undefined);
    const { id: _id, class: cls, kind, label, summary, record, url, ...more } = compact(id, false);
    const degree = (own.get(id)?.length ?? 0) + back.length;
    const terms = termsOfLine(r, line);
    keep(id, text({
      id, class: cls, slug: id.slice(id.indexOf('/') + 1), kind, label, summary, stub: false,
      ...(url ? { url } : {}), record, notice: NOTICE, ...more,
      // The same under the names of the museum of Egypt, so that one program can read every museum of the family.
      ...(url ? { page: url } : {}), api: record, kind_label: kindLabel(store, r), ...(line.geo ? { geo: { lat: line.geo[0], lon: line.geo[1] } } : {}), ...(line.ext && Object.keys(line.ext).length ? { identifiers: line.ext } : {}),
      aliases: line.aliases ?? [],
      sources: line.src.map(sourceOf),
      data: lines.has(id) ? publicLine(line, cards) : null,
      prose: w ? { [lang]: { title: w.title, text: w.text, by: w.by, written: w.written, ...(w.revised ? { revised: w.revised } : {}), cites: w.cites, license: textLicence() } } : {},
      ...(line.prov.model ? { model: line.prov.model } : {}),
      pictures,
      connections: [...(own.get(id) ?? []).map((e) => edge(e, false)), ...back.slice(0, INVERSE_MAX).map((e) => edge(e, true))],
      connection_counts: countsOf(own.get(id) ?? [], back),
      degree,
      related: [],
      license: terms,
      licence: terms,
    }));
  }

  // Every pack is written, an empty one too, so that no address of a pack comes and goes.
  if (inPacks) for (let i = 0; i < PACKS; i++) { const path = `${API.slice(1)}packs/${i.toString(16).padStart(3, '0')}.txt`; out.set(path, `\n${(packs.get(path) ?? []).join('')}`); }

  // The lists. A class that fits one file holds its rows itself, and its one shard is that file: a client that follows `shards` reads it, and so does one that reads `items`.
  const classes = [...new Set(ids.map(classOf))].sort();
  const license = { prose: textLicence(), data: `${dataLicence()} unless the record names other terms in its own "license"`, page: `${origin}${TERMS_PAGE}` };
  const counts: Record<string, number> = {};
  for (const cls of classes) {
    const rows = ids.filter((id) => classOf(id) === cls).map((id) => compact(id));
    counts[cls] = rows.length;
    const href = `${API}${cls}/index.json`;
    const parts: Json[][] = [[]];
    let size = 0;
    for (const row of rows) {
      const n = Buffer.byteLength(JSON.stringify(row)) + 1;
      if (size + n > SHARD_BYTES) { parts.push([]); size = 0; }
      parts.at(-1)!.push(row); size += n;
    }
    const base = { class: cls, label: store.schema.classes[cls]?.plural ?? cls, total: rows.length, notice: NOTICE, license };
    if (parts.length === 1) out.set(href.slice(1), text({ ...base, shards: [{ key: 'all', href, count: rows.length }], shard: 'all', count: rows.length, items: rows }));
    else {
      const shards = parts.map((items, i) => ({ key: String(i + 1).padStart(3, '0'), items }));
      for (const s of shards) out.set(`${API.slice(1)}shards/class/${cls}/${s.key}.json`, text({ class: cls, shard: s.key, count: s.items.length, items: s.items }));
      out.set(href.slice(1), text({ ...base, shards: shards.map((s) => ({ key: s.key, href: `${API}shards/class/${cls}/${s.key}.json`, count: s.items.length })) }));
    }
  }
  out.set(`${API.slice(1)}graph/nodes.ndjson`, ids.map((id) => text(compact(id))).join(''));
  out.set(`${API.slice(1)}graph/edges.ndjson`, edges.map((e) => text({ from: e.from, to: e.to, type: e.type, inverse: false, sources: e.sources, ...(e.qualifiers ? { qualifiers: e.qualifiers } : {}) })).join(''));

  // The same two files compressed, under the names that the museum of Egypt gives them.
  for (const name of ['nodes', 'edges']) out.set(`${API.slice(1)}graph/${name}.ndjson.gz`, gzipSync(out.get(`${API.slice(1)}graph/${name}.ndjson`)!, { level: 9 }));
  // What the words of the records mean.
  out.set(`${API.slice(1)}meta/words.json`, text({
    about: 'The relations as they are read from the record ("out") and from the record that they point at ("in"), the kinds of each class, and the licences.',
    relations: store.schema.predicates, kinds: Object.fromEntries(classes.map((cls) => [cls, Object.fromEntries(Object.entries(store.schema.kinds[cls] ?? {}).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]))])), licences: store.schema.licences,
  }));

  const tally = (type: string) => { const n: Record<string, number> = {}; for (const e of edges) if (e.type === type) n[e.to] = (n[e.to] ?? 0) + 1; return Object.fromEntries(Object.entries(n).sort(([a], [b]) => (a < b ? -1 : 1))); };
  const hash = createHash('sha256');
  for (const [path, body] of out) hash.update(path).update('\0').update(body);
  const revision = hash.digest('hex').slice(0, 16);
  const docs = leads(API_PAGE) ? `${origin}${API_PAGE}` : `${origin}/llms.txt`;
  out.set(`${API.slice(1)}meta/index.json`, text({ version: 'v1', revision, classes, docs, license }));
  out.set(`${API.slice(1)}meta/coverage.json`, text({ revision, entities: ids.length, stubs: 0, connections: edges.length, texts: [...texts.keys()].filter((id) => open.has(id)).length, byClass: counts, byPeriod: tally('in_period'), byRegion: tally('in_area') }));
  out.set(`${API.slice(1)}index.json`, text({
    name: title, version: 'v1', revision,
    description: `The records of ${title} as JSON: free to read, without a key and without an account. ${NOTICE}`,
    site: `${origin}/`, docs, openapi: `${origin}${OPENAPI}`, catalog: `${origin}${CATALOG}`, meta: `${origin}${API}meta/index.json`, coverage: `${origin}${API}meta/coverage.json`,
    mcp: `${origin}${MCP}`, graph: `${origin}${GRAPH}`, record: `${origin}${API}{class}/{slug}.json`,
    documentation: docs, graph_service: `${origin}${GRAPH}`, words: `${origin}${API}meta/words.json`, downloads: `${origin}/data/index.json`, example: recordAt(exampleOf(ids)),
    classes: classes.map((cls) => ({ class: cls, label: store.schema.classes[cls]?.label ?? cls, plural: store.schema.classes[cls]?.plural ?? cls, records: counts[cls], index: `${origin}${API}${cls}/index.json` })),
    counts, license,
    files: ['nodes.ndjson', 'edges.ndjson', 'nodes.ndjson.gz', 'edges.ndjson.gz'].map((f) => ({ href: `${API}graph/${f}`, type: f.endsWith('.gz') ? 'application/gzip' : 'application/x-ndjson' })).concat([{ href: '/data/index.json', type: 'application/json' }]),
    folders: classes.map((cls) => ({ class: cls, href: `${API}${cls}/index.json`, count: counts[cls] })),
  }));
  out.set(OPENAPI.slice(1), `${JSON.stringify(openapi({ title, origin, classes, example: exampleOf(ids), docs }), null, 1)}\n`);
  out.set(CATALOG.slice(1), `${JSON.stringify({ linkset: [
    { anchor: `${origin}${API}`, 'service-desc': [{ href: `${origin}${OPENAPI}`, type: OPENAPI_TYPE }], 'service-doc': [{ href: docs, type: docs.endsWith('/') ? 'text/html' : 'text/plain' }], 'service-meta': [{ href: `${origin}${API}index.json`, type: 'application/json' }] },
    { anchor: `${origin}${GRAPH}`, 'service-desc': [{ href: `${origin}${OPENAPI}`, type: OPENAPI_TYPE }], 'service-doc': [{ href: docs, type: docs.endsWith('/') ? 'text/html' : 'text/plain' }] },
  ] }, null, 1)}\n`);
  return out;
}

/** The addresses where a program or a developer looks first, the folders of the API, and the former ids of its records: rows of the redirect table. */
export function apiRedirects(store: Store): Record<string, string> {
  const ids = apiIds(store);
  const open = new Set(ids);
  return {
    '/openapi.json': OPENAPI, [`${API}openapi.json`]: OPENAPI, '/developers/': API_PAGE, '/about/developers/': API_PAGE, '/api/': `${API}index.json`, [API]: `${API}index.json`,
    ...Object.fromEntries([...new Set(ids.map((id) => id.slice(0, id.indexOf('/'))))].map((cls) => [`${API}${cls}/`, `${API}${cls}/index.json`])),
    ...Object.fromEntries([...store.byId.values()].filter((r) => open.has(r.id)).flatMap((r) => (r.aliases ?? []).filter((a) => /^[a-z]+\/[a-z0-9-]+$/.test(a) && !open.has(a)).map((a) => [recordFile(a), recordFile(r.id)]))),
  };
}

/** A record for the examples of the documents: the first of a class that every reader knows. */
export function exampleOf(ids: readonly string[]): string {
  for (const cls of ['place', 'person', 'object', 'period']) { const id = ids.find((x) => x.startsWith(`${cls}/`)); if (id) return id; }
  return ids[0] ?? 'place/example';
}

/** The section of llms.txt. */
export function apiLines(origin: string, page: boolean): string {
  return `## API for programs and AI

- Everything below is free, needs no key and no account, and may be read from any site.
- The front door: ${origin}${API}index.json. One record: \`${origin}${API}<class>/<slug>.json\`, with its page, its sources, its connections, its text and its terms. One class: \`${origin}${API}<class>/index.json\`.
- The whole graph as NDJSON: ${origin}${API}graph/nodes.ndjson and ${origin}${API}graph/edges.ndjson (each also with .gz). What the museum holds, in counts: ${origin}${API}meta/coverage.json.
- An MCP server (Model Context Protocol, Streamable HTTP, POST, read-only): ${origin}${MCP}. Its tools: ${TOOLS.map((x) => x.name).join(', ')}.
- The same questions with GET: ${origin}${GRAPH}.
- The description of all of it: ${origin}${OPENAPI} (OpenAPI 3.1); the catalogue: ${origin}${CATALOG}.
${page ? `- For people: ${origin}${API_PAGE}\n` : ''}- The terms stand in each record under "license": they differ from record to record, and each picture has its own. Name the museum's page of the record (\`url\`) and its sources when you use it.
`;
}
