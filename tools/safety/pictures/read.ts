// Reads what the rule of the pictures (rule.ts) needs from the files of a museum: the records with their picture links, the lines of the readers, the hashes of the pack index, the lists of the engine and the setting of museum.json. Every tool that asks "is this
// picture shown?" comes through here, so that the gate, the checks, the build, the packer and the upload read the same files in the same way.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { records } from '../../check/lib.ts';
import { MediaReview, REVIEW_DIR } from '../../ingest/lib/media-review.ts';
import { loadMarks, type Marks } from '../../ingest/lib/no-depiction.ts';
import { readLinks } from '../../ingest/lib/pictures.ts';
import type { Rec } from '../../ingest/lib/types.ts';
import { config } from '../../lib/config.mjs';
import { ROOT } from '../../lib/paths.ts';
import { readIndex, type PackIndex } from '../../media/lib/pack-index.ts';
import { indexNames, loadNames } from '../never-shown/names.ts';
import { lineFaults, listFaults, sawOf, type ReviewLine } from '../never-shown/review-line.ts';
import { onEngineList, type Lists } from './closed.ts';
import { isAuthor, lookFaults, lookOf, oneReader, refusalOf, unreadableLine, type Look } from './lines.ts';
import { clearLines } from './sound-lines.ts';
import type { Seen } from './word-flags.ts';
import { pictureRule, type Context, type One, type PictureRule } from './rule.ts';

/** The museum's list of the pictures that a reader looked at. */
export const REVIEWS = 'content/reviews/media.json';

/** What the list holds. `unreadable`: what nobody can read, and so may be a refusal (`mustRead`). `problems` holds these too, for the check. */
export type Looks = { looks: Look[]; entries: Look[]; problems: string[]; unreadable: string[] };
/** Reads the list: the lines that have the right shape, and one sentence for each mistake. A line with a mistake opens nothing; one that refuses still closes (`closesOnly`). Pure. */
export function parseLooks(text: string | undefined): Looks {
  if (text === undefined) return { looks: [], entries: [], problems: [], unreadable: [] };
  let value: unknown;
  try { value = JSON.parse(text); } catch { return { looks: [], entries: [], problems: ['the file is not JSON'], unreadable: ['the file is not JSON'] }; }
  const list = (value as { v?: unknown; reviewed?: unknown } | null)?.reviewed;
  const looks: Look[] = [];
  const problems: string[] = [];
  const unreadable: string[] = [];
  /** A line with a fault: nothing, or the refusal that is left of it. */
  const closes = (e: Record<string, unknown>) => { const no = refusalOf(e); if (no) looks.push(no); };
  if ((value as { v?: unknown } | null)?.v !== 1 || !Array.isArray(list)) {
    if (Array.isArray(list)) for (const e of list as (Record<string, unknown> | null)[]) if (typeof e?.id === 'string') closes(e);
    const shape = 'the file is not { "v": 1, "reviewed": [{ "id", "reader", "date", "answer", "saw", "reason", "second": { "reader", "date" } }] }';
    return { looks, entries: looks, problems: [shape], unreadable: [shape] };
  }
  const seen = new Set<string>();
  list.forEach((e: Record<string, unknown> | null, i) => {
    const dark = unreadableLine(e);
    if (dark) unreadable.push(`entry ${i + 1}: ${dark}`);
    if (typeof e?.id !== 'string' || !e.id.startsWith('media/')) { problems.push(`entry ${i + 1}: "id" must be the id of a media record`); return; }
    if (seen.has(e.id)) { problems.push(`entry ${i + 1}: ${e.id} is there twice`); closes(e); return; }
    seen.add(e.id);
    const faults = lookFaults(e);
    if (dark && !faults.some((f) => f.startsWith('"answer"'))) problems.push(`entry ${i + 1}: ${dark}`);
    if (faults.length) { problems.push(...faults.map((f) => `entry ${i + 1}: ${e.id}: ${f}`)); closes(e); } else if (!dark) looks.push(lookOf(e));
  });
  return { looks, entries: looks, problems, unreadable };
}
/**
 * Stops a tool that lets pictures out where the list cannot be read. A refusal may stand in what nobody can read, so such a list is never "no looks". The
 * checks do not stop: they report the same sentences, and the rule lets every picture wait (`unreadable` of its context). Returns what it was given.
 */
export function mustRead<T extends { unreadable?: readonly string[] }>(read: T): T {
  if (!read.unreadable?.length) return read;
  throw new Error(`${REVIEWS} cannot be read: ${read.unreadable.slice(0, 5).join('; ')}${read.unreadable.length > 5 ? `; and ${read.unreadable.length - 5} more` : ''}. A reader may have refused a picture there, so nothing is built, packed or uploaded until the list is right (node bin/museum.ts check depiction shows every fault)`);
}
export const readLooks = () => parseLooks(existsSync(join(ROOT, REVIEWS)) ? readFileSync(join(ROOT, REVIEWS), 'utf8') : undefined);

/** The hashes of the files of the pictures, by key and by base. The blurred preview is no look at the picture. */
export function hashesOf(index: Pick<PackIndex, 'lines'>): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const l of index.lines) if (!/-veil\.[a-z0-9]+$/.test(l.k)) for (const k of new Set([l.k, l.k.replace(/-(?:\d+|veil)\.[a-z0-9]+$/, '')])) out.set(k, [...(out.get(k) ?? []), l.h]);
  return out;
}

/** The hash of a record as it stands: the SHA-256 of its line. A line under "cleared" names it, so that a change of the record asks for a new look. */
export const recordHash = (rec: object): string => createHash('sha256').update(JSON.stringify(rec)).digest('hex');

/**
 * The lines under "cleared" of schema/no-depiction.json that free a person, and the faults of the others. A line is sound only for a person record that
 * exists, that no list of the engine names, with the hash of the record as it stands (and of each of its pictures), and with two readers who are not
 * one and of whom neither wrote the record. A line for anything else is a fault, and never silence. Pure.
 */
export function clearedPeople(lines: readonly (Partial<ReviewLine> & { id: string })[], recs: readonly One[], lists: Lists, hashes?: ReadonlyMap<string, readonly string[]>, hashOf: (id: string) => string | undefined = (id) => { const r = recs.find((x) => x.id === id); return r && recordHash(r); }): { sound: Set<string>; faults: { id: string; message: string }[] } {
  const byId = new Map(recs.map((r) => [r.id, r]));
  const sound = new Set<string>();
  const faults: { id: string; message: string }[] = [];
  const well: ReviewLine[] = [];
  const seen = new Set<string>();
  for (const l of lines) {
    const id = String(l.id);
    const say = (message: string) => faults.push({ id, message });
    if (seen.has(id)) { say('the line is there twice'); continue; }
    seen.add(id);
    if (!id.startsWith('person/')) { say('a line under "cleared" is for a person record, and for nothing else: a picture is answered for in content/reviews/media.json'); continue; }
    const rec = byId.get(id);
    if (!rec) { say('there is no record with this id: a line clears a person of the museum, and nobody else'); continue; }
    const listed = onEngineList(rec as Rec, lists);
    if (listed) { say(`nobody of a list of the engine is cleared by a museum: ${listed}. A wrong row of the list is corrected in the engine, by an independent check`); continue; }
    const own = lineFaults(l);
    if (own.length) { own.forEach(say); continue; }
    const line = l as ReviewLine;
    if (oneReader(line.reader, line.second.reader)) { say('the two readers are one: after folding case, spaces and punctuation, neither name may hold the other'); continue; }
    const author = [line.reader, line.second.reader].find((who) => isAuthor(who, rec));
    if (author) { say(`the reader "${author}" is the author or the importer of the record (${rec.prov?.by})`); continue; }
    const hash = hashOf(id);
    if (!hash || !sawOf(line.saw).includes(hash)) { say(`"saw" must hold the hash of the record as it stands (${hash}): the record has changed since the look, or nobody looked at it`); continue; }
    well.push(line);
  }
  // The pictures of the person, as before: each has a file whose hash the reader names.
  const pictures = (id: string) => recs.filter((m) => m.id.startsWith('media/') && (byId.get(id)?.img?.includes(m.id) || m.rel?.some((e) => e[0] === 'depicts' && e[1] === id)));
  const files = (id: string) => (hashes ? pictures(id).filter((m) => !m.flags?.includes('prophet-depiction')).map((m) => [...(hashes.get(m.file?.base ?? '') ?? []), ...(m.play ? hashes.get(m.play.key) ?? [] : [])]) : []);
  listFaults(well, files, (id) => [id]).forEach((f, i) => { if (f.length) faults.push(...f.map((message) => ({ id: well[i]!.id, message }))); else sound.add(well[i]!.id); });
  return { sound, faults };
}

/**
 * Every record of data/ as the rule reads it: `img` holds the picture links too. A story is a file of content/ and no record of data/: the tools that
 * ask for the card of a story add it (the store of the build, tools/deploy/lib/uploadable.ts), and no verdict of the rule depends on it. This module
 * needs Node alone, because the checks of `museum check:records` read it.
 */
export function readRecords(): One[] {
  const links = new Map<string, string[]>();
  for (const l of readLinks()) links.set(l.id, [...(links.get(l.id) ?? []), ...l.img]);
  const all: One[] = [];
  for (const { rec } of records()) {
    const more = links.get(rec.id);
    all.push(more ? { ...rec, img: [...new Set([...(rec.img ?? []), ...more])] } : rec);
  }
  return all;
}

/** `pictures.human_remains` of museum.json: "behind-notice" where the museum says nothing. */
export function humanRemainsSetting(): 'behind-notice' | 'none' {
  let pictures: { human_remains?: unknown } | undefined;
  try { pictures = (config() as { pictures?: { human_remains?: unknown } }).pictures; } catch { return 'behind-notice'; }
  return pictures?.human_remains === 'none' ? 'none' : 'behind-notice';
}

/** What the lists of the museum say, for the rule. `problems` holds the faults of content/reviews/media.json and of "cleared"; those of schema/media-review/ are the check `reviewed`'s. */
export function readContext(recs: readonly One[] = readRecords(), index: Pick<PackIndex, 'lines'> = readIndex(join(ROOT, 'derived', 'media'))): Context & { hashes: Map<string, string[]>; lists: Lists; problems: { file: string; message: string }[] } {
  const marks: Marks = loadMarks();
  const lists: Lists = { marks, names: indexNames(loadNames()) };
  const hashes = hashesOf(index);
  const problems: { file: string; message: string }[] = [];
  const { looks, problems: shape, unreadable } = readLooks();
  for (const message of shape) problems.push({ file: REVIEWS, message });
  // The hash of a person is the hash of its line in data/, without the picture links.
  const lines = new Map<string, string>();
  if (marks.cleared?.length) for (const { rec } of records(['person'])) lines.set(rec.id, recordHash(rec));
  const people = clearedPeople(marks.cleared ?? [], recs, lists, hashes, (id) => lines.get(id));
  for (const f of people.faults) problems.push({ file: 'schema/no-depiction.json', message: `cleared ${f.id}: ${f.message}` });
  let clearedFlags = new Set<string>();
  let seen = new Map<string, 'yes' | 'open'>();
  if (existsSync(REVIEW_DIR)) {
    const got = clearLines(MediaReview.load(REVIEW_DIR), recs as Seen[], index);
    clearedFlags = got.sound;
    seen = got.seen;
  }
  return { looks, unreadable, hashes, lists, clearedPeople: people.sound, clearedFlags, seen, humanRemains: humanRemainsSetting(), problems };
}

export type Museum = { rule: PictureRule; recs: One[]; unreadable: readonly string[] };
let museum: Museum | undefined;
/** The rule over the museum of MUSEUM_ROOT, as its files stand when it is first asked for: one reading for one run of a tool. */
export function museumRule(): Museum {
  if (!museum) { const recs = readRecords(); const ctx = readContext(recs); museum = { rule: pictureRule(recs, ctx), recs, unreadable: ctx.unreadable ?? [] }; }
  return museum;
}

/** The rule over the museum of MUSEUM_ROOT, as its files stand now. */
export function readPictureRule(recs: readonly One[] = readRecords()): PictureRule {
  return pictureRule(recs, readContext(recs));
}
