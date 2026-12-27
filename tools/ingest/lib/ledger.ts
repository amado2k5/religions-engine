// The ledger: what a museum has imported (docs/engineering/03-data-and-ingest.md, section 4). `ingest/ledger/<source>.jsonl` has
// one line for each manifest line that an importer used. A run compares it with the manifests: that is how a run takes only
// what is new or changed, and takes back what the harvest withdrew.
//
// Everything here is pure but `readLedger` and `writeLedger`. The gate (gate.ts) is the caller.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Rec, Src } from './types.ts';

export type LedgerLine = {
  path: string; sha256: string;
  /** The time and the class of the manifest line that was imported. */
  at: string; class: string;
  /** The hash of the licence statement that the gate read (`statementHash`): with other words the line is read again. */
  statement: string;
  by: string; v: number;
  /** The records that the line gave something to. */
  made: string[];
  /** For each of them, the rows of `src` that stand for this line (`rowKey`): what cites no other row goes with the line. */
  cites: Record<string, string[]>;
  /** The day of the import, as the command was given it. */
  on: string;
};
/** The hash of a licence statement. The words of the line are all that the gate reads of a licence; spaces and line ends say nothing. */
export const statementHash = (statement: string): string => createHash('sha256').update(statement.normalize('NFC').replace(/\s+/g, ' ').trim()).digest('hex');
export type Entry = { source: string; line: LedgerLine };

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const order = (a: LedgerLine, b: LedgerLine): number => byText(a.path, b.path) || byText(a.by, b.by);

/** The name of the file of a source: the family as the harvester writes it, which must be a plain word. */
export function ledgerFile(source: string): string {
  if (!/^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/i.test(source)) throw new Error(`"${source}" is no name of a source: letters, digits and hyphens`);
  return `${source.toLowerCase()}.jsonl`;
}

export function readLedger(dir: string): Entry[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.jsonl') && !f.startsWith('.')).sort().flatMap((f) =>
    readFileSync(join(dir, f), 'utf8').split('\n').filter(Boolean).map((l, i) => {
      let line: LedgerLine;
      try { line = JSON.parse(l) as LedgerLine; } catch { throw new Error(`${join(dir, f)}:${i + 1} is not JSON`); }
      return { source: f.slice(0, -'.jsonl'.length), line };
    }));
}

/** The text of one ledger line: fixed keys, sorted lists. */
export function ledgerText(l: LedgerLine): string {
  const cites = Object.fromEntries(Object.keys(l.cites).sort(byText).map((id) => [id, [...new Set(l.cites[id])].sort(byText)]));
  return JSON.stringify({ path: l.path, sha256: l.sha256, at: l.at, class: l.class, statement: l.statement, by: l.by, v: l.v, made: [...new Set(l.made)].sort(byText), cites, on: l.on });
}

/** Writes the ledger, one file for each source, sorted by path. A source with no line left has no file. */
export function writeLedger(dir: string, entries: readonly Entry[]): void {
  const files = new Map<string, LedgerLine[]>();
  for (const e of entries) { const f = ledgerFile(e.source); files.set(f, [...(files.get(f) ?? []), e.line]); }
  mkdirSync(dir, { recursive: true });
  for (const [f, lines] of files) writeFileSync(join(dir, f), lines.sort(order).map((l) => `${ledgerText(l)}\n`).join(''));
  for (const f of readdirSync(dir)) if (f.endsWith('.jsonl') && !f.startsWith('.') && !files.has(f)) rmSync(join(dir, f));
}

/** What the manifests say of a path today. `waiting`: it has a line, and its file is not finished. `blocked`: the hard block holds the line at the door. */
export type State = { state: 'live' | 'waiting' | 'withdrawn' | 'blocked' | 'none'; sha256?: string; class?: string; statement?: string };
export type Compared = {
  fresh: string[]; changed: string[]; same: string[];
  /** Ledger lines whose gift is taken back, each with the reason. */
  gone: { line: LedgerLine; why: string }[];
  /** Paths that are wanted and cannot be imported today, and paths that no manifest names. */
  waiting: string[]; nowhere: string[];
};

/**
 * The four cases of the contract for the lines of one importer. `wanted` are the paths that the importer asks for. A file that
 * is not finished takes nothing back: the disk may be away. A line whose class or licence statement changed counts as changed, like one with other
 * bytes: a file that is no longer open must not stay because its bytes are the same.
 */
export function compare(ledger: readonly LedgerLine[], wanted: Iterable<string>, stateOf: (path: string) => State, v: number): Compared {
  const out: Compared = { fresh: [], changed: [], same: [], gone: [], waiting: [], nowhere: [] };
  const had = new Map(ledger.map((l) => [l.path, l]));
  const want = new Set(wanted);
  for (const path of [...new Set([...had.keys(), ...want])].sort(byText)) {
    const old = had.get(path);
    const now = stateOf(path);
    if (old && now.state === 'withdrawn') out.gone.push({ line: old, why: 'the harvest withdrew the file' });
    else if (old && now.state === 'none') out.gone.push({ line: old, why: 'no manifest has a line for the file any more' });
    else if (old && now.state === 'blocked') out.gone.push({ line: old, why: 'the content-safety rule holds the line back' });
    else if (old && !want.has(path)) out.gone.push({ line: old, why: 'the importer does not use the file any more' });
    else if (now.state === 'waiting') (old ? out.same : out.waiting).push(path);
    else if (now.state === 'none') out.nowhere.push(path);
    else if (now.state !== 'live') continue;
    else if (!old) out.fresh.push(path);
    else if (old.sha256 !== now.sha256 || old.v !== v || old.class !== now.class || old.statement !== now.statement) out.changed.push(path);
    else out.same.push(path);
  }
  return out;
}

/** What names a row of `src`: the source, the place in it and the address. */
export const rowKey = (s: Pick<Src, 'id' | 'loc' | 'url'>): string => [s.id, s.loc ?? '', s.url ?? ''].join(' | ');

/** The record without some rows of `src`: what cited only them goes, and the other numbers close up. Undefined: no source is left. */
export function withoutRows(rec: Rec, lost: ReadonlySet<number>): Rec | undefined {
  if (!lost.size) return rec;
  const to = new Map<number, number>();
  const src = rec.src.filter((_, i) => { if (lost.has(i)) return false; to.set(i, to.size); return true; });
  if (!src.length) return undefined;
  // A statement without a number stands in a record with one source, and that one is not lost.
  const keep = <T extends { s?: number }>(x: T): T[] => (x.s === undefined ? [x] : to.has(x.s) ? [{ ...x, s: to.get(x.s)! }] : []);
  const out: Rec = { ...rec, src };
  const list = <K extends 'names' | 'facts' | 'stops' | 'rel'>(k: K, v: Rec[K] & unknown[]) => { if (v.length) out[k] = v; else delete out[k]; };
  if (rec.names) list('names', rec.names.flatMap(keep));
  if (rec.facts) list('facts', rec.facts.flatMap(keep));
  if (rec.stops) list('stops', rec.stops.flatMap(keep));
  if (rec.rel) list('rel', rec.rel.flatMap((e) => (e[2] === undefined ? [e] : keep(e[2] as { s?: number }).map((q): typeof e => [e[0], e[1], q as Record<string, unknown>]))));
  for (const k of ['start', 'end'] as const) { const d = rec[k]; if (d) { const [x] = keep(d); if (x) out[k] = x; else delete out[k]; } }
  // The texts of an inscription have a number each: a text whose edition is withdrawn goes with it.
  for (const k of ['text', 'texts'] as const) {
    if (!Array.isArray(rec.x?.[k])) continue;
    const left = (rec.x![k] as { s?: number }[]).flatMap(keep);
    out.x = { ...out.x, [k]: left };
    if (!left.length) delete out.x[k];
  }
  return numbers(out, (n) => to.get(n));
}

type Numbers = number | number[] | Record<string, number | number[]>;
/** The fields whose source number stands in `x.s` (tools/check/records.ts), each with the place of its text. */
const IN_X = new Set(['summary', 'chapter_lines']);
/**
 * Renumbers the sources of the fields that have no number of their own: the description, the position, the identifiers, the line of
 * the tie, the texts in `x`. A field, or a part of one, whose every source is lost goes. A number of a field that is not there goes too. Pure.
 */
export function numbers(rec: Rec, to: (n: number) => number | undefined = (n) => n): Rec {
  if (!rec.x) return rec;
  const one = (v: number | number[]): number | number[] | undefined => {
    if (!Array.isArray(v)) return to(v);
    const left = v.flatMap((n) => to(n) ?? []);
    return left.length ? left : undefined;
  };
  const out: Rec = { ...rec };
  const x: Record<string, unknown> = { ...rec.x };
  const holder = (k: string) => (IN_X.has(k) ? x : out as unknown as Record<string, unknown>);
  const drop = (k: string) => { delete holder(k)[k]; if (k === 'geo') delete out.geop; };
  for (const [short, field] of [['ds', 'desc'], ['gs', 'geo']] as const) if (typeof x[short] === 'number') {
    const n = to(x[short]);
    if (n === undefined) drop(field);
    if (n === undefined || out[field] === undefined) delete x[short]; else x[short] = n;
  }
  if (x.s && typeof x.s === 'object') {
    const s: Record<string, Numbers> = {};
    for (const [k, v] of Object.entries(x.s as Record<string, Numbers>)) {
      const value = holder(k)[k];
      if (value === undefined) continue;
      if (typeof v === 'object' && !Array.isArray(v)) {
        const parts = { ...(value as Record<string, unknown>) }, of: Record<string, number | number[]> = {};
        for (const [p, n] of Object.entries(v)) { const m = one(n); if (m === undefined) delete parts[p]; else if (parts[p] !== undefined) of[p] = m; }
        if (Object.keys(parts).length) { holder(k)[k] = parts; s[k] = of; } else drop(k);
      } else { const m = one(v); if (m === undefined) drop(k); else s[k] = m; }
    }
    if (Object.keys(s).length) x.s = s; else delete x.s;
  }
  if (Object.keys(x).length) out.x = x; else delete out.x;
  return out;
}

/** The records that name a record that is gone, without that name: pictures, edges and stops. */
export function withoutRecords(recs: Iterable<Rec>, gone: ReadonlySet<string>): Rec[] {
  const out: Rec[] = [];
  if (!gone.size) return out;
  for (const r of recs) {
    if (gone.has(r.id)) continue;
    const img = r.img?.filter((id) => !gone.has(id));
    const rel = r.rel?.filter((e) => !gone.has(e[1]));
    const stops = r.stops?.filter((s) => !s.id || !gone.has(s.id));
    if (img?.length === r.img?.length && rel?.length === r.rel?.length && stops?.length === r.stops?.length) continue;
    const next: Rec = { ...r };
    if (img?.length) next.img = img; else delete next.img;
    if (rel?.length) next.rel = rel; else delete next.rel;
    if (stops?.length) next.stops = stops; else delete next.stops;
    out.push(next);
  }
  return out;
}

export type TakenOut = { changed: Map<string, Rec>; removed: Set<string> };
/**
 * Takes out what the lines `gone` gave. A picture made from one of them goes. Of every other record the rows of `src` go that
 * no other ledger line of `left` stands behind, with the names, facts, edges and dates that cited only them; a record without a source goes.
 * `names`: false leaves the names of the removed records in the others: the shards hold them open (shards.ts).
 */
export function takeOut(recs: ReadonlyMap<string, Rec>, gone: readonly LedgerLine[], left: readonly LedgerLine[], names = true): TakenOut {
  const held = new Set(left.flatMap((l) => Object.entries(l.cites).flatMap(([id, rows]) => rows.map((k) => `${id} ${k}`))));
  const lost = new Map<string, Set<string>>();
  for (const l of gone) for (const id of l.made) lost.set(id, new Set([...(lost.get(id) ?? []), ...(l.cites[id] ?? [])]));
  const changed = new Map<string, Rec>();
  const removed = new Set<string>();
  for (const [id, keys] of lost) {
    const rec = recs.get(id);
    if (!rec) continue;
    if (id.startsWith('media/')) { removed.add(id); continue; }
    const rows = new Set(rec.src.flatMap((s, i) => { const k = rowKey(s); return keys.has(k) && !held.has(`${id} ${k}`) ? [i] : []; }));
    const next = withoutRows(rec, rows);
    if (!next) removed.add(id); else if (next !== rec) changed.set(id, next);
  }
  if (names) for (const r of withoutRecords([...recs.values()].map((x) => changed.get(x.id) ?? x), removed)) changed.set(r.id, r);
  return { changed, removed };
}

const PLACE = ['found_at', 'located_in', 'made_in', 'minted_at', 'occurred_at', 'signed_at', 'born_in', 'lived_in', 'worked_in', 'died_in', 'buried_in', 'founded_in', 'part_of'];
/** Where the address of a removed record leads: the page of its place, of its holder, or the list of its class. */
export function heirOf(rec: Rec, alive: (id: string) => boolean): string {
  const ids = (p: string, cls: RegExp) => (rec.rel ?? []).filter((e) => e[0] === p && cls.test(e[1]) && alive(e[1])).map((e) => e[1]);
  return PLACE.flatMap((p) => ids(p, /^(?:place|monument)\//))[0] ?? ids('held_by', /^holder\//)[0] ?? rec.id.slice(0, rec.id.indexOf('/'));
}

export type Former = { about?: string; former: Record<string, string>; gone: Record<string, string>; /** How many addresses are closed without a word: no row says which. */ closed?: number };
/**
 * The table after records went that a private list holds back: no row names one of them, and `closed` grows by the published addresses that are lost now, as the check
 * `addresses` counts them. An older address that led to one of them counts only when the published version still had a record there. Returns the table and these addresses.
 */
export function closed(table: Former, left: readonly Rec[], alive: (id: string) => boolean, published: (id: string) => boolean): { table: Former; shut: string[] } {
  const ids = new Set(left.flatMap((r) => [r.id, ...(r.aliases ?? [])]));
  const mine = (from: string, to: string) => ids.has(from) || ids.has(to);
  const rows = Object.entries(table.former).filter(([from, to]) => mine(from, to)).map(([from]) => from);
  const shut = [...new Set([...rows, ...ids])].filter((id) => published(id) && !alive(id));
  return { shut, table: { ...table, former: Object.fromEntries(Object.entries(table.former).filter(([from, to]) => !mine(from, to))), gone: Object.fromEntries(Object.entries(table.gone).filter(([id]) => !ids.has(id))), ...(table.closed || shut.length ? { closed: (table.closed ?? 0) + shut.length } : {}) } };
}
/**
 * The table after some addresses that led nowhere have a record again: `closed` goes down by them, and never under the count of the published version (`before`),
 * whose closed addresses are lost for good.
 */
export function opened(table: Former, again: number, before: number): Former {
  if (!table.closed || !again) return table;
  const { closed: old, ...rest } = table;
  const now = Math.max(before, old - again);
  return now ? { ...rest, closed: now } : rest;
}
/**
 * The table of former addresses after some records went. Each published id of theirs, the former ones too, gets a row; a row that
 * led to one of them leads to its heir. A record that stands again (`back`) loses its row: its own page is there.
 */
export function redirects(table: Former, removed: readonly Rec[], alive: (id: string) => boolean, published: (id: string) => boolean, back: Iterable<string> = []): Former {
  const former = { ...table.former };
  const gone = { ...table.gone };
  for (const id of back) { delete former[id]; delete gone[id]; }
  for (const rec of removed) {
    const to = heirOf(rec, alive);
    for (const [from, old] of Object.entries(former)) if (old === rec.id) former[from] = to;
    for (const id of [rec.id, ...(rec.aliases ?? [])]) if (published(id) && !alive(id)) former[id] = to;
  }
  return { ...table, former: Object.fromEntries(Object.entries(former).sort((a, b) => byText(a[0], b[0]))), gone };
}
