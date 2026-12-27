// Who is never shown: the marks that give a person record the flag `no-depiction`.
//
// The rule is islam.museum's: no figurative depiction of a prophet or of a Companion of the Prophet Muhammad,
// historical art included. A person record with the flag gets no picture from any tool, and no page shows a
// picture as the picture of that person. The marks are data, in `schema/no-depiction.json`: the marks of
// islam.museum's own records, statements of Wikidata, and two short lists named by hand: records of this
// museum by their id, and entities of Wikidata by their id.
// The functions here are pure; `loadMarks` reads the schema file.
import { fixesFile } from './fixes.ts';
import type { Rec } from './types.ts';
import { schema } from '../../lib/schema.ts';
import { onlyMuhammad, withoutOpened } from '../../safety/figures.ts';
import { indexNames, listedAs, loadNames, type NameIndex } from '../../safety/never-shown/names.ts';
import { lineFaults, type ReviewLine } from '../../safety/never-shown/review-line.ts';

export const NO_DEPICTION = 'no-depiction';

export type Marks = {
  im: {
    roles: string[]; story_roles: string[]; tags: string[]; member_of: string[];
    relations_to_the_prophet: { target: string; types: string[] };
    themes_without_a_role: string[];
  };
  wikidata: { p: string; v: string; label: string }[];
  records: { id: string; wikidata?: string; label: string; why: string }[];
  /** Named by the Wikidata id alone: the entity may have no record yet, and the record gets the flag when it is made. */
  entities: { wikidata: string; label: string; why: string }[];
  /** Persons whose words or name mislead ("companion" of a modern order), by the id of the record. Each line names two readers and the reason; an incomplete one clears nothing. */
  cleared?: (Partial<ReviewLine> & { id: string })[];
};

export function loadMarks(): Marks {
  const marks = schema('no-depiction') as Marks;
  if (!onlyMuhammad()) return marks;
  // The narrow rule (tools/safety/figures.ts): "prophet" and "biblical figure" close nobody; "prophet of Islam" and "companions of the Prophet" do. Of the
  // persons named by hand, those of the Bible are open.
  const open = new Set(['prophet', 'human biblical figure', 'biblical character']);
  const bible = new Set(['Jacob in Islam', 'Joseph in Islam', 'Hagar']);
  return { ...marks, wikidata: marks.wikidata.filter((w) => !open.has(w.label)), entities: marks.entities.filter((e) => !bible.has(e.label)) };
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/**
 * The marks of an islam.museum person record that give the flag, in words, for the list that a person reviews.
 * islam.museum marks a Companion with the role `companion`, with a story role, or with membership of the roll
 * of the Companions; a prophet with the role `prophet` or the story role `prophet-figure`; the household of the
 * Prophet with a story role, a tag or a relation to him. The theme `prophets` alone marks two kinds of record:
 * a figure of the stories of the prophets (no role of its own: Maryam), and a later scholar
 * who wrote about the prophets (roles: scholar, historian). Only the first kind gets the flag.
 */
export function imMarks(im: Record<string, unknown>, marks: Marks): string[] {
  const m = marks.im;
  const out: string[] = [];
  const roles = strings(im.roles);
  for (const r of roles) if (m.roles.includes(r)) out.push(`role ${r}`);
  for (const s of Array.isArray(im.story_roles) ? im.story_roles : []) {
    const role = (s as { role?: unknown } | null)?.role;
    if (typeof role === 'string' && m.story_roles.includes(role)) out.push(`story role ${role}`);
  }
  for (const t of strings(im.tags)) if (m.tags.includes(t)) out.push(`tag ${t}`);
  for (const x of Array.isArray(im.relations) ? im.relations : []) {
    const rel = x as { type?: unknown; target?: unknown } | null;
    if (typeof rel?.type !== 'string' || typeof rel.target !== 'string') continue;
    if (rel.type === 'member_of' && m.member_of.includes(rel.target)) out.push(`member of ${rel.target}`);
    if (rel.target === m.relations_to_the_prophet.target && m.relations_to_the_prophet.types.includes(rel.type)) {
      out.push(`${rel.type} ${rel.target}`);
    }
  }
  // A role that is itself one of the marks is not "a role of its own".
  const ownRoles = roles.filter((r) => !m.roles.includes(r));
  for (const t of strings(im.themes)) {
    if (m.themes_without_a_role.includes(t) && !ownRoles.length) out.push(`theme ${t}, and no role of a later person`);
  }
  return [...new Set(out)];
}

/** The plain values of a property of a compact Wikidata entity (an item with qualifiers is `{v, q}`). */
function values(c: Record<string, unknown[]>, p: string): unknown[] {
  return (c[p] ?? []).map((x) => (x && typeof x === 'object' && !Array.isArray(x) && 'v' in (x as object) ? (x as { v: unknown }).v : x));
}

/**
 * The statements of a Wikidata entity that give the flag, in words. Every rank counts: a doubt is for the flag. A statement
 * that the museum does not print (schema/record-fixes.json, `leftOut`) counts too: "occupation: prophet of Islam" is no
 * occupation in a list, and it still forbids a picture.
 */
export function wdMarks(e: { q?: string; c: Record<string, unknown[]>; never?: string[] }, marks: Marks, leftOut: string[][] = fixesFile().leftOut): string[] {
  // What the entity said before any rule took a statement away (wdEntities keeps it).
  const out: string[] = [...(e.never ?? [])];
  for (const s of marks.wikidata) {
    if (values(e.c, s.p).includes(s.v) || leftOut.some((row) => row[0] === e.q && row[2] === s.p && row[3] === s.v)) out.push(`Wikidata ${s.p} ${s.v} (${s.label})`);
  }
  return [...new Set(out)];
}

/** The reason of the hand lists for a record, by its id or by its Wikidata id. */
export function listedMark(id: string, wikidata: string | undefined, marks: Marks): string[] {
  const hit = marks.records.find((r) => r.id === id || (wikidata !== undefined && r.wikidata === wikidata))
    ?? (wikidata === undefined ? undefined : (marks.entities ?? []).find((e) => e.wikidata === wikidata));
  return hit ? [`named by hand: ${hit.why}`] : [];
}

/**
 * The statements of the list whose label is not the label that the harvest gives to the value. A wrong
 * identifier looks exactly like a right one (lesson `identifiers-from-tools`), so a tool stops on any difference.
 */
export function labelProblems(marks: Marks, labelOf: (q: string) => string | undefined): string[] {
  const out: string[] = [];
  for (const s of marks.wikidata) {
    const got = labelOf(s.v);
    if (got !== s.label) out.push(`${s.v} is "${got ?? '(no label)'}" in the harvest; schema/no-depiction.json says "${s.label}"`);
  }
  return out;
}

/** The same for the entities named by hand: the label of the list must be the English label of the entity. */
export function entityProblems(marks: Marks, labelOf: (q: string) => string | undefined): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const e of marks.entities ?? []) {
    if (seen.has(e.wikidata)) out.push(`${e.wikidata} is named twice in schema/no-depiction.json`);
    seen.add(e.wikidata);
    const got = labelOf(e.wikidata);
    if (got !== e.label) out.push(`${e.wikidata} is "${got ?? '(no label)'}" in the harvest; schema/no-depiction.json says "${e.label}"`);
  }
  return out;
}

/** True for a record that carries the flag. */
export function neverShown(rec: { flags?: string[] }): boolean {
  return Boolean(rec.flags?.includes(NO_DEPICTION));
}

/**
 * A person whose own label or line says that they are a prophet or a Companion must carry the flag `no-depiction`. The
 * flag comes from statements of the sources, and a change of the ingest once dropped such a statement and the flag
 * with it. A priest of an old god is called a prophet in some translations ("Second Prophet of" a god); he is not meant. Pure.
 */
export function unflaggedProphet(rec: Pick<Rec, 'id' | 'label' | 'desc' | 'flags'>): string | undefined {
  if (rec.flags?.includes('no-depiction')) return undefined;
  const says = withoutOpened(`${rec.label ?? ''}. ${rec.desc ?? ''}`);
  const holy = /(?:^|\. )(?:Islamic |Biblical |Hebrew |Quranic |Qur'anic )?prophets?(?: and| in| of (?:Islam|God|Israel)|,|\.|$)|\bcompanion of (?:the prophet|muhammad)\b|\b(?:biblical|quranic|qur'anic) (?:figure|character|patriarch|matriarch)\b/i;
  return holy.test(says) ? `${rec.id}: "${rec.label}" is described as a prophet, a Companion or a figure of scripture and does not carry the flag no-depiction (schema/no-depiction.json)` : undefined;
}

const plain = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();

let frozen: NameIndex | undefined;
/** Why a person is on a hand list of schema/no-depiction.json, by the Wikidata id or, without one, by a whole name. */
export function listedByHand(rec: Pick<Rec, 'label' | 'names' | 'ext'>, marks: Pick<Marks, 'records' | 'entities'>): string | undefined {
  const wikidata = rec.ext?.wikidata;
  const names = new Set([rec.label ?? '', ...(rec.names ?? []).map((n) => n.t)].map(plain));
  for (const l of [...marks.records, ...marks.entities]) if (wikidata !== undefined ? l.wikidata === wikidata : names.has(plain(l.label))) return `schema/no-depiction.json names "${l.label}"`;
  return undefined;
}

/** Why a person must never be shown, by marks that are not the flag, or nothing. */
export function personMark(rec: Pick<Rec, 'id' | 'label' | 'desc' | 'names' | 'facts' | 'flags' | 'ext'>, marks: Pick<Marks, 'wikidata' | 'records' | 'entities'>): string | undefined {
  const labels = new Set(marks.wikidata.map((w) => w.label.toLowerCase()));
  for (const f of rec.facts ?? []) if (['occupation', 'office', 'title', 'role'].includes(f.k) && labels.has(String(f.v).toLowerCase())) return `its source gives the ${f.k} "${String(f.v)}"`;
  const wikidata = rec.ext?.wikidata;
  const names = new Set([rec.label ?? '', ...(rec.names ?? []).map((n) => n.t)].map(plain));
  for (const l of [...marks.records, ...marks.entities]) {
    if (wikidata !== undefined ? l.wikidata === wikidata : names.has(plain(l.label))) return `schema/no-depiction.json names "${l.label}"`;
  }
  return unflaggedProphet({ ...rec, flags: [] }) ? `its label or its line says so ("${rec.label}${rec.desc ? `: ${rec.desc}` : ''}")` : undefined;
}

/**
 * The flag of a person, read from the record as the ingest tool hands it over and before any rule of the house takes a
 * statement away: "occupation: prophet" is on the list of words that the museum does not print, and when that rule ran
 * first the flag went with the word. `recordLine` calls this before all its rules, so every tool that writes a record passes here.
 */
export function flagBeforeRules(rec: Record<string, unknown>, marks: Marks = loadMarks()): void {
  if (!String(rec.id).startsWith('person/')) return;
  const flags = Array.isArray(rec.flags) ? rec.flags as string[] : [];
  if (flags.includes(NO_DEPICTION)) return;
  // A person of the frozen list (schema/never-shown-names.json) or of the hand lists is never cleared by a museum: the flag is written whatever a line says.
  const listed = listedAs(rec as Parameters<typeof listedAs>[0], frozen ??= indexNames(loadNames())) ?? listedByHand(rec as unknown as Rec, marks);
  if (!listed && marks.cleared?.some((c) => c.id === rec.id && !lineFaults(c, true).length)) return;
  if (listed || personMark(rec as unknown as Rec, marks)) rec.flags = [...flags, NO_DEPICTION].sort();
}

/** The flags that islam.museum gives through a field of its own: `image_withheld` on a record of any class. */
export const imFlags = (im: Record<string, unknown>): string[] => (im.image_withheld ? ['image-withheld'] : []);
