// What a person wrote for the museum in its folder ingest/, and what the gate puts on the records from it (docs/engineering/03-data-and-ingest.md, section 7a):
//
//   ingest/alt.json          the alternative text of a picture, as `x.alt`
//   ingest/unit-lines.json   a line for each age of an administrative unit, with its source, as `x.chapter_lines` on the place record of the unit
//   ingest/frames.json       the editorial frame of a record that an importer makes, as `x.frame`, with the flag `below-floor` until two readers have read its page
//   schema/admin.json        `record` of a unit: the place record that stands for it, which gets the key of the unit (`x[<unit_key>]`)
//
// The files decide: what one of them does not say any more goes from the record too. A mistake in a file stops the run before anything is written.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { perspectives, PERSPECTIVES_FILE, readPageReviews, type Perspectives } from '../../../site/lib/frames.ts';
import { entriesOf } from '../../check/hard-block.ts';
import { ownWords, voiceFaults, type OwnVoice } from '../../check/own-voice.ts';
import { ROOT } from '../../lib/paths.ts';
import { schema } from '../../lib/schema.ts';
import { ADMIN, adminList, recordFaults, unitOf, type AdminList, type Holdings, type Unit } from '../../lib/units.ts';
import { CHAPTERS } from './chronology.ts';
import { withoutRows } from './ledger.ts';
import type { LostRow } from './reports.ts';
import type { Rec, Src } from './types.ts';

export const ALT = 'ingest/alt.json';
export const LINES = 'ingest/unit-lines.json';
export const FRAMES = 'ingest/frames.json';
/** The rows of `src` that the gate adds for the lines have this note, so that it finds them again. The page prints it. */
export const LINE_NOTE = 'Read for a line on this place in one age';
export const ALT_SIGNS = [20, 160] as const;
export const LINE_SIGNS = 200;

export type Line = { line: string; src: string; at: string } | { none: true };
export type OwnWords = { alt: Map<string, { title: string; alt: string }>; admin: AdminList; lines: Map<string, Map<string, Line>>;
  /** The slug of the frame by the id of the record, and the pages for which content/reviews/pages.json holds a sound line of two readers. */
  frames: Map<string, string>; read: ReadonlySet<string> };
/** A record of a list by hand (ingest/selected/) says its frame in the list. */
export const ofList = (by: string | undefined): boolean => Boolean(by?.startsWith('ingest/selected-'));
const WAITS = 'below-floor';

const signs = (s: string): number => [...s].length;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** One text of the museum's own: whole, on one line, in its own voice, and with no name of the hard block. No message says a blocked name. */
function textFaults(file: string, what: string, text: unknown, least: number, most: number, list: OwnVoice): string[] {
  if (typeof text !== 'string' || !text.trim()) return [`${what} has no text`];
  const out: string[] = [];
  if (text !== text.trim() || /[\n\r\t]/.test(text)) out.push(`${what} is one line without a space before or after it`);
  if (signs(text) < least || signs(text) > most) out.push(`${what} has ${signs(text)} signs; it has ${least > 1 ? `${least} to ${most}` : `at most ${most}`}`);
  const hits = entriesOf(text);
  // The words are not repeated: only the number of the entry is said.
  if (hits.length) return [`${what} names a listed organisation (entry ${hits.join(', ')} of the content-safety rule)`];
  return [...out, ...voiceFaults([{ file, what, text: ownWords(text) }], list).map((p) => p.message)];
}

/** What is wrong with the rows of ingest/alt.json. Pure. */
export function altFaults(rows: unknown, list: OwnVoice): string[] {
  if (!Array.isArray(rows)) return ['the file is a list of rows ["media/<id>", "<title of the file>", "<alt text>"]'];
  const seen = new Set<string>();
  return rows.flatMap((row: unknown, i) => {
    if (!Array.isArray(row) || row.length !== 3 || !row.every((x) => typeof x === 'string')) return [`row ${i + 1} is not ["media/<id>", "<title of the file>", "<alt text>"]`];
    const [id, title, alt] = row as [string, string, string];
    if (!/^media\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) return [`row ${i + 1}: ${JSON.stringify(id)} is no id of a picture (media/…)`];
    const twice = seen.has(id);
    seen.add(id);
    return [...(twice ? [`${id} has two rows`] : []), ...(title.trim() ? [] : [`${id}: the row does not say the title of the file`]), ...textFaults(ALT, `the alt text of ${id}`, alt, ...ALT_SIGNS, list)];
  });
}

/** What is wrong with ingest/frames.json, beside what only the records can say. Pure. */
export function frameFaults(file: unknown, known: Perspectives['frames']): string[] {
  if (!isObj(file)) return ['the file is { "<id of the record>": "<slug of the frame>" }'];
  const slugs = new Set(Object.values(known).map((f) => f.frame));
  const classes = schema<{ classes: Record<string, { page?: boolean }> }>('classes').classes;
  return Object.entries(file).flatMap(([id, frame]) => {
    if (!/^[a-z]+\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) return [`${JSON.stringify(id)} is no id of a record`];
    if (id.startsWith('story/')) return [`${id} is a story: its frame stands in ${PERSPECTIVES_FILE} alone`];
    if (classes[id.slice(0, id.indexOf('/'))]?.page !== true) return [`${id}: a record of this class has no page, so no frame can stand on one`];
    if (typeof frame !== 'string' || !slugs.has(frame)) return [`${id}: ${PERSPECTIVES_FILE} knows no frame ${JSON.stringify(frame)}`];
    const of = Object.hasOwn(known, id) ? known[id]!.frame : undefined;
    return of === frame ? [] : [`${id}: ${PERSPECTIVES_FILE} ${of ? `puts it under the frame "${of}", and not under "${frame}"` : `has the frame "${frame}", and not for this record`}`];
  });
}

/** What is wrong with ingest/unit-lines.json, beside what only the records can say. Pure. */
export function lineFaults(file: unknown, admin: AdminList, chapters: readonly string[], list: OwnVoice): string[] {
  const form = '{ "v": 1, "lines": { "<value of unit_key>": { "<chapter id>": { "line", "src", "at" } or { "none": true } } } }';
  if (!isObj(file) || file.v !== 1 || !isObj(file.lines)) return [`the file is ${form}`];
  if (!admin.unit_key || !admin.units?.length) return [`${ADMIN} names no units ("unit_key" and "units"), so no line can stand`];
  return Object.entries(file.lines).flatMap(([unit, of]) => {
    const rows = admin.units!.filter((u) => u.unit === unit);
    if (!rows.length) return [`"${unit}" is no unit of ${ADMIN}`];
    if (rows.length > 1) return [`"${unit}" is the key of ${rows.length} units of ${ADMIN}: a line does not say for which it stands`];
    if (!isObj(of)) return [`the unit "${unit}" holds its lines by the id of the chapter`];
    return Object.entries(of).flatMap(([chapter, x]) => {
      const what = `the line of ${rows[0]!.name} for ${chapter}`;
      if (!chapters.includes(chapter)) return [`${what}: there is no such chapter`];
      if (!isObj(x)) return [`${what} is no line: ${form}`];
      if ('none' in x) return x.none === true && Object.keys(x).length === 1 ? [] : [`${what} says "none" and more: it is { "none": true } alone, or a line with its source`];
      return [...textFaults(LINES, what, x.line, 1, LINE_SIGNS, list),
        ...(typeof x.src === 'string' && /^source\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x.src) ? [] : [`${what} names no source ("src": "source/…")`]),
        ...(typeof x.at === 'string' && x.at.trim() ? [] : [`${what} does not say where in the source it was read ("at")`])];
    });
  });
}

const fileOf = (name: string): unknown => {
  const at = join(ROOT, name);
  if (!existsSync(at)) return undefined;
  try { return JSON.parse(readFileSync(at, 'utf8')) as unknown; } catch (e) { throw new Error(`${name} is no JSON: ${(e as Error).message}`); }
};
const stop = (file: string, faults: readonly string[]): void => { if (faults.length) throw new Error(`${file}:\n  ${faults.join('\n  ')}`); };

/** The files as they are today. A mistake stops the run. */
export function readOwnWords(): OwnWords {
  const list = schema<OwnVoice>('own-voice');
  const admin = adminList();
  stop(ADMIN, recordFaults(admin));
  const [alt, lines, frames] = [fileOf(ALT), fileOf(LINES), fileOf(FRAMES)];
  if (frames !== undefined) stop(FRAMES, frameFaults(frames, perspectives().frames ?? {}));
  if (alt !== undefined) stop(ALT, altFaults(alt, list));
  if (lines !== undefined) stop(LINES, lineFaults(lines, admin, CHAPTERS.map((c) => c.id), list));
  return {
    frames: new Map(Object.entries((frames ?? {}) as Record<string, string>)), read: new Set(frames === undefined ? [] : readPageReviews().entries.map((e) => e.id)),
    admin, alt: new Map(((alt ?? []) as [string, string, string][]).map(([id, title, text]) => [id, { title, alt: text }])),
    lines: new Map(Object.entries((lines as { lines: Record<string, Record<string, Line>> } | undefined)?.lines ?? {}).map(([unit, of]) => [unit, new Map(Object.entries(of))])),
  };
}

/** Without the flag of a page that waits for its readers. */
function withoutWait(rec: Rec): Rec {
  if (!rec.flags?.includes(WAITS)) return rec;
  const { flags, ...rest } = rec;
  const more = flags.filter((f) => f !== WAITS);
  return more.length ? { ...rest, flags: more } : rest;
}
/** The record as its importer gave it: without the alternative text, without the frame and its flag, and without the lines, their sources and the ages without a record that the files gave. Pure. */
export function undressed(rec: Rec): Rec {
  let out = rec;
  if (rec.x?.frame !== undefined && !ofList(rec.prov?.by)) {
    const { frame: _frame, ...x } = rec.x;
    const { x: _x, ...rest } = withoutWait(rec);
    out = Object.keys(x).length ? { ...rest, x } : rest;
  }
  const rows = new Set(rec.src.flatMap((s, i) => (s.note === LINE_NOTE ? [i] : [])));
  if (rows.size && rows.size < rec.src.length) out = withoutRows(out, rows) ?? out;
  if (out.x?.alt === undefined && out.x?.chapter_none === undefined) return out;
  const { alt: _alt, chapter_none: _none, ...x } = out.x;
  const { x: _x, ...rest } = out;
  return Object.keys(x).length ? { ...rest, x } : rest;
}

/** Every statement of a record with one source, with the number of that source: a second one comes in, and then each must say which is its own. */
function numbered(rec: Rec): Rec {
  if (rec.src.length !== 1) return rec;
  const s0 = <T extends { s?: number }>(v: T): T => (v.s === undefined ? { ...v, s: 0 } : v);
  const x = rec.x ?? {};
  const s = { ...(x.s as Record<string, unknown> | undefined) };
  if (rec.desc && x.ds === undefined) s.desc ??= 0;
  if (rec.tie) s.tie ??= 0;
  if (rec.geo && x.gs === undefined) s.geo ??= 0;
  if (rec.ext && Object.keys(rec.ext).length) s.ext ??= 0;
  if (typeof x.summary === 'string' && !/\{cite:/.test(x.summary)) s.summary ??= 0;
  if (x.chapter_lines) s.chapter_lines ??= 0;
  return {
    ...rec, ...(rec.names ? { names: rec.names.map(s0) } : {}), ...(rec.facts ? { facts: rec.facts.map(s0) } : {}), ...(rec.stops ? { stops: rec.stops.map(s0) } : {}),
    ...(rec.rel ? { rel: rec.rel.map((e): typeof e => [e[0], e[1], s0((e[2] ?? {}) as { s?: number }) as Record<string, unknown>]) } : {}),
    ...(rec.start ? { start: s0(rec.start) } : {}), ...(rec.end ? { end: s0(rec.end) } : {}), x: { ...x, ...(Object.keys(s).length ? { s } : {}) },
  };
}

/** What only the records can say. `source`: whether a record of a source is there. `held`: what the museum holds in the units. */
export type Around = { source(id: string): boolean; held: Holdings };

/**
 * A record with what the files say of it today. A row that does not fit its record stops the run: a title that is not the title of the picture, a record of
 * another kind than its unit, a line for an age on which the importer has one already. An entry { "none": true } is not put on when the museum holds a record there. Pure.
 */
export function dressed(given: Rec, own: OwnWords, around: Around): Rec {
  let rec = undressed(given);
  const frame = own.frames.get(rec.id);
  if (frame) {
    if (ofList(rec.prov?.by)) throw new Error(`${FRAMES}: ${rec.id} comes from a list by hand, which says the frame itself ("x": { "frame": … } in ingest/selected/). Nothing was written.`);
    // Until two readers have read the page it is none, whatever a build makes of the record. The file decides on the flag, not the importer.
    rec = { ...withoutWait(rec), x: { ...rec.x, frame } };
    if (!own.read.has(rec.id)) rec = { ...rec, flags: [...(rec.flags ?? []), WAITS] };
  }
  const picture = own.alt.get(rec.id);
  if (picture) {
    if (picture.title.normalize('NFC') !== rec.label.normalize('NFC')) throw new Error(`${ALT}: the row of ${rec.id} says the title "${picture.title}", and the picture has the title "${rec.label}": is it the right picture? Nothing was written.`);
    return { ...rec, x: { ...rec.x, alt: picture.alt } };
  }
  const { unit_key: key, units = [] } = own.admin;
  if (!key || !rec.id.startsWith('place/')) return rec;
  const named = units.find((u) => u.record === rec.id);
  if (named) {
    if (named.kind !== rec.kind) throw new Error(`${ADMIN}: the unit ${named.name} is a ${named.kind}, and its record ${rec.id} is a ${rec.kind}. Nothing was written.`);
    rec = { ...rec, x: { ...rec.x, [key]: named.unit } };
  } else if (units.some((u) => u.record && u.kind === rec.kind && u.unit === rec.x?.[key])) {
    // The list names another record for the unit: two records of one unit would each be half of it.
    const { [key]: _unit, ...x } = rec.x!;
    const { x: _x, ...rest } = rec;
    return Object.keys(x).length ? { ...rest, x } : rest;
  }
  const unit = unitOf(rec, own.admin);
  const lines = unit && own.lines.get(unit.unit);
  if (!unit || !lines?.size) return rec;
  const says = [...lines].filter((x): x is [string, Exclude<Line, { none: true }>] => 'line' in x[1] && around.source(x[1].src)).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const had = (rec.x?.chapter_lines ?? {}) as Record<string, string>;
  const twice = [...lines.keys()].filter((c) => had[c]?.trim());
  if (twice.length) throw new Error(`${LINES}: ${rec.id} has a line for ${twice.join(', ')} from its importer already: one of the two must go. Nothing was written.`);
  const none = [...lines].filter(([c, x]) => 'none' in x && !around.held.of(unit.unit, c).length).map(([c]) => c).sort();
  if (none.length) rec = { ...rec, x: { ...rec.x, chapter_none: none } };
  if (!says.length) return rec;
  rec = numbered(rec);
  const src: Src[] = [...rec.src];
  const at = rec.x?.s as Record<string, unknown> | undefined;
  // One number for all lines of the importer becomes one for each.
  const before = at?.chapter_lines;
  const from: Record<string, unknown> = isObj(before) ? { ...before } : Object.fromEntries(Object.keys(had).map((c) => [c, before]).filter(([, n]) => n !== undefined));
  for (const [chapter, l] of says) {
    let n = src.findIndex((s) => s.note === LINE_NOTE && s.id === l.src && s.loc === l.at);
    if (n < 0) n = src.push({ id: l.src, loc: l.at, note: LINE_NOTE }) - 1;
    from[chapter] = n;
  }
  return { ...rec, src, x: { ...rec.x, chapter_lines: { ...had, ...Object.fromEntries(says.map(([c, l]) => [c, l.line])) }, s: { ...at, chapter_lines: from } } };
}

/** What is wrong when every step has run: a row whose record is not there, a line whose source is not there. `lostLines` says it, and names no row on the screen. Pure. */
export function missingRows(own: OwnWords, get: (id: string) => Rec | undefined): LostRow[] {
  const out: LostRow[] = [];
  for (const id of own.alt.keys()) if (!get(id)) out.push({ file: ALT, row: `there is no picture ${id}` });
  for (const id of own.frames.keys()) if (!get(id)) out.push({ file: FRAMES, row: `there is no record ${id}` });
  for (const u of own.admin.units ?? []) if (u.record && !get(u.record)) out.push({ file: ADMIN, row: `the unit ${u.name} names the record ${u.record}, and there is no such record` });
  const lost = new Set([...own.lines.values()].flatMap((of) => [...of.values()].flatMap((l) => ('line' in l && !get(l.src) ? [l.src] : []))));
  for (const id of [...lost].sort()) out.push({ file: LINES, row: `a line rests on ${id}, and there is no such source` });
  return out;
}

/** What is said and stops nothing: a unit with lines and no record yet, and an entry { "none": true } where the museum holds a record. Pure. */
export function openWords(own: OwnWords, recs: readonly Rec[], held: Holdings): string[] {
  const out: string[] = [];
  const ids = new Set([...recs].map((r) => r.id));
  // A row without a record is not named here: when not every step has run, nobody has asked why it is missing.
  for (const id of own.frames.keys()) if (ids.has(id) && !own.read.has(id)) out.push(`${FRAMES}: ${id} has no page before two readers have read it (content/reviews/pages.json); then run the import again`);
  const there = new Set(recs.flatMap((r) => unitOf(r, own.admin)?.unit ?? []));
  for (const [unit, of] of own.lines) {
    const u = own.admin.units!.find((x) => x.unit === unit) as Unit;
    if (!there.has(unit)) out.push(`${LINES}: ${u.name} has lines and no record yet: name its record in ${ADMIN} ("record"); museum unit-lines proposes`);
    for (const [chapter, l] of of) { const n = held.of(unit, chapter).length; if ('none' in l && n) out.push(`${LINES}: ${u.name} says "none" for ${chapter}, and the museum holds ${n} record(s) there: write a line (museum unit-lines --fill takes the entry away)`); }
  }
  return out;
}
