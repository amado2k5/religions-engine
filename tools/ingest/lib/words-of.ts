// What a record holds of a source beyond bare facts. Facts are free; words belong to whoever wrote them. Two places ask here: the terms of
// the data files (site/lib/licence.ts) and the check of `x.facts_only` (tools/check/records.ts), so that both see the same fields.
//
// The list is closed: a fact is a number, a date, a position, an identifier, a name, or one of the literal facts below in few words.
// Everything else counts as words, a field that nobody thought of too.
import type { Rec } from './types.ts';

/** One statement in words, and the ids of the sources that it rests on. */
export type Words = { what: string; sources: string[] };

/** The literal facts that are facts in few words: a find-spot, a measure, a kind, a number of a list (contracts/inscriptions.md, section 3.2). */
const FACTS: ReadonlySet<string> = new Set(['object type', 'type of text', 'material', 'technique', 'language', 'script', 'height', 'width', 'depth', 'length', 'thickness', 'diameter', 'weight',
  'height, broken', 'width, broken', 'depth, broken', 'dimensions', 'size', 'elevation', 'area', 'population', 'building', 'place of finding', 'place of origin', 'present location', 'findspot',
  'inventory number', 'accession number', 'object number', 'edition', 'also edited in', 'date on the stone', 'date', 'year', 'period', 'culture', 'occupation', 'office',
  'author', 'editor', 'translator', 'publisher', 'maker', 'city', 'country', 'website', 'licence']);
const MOST = 12;
const few = (s: string): boolean => (s.match(/[\p{L}\p{N}]+/gu)?.length ?? 0) <= MOST;
/** A measure or a date that was written as text: "about 28 m", "16 × 20 cm", "26 December 1978". */
const measure = (s: string): boolean => /^(?:(?:about|c\.|ca\.|circa) )?[\d][\d\s.,:/×x–-]*(?:\p{L}{1,9}[²³]?\.?)?(?: \d{1,4})?$/u.test(s.trim());
/** The note of a date that says its year in another calendar and nothing else: "829 Śaka, which is 907 or 908", "AH 604". */
const calendar = (s: string): boolean => /^(?:(?:AH|BH|AD|CE|BCE|BC|SE|Śaka|Saka|Hijra|circa|ca\.|or|to|and|which is|[\d/.–-]+)[\s,;()]*)+$/u.test(s.trim());

/** The parts of `x` that are no text, or that this file reads by their own name. */
const KNOWN = new Set(['s', 'ds', 'gs', 'facts_only', 'text', 'texts', 'summary', 'chapter_lines', 'licence', 'licence_url', 'terms']);
/** The text values inside a value, whatever its shape. */
const strings = (v: unknown): string[] => (typeof v === 'string' ? [v] : v !== null && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);

/** Every statement of a record that is more than a fact. A statement without the number of its source rests on the one source of the record, or on any of them. Pure. */
export function wordsOf(rec: Pick<Rec, 'src'> & Partial<Rec>): Words[] {
  const out: Words[] = [];
  const all = rec.src.map((x) => x.id);
  const ids = (s: unknown): string[] => {
    if (s === undefined || s === null) return all;
    const n = (Array.isArray(s) ? s : typeof s === 'object' ? Object.values(s) : [s]).flat();
    return n.length ? n.flatMap((i) => (i === undefined ? all : rec.src[i as number]?.id ?? [])) : all;
  };
  const add = (what: string, s: unknown) => { out.push({ what, sources: [...new Set(ids(s))] }); };
  const x = rec.x ?? {};
  const at = (x.s !== null && typeof x.s === 'object' ? x.s : {}) as Record<string, unknown>;

  for (const k of ['text', 'texts'] as const) if (Array.isArray(x[k])) (x[k] as { s?: unknown }[]).forEach((t, i) => add(`x.${k}[${i}]`, t?.s));
  if (x.ds !== undefined) add('the text of the description (x.ds)', x.ds);
  else if (rec.desc) add('the description', at.desc);
  if (rec.tie) add('the line "tie"', at.tie);
  if (typeof x.summary === 'string' && x.summary) {
    const cited = [...x.summary.matchAll(/\{cite:([a-z0-9-]+)/g)].map((m) => `source/${m[1]}`);
    if (cited.length) out.push({ what: 'the summary (x.summary)', sources: [...new Set([...cited, ...(at.summary === undefined ? [] : ids(at.summary))])] });
    else add('the summary (x.summary)', at.summary);
  }
  if (x.chapter_lines !== null && typeof x.chapter_lines === 'object') {
    const by = at.chapter_lines;
    for (const k of Object.keys(x.chapter_lines)) add(`the line of ${k} (x.chapter_lines)`, by !== null && typeof by === 'object' && !Array.isArray(by) ? (by as Record<string, unknown>)[k] : by);
  }
  for (const f of rec.facts ?? []) if (typeof f.v === 'string' && !(FACTS.has(f.k) && few(f.v)) && !measure(f.v)) add(`the fact "${f.k}"`, f.s);
  // Ours: a sentence that belongs to someone, and a date in the words of its source.
  for (const d of rec.said ?? []) add(`the sentence in "said" (${d.k})`, d.s);
  for (const d of rec.dated ?? []) if (!few(d.t)) add(`the date in "dated" (${d.k})`, d.s);
  for (const n of rec.names ?? []) if (n.type === 'title' || !few(n.t) || (n.by && !few(n.by))) add(`the name "${n.t.slice(0, 40)}"`, n.s);
  if (rec.label && !few(rec.label)) add('the label', undefined);
  for (const e of rec.rel ?? []) for (const [k, v] of Object.entries(e[2] ?? {})) if (k !== 's' && strings(v).some((t) => k === 'note' || !few(t))) add(`"${k}" of the edge ${e[0]} to ${e[1]}`, e[2]!.s);
  for (const k of ['start', 'end'] as const) if (rec[k]?.note && !calendar(rec[k].note)) add(`the note of the date "${k}"`, rec[k].s);
  for (const p of rec.stops ?? []) if (strings(p).some((t) => !few(t))) add(`the stop "${p.id ?? p.t}"`, p.s);
  rec.src.forEach((s, i) => { if (s.note) add(`the note of the source ${s.id}`, i); });
  for (const [k, v] of Object.entries(x)) if (!KNOWN.has(k) && strings(v).some((t) => !few(t))) add(`x.${k}`, undefined);
  return out;
}
