// The first step of everything that reads Wikidata: one short line for each harvested item, with the statements, the names and the
// ranks that the importers use (contracts/places.md, section 2.2). It reads the part files of the harvest once and writes to the
// work folder, never into a repository. Ported from the museum of Egypt.
//
//   node tools/ingest/wikidata-compact.ts        (MUSEUM_ROOT, MUSEUM_RAW, MUSEUM_WORK)
//
// Output: $MUSEUM_WORK/wd/compact.jsonl and compact.meta.json. The same parts give the same bytes: no time stands in either file.
// Every item is there, also one whose name an entry of the hard block catches: the importers decide what a caught name does
// (lib/names-in.ts), and lib/leftout.ts needs the item of a listed organisation to leave out what is tied to it.
import { closeSync, mkdirSync, openSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { WORK } from '../lib/paths.ts';
import { outsideRepository } from './lib/reports.ts';
import { COMPACT_V, partLines, type CompactMeta } from './lib/compact.ts';
import { Harvest } from './lib/harvest.ts';
import { textLines, readFileOf, WrongFile } from './lib/manifest.ts';
import { nameLanguages, type NameLanguages } from './lib/names-in.ts';
import { labelsOf, type WdEntity } from './lib/wd.ts';

// Properties kept. The comment says what they are for.
export const WANT: ReadonlySet<string> = new Set([
  'P31', 'P279', 'P17', 'P131', 'P276', 'P625', 'P706', 'P206', // instance, subclass, country, unit, location, position
  'P569', 'P570', 'P19', 'P20', 'P119', 'P21', 'P27', 'P106', 'P39', 'P97', 'P140', 'P103', 'P1412', // people
  'P22', 'P25', 'P26', 'P40', 'P3373', 'P53', 'P1038', // family
  'P18', 'P94', 'P41', 'P154', 'P242', 'P373', 'P935', // media, Commons
  'P571', 'P576', 'P580', 'P582', 'P585', 'P1249', 'P2031', 'P2032', 'P1317', 'P2348', 'P2596', // time
  'P361', 'P527', 'P138', 'P1705', 'P1559', 'P1448', 'P1476', 'P2561', 'P1813', 'P7383', // part of, names
  'P214', 'P646', 'P1566', 'P1584', 'P402', 'P227', 'P244', 'P245', 'P2950', 'P345', 'P757', 'P300', // identifiers
  'P2044', 'P1082', 'P36', 'P1376', 'P150', 'P1435', 'P2046', 'P2048', 'P2043', 'P2049', // figures
  'P84', 'P112', 'P88', 'P127', 'P195', 'P217', 'P189', 'P180', 'P149', 'P186', 'P608', // monuments, objects
  'P50', 'P57', 'P58', 'P161', 'P162', 'P86', 'P577', 'P136', 'P364', 'P407', 'P495', 'P921', 'P179', // works
  'P1365', 'P1366', 'P155', 'P156', 'P793', 'P710', 'P1344', 'P607', 'P166', 'P69', 'P108', 'P463', 'P102', // links
  'P800', 'P737', 'P1066', 'P802', 'P184', 'P185', 'P551', 'P937', 'P159', 'P740', 'P1001', 'P641', 'P54', 'P856',
  'P945', 'P1416', 'P488', 'P3975', 'P169', 'P1037', 'P35', 'P6', // an organisation and its people
  'P411', 'P841', 'P611', 'P708', 'P3501', 'P825', 'P749', // a religion: who keeps a person as a saint, the feast, the order, the diocese, the rite, whom a building is dedicated to, the body above
]);
/** Qualifiers kept on a statement. compact.meta.json names them, for `needQualifiers`. */
export const QUALIFIERS = ['P580', 'P582', 'P585', 'P1545', 'P1365', 'P1366', 'P642', 'P1326', 'P1319', 'P518', 'P2241', 'P1480', 'P5102', 'P1039', 'P1001', 'P140', 'P1027'] as const;
const QUAL: ReadonlySet<string> = new Set(QUALIFIERS);
/** What a reference may hold and still name no source: the Wikipedia that it came from, its address, the day, and a guess (P887, P3452: inferred from something else). */
const NO_SOURCE = new Set(['P143', 'P4656', 'P813', 'P887', 'P3452']);
/** The properties whose statements carry the mark of a source (`r`): a height, and what a person believes or belongs to, which the museum prints only with one. */
const MARKED = new Set(['P2044', 'P140', 'P411', 'P841', 'P611']);
/** A position whose own precision is this many degrees or more is a rough one. */
export const ROUGH_DEGREES = 0.1;

type Snak = { snaktype: string; datavalue?: { type: string; value: any } };
type Statement = { rank: string; mainsnak: Snak; qualifiers?: Record<string, Snak[]>; references?: { snaks?: Record<string, unknown> }[] };
export type RawItem = {
  id: string; modified?: string;
  labels?: Record<string, { value: string }>; descriptions?: Record<string, { value: string }>; aliases?: Record<string, { value: string }[]>;
  claims?: Record<string, Statement[]>; sitelinks?: Record<string, { title: string }>;
};

function value(s: Snak): unknown {
  if (s.snaktype !== 'value' || !s.datavalue) return undefined;
  const v = s.datavalue.value;
  switch (s.datavalue.type) {
    case 'wikibase-entityid': return (v.id as string | undefined) ?? (v['numeric-id'] === undefined ? undefined : `Q${v['numeric-id']}`);
    // Year, month and day: a year of deep time has more than four digits.
    case 'time': return { t: String(v.time).split('T')[0]!, p: v.precision as number, ...(String(v.calendarmodel).endsWith('/Q1985786') ? { j: 1 } : {}) };
    case 'globecoordinate':
      if (v.globe && !String(v.globe).endsWith('/Q2')) return undefined; // not on Earth
      return [Math.round(v.latitude * 1e5) / 1e5, Math.round(v.longitude * 1e5) / 1e5];
    case 'monolingualtext': return { mt: v.text as string, l: v.language as string };
    case 'quantity': return Number(v.amount);
    case 'string': return v as string;
    default: return undefined;
  }
}

/** A sitelink of a Wikipedia ends in "wiki"; these do too and are none. */
const NO_WIKIPEDIA = /^(?:commons|species|wikidata|meta|mediawiki|sources|incubator|outreach|wikimania|wikifunctions|foundation)wiki$/;

/** One item of the harvest as a line of the compact file. Pure. */
export function compactItem(e: RawItem, file: string, languages: NameLanguages): WdEntity {
  const c: Record<string, unknown[]> = {};
  for (const p of Object.keys(e.claims ?? {})) {
    if (!WANT.has(p)) continue;
    const claims = e.claims![p]!.filter((x) => x.rank !== 'deprecated');
    const preferred = claims.some((x) => x.rank === 'preferred');
    const [first, rest]: [unknown[], unknown[]] = [[], []];
    for (const cl of claims) {
      const v = value(cl.mainsnak);
      if (v === undefined) continue;
      const q: Record<string, unknown> = {};
      for (const [qp, snaks] of Object.entries(cl.qualifiers ?? {})) {
        if (!QUAL.has(qp) || !snaks[0]) continue;
        // "Ended, and nobody knows when" is an end: without the mark the statement would look like one of today.
        const qv = value(snaks[0]) ?? (snaks[0].snaktype === 'somevalue' ? { some: 1 } : undefined);
        if (qv !== undefined) q[qp] = qv;
      }
      const more: Record<string, unknown> = {};
      if (Object.keys(q).length) more.q = q;
      if (preferred && cl.rank !== 'preferred') more.n = 1;
      const raw = cl.mainsnak.datavalue!;
      if (raw.type === 'quantity') { const u = /Q\d+$/.exec(String(raw.value.unit))?.[0]; if (u) more.u = u; }
      if (raw.type === 'globecoordinate' && raw.value.precision >= ROUGH_DEGREES) more.pr = raw.value.precision;
      if (MARKED.has(p) && cl.references?.some((r) => Object.keys(r.snaks ?? {}).some((x) => !NO_SOURCE.has(x)))) more.r = 1;
      (cl.rank === 'preferred' ? first : rest).push(Object.keys(more).length ? { v, ...more } : v);
    }
    if (first.length + rest.length) c[p] = [...first, ...rest];
  }
  const sl = e.sitelinks ?? {};
  const kept = ['mul', ...Object.keys(languages)];
  const l = Object.fromEntries(kept.flatMap((k) => (e.labels?.[k]?.value ? [[k, e.labels[k]!.value]] : [])));
  const al = Object.fromEntries(kept.flatMap((k) => (e.aliases?.[k]?.length ? [[k, e.aliases[k]!.map((a) => a.value)]] : [])));
  const aliases = (k: string): string[] | undefined => { const of = e.aliases?.[k]?.map((a) => a.value); return of?.length ? of : undefined; };
  return {
    q: e.id, f: file, ...labelsOf(e.labels, sl.enwiki?.title), den: e.descriptions?.en?.value, dar: e.descriptions?.ar?.value, aen: aliases('en'), aar: aliases('ar'),
    ...(Object.keys(l).length ? { l } : {}), ...(Object.keys(al).length ? { al } : {}),
    sl: { en: sl.enwiki?.title, ar: sl.arwiki?.title, commons: sl.commonswiki?.title },
    nsl: Object.keys(sl).filter((k) => k.endsWith('wiki') && !NO_WIKIPEDIA.test(k)).length, c,
  };
}

/** Reads the part files and writes the compact file. A part that is withdrawn, not finished or not that of its line is passed over, and said. */
export function writeCompact({ harvest, work, languages, say = () => {} }: { harvest: Harvest; work: string; languages: NameLanguages; say?: (line: string) => void }): CompactMeta {
  const dir = join(work, 'wd');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'compact.jsonl');
  outsideRepository(file);
  const parts: CompactMeta['parts'] = [];
  const seen = new Map<string, { modified: string; path: string }>();
  /** Items that a later part has in a newer form: the older line goes in a second pass. */
  const older = new Set<string>();
  let items = 0;
  const fd = openSync(`${file}.tmp`, 'w');
  for (const [path, line] of partLines(harvest)) {
    const found = harvest.find(path)!;
    if (found.state !== 'finished') { say(`${path}: passed over (${found.state === 'missing' ? 'its file is not there' : found.state === 'otherSize' ? 'not finished: its size is not that of its line' : 'a link leads out of the raw folder'})`); continue; }
    let bytes: Buffer;
    try { bytes = readFileOf(line, found.raw); } catch (e) { if (!(e instanceof WrongFile)) throw e; say(`${e.message}: passed over`); continue; }
    const out: string[] = [];
    for (const row of gunzipSync(bytes).toString('utf8').split('\n')) {
      if (!row.trim()) continue;
      const e = JSON.parse(row) as RawItem;
      if (!e.id) continue;
      const was = seen.get(e.id), modified = e.modified ?? '';
      if (was && was.modified >= modified) continue;
      if (was) older.add(`${e.id} ${was.path}`); else items++;
      seen.set(e.id, { modified, path });
      out.push(JSON.stringify(compactItem(e, path, languages)) + '\n');
    }
    writeSync(fd, out.join(''));
    parts.push({ path, sha256: line.sha256.toLowerCase() });
  }
  closeSync(fd);
  if (older.size) {
    const next = openSync(`${file}.next`, 'w');
    // A line begins with its item and its part; the last line of an item in one part wins.
    const last = new Map<string, number>();
    let n = 0;
    for (const row of textLines(`${file}.tmp`)) { const k = keyOf(row); if (k) last.set(k, n); n++; }
    n = 0;
    for (const row of textLines(`${file}.tmp`)) { const k = keyOf(row); if (k && last.get(k) === n && !(older.has(k) && seen.get(k.split(' ')[0]!)!.path !== k.split(' ')[1])) writeSync(next, row + '\n'); n++; }
    closeSync(next);
    renameSync(`${file}.next`, `${file}.tmp`);
  }
  renameSync(`${file}.tmp`, file);
  const meta: CompactMeta = { v: COMPACT_V, about: 'What wikidata-compact.ts made compact.jsonl of. The importers compare the parts with the manifests of today.', quals: [...QUALIFIERS], name_languages: languages, items, parts };
  writeFileSync(join(dir, 'compact.meta.json'), JSON.stringify(meta, null, 1) + '\n');
  return meta;
}
const keyOf = (row: string): string | undefined => { const m = /^\{"q":"(Q\d+)","f":"([^"]+)"/.exec(row); return m ? `${m[1]} ${m[2]}` : undefined; };

if (import.meta.main) {
  const meta = writeCompact({ harvest: new Harvest(), work: WORK, languages: nameLanguages(), say: console.log });
  if (!meta.parts.length) { console.error('no part file of Wikidata has a line in the manifests of the harvest: is the disk there?'); process.exitCode = 1; }
  console.log(`${meta.items} items of ${meta.parts.length} part files in ${join(WORK, 'wd', 'compact.jsonl')}`);
}
