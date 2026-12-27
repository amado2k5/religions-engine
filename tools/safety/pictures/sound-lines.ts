// The lines of two readers that the older lists hold, read in one way: "cleared" of schema/no-depiction.json, "clear" and "seen" of schema/media-review/.
// A part of the rule of the pictures (rule.ts): read.ts asks here which lines stand, and the checks `depiction` and `reviewed` report the faults.
import type { MediaReview } from '../../ingest/lib/media-review.ts';
import type { PackIndex } from '../../media/lib/pack-index.ts';
import { lineFaults, listFaults, NO_FILE, type ReviewLine } from '../never-shown/review-line.ts';
import { isAuthor } from './lines.ts';
import type { Seen } from './word-flags.ts';

const baseOfKey = (key: string): string => key.replace(/-(?:\d+|veil)\.[a-z0-9]+$/, '');
const baseOf = (rec: Pick<Seen, 'file' | 'x'>): string | undefined => rec.file?.base ?? (typeof (rec.x as { base?: unknown } | undefined)?.base === 'string' ? (rec.x as { base: string }).base : undefined);
const isHidden = (rec: Pick<Seen, 'flags'>): boolean => Boolean(rec.flags?.some((f) => f === 'prophet-depiction' || f === 'modern-dead'));

/** The pictures of a record: itself for a media record, else what it names in `img` and what depicts it. */
export function picturesOf(recs: readonly Seen[]): (id: string) => Seen[] {
  const byId = new Map(recs.map((r) => [r.id, r]));
  const of = new Map<string, Set<string>>();
  const add = (id: string, media: string) => of.set(id, (of.get(id) ?? new Set()).add(media));
  for (const r of recs) {
    if (r.id.startsWith('media/')) { add(r.id, r.id); for (const e of r.rel ?? []) if (e[0] === 'depicts') add(e[1], r.id); }
    else for (const m of r.img ?? []) add(r.id, m);
  }
  return (id) => [...(of.get(id) ?? [])].flatMap((m) => byId.get(m) ?? []);
}

/**
 * The lines of one list that may clear something, and the faults of the others: each line by itself, against the files of the pack index, and
 * against the other lines. `noFile` lets a line for a person without a picture stand without `saw`. `open` holds the lines whose only fault is that
 * the file of the picture is not made yet: such a line lets the file be made, and opens nothing before the hash is compared. Pure.
 */
export function soundLines(lines: readonly (Partial<ReviewLine> & { id: string })[], recs: readonly Seen[], index: Pick<PackIndex, 'lines'>, noFile = false): { sound: Set<string>; open: Set<string>; faults: { id: string; message: string }[] } {
  const hashes = new Map<string, string[]>();
  // The blurred preview is no look at the picture.
  for (const l of index.lines) if (!/-veil\.[a-z0-9]+$/.test(l.k)) for (const k of new Set([l.k, baseOfKey(l.k)])) hashes.set(k, [...(hashes.get(k) ?? []), l.h]);
  const pictures = picturesOf(recs);
  const files = (id: string) => pictures(id).filter((m) => !isHidden(m)).map((m) => [...(hashes.get(baseOf(m) ?? '') ?? []), ...(m.play ? hashes.get(m.play.key) ?? [] : [])]);
  const shows = (id: string) => (id.startsWith('media/') ? pictures(id).flatMap((m) => (m.rel ?? []).filter((e) => e[0] === 'depicts').map((e) => e[1])) : [id]);
  const byId = new Map(recs.map((r) => [r.id, r]));
  const faults: { id: string; message: string }[] = [];
  const well: ReviewLine[] = [];
  for (const l of lines) {
    const own = lineFaults(l, noFile && !files(l.id).length);
    // The side that wrote a record does not answer for it: neither reader is the author or the importer of the record or of one of its pictures.
    if (!own.length) for (const r of [byId.get(l.id), ...pictures(l.id)]) {
      const who = r && [l.reader as string, (l.second as { reader: string }).reader].find((reader) => isAuthor(reader, r as { prov?: { by?: string } }));
      if (who) { own.push(`the reader "${who}" is the author or the importer of ${r!.id} (${(r as { prov?: { by?: string } }).prov?.by}): the side that wrote a record does not answer for it`); break; }
    }
    if (own.length) faults.push(...own.map((message) => ({ id: l.id, message }))); else well.push(l as ReviewLine);
  }
  const sound = new Set<string>();
  const open = new Set<string>();
  listFaults(well, files, shows).forEach((f, i) => {
    if (!f.length) sound.add(well[i]!.id); else if (f.every((m) => m === NO_FILE)) open.add(well[i]!.id);
    faults.push(...f.map((message) => ({ id: well[i]!.id, message })));
  });
  return { sound, open, faults };
}

/** The lines "clear" of schema/media-review/ that may clear something (as "id flag"), and what is wrong with the others and with the marks "seen". Pure. */
export function clearLines(list: MediaReview, recs: readonly Seen[], index: Pick<PackIndex, 'lines'>): { sound: Set<string>; seen: Map<string, 'yes' | 'open'>; faults: { file: string; id: string; message: string }[] } {
  const sound = new Set<string>();
  const faults: { file: string; id: string; message: string }[] = [];
  const clear = list.entries.filter((e) => e.list === 'clear');
  for (const flag of new Set(clear.map((e) => e.flag!))) {
    const of = clear.filter((e) => e.flag === flag);
    const got = soundLines(of.map((e) => ({ ...e, reason: e.why })), recs, index);
    for (const id of got.sound) sound.add(`${id} ${flag}`);
    faults.push(...got.faults.map((f) => ({ ...f, file: of.find((e) => e.id === f.id)!.file })));
  }
  const marks = soundLines([...list.seen.values()].map((e) => ({ ...e, reader: e.by, date: e.at, reason: e.says })), recs, index);
  faults.push(...marks.faults.map((f) => ({ ...f, file: list.fileOf(f.id) })));
  const seen = new Map<string, 'yes' | 'open'>([...[...marks.open].map((id) => [id, 'open'] as const), ...[...marks.sound].map((id) => [id, 'yes'] as const)]);
  return { sound, seen, faults };
}
