// Which stored Wikidata entity becomes a record of the Wikidata tool, and why another does not. The tool and the
// report of what is left out (tools/dev/left-out.ts) ask the same function, so the report cannot say another
// reason than the one the tool acted on.
import { join } from 'node:path';
import { findBlocked } from '../../safety/blocked.ts';
import { country } from '../../lib/config.mjs';
import { classify, ids, isSite, moreEntities, val, type WdEntity, type WdLabel } from './wd.ts';
import { museumSchema, schema } from '../../lib/schema.ts';

/** The reasons, in the words of the brief of the report. */
export type Why = 'type not in the table' | 'type left out on purpose' | 'the content-safety block' | 'no English label' | 'another reason';

export type Verdict =
  | { keep: true; cls: string; kind: string }
  | { keep: false; why: Why; reason: string };

export type KeepRules = {
  classify: (e: WdEntity) => { cls: string; kind: string } | 'skip' | null;
  /** Entities that are left out by name (schema/wikidata-types.json, `out`), with the reason. */
  out: Map<string, string>;
  /** Kinds with many entities that are a name and a coordinate only. They need one more sign of substance. */
  thin: Set<string>;
  /** Entities that schema/wikidata-more.json asks for by name: a record or a page needs them, however little the source says. */
  asked: Set<string>;
  /** The museum's own caution (schema/caution.json). */
  keep: Set<string>;
  personDesc: RegExp;
  personOccupation: RegExp;
  eventDesc: RegExp;
  labelOf: (q: string) => string | undefined;
  /** The hard block: the properties that are read, and the referenced entities whose label names a listed organisation. */
  sensitive: string[];
  blockedRefs: Set<string>;
  /** The heads of the listed organisations, read from the organisations themselves: the item of a head often says nothing of it. */
  blockedHeads: Set<string>;
};

export const THIN = ['mosque', 'church', 'cemetery', 'street', 'building', 'coin', 'artefact', 'house', 'park', 'square',
  'tomb', 'mausoleum', 'figurine', 'vessel', 'amulet', 'statue', 'model', 'music', 'television-series', 'periodical',
  'government-body', 'institute', 'football-club', 'sports-club', 'bridge', 'cabinet'];

export const SENSITIVE_PROPS = ['P463', 'P102', 'P108', 'P106', 'P1344', 'P607', 'P793', 'P710', 'P39', 'P361', 'P138',
  'P921', 'P180', 'P54', 'P737', 'P1066', 'P112', 'P127',
  // P945 allegiance, P1416 affiliation.
  'P945', 'P1416'];

/** The properties by which an organisation names who leads it. The item of the head may not name the organisation back, so these are read on the side of the organisation. */
export const HEAD_PROPS: Readonly<Record<string, string>> = {
  P488: 'chairperson', P3975: 'general secretary', P169: 'chief executive officer', P1037: 'director / manager', P35: 'head of state', P6: 'head of government',
};
/** Everybody whom a listed organisation names as its head, today or before. */
export function headsOf(entities: Iterable<WdEntity>, blocked: ReadonlySet<string>): Set<string> {
  const out = new Set<string>();
  for (const e of entities) if (blocked.has(e.q)) for (const p of Object.keys(HEAD_PROPS)) for (const v of e.c[p] ?? []) { const q = val<unknown>(v); if (typeof q === 'string' && /^Q\d+$/.test(q)) out.add(q); }
  return out;
}

/** One more sign that an entity of a thin kind is more than a name and a point. */
export function substance(e: WdEntity): boolean {
  return Boolean(e.sl.en || e.sl.ar || e.c.P18 || e.c.P571 || e.c.P580 || e.c.P585 || e.c.P373 || e.c.P84 ||
    e.c.P112 || e.c.P88 || e.c.P1435 || e.c.P189 || e.c.P195);
}

const out = (why: Why, reason: string): Verdict => ({ keep: false, why, reason });

/**
 * Whether the Wikidata tool keeps a stored entity, and the class and kind it gets. An entity of the class `place`
 * is "kept" here: the places tool decides about it. The order of the tests is the order of the tool; the words of
 * `reason` are the lines of its statistics.
 */
export function verdict(e: WdEntity, r: KeepRules): Verdict {
  const c = r.classify(e);
  if (c === 'skip') return out('type left out on purpose', 'skip: type left out on purpose');
  if (!c) return out('type not in the table', 'skip: no mapped type');
  const { cls, kind } = c;
  if (cls === 'place') return { keep: true, cls, kind };
  if (r.out.has(e.q)) return out('type left out on purpose', `skip: an entity that the table names as not of the history of ${country().name}`);
  if (!e.en || /^Q\d+$/.test(e.en)) return out('no English label', 'skip: no English label');
  // A tomb with no article that the source types as an archaeological site is known to scholars: not thin.
  // An entity that schema/wikidata-more.json asks for has a record already, or a page that needs one.
  if (r.thin.has(kind) && !r.asked.has(e.q) && !substance(e) && !(cls === 'monument' && isSite(e))) return out('another reason', `skip: thin ${kind}`);
  if (cls === 'person') {
    if (!(e.sl.en || e.sl.ar || e.c.P39 || e.c.P97 || r.asked.has(e.q))) return out('another reason', 'skip: person with no article and no office');
    const occ = ids(e, 'P106').map((q) => r.labelOf(q) ?? '').join(' | ');
    if (!r.keep.has(e.q) && (r.personOccupation.test(occ) || r.personDesc.test(e.den ?? ''))) return out('another reason', 'skip: caution (the description of a person)');
  }
  if (cls === 'event' && !r.keep.has(e.q) && r.eventDesc.test(e.den ?? '')) return out('another reason', 'skip: caution (the description of an event)');
  if (r.sensitive.some((p) => ids(e, p).some((q) => r.blockedRefs.has(q)))) return out('the content-safety block', 'skip: content-safety (linked to a listed organisation)');
  if (r.blockedHeads.has(e.q)) return out('the content-safety block', 'skip: content-safety (the head of a listed organisation)');
  return { keep: true, cls, kind };
}

export type TypesFile = {
  map: string[][];
  skip: string[][];
  /** Entities with a class and a kind of their own: the Wikidata id, the label, the class, the kind, the reason. */
  named?: string[][];
  /** Entities left out by name: the Wikidata id, the label read from the stored file, the reason. */
  out?: string[][];
  /** Entities that are the same thing as a record of another source: the Wikidata id, the label, the id of the record, the reason. */
  same?: string[][];
};
export const typesFile = (): TypesFile => schema('wikidata-types');

type Caution = { keep: { wikidata: string }[]; person_desc: string; person_occupation: string; event_desc: string };
/**
 * A pattern of schema/caution.json. A pattern that is missing or empty matches every item, so every person and every event would be left out in
 * silence: the run stops. A museum that wants no such caution writes "(?!)", which matches nothing.
 */
export function cautionPattern(caution: Partial<Caution> | undefined, key: 'person_desc' | 'person_occupation' | 'event_desc'): RegExp {
  const text: unknown = caution?.[key];
  const stop = (why: string): never => { throw new Error(`schema/caution.json: "${key}" ${why}. It is the pattern of the words that leave an item out; a museum that wants none writes "(?!)"`); };
  if (typeof text !== 'string' || !text.trim()) return stop(text === undefined ? 'is missing' : 'is empty or no text');
  let pattern: RegExp;
  try { pattern = new RegExp(text, 'i'); } catch { return stop('is no regular expression'); }
  return pattern.test('') ? stop('matches an empty text, so it would leave out every item') : pattern;
}

/** The rules as the Wikidata tool applies them: the tables of `schema/`, the labels of the harvest, and its entities for the heads of the listed organisations. */
export function keepRules(labels: Map<string, WdLabel>, entities: Iterable<WdEntity>): KeepRules {
  const caution = museumSchema<Caution>('caution');
  // Referenced entities whose label names a listed organisation. An entity that points to one is left out.
  const blockedRefs = new Set<string>();
  for (const [q, l] of labels) {
    if (findBlocked([l.en, l.ar, l.den].filter(Boolean).join(' \n ')).length) blockedRefs.add(q);
  }
  return {
    classify,
    out: new Map((typesFile().out ?? []).map((row) => [row[0]!, row[2] ?? ''])),
    thin: new Set(THIN),
    asked: new Set((moreEntities() as string[][]).map((row) => row[0]!)),
    keep: new Set<string>((caution.keep ?? []).map((k: { wikidata: string }) => k.wikidata)),
    personDesc: cautionPattern(caution, 'person_desc'),
    personOccupation: cautionPattern(caution, 'person_occupation'),
    eventDesc: cautionPattern(caution, 'event_desc'),
    labelOf: (q) => labels.get(q)?.en,
    sensitive: SENSITIVE_PROPS,
    blockedRefs,
    blockedHeads: headsOf(entities, blockedRefs),
  };
}

/**
 * The reason for the report, for an entity that has no record. An entity that the rules keep and that still has
 * no record was stopped later: by the hard block on the words of the entity, by the places tool, or by a join to
 * a record that another source keeps under the same name.
 */
export function reasonOut(e: WdEntity, r: KeepRules, blockedWords: (text: string) => boolean): { why: Why; reason: string } {
  const v = verdict(e, r);
  if (!v.keep) return { why: v.why, reason: v.reason };
  if (blockedWords([e.en, e.ar, e.den, e.dar, ...(e.aen ?? []), ...(e.aar ?? [])].filter(Boolean).join(' \n '))) {
    return { why: 'the content-safety block', reason: 'skip: content-safety (the words of the entity)' };
  }
  if (v.cls === 'place') return { why: 'another reason', reason: `a place (${v.kind}): the places tool made no record of it` };
  return { why: 'another reason', reason: `the rules keep it as ${v.cls}/${v.kind}, and no record has its Wikidata id` };
}
