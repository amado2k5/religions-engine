// The lock of the protective flags. A protective flag (never shown, human remains, contested, the modern dead, withheld by islam.museum) is never removed by the side that would
// gain from its removal: an independent check does it. The lock is that check's memory.
//
//   museum flags:lock            writes schema/flags.lock.json: every record id with each protective flag that it carries. The file only grows:
//                                a pair that stood in it stays, also when the flag or the record is gone.
//   the check `flags`            (in `museum check`) fails when a flag of the lock is gone, unless content/reviews/flags.json holds a line for that id
//                                and that flag: two readers who are two (lines.ts) and of whom neither wrote the record, a day, and a reason of 40
//                                characters or more. That holds too when the flag is gone together with its record: a record that got a new id lost its
//                                flag as much as one that kept it, so the line names the old id. Where the record is not there, or does not say who
//                                wrote it (`prov`), nobody can rule out the author: then no reader may bear the name of a tool either.
//                                It fails too when a record carries a protective flag that the lock does not have: the lock cannot go stale.
//   the check `flags-lock`       (in `museum check:launch`) fails while the museum has no lock.
//
//                                And it fails when the lock has lost a pair that the lock of the published version holds (the main branch as
//                                GitHub has it, or MUSEUM_BASE_REF): a line taken out of the lock by hand is found like a flag taken out by hand.
//                                Where the published lock cannot be read, the check says so, and in CI it fails. A repository that never had a
//                                published lock (no remote, or a published version without the file) has nothing to compare with.
//
// One loss is no fault: a record that a private list holds back leaves the lock too, because its id would say who it is (docs/engineering/03-data-and-ingest.md, section 6a).
// `closed` counts such pairs by their flag, as `closed` of schema/former.json counts the addresses, and `museum ingest` alone writes it. The check wants it to have grown by
// exactly the pairs of the published lock that are gone and whose record is gone. A flag that left a record of the museum is never covered by it.
//
// A pull request shows every line that the lock gains, and every line of content/reviews/flags.json.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { records, ROOT, type Check, type Problem } from '../../check/lib.ts';
import { PROTECTIVE_FLAGS } from './closed.ts';
import { flagLineFaults, isAuthor, isTool, oneReader, type FlagLine } from './lines.ts';

export const FLAGS_LOCK = 'schema/flags.lock.json';
export const FLAG_REVIEWS = 'content/reviews/flags.json';
export type FlagsLock = { v: 1; about: string; flags: Record<string, string[]>; /** How many pairs of each flag left with a record that a private list holds back. */ closed?: Record<string, number> };
type Flagged = { id: string; flags?: string[]; prov?: { by?: string } };

const ABOUT = 'Written by "museum flags:lock": every record with each protective flag that it carries. The file only grows. A flag of this file leaves a record only with a line of two readers in content/reviews/flags.json. "closed" counts what left without a word; "museum ingest" writes it.';

/** The pairs of flag and record that the records carry today. Pure. */
export function flagsNow(recs: Iterable<Flagged>): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>(PROTECTIVE_FLAGS.map((f) => [f, new Set<string>()]));
  for (const r of recs) for (const f of r.flags ?? []) out.get(f)?.add(r.id);
  return out;
}

/** The lock after the command: what it held, and what the records carry now. Pure. */
export function lockOf(recs: Iterable<Flagged>, before?: FlagsLock): FlagsLock {
  const now = flagsNow(recs);
  const flags: Record<string, string[]> = {};
  for (const f of [...PROTECTIVE_FLAGS].sort()) flags[f] = [...new Set([...(before?.flags[f] ?? []), ...now.get(f)!])].sort();
  return { v: 1, about: ABOUT, flags, ...(before?.closed ? { closed: before.closed } : {}) };
}
/** The pairs of the published lock that this lock does not hold and whose record is gone: `known` says of an id whether the museum has it, or says where it went. Pure. */
export function lostPairs(published: FlagsLock | undefined, lock: FlagsLock | undefined, known: (id: string) => boolean): Map<string, string[]> {
  return new Map(Object.entries(published?.flags ?? {}).map(([f, ids]): [string, string[]] => [f, ids.filter((id) => !known(id) && !lock?.flags[f]?.includes(id))]).filter(([, ids]) => ids.length));
}
const grown = (published: FlagsLock | undefined, lock: FlagsLock | undefined, flag: string): number => (lock?.closed?.[flag] ?? 0) - (published?.closed?.[flag] ?? 0);
const counted = (lock: FlagsLock, flags: Record<string, string[]>, closed: Record<string, number>): FlagsLock => {
  const { closed: _, ...rest } = lock;
  const left = Object.fromEntries(Object.entries(closed).filter(([, n]) => n > 0).sort(([a], [b]) => (a < b ? -1 : 1)));
  return { ...rest, flags, ...(Object.keys(left).length ? { closed: left } : {}) };
};
/** The lock without the records that a private list holds back: a pair that was published is counted, and any other leaves nothing. Pure. */
export function closePairs(lock: FlagsLock, published: FlagsLock | undefined, ids: ReadonlySet<string>): FlagsLock {
  const closed = { ...lock.closed };
  const flags = Object.fromEntries(Object.entries(lock.flags).map(([f, all]) => {
    const out = all.filter((id) => ids.has(id) && published?.flags[f]?.includes(id)).length;
    if (out) closed[f] = (closed[f] ?? 0) + out;
    return [f, all.filter((id) => !ids.has(id))];
  }));
  return counted(lock, flags, closed);
}
/** The lock after some of these records came back: their pairs stand in it again. `lost` are the pairs that were closed as the run began (`lostPairs`), and only where their number is the count: else nobody knows which they are. Pure. */
export function openPairs(lock: FlagsLock, published: FlagsLock | undefined, lost: ReadonlyMap<string, readonly string[]>, alive: (id: string) => boolean): FlagsLock {
  const closed = { ...lock.closed }, flags = { ...lock.flags };
  for (const [f, ids] of lost) {
    const back = ids.filter((id) => alive(id) && !flags[f]?.includes(id));
    if (!back.length) continue;
    closed[f] = Math.max(published?.closed?.[f] ?? 0, (closed[f] ?? 0) - back.length);
    flags[f] = [...(flags[f] ?? []), ...back].sort();
  }
  return counted(lock, flags, closed);
}
/** The pairs that are closed as a run begins, by the flag, where their number is exactly the count. Pure. */
export const closedPairs = (published: FlagsLock | undefined, lock: FlagsLock | undefined, known: (id: string) => boolean): Map<string, string[]> =>
  new Map([...lostPairs(published, lock, known)].filter(([f, ids]) => ids.length === grown(published, lock, f)));
export const lockText = (lock: FlagsLock): string => `${JSON.stringify(lock, null, 1)}\n`;

/** Reads a lock, or says what is wrong with the file. Pure. */
export function parseLock(text: string | undefined): { lock?: FlagsLock; problems: string[] } {
  if (text === undefined) return { problems: [] };
  let value: Partial<FlagsLock> | null;
  try { value = JSON.parse(text) as Partial<FlagsLock>; } catch { return { problems: ['the file is not JSON; run "museum flags:lock"'] }; }
  const flags = value?.flags;
  if (value?.v !== 1 || !flags || typeof flags !== 'object' || !Object.values(flags).every((ids) => Array.isArray(ids) && ids.every((id) => typeof id === 'string'))) return { problems: ['the file is not { "v": 1, "about", "flags": { "<flag>": ["<record id>", …] } }; run "museum flags:lock"'] };
  const { closed } = value;
  if (closed !== undefined && (!closed || typeof closed !== 'object' || Array.isArray(closed) || !Object.entries(closed).every(([f, n]) => PROTECTIVE_FLAGS.includes(f) && Number.isInteger(n) && n > 0))) return { problems: ['"closed" is not { "<flag>": <how many> }; bring in the published version of the file and run "museum ingest" again'] };
  const unknown = Object.keys(flags).filter((f) => !PROTECTIVE_FLAGS.includes(f));
  return { lock: value as FlagsLock, problems: unknown.map((f) => `"${f}" is no protective flag (${PROTECTIVE_FLAGS.join(', ')})`) };
}

/** Reads content/reviews/flags.json: the lines that have the right shape, and one sentence for each mistake. Pure. */
export function parseFlagLines(text: string | undefined): { lines: FlagLine[]; problems: string[] } {
  if (text === undefined) return { lines: [], problems: [] };
  let value: { v?: unknown; removed?: unknown } | null;
  try { value = JSON.parse(text) as { v?: unknown; removed?: unknown }; } catch { return { lines: [], problems: ['the file is not JSON'] }; }
  if (value?.v !== 1 || !Array.isArray(value.removed)) return { lines: [], problems: ['the file is not { "v": 1, "removed": [{ "id", "flag", "readers": [two], "date", "reason" }] }'] };
  const lines: FlagLine[] = [];
  const problems: string[] = [];
  const seen = new Set<string>();
  (value.removed as (Record<string, unknown> | null)[]).forEach((e, i) => {
    const faults = flagLineFaults(e ?? {});
    const key = `${String(e?.id)} ${String(e?.flag)}`;
    if (!faults.length && seen.has(key)) faults.push('the line is there twice');
    seen.add(key);
    if (faults.length) problems.push(...faults.map((f) => `entry ${i + 1}${typeof e?.id === 'string' ? ` (${e.id})` : ''}: ${f}`)); else lines.push(e as unknown as FlagLine);
  });
  return { lines, problems };
}

const isTwo = (readers: readonly string[]): boolean => readers.length === 2 && !oneReader(readers[0]!, readers[1]!);
/**
 * What the check `flags` finds. `lock` is undefined where the museum has none. Pure.
 * - a flag of the lock is gone, from its record or together with it, and no sound line lets it go;
 * - a record carries a protective flag that the lock does not have;
 * - a line names a pair that the lock does not hold, or a reader who wrote the record.
 */
export function lockFaults(lock: FlagsLock | undefined, recs: Iterable<Flagged>, lines: readonly FlagLine[]): Problem[] {
  const out: Problem[] = [];
  const all = [...recs];
  const byId = new Map(all.map((r) => [r.id, r]));
  const locked = new Set(Object.entries(lock?.flags ?? {}).flatMap(([f, ids]) => ids.map((id) => `${id} ${f}`)));
  const let_go = new Set<string>();
  for (const l of lines) {
    const key = `${l.id} ${l.flag}`;
    const rec = byId.get(l.id);
    if (!locked.has(key)) { out.push({ file: FLAG_REVIEWS, message: `${l.id}: the lock does not hold the flag ${l.flag} for this record: a line lets a locked flag go, and nothing else` }); continue; }
    const own = rec && l.readers.find((who) => isAuthor(who, rec));
    // Two readers are asked of every line, here too: a caller may give lines that no shape was asked of.
    if (!isTwo(l.readers)) { out.push({ file: FLAG_REVIEWS, message: `${l.id}: a protective flag goes only by two readers who are two: after folding case, spaces and punctuation, neither name may hold the other` }); continue; }
    const tool = !rec?.prov?.by && l.readers.find(isTool);
    if (tool) { out.push({ file: FLAG_REVIEWS, message: `${l.id}: ${rec ? 'the record does not say who wrote it (prov)' : 'no record has this id any more'}, and the reader "${tool}" bears the name of a tool: a protective flag is never removed by the side that would gain from it` }); continue; }
    if (own) { out.push({ file: FLAG_REVIEWS, message: `${l.id}: the reader "${own}" is the author or the importer of the record (${rec.prov?.by}): a protective flag is never removed by the side that would gain from it` }); continue; }
    let_go.add(key);
  }
  for (const [flag, ids] of Object.entries(lock?.flags ?? {})) for (const id of ids) {
    const rec = byId.get(id);
    if (rec?.flags?.includes(flag) || let_go.has(`${id} ${flag}`)) continue;
    if (!rec) { out.push({ file: FLAGS_LOCK, message: `${id} carried the protective flag ${flag}, and no record has this id any more: the flag is gone together with the id. Bring the record back, or let two readers say in ${FLAG_REVIEWS}, under the old id, where the record went and why the flag may go: { "id": "${id}", "flag": "${flag}", "readers": [two], "date", "reason" (40 characters or more) }` }); continue; }
    out.push({ file: FLAGS_LOCK, message: `${id} carried the protective flag ${flag}, and the flag is gone. Put it back (run the ingest tool again), or let two readers who did not write the record say in ${FLAG_REVIEWS} why it may go: { "id", "flag", "readers": [two], "date", "reason" (40 characters or more) }` });
  }
  let fresh = 0;
  let first = '';
  for (const [flag, ids] of flagsNow(all)) for (const id of [...ids].sort()) if (!locked.has(`${id} ${flag}`)) { fresh++; first ||= `${id} (${flag})`; }
  if (fresh) out.push({ file: FLAGS_LOCK, message: `${fresh} protective flags of the records are not in the lock${lock ? '' : ', and the museum has no lock'} (the first: ${first}); run "museum flags:lock"` });
  return out;
}

/**
 * What the lock of today has lost against the lock of the published version: the lock only grows, and a line taken out by hand is a fault like a flag
 * taken out by hand. Only the pairs that `closed` counts may be gone, and only where their record is gone too (`known`). Pure.
 */
export function shrunk(published: FlagsLock | undefined, lock: FlagsLock | undefined, known: (id: string) => boolean = () => true): Problem[] {
  const out: Problem[] = [];
  const lost = lostPairs(published, lock, known);
  const covered = new Set<string>();
  for (const flag of new Set([...Object.keys(published?.closed ?? {}), ...Object.keys(lock?.closed ?? {}), ...lost.keys()])) {
    const n = grown(published, lock, flag), gone = lost.get(flag)?.length ?? 0;
    if (n === gone) covered.add(flag);
    else if (n) out.push({ file: FLAGS_LOCK, message: `the lock counts ${n} more closed pairs of the flag ${flag} than the published one, and ${gone} are gone with their records: bring in the published version of data/ and of the file, and run "museum ingest" again, which counts anew` });
  }
  for (const [flag, ids] of Object.entries(published?.flags ?? {})) for (const id of ids) {
    if (covered.has(flag) && lost.get(flag)?.includes(id)) continue;
    if (!lock?.flags[flag]?.includes(id)) out.push({ file: FLAGS_LOCK, message: `${id} with the flag ${flag} stands in the lock of the published version and not in this one: the lock only grows. Run "museum flags:lock", which puts it back` });
  }
  return out;
}

export const readText = (file: string): string | undefined => (existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file), 'utf8') : undefined);
/** Whether the museum has an id today, as a record or as a former id of one, or says in schema/former.json where it went. */
function knownIds(): (id: string) => boolean {
  const ids = new Set<string>();
  for (const { rec } of records()) { ids.add(rec.id); for (const a of rec.aliases ?? []) ids.add(a); }
  const { former = {}, gone = {} } = JSON.parse(readText('schema/former.json') ?? '{}') as { former?: Record<string, string>; gone?: Record<string, string> };
  return (id) => ids.has(id) || Object.hasOwn(former, id) || Object.hasOwn(gone, id);
}
/** The published version: the main branch as GitHub has it. A workflow names another commit here (as tools/check/addresses.ts does). */
const BASE = process.env.MUSEUM_BASE_REF || 'origin/main';
/** What is known of the published lock: the lock; or, where it cannot be read, a note that says so, which is a problem in CI; or nothing, where none was ever published. */
export type Published = { lock?: FlagsLock; note?: string; problem?: string };
/**
 * Reads the lock of the published version. `named` is true where the caller names the version (MUSEUM_BASE_REF): then it must be there. A repository
 * without a remote has published nothing, and a published version that never held the file has no lock yet: both give nothing. Everything else that keeps
 * the lock from being read is said, and never silence.
 */
export function publishedLock({ root = ROOT, base = BASE, named = Boolean(process.env.MUSEUM_BASE_REF), ci = Boolean(process.env.CI) }: { root?: string; base?: string; named?: boolean; ci?: boolean } = {}): Published {
  const git = (...args: string[]): string | undefined => { try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return undefined; } };
  const unread = (why: string): Published => { const note = `the published lock was not read, so nobody knows whether this lock has lost a flag: ${why}`; return ci ? { note, problem: note } : { note }; };
  if (git('rev-parse', '--verify', '--quiet', `${base}^{commit}`) === undefined) {
    return !named && !git('remote')?.trim() ? {} : unread(`the published version "${base}" is not in this clone; run: git fetch origin main:refs/remotes/origin/main`);
  }
  // `ls-tree` tells a version without the file from a file that git cannot give.
  const listed = git('ls-tree', '--name-only', base, '--', FLAGS_LOCK);
  if (listed === undefined) return unread(`git cannot list the files of "${base}"`);
  if (!listed.trim()) return git('log', '-1', '--format=%H', base, '--', FLAGS_LOCK)?.trim() ? unread(`"${base}" had a lock (${FLAGS_LOCK}) and has none now`) : {};
  const text = git('show', `${base}:./${FLAGS_LOCK}`);
  if (text === undefined) return unread(`git cannot read ${FLAGS_LOCK} of "${base}"`);
  const { lock, problems } = parseLock(text);
  return lock ? { lock } : unread(`${FLAGS_LOCK} of "${base}": ${problems.join('; ')}`);
}
function* flagged(): Generator<Flagged> {
  for (const { rec } of records()) yield { id: rec.id, ...(rec.flags ? { flags: rec.flags } : {}), ...(rec.prov ? { prov: rec.prov } : {}) };
}

export const flagsCheck: Check = {
  name: 'flags',
  about: 'no protective flag has left a record without a line of two independent readers; the lock of the flags is up to date',
  run() {
    const { lock, problems } = parseLock(readText(FLAGS_LOCK));
    const lines = parseFlagLines(readText(FLAG_REVIEWS));
    const published = publishedLock();
    const lost = shrunk(published.lock, lock, knownIds());
    const count = lock && `${Object.values(lock.flags).reduce((n, ids) => n + ids.length, 0)} flags in the lock${published.lock && !lost.length ? `, none lost against ${BASE}` : ''}`;
    flagsCheck.note = [count, published.note].filter(Boolean).join('; ') || undefined;
    return [...(published.problem ? [{ file: FLAGS_LOCK, message: published.problem }] : []), ...problems.map((message) => ({ file: FLAGS_LOCK, message })), ...lines.problems.map((message) => ({ file: FLAG_REVIEWS, message })), ...lost,
      ...(problems.length && !lock ? [] : lockFaults(lock, flagged(), lines.lines))];
  },
};

export const flagsLockCheck: Check = {
  name: 'flags-lock',
  about: 'the museum has the lock of its protective flags',
  run: () => (existsSync(join(ROOT, FLAGS_LOCK)) ? [] : [{ file: FLAGS_LOCK, message: 'the museum has no lock of its protective flags; run "museum flags:lock"' }]),
};

/** Writes the lock. Returns the exit code. */
export function writeFlagsLock(say: (line: string) => void = console.log): number {
  const { lock: before, problems } = parseLock(readText(FLAGS_LOCK));
  if (problems.length && !before) { for (const p of problems) console.error(`${FLAGS_LOCK}: ${p}`); return 1; }
  // What the published lock holds comes back, also where a hand took it out of the file.
  const { lock: published, note } = publishedLock();
  if (note) say(`${FLAGS_LOCK}: ${note}`);
  // But for a pair whose record is gone while something was closed: its id could say who was left out. The check counts such pairs.
  const known = knownIds();
  const back = (f: string) => (published?.flags[f] ?? []).filter((id) => known(id) || !grown(published, before, f));
  const closed = Object.fromEntries(PROTECTIVE_FLAGS.map((f): [string, number] => [f, Math.max(before?.closed?.[f] ?? 0, published?.closed?.[f] ?? 0)]).filter(([, n]) => n));
  const held: FlagsLock | undefined = before || published ? { v: 1, about: '', flags: Object.fromEntries(PROTECTIVE_FLAGS.map((f) => [f, [...(before?.flags[f] ?? []), ...back(f)]])), ...(Object.keys(closed).length ? { closed } : {}) } : undefined;
  const lock = lockOf(flagged(), held);
  writeFileSync(join(ROOT, FLAGS_LOCK), lockText(lock));
  const count = (l?: FlagsLock) => Object.values(l?.flags ?? {}).reduce((n, ids) => n + ids.length, 0);
  say(`${FLAGS_LOCK}: ${count(lock)} flags (${count(lock) - count(before)} new): ${Object.entries(lock.flags).map(([f, ids]) => `${f} ${ids.length}`).join(', ')}`);
  return 0;
}
