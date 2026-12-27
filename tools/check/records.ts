// Checks of the records in `data/`: their shape, their ids, their sources and the content-safety rule.
// Each check reads the shards line by line; none holds more than the ids and the small tables in memory.
import { forbiddenTies } from '../ingest/lib/living.ts';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { closedFault, closedSources, dataSources } from '../../site/lib/licence.ts';
import type { R, Store } from '../../site/lib/store.ts';
import { licenceDisagreements, normaliseLicence } from '../ingest/lib/licence.ts';
import { sourceRecordFaults } from './source-records.ts';
import { unflaggedProphet } from '../ingest/lib/no-depiction.ts';
import { wordsOf } from '../ingest/lib/words-of.ts';
import { recordLine } from '../ingest/lib/jsonl.ts';
import { isSlug } from '../ingest/lib/slug.ts';
import { CLASSES, type Rec } from '../ingest/lib/types.ts';
import { ENGINE } from '../lib/paths.ts';
import { schema } from '../lib/schema.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

const DATA = join(ROOT, 'data');
/** Who may own a record that several museums show: islam.museum (`im`) or a museum of the family. */
const REGISTRY = JSON.parse(readFileSync(join(ENGINE, 'registry', 'countries.json'), 'utf8')) as { museums: { slug: string }[]; sisters: { slug: string }[]; test_museum: { slug: string } };
export const OWNERS = new Set(['im', ...[...REGISTRY.museums, ...REGISTRY.sisters, REGISTRY.test_museum].map((m) => m.slug)]);

/** Calls `fn` for every line of every shard, with the parsed record (or the parse error). */
function eachLine(fn: (file: string, line: number, text: string, rec: Rec | null, cls: string) => void): void {
  if (!existsSync(DATA)) return;
  for (const cls of readdirSync(DATA).sort()) {
    const dir = join(DATA, cls);
    for (const f of readdirSync(dir).sort()) {
      if (!f.endsWith('.jsonl')) continue;
      const file = `data/${cls}/${f}`;
      const text = readFileSync(join(dir, f), 'utf8');
      let start = 0;
      let n = 0;
      while (start < text.length) {
        let end = text.indexOf('\n', start);
        if (end === -1) end = text.length;
        const line = text.slice(start, end);
        start = end + 1;
        n++;
        if (!line) continue;
        let rec: Rec | null = null;
        try { rec = JSON.parse(line) as Rec; } catch { rec = null; }
        fn(file, n, line, rec, cls);
      }
    }
  }
}

/**
 * The calendars that a date may name, the one list. Every year of a record is a year of the common era: a day is counted by the Gregorian
 * calendar (also when the date names none) or by the Julian one, and the page says which. The engine computes the Hijri
 * year beside it (site/lib/dates.ts), so no date is stored in that calendar or in another.
 */
export const CALENDARS: readonly string[] = ['gregorian', 'julian'];
/** What is wrong with the dates that a record keeps in the calendars of its sources. Pure. */
export function datedProblems(rec: Pick<Rec, 'id' | 'dated'>, calendars: Readonly<Record<string, unknown>>): string[] {
  if (rec.dated === undefined) return [];
  if (!Array.isArray(rec.dated) || !rec.dated.length) return [`${rec.id}: "dated" is a list of dates, each { "k", "cal", "t" }`];
  return rec.dated.flatMap((d, i) => {
    const at = `${rec.id}: dated[${i}]`;
    if (!d || typeof d !== 'object') return [`${at} is no date`];
    return [
      ...Object.keys(d).filter((k) => !['k', 'cal', 't', 's'].includes(k)).map((k) => `${at}: "${k}" is no key of it; a year of the common era stands in start or end`),
      ...(['start', 'end', 'on'].includes(d.k) ? [] : [`${at}: "k" must be start, end or on`]),
      ...(typeof d.cal === 'string' && Object.hasOwn(calendars, d.cal) ? [] : [`${at}: "${d.cal}" is not in schema/calendars.json`]),
      ...(typeof d.t === 'string' && d.t.trim() ? [] : [`${at}: "t" must be the date in the words of the source`]),
    ];
  });
}

/** What a teacher and a pupil, a community and the one before it, rest on: what the tradition tells, or evidence. Both may stand side by side, each with its source. */
export const BASES: readonly string[] = ['told', 'evidence'];
/** The relations that state how one received from another. Without a basis the page would present what is told as proven, or the other way round. */
const NEEDS_BASIS = new Set(['received_from', 'parted_from', 'grew_from']);
/** What is wrong with the basis of the relations of a record. Pure. */
export function basisProblems(rec: Pick<Rec, 'id' | 'rel' | 'src'>): string[] {
  return (rec.rel ?? []).flatMap(([p, to, q]) => (!NEEDS_BASIS.has(p) ? [] : [
    ...(BASES.includes(q?.basis as string) ? [] : [`${rec.id}: the edge ${p} to ${to} must say its "basis": ${BASES.join(' or ')}`]),
    ...(Number.isInteger(q?.s) ? [] : [`${rec.id}: the edge ${p} to ${to} must name its source itself (s), also where the record has only one`]),
  ]));
}

const PRECISIONS = new Set(['day', 'month', 'year', 'circa', 'decade', 'century', 'millennium', 'ka']);
export function dateProblem(d: unknown, name: string): string | null {
  if (d === undefined) return null;
  if (!d || typeof d !== 'object') return `${name} is not a date object`;
  const v = d as Record<string, unknown>;
  if (!Number.isInteger(v.y) || v.y === 0) return `${name}.y must be a whole year and never 0`;
  if (v.m !== undefined && (!Number.isInteger(v.m) || (v.m as number) < 1 || (v.m as number) > 12)) return `${name}.m is not a month`;
  if (v.d !== undefined && (!Number.isInteger(v.d) || (v.d as number) < 1 || (v.d as number) > 31)) return `${name}.d is not a day`;
  if (v.d !== undefined && v.m === undefined) return `${name} has a day and no month`;
  if (v.p !== undefined && !PRECISIONS.has(v.p as string)) return `${name}.p "${v.p}" is not a precision`;
  if (v.cal !== undefined && !CALENDARS.includes(v.cal as string)) return `${name}.cal "${v.cal}" is no calendar that the engine can show; they are ${CALENDARS.join(', ')}`;
  return null;
}

/**
 * The problems of the flags of one record: a flag that `schema/flags.json` does not list, or a flag on a class
 * that may not carry it. Pure, for the test.
 */
export function flagProblems(rec: Pick<Rec, 'id' | 'flags'>, cls: string, flags: Record<string, { classes: string[] }>): string[] {
  const out: string[] = [];
  for (const f of rec.flags ?? []) {
    if (!flags[f]) out.push(`${rec.id}: the flag "${f}" is not in schema/flags.json`);
    else if (!flags[f].classes.includes(cls)) out.push(`${rec.id}: the flag "${f}" is not a flag of the class ${cls}`);
  }
  return out;
}

/** A hand-listed person of `schema/no-depiction.json`, and what the records say of it. */
export type Listed = { id: string; wikidata?: string; label: string };

/**
 * The problems of the hand list of people who are never shown: an entry whose record does not exist, has another
 * label or another Wikidata id (a wrong identifier looks like a right one), or does not carry the flag. Pure.
 */
export function listedProblems(listed: Listed[], people: Map<string, Pick<Rec, 'label' | 'ext' | 'flags'>>): string[] {
  const out: string[] = [];
  for (const l of listed) {
    const rec = people.get(l.id);
    if (!rec) { out.push(`${l.id} is in the hand list and no record has this id`); continue; }
    if (rec.label !== l.label) out.push(`${l.id}: the hand list says "${l.label}", the record is "${rec.label}"`);
    if (l.wikidata !== undefined && rec.ext?.wikidata !== l.wikidata) out.push(`${l.id}: the hand list says ${l.wikidata}, the record has ${rec.ext?.wikidata ?? 'no Wikidata id'}`);
    if (!rec.flags?.includes('no-depiction')) out.push(`${l.id} is in the hand list and its record does not carry the flag no-depiction; run the ingest tool of the record again`);
  }
  return out;
}

/**
 * The problems of the hand list by Wikidata id (`entities`): a record of this museum that is made from a listed
 * entity must carry the flag. An entity that no record is made from is no problem: the list is ahead of the ingest.
 * A record of islam.museum gets the flag by the marks of islam.museum, and is held to the same rule here. Pure.
 */
export function entityProblems(entities: { wikidata: string; label: string }[], people: { id: string; ext?: Record<string, string>; flags?: string[] }[]): string[] {
  const byId = new Map(entities.map((e) => [e.wikidata, e]));
  const out: string[] = [];
  for (const rec of people) {
    const e = rec.ext?.wikidata === undefined ? undefined : byId.get(rec.ext.wikidata);
    if (e && !rec.flags?.includes('no-depiction')) out.push(`${rec.id} is made from ${e.wikidata} ("${e.label}"), which the hand list names, and does not carry the flag no-depiction; run the ingest tool of the record again`);
  }
  return out;
}

/** What a museum adds to the licence class `official` in its own schema/licences.json: the law that takes such a text out of copyright, and where to read it. */
export type OfficialClass = { law?: unknown; law_source?: unknown };
/**
 * What is missing when a museum copies material as `official`. Whether an official text is free is a question of the law of
 * one country, so the engine cannot answer it for eight. `sources` are the ids of the records of sources. Pure.
 */
export function officialFaults(used: readonly string[], cls: OfficialClass, sources: ReadonlySet<string>): string[] {
  if (!used.length) return [];
  const who = `${used.length} record${used.length > 1 ? 's have' : ' has'} the licence class "official" or "law-text" (first: ${used[0]})`;
  const out: string[] = [];
  if (typeof cls.law !== 'string' || !cls.law.trim()) out.push(`${who}, and the museum names no law: write classes.official.law in its own schema/licences.json (the law and its article)`);
  const from = cls.law_source;
  if (typeof from !== 'string' || !(/^https:\/\/[^\s/]+\.[^\s]+$/.test(from) || sources.has(from))) out.push(`${who}, and classes.official.law_source of the museum's schema/licences.json is neither an https address nor a record of a source`);
  return out;
}

export const schemaCheck: Check = {
  name: 'schema',
  about: 'every record has the shape of the schema; kinds, predicates, licences and flags come from the lists; the statements on the rights agree with the licence class; edges resolve',
  run() {
    const problems: Problem[] = [];
    const kinds = schema('kinds').kinds as Record<string, Record<string, string[]>>;
    const flags = schema('flags').flags as Record<string, { classes: string[] }>;
    const listed = schema('no-depiction').records as Listed[];
    const cleared = new Set(((schema('no-depiction').cleared ?? []) as { id: string }[]).map((c) => c.id));
    const listedIds = new Set(listed.map((l) => l.id));
    const entities = (schema('no-depiction').entities ?? []) as { wikidata: string; label: string }[];
    const entityIds = new Set(entities.map((e) => e.wikidata));
    const ofEntities: { id: string; ext?: Record<string, string>; flags?: string[] }[] = [];
    const listedPeople = new Map<string, Pick<Rec, 'label' | 'ext' | 'flags'>>();
    const predicates = schema('predicates').predicates as Record<string, unknown>;
    const licences = schema('licences').classes as Record<string, { copy: boolean }>;
    const calendars = schema('calendars').calendars as Record<string, string>;
    const ids = new Set<string>();
    const official: string[] = [];
    eachLine((_f, _n, _t, rec) => { if (rec?.id) ids.add(rec.id); if (rec?.lic === 'official' || rec?.lic === 'law-text') official.push(rec.id); });
    let prev = '';
    let prevFile = '';
    eachLine((file, line, text, rec, cls) => {
      const bad = (message: string) => problems.push({ file, line, message });
      if (!rec) return bad('the line is not JSON');
      if (typeof rec.id !== 'string' || !rec.id.startsWith(cls + '/')) return bad(`the id "${rec.id}" does not belong to the folder ${cls}`);
      if (!CLASSES.includes(cls)) return bad(`"${cls}" is not a class`);
      if (file !== prevFile) { prev = ''; prevFile = file; }
      if (rec.id <= prev) bad(`${rec.id}: the shard is not sorted by id`);
      prev = rec.id;
      if (recordLine(rec) !== text) bad(`${rec.id}: the line is not in canonical form (key order, no empty values, NFC)`);
      if (!kinds[cls]?.[rec.kind]) bad(`${rec.id}: the kind "${rec.kind}" is not a kind of ${cls} in schema/kinds.json`);
      if (typeof rec.label !== 'string' || !rec.label.trim()) bad(`${rec.id}: no label`);
      else if (rec.label !== rec.label.trim() || /\s{2,}/.test(rec.label)) bad(`${rec.id}: the label has stray spaces`);
      for (const [name, d] of [['start', rec.start], ['end', rec.end]] as const) {
        const p = dateProblem(d, name);
        if (p) bad(`${rec.id}: ${p}`);
      }
      for (const message of [...datedProblems(rec, calendars), ...basisProblems(rec)]) bad(message);
      if (rec.start && rec.end && rec.end.y < rec.start.y) bad(`${rec.id}: the end is before the start`);
      if (rec.geo !== undefined) {
        const g = rec.geo;
        if (!Array.isArray(g) || g.length !== 2 || !(Math.abs(g[0]) <= 90) || !(Math.abs(g[1]) <= 180)) bad(`${rec.id}: geo is not [latitude, longitude]`);
      }
      for (const n of rec.names ?? []) {
        if (!n.t || !n.lang) bad(`${rec.id}: a name has no text or no language tag`);
        else if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(n.lang)) bad(`${rec.id}: "${n.lang}" is not a language tag`);
      }
      for (const e of rec.rel ?? []) {
        if (!Array.isArray(e) || typeof e[0] !== 'string' || typeof e[1] !== 'string') { bad(`${rec.id}: an edge is not [predicate, target, qualifiers]`); continue; }
        if (!predicates[e[0]]) bad(`${rec.id}: the predicate "${e[0]}" is not in schema/predicates.json`);
        if (!ids.has(e[1])) bad(`${rec.id}: the edge ${e[0]} points to ${e[1]}, which does not exist`);
        if (e[1] === rec.id) bad(`${rec.id}: an edge points to the record itself`);
      }
      for (const m of rec.img ?? []) if (!ids.has(m)) bad(`${rec.id}: the picture ${m} does not exist`);
      if (rec.imp !== undefined && ![1, 2, 3].includes(rec.imp)) bad(`${rec.id}: imp must be 1, 2 or 3`);
      if (!rec.prov || typeof rec.prov.by !== 'string' || !Number.isInteger(rec.prov.v)) bad(`${rec.id}: no provenance (prov.by, prov.v)`);
      if (rec.lic !== undefined && !licences[rec.lic]) bad(`${rec.id}: "${rec.lic}" is not a licence class`);
      for (const message of licenceDisagreements(rec)) bad(message);
      if (cls === 'media') {
        if (!rec.lic || !licences[rec.lic]?.copy) bad(`${rec.id}: a media record needs a licence class that allows copying`);
        if (!rec.credit) bad(`${rec.id}: a media record needs a credit`);
        if (!rec.page || !/^https?:\/\//.test(rec.page)) bad(`${rec.id}: a media record needs the address of its original`);
      }
      if (rec.own !== undefined && !OWNERS.has(rec.own)) bad(`${rec.id}: own is "${rec.own}", which is neither "im" nor a museum of the family`);
      for (const message of flagProblems(rec, cls, flags)) bad(message);
      if (cls === 'person' && !cleared.has(rec.id)) { const holy = unflaggedProphet(rec); if (holy) bad(holy); }
      for (const tie of forbiddenTies(rec)) bad(`${rec.id} may be living and has the tie "${tie}" to a movement of schema/living.json`);
      if (listedIds.has(rec.id)) listedPeople.set(rec.id, { label: rec.label, ext: rec.ext, flags: rec.flags });
      if (rec.ext?.wikidata && entityIds.has(rec.ext.wikidata)) ofEntities.push({ id: rec.id, ext: rec.ext, flags: rec.flags });
    });
    for (const message of officialFaults(official, (licences.official ?? {}) as OfficialClass, new Set([...ids].filter((id) => id.startsWith('source/'))))) problems.push({ file: 'schema/licences.json', message });
    for (const message of listedProblems(listed, listedPeople)) problems.push({ file: 'schema/no-depiction.json', message });
    for (const message of entityProblems(entities, ofEntities)) problems.push({ file: 'schema/no-depiction.json', message });
    return problems;
  },
};

export const idsCheck: Check = {
  name: 'ids',
  about: 'ids are legal on every file system and unique without regard to case; aliases do not collide; no id of the base commit is lost',
  run() {
    const problems: Problem[] = [];
    const seen = new Map<string, string>();
    const aliases: [string, string, string, number][] = [];
    eachLine((file, line, _t, rec) => {
      if (!rec?.id) return;
      const slug = rec.id.slice(rec.id.indexOf('/') + 1);
      if (!isSlug(slug)) problems.push({ file, line, message: `${rec.id}: the slug is not legal (a–z, 0–9, hyphens, at most 96 characters, no reserved name)` });
      const key = rec.id.toLowerCase();
      const first = seen.get(key);
      if (first) problems.push({ file, line, message: `${rec.id} appears twice (first in ${first})` });
      else seen.set(key, file);
      for (const a of rec.aliases ?? []) aliases.push([a, rec.id, file, line]);
    });
    const holder = new Map<string, string>();
    for (const [a, id, file, line] of aliases) {
      const key = a.toLowerCase();
      if (seen.has(key)) problems.push({ file, line, message: `${id}: the alias ${a} is the id of another record` });
      const other = holder.get(key);
      if (other) problems.push({ file, line, message: `${id}: the alias ${a} is also an alias of ${other}; an old address leads to one page` });
      else holder.set(key, id);
    }
    return problems;
  },
};

/** The fields that state a fact and have no place for a source number of their own: `x.s` holds it. */
const NUMBERED = ['desc', 'tie', 'geo', 'ext', 'summary', 'chapter_lines'];

/**
 * The statements of one record that do not say where they come from. A name, a fact, an edge, a stop, a date,
 * the description, the position, the identifiers, the line of the tie and the texts in `x` may leave out
 * the number of its source only when the record has exactly one: with two or more, a page would credit the first one
 * for a statement that nobody traced. Pure.
 */
export function sourceFaults(rec: Rec, known: ReadonlySet<string>): string[] {
  if (!Array.isArray(rec.src) || rec.src.length === 0) return [`${rec.id}: no source`];
  const out = rec.src.filter((s) => !known.has(s.id)).map((s) => `${rec.id}: the source ${s.id} does not exist`);
  const n = rec.src.length;
  const look = (s: unknown, what: string) => {
    if (s === undefined) { if (n > 1) out.push(`${rec.id}: ${what} names no source, and the record has ${n}: say which one (s)`); return; }
    if (!Number.isInteger(s) || (s as number) < 0 || (s as number) >= n) out.push(`${rec.id}: ${what} points to source ${s}, and the record has ${n}`);
  };
  for (const x of rec.names ?? []) look(x.s, `the name "${x.t}"`);
  for (const x of rec.facts ?? []) look(x.s, `the fact "${x.k}"`);
  for (const x of rec.rel ?? []) look(x[2]?.s, `the edge ${x[0]} to ${x[1]}`);
  for (const x of rec.stops ?? []) look(x.s, `the stop "${x.id ?? x.t}"`);
  // The texts of an inscription: the credit beside each is that of its own source.
  for (const k of ['text', 'texts'] as const) if (Array.isArray(rec.x?.[k])) (rec.x![k] as { s?: unknown }[]).forEach((x, i) => look(x?.s, `the text x.${k}[${i}]`));
  for (const [i, x] of (rec.said ?? []).entries()) look(x.s, `the sentence said[${i}]`);
  for (const x of rec.dated ?? []) look(x.s, `the date "${x.t}"`);
  if (rec.start) look(rec.start.s, 'the date "start"');
  if (rec.end) look(rec.end.s, 'the date "end"');

  // The fields without a place for a number of their own have it in `x.s`, by the name of the field.
  const given = rec.x?.s;
  if (given !== undefined && (typeof given !== 'object' || given === null || Array.isArray(given))) { out.push(`${rec.id}: x.s is no list of source numbers by field`); return out; }
  const at = (given ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(at)) if (!NUMBERED.includes(k)) out.push(`${rec.id}: x.s names the field "${k}", and it holds only ${NUMBERED.join(', ')}`);
  /** One number, a list of numbers (a sentence from two sources), or one of these for each part of the field. */
  const field = (s: unknown, what: string, parts?: string[]) => {
    if (Array.isArray(s) && s.length) { for (const one of s) look(one, what); return; }
    if (parts && s !== null && typeof s === 'object' && !Array.isArray(s)) {
      for (const p of parts) field((s as Record<string, unknown>)[p], `${what}, "${p}",`);
      for (const p of Object.keys(s)) if (!parts.includes(p)) out.push(`${rec.id}: x.s gives a source for ${what}, "${p}", which the record does not have`);
      return;
    }
    look(s, what);
  };
  const lines = rec.x?.chapter_lines;
  if (rec.desc) field(at.desc ?? rec.x?.ds, 'the description');
  if (rec.tie) field(at.tie, 'the line "tie"');
  if (rec.geo) field(at.geo ?? rec.x?.gs, 'the position');
  if (rec.ext && Object.keys(rec.ext).length) field(at.ext, 'the identifiers "ext"', Object.keys(rec.ext));
  // A summary with citation markers names its sources itself; the check `cites` reads them.
  if (typeof rec.x?.summary === 'string' && !/\{cite:/.test(rec.x.summary)) field(at.summary, 'the summary');
  if (lines && typeof lines === 'object') field(at.chapter_lines, 'the lines of the chapters', Object.keys(lines));
  return out;
}

/**
 * `x.facts_only` lists the sources under CC BY-SA from which a record takes facts alone, so that they do not count for the terms of its data file
 * (contracts/inscriptions.md, section 1a). Any words of such a source in the record make the list false, in whatever field they stand (`wordsOf`). `licence` gives the class of a source. Pure.
 */
export function factsOnlyFaults(rec: Rec, licence: (id: string) => string | undefined): string[] {
  const only = rec.x?.facts_only;
  if (only === undefined) return [];
  if (!Array.isArray(only) || !only.length || only.some((x) => typeof x !== 'string')) return [`${rec.id}: x.facts_only is a list of ids of sources`];
  const out: string[] = [];
  for (const id of only as string[]) {
    if (!rec.src.some((s) => s.id === id)) out.push(`${rec.id}: x.facts_only names ${id}, which is no source of the record`);
    else if (licence(id) !== 'cc-by-sa') out.push(`${rec.id}: x.facts_only names ${id}, which is not under CC BY-SA: the key is for such sources alone`);
  }
  for (const w of wordsOf(rec)) for (const id of w.sources) if (only.includes(id)) out.push(`${rec.id}: ${w.what} rests on ${id}, and x.facts_only says that the record takes facts alone from it`);
  return out;
}

/**
 * A record that stands under CC BY-SA because of a source, when that source does not say which version (`x.terms`, "CC BY-SA 4.0"): the name of the data file
 * and the credit would say less than the licence asks, or a version that nobody stated. A source that no such record uses may wait. Pure.
 */
export function versionFaults(rec: Rec, sources: ReadonlyMap<string, Rec>): string[] {
  return dataSources({ byId: sources } as unknown as Store, rec as unknown as R).filter((s) => {
    if (s.lic !== 'cc-by-sa') return false;
    const said = normaliseLicence((s.x as { terms?: string } | undefined)?.terms);
    return said.cls !== 'cc-by-sa' || !said.version;
  }).map((s) => `${rec.id}: its data is under the licence of ${s.id}, CC BY-SA, and x.terms of that source does not say which version (for example "CC BY-SA 4.0")`);
}

/** A record that takes more than facts from a source whose licence is closed or unknown. The build refuses it too (site/lib/licence.ts). Pure. */
export function closedFaults(rec: Rec, sources: ReadonlyMap<string, Rec>): string[] {
  if (rec.id.startsWith('source/') || rec.id.startsWith('media/')) return [];
  const store = { byId: sources, schema: { licences: schema('licences').classes } } as unknown as Store;
  return closedSources(store, rec as unknown as R).map((s) => closedFault(rec, s as unknown as R));
}

export const sourcesCheck: Check = {
  name: 'sources',
  about: 'every record has a source that exists; with two sources or more, every name, fact, edge, stop, date, description, position and identifier says which one it comes from; a source record has a title and a way to find the source; a record that takes facts alone from a source holds no words of it; a source under CC BY-SA that gives data or texts says the version',
  run() {
    const problems: Problem[] = [];
    const known = new Map<string, Rec>();
    eachLine((_f, _n, _t, rec, cls) => { if (cls === 'source' && rec?.id) known.set(rec.id, rec); });
    const sources = new Set(known.keys());
    eachLine((file, line, _t, rec, cls) => {
      if (rec?.id) for (const message of [...sourceFaults(rec, sources), ...factsOnlyFaults(rec, (id) => known.get(id)?.lic), ...(rec.src ? [...versionFaults(rec, known), ...closedFaults(rec, known)] : []), ...(cls === 'source' ? sourceRecordFaults(rec) : [])]) problems.push({ file, line, message });
    });
    return problems;
  },
};

// The content-safety check stands in a file of its own.
export { safetyCheck } from './hard-block.ts';
