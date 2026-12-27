// The gate: the only way for an import to write a record. When this module is loaded it takes the key of the shard writer
// (jsonl.ts), so an importer cannot go round it. It keeps the rules of docs/engineering/03-data-and-ingest.md, section 7:
//
//   the hard block at the door      a line or a record that names a listed organisation is not imported; it is counted by the number of the entry
//   the private lists               who is left out without being named (section 6a): refused at the door, and in the repository one number says how many
//   the licence                     a picture is copied only when the class of the line and the engine's own reading agree (licence-class.ts)
//   a name is not a person          a join needs an identifier, or the name, the years and the description (joins.ts); reports/joins.md
//   the name guard                  insults and names that are no names are dropped and counted (names-guard.ts, living.ts)
//   the years of the life           offices, occupations and other odd facts (odd-facts.ts)
//   the museum's own sentence       a raw description of Wikidata is no `desc`
//   the flags                       human remains, depictions, people who are never shown, what islam.museum withholds
//   pictures of a holy subject      only with a review line in content/reviews/media.json
//   the museum's own words          the alt texts, the records of the units and their lines for each age, from the files of ingest/ (own-words.ts)
//   the ledger                      what a line gave is known, and is taken back with the line (ledger.ts)
//
// What the gate leaves out it says, in reports/held.md, for a person. No report and no message says a blocked name.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { idsOf, loadFormer, lostIds, type Former } from '../../check/addresses.ts';
import { readReviews, unreviewed } from '../../check/depiction.ts';
import { rawLede } from '../../check/floor.ts';
import { entriesOf } from '../../check/hard-block.ts';
import { RAW, ROOT } from '../../lib/paths.ts';
import { schema } from '../../lib/schema.ts';
import { clearedBefore, onEngineList, personClosed } from '../../safety/pictures/closed.ts';
import { holdings, type Holdings } from '../../lib/units.ts';
import { closedPairs, closePairs, FLAGS_LOCK, lockText, openPairs, parseLock, publishedLock, readText, type FlagsLock } from '../../safety/pictures/flags-lock.ts';
import { mustRead } from '../../safety/pictures/read.ts';
import { engineLists, heldMessage, pictureRule } from '../../safety/pictures/rule.ts';
import { namesIn, nameKey, wordsOfName } from '../../safety/never-shown/names.ts';
import { ageLines, isListed, numbersIn, privateHit, readPrivateLists, type PrivateLists } from '../../safety/private/lists.ts';
import { flagsFor, isHumanRemainsCaption, type FlagText } from './flags.ts';
import { Harvest, LEDGER, REPORTS } from './harvest.ts';
import { identifierFits, jsonOf } from './identifiers.ts';
import { sameSubject, type Known } from './joins.ts';
import { recordLine, takeShardKey } from './jsonl.ts';
import { closed, compare, numbers, opened, readLedger, redirects, rowKey, statementHash, takeOut, withoutRecords, writeLedger, type Compared, type Entry, type LedgerLine, type State } from './ledger.ts';
import { classOfLine, linkOnly, mayCopy, needsTerms, type Terms, type Use, type Verdict, verdictWith } from './licence-class.ts';
import { forbiddenTies } from './living.ts';
import { manifestRows } from './manifest-report.ts';
import { pathKey, readFileOf, type ManifestLine } from './manifest.ts';
import { MediaReview } from './media-review.ts';
import { guardNames, refusedName } from './names-guard.ts';
import { imMarks, imFlags, loadMarks, NO_DEPICTION } from './no-depiction.ts';
import { oddFact, outsideLife } from './odd-facts.ts';
import { dressed, FRAMES, missingRows, ofList, openWords, readOwnWords, undressed, type OwnWords } from './own-words.ts';
import { Registry } from './registry.ts';
import { keepBlocked, lostLines, outsideRepository, privateCount, writeReport, type HeldRow, type PrivateRow } from './reports.ts';
import { INDEXED, NameIndex } from './resolve.ts';
import { Shards } from './shards.ts';
import type { Rec } from './types.ts';

const KEY = takeShardKey();
/** Goes up when a rule of the gate changes what it lets through: then every step runs again. */
export const GATE_V = 5;

const clsOf = (id: string): string => id.slice(0, id.indexOf('/'));
const one = (s: string): string => s.replace(/\s+/g, ' ').trim();
const flagClasses = (): Record<string, { classes: string[] }> => schema('flags').flags as Record<string, { classes: string[] }>;
/** The section of reports/held.md for what waits for another record. */
const OPEN = 'What waits for a record';
/** The section for the one number of the private lists. */
const PRIVATE = 'The private lists';

/** What a run holds and no importer can reach: the records, the ledger as it grows, the rows of the reports. */
type Inner = {
  shards: Shards; entries: Entry[]; byImporter: Map<string, Map<string, Entry>>; former: ReturnType<typeof loadFormer>;
  joins: Map<string, string[]>; said: Map<string, string[]>; blocked: Map<string, Map<number, Set<string>>>; rows: HeldRow[];
  /** Files that were refused for their hash or their size, by step: such a step gets no stamp. */
  refused: Map<string, Set<string>>;
  /** The shards that a step of this run has finished. */
  done: Set<string>;
  /** What a person wrote for the records, and what the museum held in its units before this run, asked once. */
  own: OwnWords; held?: Holdings;
  /** The private lists, what they held back in each step, and the ids and the names of those records: no report of the repository holds one. */
  lists: PrivateLists; hidden: Map<string, PrivateRow[]>; secret: Set<string>; secretNames: Set<string>;
  /** The records that lost a connection to one of them, by step: a person looks at their titles and texts. The list stays outside the repository. */
  touched: Map<string, Set<string>>;
  /** The rows that were taken out of a report or of the screen because a private list could be read from them, by the place where they were to stand. */
  quiet: Map<string, Set<string>>;
  /** The addresses that are closed: those of before this run (`closedBefore`), and those that it closes. */
  away: Set<string>;
  /** The lock of the protective flags with the published one, and its closed pairs as the run began (flags-lock.ts). None where the museum has no lock. */
  lock?: { now: FlagsLock; published?: FlagsLock; away: ReadonlyMap<string, readonly string[]> };
};
const inners = new WeakMap<ImportRun, Inner>();
const inner = (run: ImportRun): Inner => inners.get(run)!;
function setEntries(run: ImportRun, entries: Entry[]): void {
  const by = new Map<string, Map<string, Entry>>();
  for (const e of entries) { let of = by.get(e.line.by); if (!of) by.set(e.line.by, of = new Map()); of.set(e.line.path, e); }
  Object.assign(inner(run), { entries, byImporter: by });
}

export type RunOptions = {
  /** The day of the run ("2026-12-27"). It is given and never read from a clock, so that a run can be repeated. */
  on?: string;
  /** Say what would happen, and write nothing. */
  plan?: boolean;
  /** Where the count of blocked lines is written: outside the repository. */
  blockedReport?: string;
  /** The names of all steps in their order, for the reports. */
  steps?: string[];
};

/**
 * The rows of a report without those that speak of what a private list holds back: a row with its number, with the id of its record, or with its name. A name can be one
 * common word, and then the rows of other people go with it. So every row that is taken out is kept for the file outside the repository (`where` is the report
 * or the section that it was meant for), and the import says how many there are.
 */
function openly(run: ImportRun, rows: readonly string[], where: string): string[] {
  const open = openRows(run, rows);
  if (open.length < rows.length) { const { quiet } = inner(run), stay = new Set(open), of = quiet.get(where) ?? new Set(); quiet.set(where, of); for (const r of rows) if (!stay.has(r)) of.add(r); }
  return open;
}
function openRows(run: ImportRun, rows: readonly string[]): string[] {
  const { lists, secret, secretNames } = inner(run);
  const names = [...secretNames, ...lists.names];
  const named = (r: string): boolean => { if (!names.length) return false; const words = ` ${wordsOfName(r).map((x) => x.w).join(' ')} `; return names.some((n) => words.includes(` ${n} `)); };
  return rows.filter((r) => !named(r) && ![...numbersIn(r)].some((q) => isListed(q, lists)) && !(secret.size && (r.match(/[a-z]+\/[a-z0-9-]+/g) ?? []).some((id) => secret.has(id))));
}
function hide(run: ImportRun, step: string, row: PrivateRow, rec?: Pick<Rec, 'id' | 'label' | 'names'>): void {
  const { hidden, secret, secretNames } = inner(run);
  const of = hidden.get(step) ?? [];
  hidden.set(step, of);
  if (!of.some((r) => r.item === row.item)) of.push(row);
  if (!rec) return;
  secret.add(rec.id);
  for (const t of [rec.label, ...(rec.names ?? []).map((n) => n.t)]) for (const n of t ? namesIn(t).map(nameKey) : []) if (n.length > 2) secretNames.add(n);
}
/** A record that lost a connection to one that a private list holds back. */
function touch(run: ImportRun, step: string, id: string): void {
  const { touched } = inner(run);
  const of = touched.get(step) ?? new Set<string>();
  touched.set(step, of.add(id));
}

/** One run of the importer over a museum. Its steps share the records, the ledger and the reports. An importer reads here; it writes through a `Gate` alone. */
export class ImportRun {
  readonly plan: boolean;
  readonly steps: readonly string[];
  readonly review: MediaReview = MediaReview.load();
  #harvest?: Harvest;
  #published?: { ids: ReadonlySet<string>; closed: number } | null;
  readonly #opts: RunOptions;

  constructor(opts: RunOptions = {}) {
    this.#opts = { ...opts };
    this.plan = opts.plan ?? false;
    this.steps = opts.steps ?? [];
    // First of all: without the private lists nothing is read, planned or written.
    const lists = readPrivateLists();
    inners.set(this, { own: readOwnWords(), lists, hidden: new Map(), secret: new Set(), secretNames: new Set(), touched: new Map(), quiet: new Map(), away: new Set(), shards: Shards.load(), entries: [], byImporter: new Map(), former: loadFormer(), joins: new Map(), said: new Map(), blocked: new Map(), rows: [], refused: new Map(), done: new Set() });
    setEntries(this, readLedger(LEDGER));
    if (inner(this).former.closed) inner(this).away = closedBefore(inner(this), this.published());
    inner(this).lock = lockBefore(inner(this));
    if (opts.on !== undefined && (!/^\d{4}-\d\d-\d\d$/.test(opts.on) || Number.isNaN(Date.parse(opts.on)) || new Date(opts.on).toISOString().slice(0, 10) !== opts.on)) throw new Error(`"${opts.on}" is no day: write it as 2026-12-27`);
    if (opts.blockedReport) outsideRepository(opts.blockedReport);
  }

  get on(): string {
    if (!this.#opts.on && this.plan) return '';
    if (!this.#opts.on) throw new Error('an import writes its day into the ledger: say which (--on 2026-12-27)');
    return this.#opts.on;
  }

  /** The file outside the repository that the caller named for what may not be said inside. */
  get outside(): string | undefined { return this.#opts.blockedReport; }

  get harvest(): Harvest {
    if (!this.#harvest) {
      const held = new Harvest();
      // A disk that is not there must not look like a harvest that was withdrawn as a whole.
      const lost = !held.started && inner(this).entries.find((e) => !held.isOwn(e.line.path) && !held.find(e.line.path));
      if (lost) throw new Error(`the ledger names files of a harvest, and ${join(RAW, 'manifests')} has no manifest: is the disk there? Nothing was changed.`);
      this.#harvest = held;
    }
    return this.#harvest;
  }

  /** A copy of a record as it is written today. */
  record(id: string): Rec | undefined { return inner(this).shards.seen(id); }
  /** What was held back for a person in a step, for the screen. */
  held(step: string): readonly string[] { return openly(this, inner(this).said.get(step) ?? [], `held.md, ${step}`); }
  /** What waits for a record that is not there. */
  open(): readonly string[] { return openly(this, inner(this).shards.openRows(), `held.md, ${OPEN}`); }
  /** The files that a step refused because their hash or their size is not that of the line. */
  refused(step: string): readonly string[] { return [...(inner(this).refused.get(step) ?? [])].sort(); }
  get blockedCount(): number { return new Set([...inner(this).blocked.values()].flatMap((of) => [...of.values()].flatMap((s) => [...s]))).size; }
  /** How many records the private lists held back in the steps of this run, as one number. */
  get privateCount(): number { return new Set([...inner(this).hidden.values()].flat().map((r) => r.item)).size; }
  /** How many records lost a connection to one of them. */
  get touchedCount(): number { return new Set([...inner(this).touched.values()].flatMap((s) => [...s])).size; }
  /** How many rows were taken out of the reports and of the screen, because they hold a number, an id or a name of a private list. */
  get quietCount(): number { return new Set([...inner(this).quiet.values()].flatMap((s) => [...s])).size; }
  /** Of what day the list of the removed biographies is, for the screen, with a warning when it is old. */
  get listAge(): string[] { return ageLines(inner(this).lists, this.#opts.on); }
  /** One hash over the private lists: when they change, every step runs again. */
  get privateHash(): string { return inner(this).lists.hash; }
  /** Whether the content-safety rule held something back in a step or in a report. */
  blockedIn(step: string): boolean { return Boolean(inner(this).blocked.get(step)?.size); }

  /**
   * The end of a run: every record gets what the files of the museum say of it today (own-words.ts), whichever step made it. `whole`: every step has run, so a
   * row whose record is not there is a fault, and the run fails. `written` are the records that changed; `says` is what a person reads.
   */
  settle(whole: boolean): { written: string[]; says: string[]; faults: string[] } {
    const held = inner(this);
    const { own, shards } = held;
    const faults = whole ? lostLines('museum ingest', missingRows(own, (id) => shards.recs.get(id)), !this.plan) : [];
    // The records that no step wrote stay as they were. The run goes on to say what it held back, and fails at its end.
    if (faults.length) return { written: [], says: [], faults };
    held.held = holdings([...shards.recs.values()].map(undressed), own.admin);
    const next = [...shards.recs.values()].filter((r) => /^(?:media|place)\//.test(r.id) || r.x?.frame !== undefined || own.frames.has(r.id)).map((r) => dress(this, r));
    const written = next.filter((r) => shards.put(r)).map((r) => r.id).sort();
    if (written.length) writeRun(this, []);
    return { written, faults, says: openly(this, openWords(own, [...shards.recs.values()], held.held), 'the screen') };
  }

  /** The addresses of the last published version, and how many it had closed. Nothing where git does not know that version. */
  published(): { ids: ReadonlySet<string>; closed: number } | undefined {
    if (this.#published !== undefined) return this.#published ?? undefined;
    const base = process.env.MUSEUM_BASE_REF || 'origin/main';
    const git = (...args: string[]) => execFileSync('git', args, { cwd: ROOT, maxBuffer: 1 << 30, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const classes = schema('classes').classes as Record<string, { page?: boolean }>;
    try {
      const ids = new Set<string>();
      for (const f of git('ls-tree', '-r', '--name-only', '-z', base, '--', 'data').split('\0')) {
        if (!f.endsWith('.jsonl')) continue;
        const { ids: a, aliases } = idsOf(git('show', `${base}:./${f}`));
        for (const x of [...a, ...aliases]) if (classes[clsOf(x)]?.page !== false) ids.add(x);
      }
      let closed = 0;
      try { closed = (JSON.parse(git('show', `${base}:./schema/former.json`)) as Former).closed ?? 0; } catch { /* The published version has no table. */ }
      return this.#published = { ids, closed };
    } catch { this.#published = null; return undefined; }
  }
  /** Whether an address was in the last published version. Where git does not know that version, every address counts as published. */
  wasPublished(id: string): boolean {
    const was = this.published();
    return was ? was.ids.has(id) : (schema('classes').classes as Record<string, { page?: boolean }>)[clsOf(id)]?.page !== false;
  }

  /** Writes a report about the harvest itself. Like every report it goes through the hard block, row by row, and a row with a number of a private list is not in it. */
  report(file: string, title: string, about: string, rows: ReadonlyMap<string, readonly string[]>): void {
    writeReport({ file: join(REPORTS, file), title, about, rows: new Map([...rows].map(([name, of]) => [name, openly(this, of, `${file}${name ? `, ${name}` : ''}`)])), order: [...rows.keys()], asGiven: true }, (h) => inner(this).rows.push(h));
  }
  /**
   * Writes the report on the manifests. A path with a number of a private list is counted and never shown, not even in part: a gap in a row would say that something
   * stands there.
   */
  async reportManifests(files: boolean): Promise<void> {
    this.report('manifest.md', 'What the manifests of the harvest say', 'Written by every `museum ingest`. A line that cannot be read stops nothing; a line for a person to decide is not copied until somebody decides.',
      await manifestRows(this.harvest, files, (path) => openRows(this, [path]).length > 0));
  }
  /** Keeps what the hard block held back, outside the repository. False: there is no place for it. */
  keepBlocked(): boolean {
    const { blocked, rows, hidden, touched, quiet } = inner(this);
    if (this.plan || (!this.#opts.blockedReport && !rows.length && ![...blocked.values()].some((b) => b.size) && ![...hidden.values()].some((h) => h.length) && !quiet.size)) return true;
    return keepBlocked(this.#opts.on ?? '', blocked, rows, this.#opts.blockedReport, hidden, touched, quiet);
  }
}

/** A record with what the files of the museum say of it (own-words.ts). */
function dress(run: ImportRun, rec: Rec, held = inner(run)): Rec {
  const { own, shards } = held;
  held.held ??= [...own.lines.values()].some((of) => [...of.values()].some((l) => 'none' in l)) ? holdings(shards.recs.values(), own.admin) : { of: () => [] };
  return dressed(rec, own, { source: (id) => shards.recs.has(id), held: held.held });
}

/** The ids that no new record may take: former addresses, and those that left without an heir. */
const formerIds = (run: ImportRun): string[] => { const { former } = inner(run); return [...Object.keys(former.former), ...Object.keys(former.gone)]; };

/** Every id and every older id of some records. */
const addressesOf = (recs: Iterable<Rec>): Set<string> => { const out = new Set<string>(); for (const r of recs) { out.add(r.id); for (const a of r.aliases ?? []) out.add(a); } return out; };
/**
 * The addresses that are closed as a run begins: the published ones that lead nowhere without a row. The table holds their number alone. When somebody lost others by
 * hand beside them, the two numbers differ already: nobody can say which are which, so none counts as closed here, and the number stays. The check `addresses` fails
 * until that is repaired, or passes when the import has written the others again. None where nothing was closed since the published version.
 */
function closedBefore({ former, shards }: Inner, was: ReturnType<ImportRun['published']>): Set<string> {
  const grown = (former.closed ?? 0) - (was?.closed ?? 0);
  if (grown <= 0) return new Set();
  const lost = new Set(lostIds(was?.ids ?? [], new Set([...Object.keys(schema('classes').classes as object), ...addressesOf(shards.recs.values())]), former));
  return lost.size === grown ? lost : new Set();
}
/** The lock of the flags as a run begins. A file that is no lock is left to the check `flags`. */
function lockBefore({ shards, former }: Inner): Inner['lock'] {
  const now = parseLock(readText(FLAGS_LOCK)).lock;
  if (!now) return undefined;
  const { lock: published } = publishedLock();
  const today = addressesOf(shards.recs.values());
  return { now, ...(published ? { published } : {}), away: closedPairs(published, now, (id) => today.has(id) || Object.hasOwn(former.former, id) || Object.hasOwn(former.gone, id)) };
}
/** An address that was closed and has a record again is closed no more, and its flags stand in the lock again. */
function reopen(run: ImportRun): void {
  const held = inner(run);
  const { away, lock } = held, today = addressesOf(held.shards.recs.values());
  if (lock?.away.size) lock.now = openPairs(lock.now, lock.published, lock.away, (id) => today.has(id));
  if (!held.former.closed) return;
  const again = [...away].filter((id) => today.has(id));
  for (const id of again) away.delete(id);
  held.former = opened(held.former, again.length, run.published()?.closed ?? 0) as typeof held.former;
}

/**
 * Records that are gone: their addresses get a row. What names them waits (shards.ts). Returns what a person reads of it. A record that a private list holds back
 * gets no row, because a row in one file and none in the other would say who it is: the table counts the addresses that it closes, and each leads to the page that
 * says that nothing stands there.
 */
function retire(run: ImportRun, step: string, all: readonly Rec[], back: readonly string[]): string[] {
  const held = inner(run), { shards } = held;
  const removed = all.filter((r) => !held.secret.has(r.id));
  const left = all.filter((r) => held.secret.has(r.id));
  const ids = new Set(removed.map((r) => r.id));
  for (const r of all) shards.drop(r.id);
  for (const r of withoutRecords(shards.recs.values(), new Set(left.map((x) => x.id)))) touch(run, step, r.id);
  const rows = withoutRecords(shards.recs.values(), ids).map((r) => `\`${r.id}\` named a removed record and does not any more`);
  const before = held.former.former;
  held.former = redirects(held.former, removed, (id) => shards.recs.has(id), (id) => run.wasPublished(id), back) as typeof held.former;
  if (left.length) {
    const today = addressesOf(shards.recs.values());
    const { table, shut } = closed(held.former, left, (id) => today.has(id), (id) => run.wasPublished(id));
    // The lock of the flags holds the ids of these records too, and those of older addresses that led to them.
    const gone = new Set([...left.flatMap((r) => [r.id, ...(r.aliases ?? [])]), ...Object.keys(held.former.former).filter((id) => !Object.hasOwn(table.former, id))]);
    if (held.lock) held.lock.now = closePairs(held.lock.now, held.lock.published, gone);
    held.former = table as typeof held.former;
    for (const id of shut) held.away.add(id);
  }
  for (const r of removed) rows.push(`\`${r.id}\` is removed${held.former.former[r.id] ? `; its address leads to \`${held.former.former[r.id]}\`` : ''}`);
  for (const id of back) if (Object.hasOwn(before, id)) rows.push(`\`${id}\` stands again; its row in the redirect table is removed`);
  return rows;
}

function block(run: ImportRun, step: string, what: string, hits: readonly number[]): void {
  const { blocked } = inner(run);
  const of = blocked.get(step) ?? new Map<number, Set<string>>();
  blocked.set(step, of);
  for (const n of hits) of.set(n, (of.get(n) ?? new Set()).add(what));
}

/**
 * Writes what the steps so far changed. The redirect table comes before the records: a run that stops between the two loses no
 * address. The ledger, the reports and the count of what is missing are written with each step: a later step that stops leaves them true.
 */
function writeRun(run: ImportRun, withdrawnRows: readonly string[], left = 0): void {
  if (run.plan) return;
  reopen(run);
  const { shards, entries, former, said: saidOf, joins: joinsOf, rows, hidden } = inner(run);
  const plain = (of: ReadonlyMap<string, readonly string[]>, file: string) => new Map([...of].map(([step, r]) => [step, openly(run, r, `${file}, ${step}`)]));
  const [said, joins] = [plain(saidOf, 'held.md'), plain(joinsOf, 'joins.md')];
  withdrawnRows = openly(run, withdrawnRows, 'the report of what was taken back');
  // Everything that can stop the run is asked before the first byte is written.
  const day = withdrawnRows.length || left ? run.on : '';
  const held = (h: HeldRow) => void rows.push(h);
  mkdirSync(REPORTS, { recursive: true });
  const text = JSON.stringify(former, null, 1) + '\n';
  const file = join(ROOT, 'schema', 'former.json');
  if (existsSync(file) ? JSON.stringify(JSON.parse(readFileSync(file, 'utf8')), null, 1) + '\n' !== text : Object.keys(former.former).length > 0 || former.closed) writeFileSync(file, text);
  // The file is written only when a record was closed or came back: "museum flags:lock" writes everything else.
  const { lock } = inner(run);
  if (lock && JSON.stringify(parseLock(readText(FLAGS_LOCK)).lock) !== JSON.stringify(lock.now)) writeFileSync(join(ROOT, FLAGS_LOCK), lockText(lock.now));
  if (day) writeReport({ file: join(REPORTS, `withdrawn-${day}.md`), title: `Taken back on ${day}`, add: true, left, rows: new Map([['', withdrawnRows]]),
    about: 'What the import took out, for the second reader. An account, a story or a list that names a removed record needs a person; `museum check` names it.' }, held);
  shards.write(KEY);
  if (entries.length || existsSync(LEDGER)) writeLedger(LEDGER, entries);
  const order = run.steps.length ? [...run.steps, OPEN, PRIVATE] : [];
  const many = privateCount(hidden, run.steps, run.outside);
  const privately = many ? [`${many} record(s) are held back, in all steps and all lists together (docs/engineering/03-data-and-ingest.md, section 6a)`] : [];
  if (joins.size) writeReport({ file: join(REPORTS, 'joins.md'), title: 'Joins that a name proposed, and what was compared', rows: joins, order }, held);
  if (said.size) writeReport({ file: join(REPORTS, 'held.md'), title: 'What the gate left out, for a person', rows: new Map([...said, [OPEN, openly(run, shards.openRows(), `held.md, ${OPEN}`)], [PRIVATE, privately]]), order }, held);
  writeFileSync(join(REPORTS, 'missing.json'), JSON.stringify({ v: 1, about: 'For each class, how many records have no date, no place, no picture, no licence and no second source. Written by "museum ingest".', classes: missing(shards.view()) }, null, 1) + '\n');
}

/** How many records of each class lack what a visitor asks for. */
export function missing(recs: ReadonlyMap<string, Rec>): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  const placed = /^(?:place|monument|area)\//;
  for (const id of [...recs.keys()].sort()) {
    const r = recs.get(id)!;
    const c = (out[clsOf(id)] ??= { records: 0, no_date: 0, no_place: 0, no_picture: 0, no_licence: 0, no_second_source: 0 });
    c.records!++;
    if (!r.start && !r.end) c.no_date!++;
    if (!r.geo && !(r.rel ?? []).some((e) => placed.test(e[1])) && !(r.stops ?? []).length) c.no_place!++;
    if (id.startsWith('media/') ? !r.file : !r.img?.length) c.no_picture!++;
    // The licence of a record is its own, or that of a source that it rests on.
    if (!r.lic && !r.src.some((s) => recs.get(s.id)?.lic)) c.no_licence!++;
    if (new Set(r.src.map((s) => s.id)).size < 2) c.no_second_source!++;
  }
  return out;
}

/** A fact whose value is the words of somebody, and not a date, a number or a name. */
const WORDS = /\b(?:text|captions?|credit(?: line)?|descriptions?|summary|abstract|transcription|translation|quotation|inscription|label text|provenance)\b/i;
const LONG = 160;
/**
 * What a record says in words that rest only on a line of a link-only class. Such a line gives facts and a link, never copied content.
 * `linked` are the rows of `src` that stand for such lines alone. A text that does not say on which row it rests counts as theirs.
 */
export function copiedWords(rec: Rec, linked: ReadonlySet<number>): string[] {
  if (!linked.size) return [];
  const at = (rec.x?.s ?? {}) as Record<string, unknown>;
  const theirs = (s: unknown): boolean => (typeof s === 'number' ? linked.has(s) : true);
  const out: string[] = [];
  if (rec.desc && theirs(at.desc)) out.push('a description');
  if (rec.tie && theirs(at.tie)) out.push('a line on its tie to the country');
  for (const k of ['summary', 'chapter_lines', 'text', 'caption', 'credit']) if (rec.x?.[k] !== undefined && theirs(at[k])) out.push(`x.${k}`);
  // A credit line has no number of its own: it is that of the file under row 0.
  if (rec.credit && linked.has(0)) out.push('a credit line');
  for (const f of rec.facts ?? []) if (theirs(f.s) && (WORDS.test(f.k) || String(f.v).length > LONG)) out.push(`the fact "${f.k}"`);
  rec.src.forEach((s, i) => { if (s.note && linked.has(i)) out.push(`the note of source ${i}`); });
  return out;
}

export type AddOptions = {
  /** For each row of `src`, the manifest paths that it stands for. A picture names its own file first, under row 0. */
  lines?: (readonly string[] | undefined)[];
  /** For a line that does not settle its licence (class `mixed`): what the record says of its part, with the words of the note. */
  terms?: Terms;
  /** More paths that the record was made with and that no row of `src` stands for: the file in which an identifier was read. */
  reads?: readonly string[];
  /** More words of the holder about the thing: its title, its kind, its material. The flags are read from them. */
  words?: readonly FlagText[];
  /** The record of islam.museum that this one is copied from: its flags come with it. */
  im?: Record<string, unknown>;
  /** The descriptions that the sources of the record give: none of them may stand as the museum's own sentence. */
  raw?: readonly string[];
};
export type StepResult = { fresh: number; changed: number; same: number; gone: number; waiting: number; records: number; written: string[]; removed: string[]; /** How many records went because a private list holds them back: a number, and never which. */ left: number };
type Pending = { rec: Rec; opts: AddOptions };

/** An identifier with the file of the harvest in which a tool reads it. */
export type ReadId = { id: string; line: string };
export type Asked = Known & { name: string; ext?: Record<string, ReadId> };

/** The gate of one step. */
export class Gate {
  readonly by: string;
  readonly v: number;
  readonly run: ImportRun;
  readonly step: string;
  readonly #shard: string;
  readonly #whole: boolean;
  /** What the manifests and the ledger say of the paths that the step asked for. */
  #compared: Compared = { fresh: [], changed: [], same: [], gone: [], waiting: [], nowhere: [] };
  readonly #asked = new Set<string>();
  readonly #pending = new Map<string, Pending>();
  readonly #heirs = new Map<string, string>();
  readonly #states = new Map<string, State>();
  readonly #verdicts = new Map<string, Verdict>();
  #index?: NameIndex;
  #ids?: Registry;
  #ended = false;

  /** `whole`: the step gives all its records in each run, so a record that it does not give is gone. Otherwise it gives the new and the changed ones. */
  constructor(run: ImportRun, o: { by: string; v: number; step: string; shard: string; whole: boolean }) {
    this.run = run; this.by = o.by; this.v = o.v; this.step = o.step; this.#shard = o.shard; this.#whole = o.whole;
    const { joins, said, blocked, hidden } = inner(run);
    // A step can have two gates (base.ts): the second one adds to the rows of the first.
    if (!said.has(this.step)) { joins.set(this.step, []); said.set(this.step, []); blocked.set(this.step, new Map()); hidden.set(this.step, []); }
  }

  /** Lists something for a person. */
  hold(what: string, why: string): void { inner(this.run).said.get(this.step)!.push(`${what}: ${why}`); }
  #refuse(path: string): void { const { refused } = inner(this.run); refused.set(this.step, (refused.get(this.step) ?? new Set()).add(path)); }

  /** What a path is today. The hard block is asked first. */
  stateOf(given: string): State {
    const path = pathKey(given);
    const known = this.#states.get(path);
    if (known) return known;
    const found = this.run.harvest.find(path);
    const state = ((): State => {
      if (!found) return { state: this.run.harvest.isWithdrawn(path) ? 'withdrawn' : 'none' };
      const { line } = found;
      const hits = entriesOf({ ...line, url: line.source_url });
      if (hits.length) { block(this.run, this.step, path, hits); return { state: 'blocked' }; }
      const file = found.state;
      if (file === 'outside') this.hold(`\`${path}\``, 'refused: a symbolic link leads out of the raw folder');
      if (file === 'missing') this.hold(`\`${path}\``, 'its file is not there; the next run looks again');
      if (file === 'otherSize') { this.#refuse(path); this.hold(`\`${path}\``, 'its file has another size than its line says; the step gets no stamp, and the next run looks again'); }
      return { state: file === 'finished' ? 'live' : 'waiting', sha256: line.sha256.toLowerCase(), class: line.license_class, statement: statementHash(line.license) };
    })();
    this.#states.set(path, state);
    return state;
  }

  /** Compares the paths that the step uses with the ledger. A step that reads the harvest calls it first: a line that it did not ask for gives nothing. */
  want(paths: Iterable<string>): Compared {
    for (const p of paths) this.#asked.add(pathKey(p));
    this.#compared = compare(this.#old().map((e) => e.line), this.#asked, (p) => this.stateOf(p), this.v);
    for (const p of this.#compared.nowhere) this.hold(`\`${p}\``, 'no manifest has a line for it');
    return structuredClone(this.#compared);
  }

  /** True when a line can be used today: it is live, or it was imported and its file is away for the moment. */
  usable(path: string): boolean {
    const s = this.stateOf(path).state;
    return s === 'live' || (s === 'waiting' && this.#was(path) !== undefined);
  }
  #old(): Entry[] { return [...(inner(this.run).byImporter.get(this.by)?.values() ?? [])]; }
  #was(path: string): LedgerLine | undefined { return inner(this.run).byImporter.get(this.by)?.get(pathKey(path))?.line; }
  line(path: string): ManifestLine {
    if (!this.#asked.has(pathKey(path))) throw new Error(`${path}: the step did not ask for this line (want)`);
    const found = this.usable(path) ? this.run.harvest.find(path) : undefined;
    if (!found) throw new Error(`${path} cannot be used in this run`);
    return found.line;
  }
  /** The day on which the line that was imported was written: a line that was written again with the same bytes changes no record. */
  dayOf(path: string): string {
    const old = this.#was(path);
    const line = this.line(path);
    return (old && (old.sha256 === line.sha256.toLowerCase() || this.stateOf(path).state === 'waiting') ? old.at : line.timestamp_utc).slice(0, 10);
  }

  /** The bytes of a file to read a fact or an identifier in it, checked against the line. Nothing of them is copied. */
  look(path: string): Buffer | undefined {
    this.line(path);
    if (this.stateOf(path).state !== 'live') return undefined;
    const { line, raw } = this.run.harvest.find(path)!;
    try { return readFileOf(line, raw); } catch (e) {
      this.hold(`\`${pathKey(path)}\``, `${(e as Error).message}. The step gets no stamp, and the next run looks again`);
      this.#refuse(pathKey(path));
      this.#states.set(pathKey(path), { ...this.stateOf(path), state: 'waiting' });
      return undefined;
    }
  }

  /** Whether a file may be copied for a use. A refusal that a person must see is listed. */
  licence(path: string, use: Use): (Verdict & { copy: boolean }) {
    const line = this.line(path);
    const key = pathKey(path);
    let v = this.#verdicts.get(key);
    if (!v) this.#verdicts.set(key, v = classOfLine(line));
    const copy = mayCopy(v, use);
    if (v.look) this.hold(`\`${key}\``, `not copied: ${v.look}. The statement is: "${one(line.license)}"`);
    else if (!copy && v.copied === 'yes' && v.metadata && use === 'picture') this.hold(`\`${key}\``, `not copied: the statement speaks of the metadata, the data or the record, and a person must say what it means for the picture. The statement is: "${one(line.license)}"`);
    return { ...v, copy };
  }

  /** The ids of the museum. A new entity gets its id from here (`mint`). */
  get registry(): Registry {
    if (!this.#ids) {
      const { shards } = inner(this.run);
      this.#ids = Registry.fromRecords(shards.recs.values(), (r) => shards.shardOf(r.id) === this.#shard, { remember: true });
      for (const id of formerIds(this.run)) this.#ids.claim(id);
    }
    return this.#ids;
  }

  /** A step joins to the records of the steps before it, and to those of no step: what a later step brought in an earlier run is not there for it. */
  #before(id: string): boolean {
    const { shards, done } = inner(this.run);
    const source = shards.shardOf(id);
    if (source === undefined || source === this.#shard) return false;
    if (done.has(source)) return true;
    const step = shards.stepOf(source);
    const [theirs, mine] = [this.run.steps.indexOf(step ?? ''), this.run.steps.indexOf(this.step)];
    return theirs < 0 || mine < 0 || theirs < mine;
  }
  get #names(): NameIndex {
    return this.#index ??= NameIndex.fromRecords([...inner(this.run).shards.recs.values()].filter((r) => this.#before(r.id)));
  }

  /** Whether a file that the step asked for has an identifier beside one of the names. A sentence: why not. */
  #proves(list: string, { id, line }: ReadId, names: readonly string[]): string | undefined {
    if (!line || !this.#asked.has(pathKey(line))) return 'no file of the harvest that this step asked for stands behind it';
    if (!this.usable(line)) return 'its file cannot be used today';
    const bytes = this.look(line);
    if (!bytes) return 'its file cannot be read today';
    const fits = identifierFits(jsonOf(line, bytes), id, names);
    return fits ? undefined : fits === undefined ? `its file does not hold the ${list} identifier` : 'its file gives it another name';
  }

  /**
   * The record that is meant, or nothing. An identifier joins when a file of the harvest has it beside the name that is asked for.
   * A name only proposes: the years and the description of the two must agree. What was compared stands in reports/joins.md,
   * also when no join was made.
   */
  join(from: string, asked: Asked, classes: string[], except?: string): string | undefined {
    const { shards, joins, lists } = inner(this.run);
    // Nobody of a private list is joined, and the report says nothing of it.
    const secret = privateHit({ label: asked.name, ...(asked.ext?.wikidata ? { ext: { wikidata: asked.ext.wikidata.id } } : {}) }, lists, classes.includes('person'));
    if (secret) { hide(this.run, this.step, secret.item ? secret : { ...secret, item: 'a relation by a name alone' }); const id = /[a-z]+\/[a-z0-9-]+/.exec(from)?.[0]; if (id) touch(this.run, this.step, id); return undefined; }
    const row = (s: string) => { joins.get(this.step)!.push(`${from}: ${s}`); };
    for (const [list, n] of Object.entries(asked.ext ?? {})) {
      const id = this.registry.lookup([`${list}:${n.id}`]);
      if (!id || id === except || !classes.includes(clsOf(id)) || !this.#before(id)) continue;
      const why = this.#proves(list, n, [asked.name]);
      if (!why) { row(`joined to \`${id}\`: both have the identifier ${list} ${n.id}, and its file names "${asked.name}"`); return id; }
      row(`"${asked.name}" is not joined to \`${id}\` by the identifier ${list} ${n.id}: ${why}`);
    }
    const read = classes.filter((c) => INDEXED.includes(c));
    const answer = read.length ? this.#names.one(asked.name, read) : { why: 'none' as const };
    if (!answer.id || answer.id === except) {
      if (!except) row(`"${asked.name}" is not joined: ${answer.why === 'ambiguous' ? `${('ids' in answer && answer.ids ? answer.ids : []).map((x) => `\`${x}\``).join(', ')} answer to the name` : 'no record answers to the name'}`);
      return undefined;
    }
    const found = shards.recs.get(answer.id)!;
    const same = sameSubject(asked, found, asked.name);
    row(`"${asked.name}" is ${same.agree ? 'joined' : 'not joined'} to \`${answer.id}\`: ${same.says}`);
    return same.agree ? answer.id : undefined;
  }

  /**
   * Hands a record over. The rules are applied when the step ends, because some of them need all its records. A line that the step
   * did not ask for, or that is withdrawn, blocked or not finished, stops the step: the importer is wrong. False: a line may
   * not be copied, so the record is not taken; reports/held.md says why. False too for a record that a private list holds back: then
   * the repository hears of a number alone.
   */
  add(rec: Rec, opts: AddOptions = {}): boolean {
    if (this.#ended) throw new Error(`the step "${this.step}" has ended`);
    // First of all: no error below may name a record that a private list holds back.
    const secret = privateHit(rec, inner(this.run).lists);
    if (secret) { hide(this.run, this.step, secret, rec); return false; }
    if (this.#pending.has(rec.id)) throw new Error(`${rec.id} is given twice in the step "${this.step}"`);
    for (const k of ['alt', 'chapter_none']) if (rec.x?.[k] !== undefined) throw new Error(`${rec.id}: x.${k} is the museum's own word and comes from its files alone (ingest/${k === 'alt' ? 'alt' : 'unit-lines'}.json)`);
    if (rec.x?.frame !== undefined && !ofList(this.by)) throw new Error(`${rec.id}: x.frame is the museum's own word and comes from its file alone (${FRAMES}), or from a list by hand`);
    const lines = opts.lines?.map((of) => (of ?? []).map(pathKey));
    const reads = opts.reads?.map(pathKey);
    for (const p of [...(lines?.flat() ?? []), ...(reads ?? [])]) this.line(p);
    if ((lines?.length ?? 0) > rec.src.length) throw new Error(`${rec.id}: "lines" has more rows than "src"`);
    // The file of a picture is asked for as a picture (`pictures`); of every other line the record holds words and facts.
    const shut = [...new Set(lines?.flatMap((of, i) => (rec.id.startsWith('media/') && i === 0 ? of.slice(1) : of)))].filter((p) => !this.mayUse(p, opts.terms));
    if (shut.length) { this.hold(`\`${rec.id}\``, `not written: it rests on ${shut.map((p) => `\`${p}\``).join(', ')}, which may not be copied`); return false; }
    // A row that stands for lines of a link-only class alone: facts, with the address of the holder's page, and no words.
    const linked = new Set((lines ?? []).flatMap((of, i) => (of.length && of.every((p) => !this.#data(p, opts.terms).copy) ? [i] : [])));
    const words = copiedWords(rec, linked);
    if (words.length) { this.hold(`\`${rec.id}\``, `not written: ${words.join(', ')} would be copied from ${[...linked].flatMap((i) => lines![i]!).map((p) => `\`${p}\``).join(', ')}, which gives facts and a link only`); return false; }
    rec = structuredClone(rec);
    for (const i of linked) rec.src[i]!.url ??= this.line(lines![i]![0]!).source_url;
    this.#pending.set(rec.id, { rec, opts: { ...opts, ...(lines ? { lines } : {}), ...(reads ? { reads } : {}) } });
    return true;
  }
  /** Whether a record may rest on a line: on one that may be copied, or, for facts and a link, on one of a link-only class. */
  mayUse(path: string, terms?: Terms): boolean { const v = this.#data(path, terms); return v.copy || linkOnly(this.line(path), v); }
  #data(path: string, terms?: Terms): Verdict & { copy: boolean } {
    const line = this.line(path);
    if (!terms || !needsTerms(line)) return this.licence(path, 'data');
    const v = verdictWith(line, terms);
    if (v.look) this.hold(`\`${pathKey(path)}\``, `not copied: ${v.look}`);
    return { ...v, copy: mayCopy(v, 'data') };
  }

  /** The rules for one record. False: it is not written. */
  #rules(p: Pending): boolean {
    const { rec, opts } = p;
    const cls = clsOf(rec.id);
    const hits = entriesOf(rec);
    if (hits.length) { block(this.run, this.step, rec.id, hits); return false; }
    const what = `\`${rec.id}\``;
    if (refusedName(rec.id, rec.label)) { this.hold(what, 'not written: its label holds a word of schema/names-guard.json'); return false; }
    const why = this.run.review.dropped(rec.id);
    if (why) { this.hold(what, `not written: the picture review list drops it (${why})`); return false; }
    const shard = inner(this.run).shards.shardOf(rec.id);
    if (shard !== undefined && shard !== this.#shard) throw new Error(`${rec.id} is a record of data/${cls}/${shard}-…: an id is never given twice`);
    if (this.registry.isAlias(rec.id)) throw new Error(`${rec.id} is the former id of another record: an id is never given twice`);
    // The statements about a life, before the description can change.
    if (cls === 'person') {
      const last = rec.end?.y;
      rec.rel = rec.rel?.flatMap((e) => {
        // A date without a precision is a year.
        const odd = outsideLife(e, rec.start && { p: 'year', ...rec.start }, rec.end && { p: 'year', ...rec.end });
        if (!odd) return [e];
        this.hold(what, `${e[0]} ${e[1]} lies outside the years of the life (${odd === 'statement' ? 'left out' : 'its years are left out'})`);
        if (odd === 'statement') return [];
        const { to, from, ...q } = e[2] ?? {};
        return [[e[0], e[1], odd === 'end' ? { ...q, ...(from === undefined ? {} : { from }) } : q] as typeof e];
      });
      rec.facts = rec.facts?.filter((f) => { const odd = oddFact(cls, f, last, rec.desc); if (odd) this.hold(what, `left out: ${odd}`); return !odd; });
      // The guard of the living asks who wrote the record. Here every source counts like the one that anybody can edit.
      const ties = forbiddenTies({ ...rec, prov: { by: 'ingest/wikidata' } });
      if (ties.length) {
        this.hold(what, `${ties.length} tie(s) of a person who may be living are left out (schema/living.json)`);
        rec.rel = rec.rel?.filter((e) => !ties.includes(`${e[0]} ${e[1]}`));
        rec.facts = rec.facts?.filter((f) => !ties.includes(`${f.k}: ${String(f.v)}`));
      }
    } else {
      rec.facts = rec.facts?.filter((f) => { const odd = oddFact(cls, f, undefined, rec.desc); if (odd) this.hold(what, `left out: ${odd}`); return !odd; });
    }
    // Names of Wikidata pass the whole guard, also in a record that another tool writes.
    if (rec.names?.length) {
      const n = rec.names.length;
      const rests = rec.src.some((s) => s.id === 'source/wikidata');
      const copy = { ...rec, names: rec.names, prov: rests ? { by: 'ingest/wikidata' } : rec.prov } as unknown as Record<string, unknown>;
      guardNames(copy);
      rec.names = copy.names as Rec['names'];
      const lost = n - (rec.names?.length ?? 0);
      if (lost) this.hold(what, `${lost} name(s) dropped by the name guard`);
    }
    if (rec.desc && !/^(?:media|source)$/.test(cls)) {
      const plain = (s: string) => one(s).replace(/[.\s]+$/, '').toLowerCase();
      const raw = rawLede(rec.desc) ?? (opts.raw?.some((r) => plain(r) === plain(rec.desc!)) ? 'is the description of a source, word for word' : undefined);
      if (raw) { this.hold(what, `its description is refused: it ${raw}. The museum writes its own sentence`); delete rec.desc; }
    }
    return true;
  }

  /** The flags of the words, of islam.museum and of the review list; then what the flags ask for. */
  #flags(): void {
    const known = flagClasses();
    const marks = loadMarks();
    const lists = engineLists();
    const known_ = (id: string): Rec | undefined => this.#pending.get(id)?.rec ?? inner(this.run).shards.recs.get(id);
    const cleared = clearedBefore(marks.cleared, known_, lists);
    const add = (rec: Rec, flags: Iterable<string>) => { const all = [...new Set([...(rec.flags ?? []), ...flags])].filter((f) => !known[f] || known[f]!.classes.includes(clsOf(rec.id))).sort(); if (all.length) rec.flags = all; else delete rec.flags; };
    const wordsOf = ({ rec, opts }: Pending): string[] => {
      const medium = rec.facts?.find((f) => /^(?:medium|material)$/.test(f.k));
      const texts: FlagText[] = [{ title: rec.label, desc: rec.desc, ...(rec.kind === 'human-remains' ? { name: 'human remains' } : {}), ...(medium ? { medium: String(medium.v) } : {}) }, ...(rec.names ?? []).map((n) => ({ title: n.t })), ...(opts.words ?? [])];
      const out = new Set(texts.flatMap(flagsFor));
      if (rec.id.startsWith('media/') && texts.some((t) => t.title && isHumanRemainsCaption(t.title))) out.add('human-remains');
      return [...out];
    };
    for (const { rec, opts } of this.#pending.values()) {
      if (opts.im) add(rec, imFlags(opts.im));
      // A person of a list of the engine is never cleared; another one is never shown by a statement of the source, by the words of the record,
      // or by membership in the group of the Companions, unless two readers cleared the person by name.
      if (rec.id.startsWith('person/') && (onEngineList(rec, lists) || (!cleared.has(rec.id) && ((opts.im && imMarks(opts.im, marks).length) || personClosed(rec, lists, known_))))) add(rec, [NO_DEPICTION]);
    }
    const shown = new Set<string>();
    for (const p of this.#pending.values()) {
      if (!p.rec.id.startsWith('object/')) continue;
      const pictures = (p.rec.img ?? []).filter((id) => this.#pending.has(id));
      const got = this.run.review.flagsOf(p.rec.id, [...new Set([...(p.rec.flags ?? []), ...wordsOf(p)])], pictures);
      const object = new Set(got.object);
      // What the words of one picture say holds for that picture; a decision on the object or on the picture stands over them.
      for (const [id, flags] of got.media) {
        const m = this.#pending.get(id)!;
        const own = this.run.review.apply(id, this.run.review.apply(p.rec.id, wordsOf(m)));
        const all = new Set([...(m.rec.flags ?? []), ...flags, ...own]);
        m.rec.flags = []; add(m.rec, all); shown.add(id);
        if (all.has('human-remains')) object.add('human-remains');
      }
      if (pictures.length && pictures.every((id) => this.#pending.get(id)!.rec.flags?.includes('prophet-depiction'))) object.add('prophet-depiction');
      p.rec.flags = []; add(p.rec, object);
    }
    for (const p of this.#pending.values()) if (p.rec.id.startsWith('media/') && !shown.has(p.rec.id)) { const all = this.run.review.apply(p.rec.id, [...new Set([...(p.rec.flags ?? []), ...wordsOf(p)])].sort()); p.rec.flags = []; add(p.rec, all); }
  }

  /**
   * The rules of the pictures. A picture that breaks one is not written. The gate asks the rule of the pictures (tools/safety/pictures/rule.ts) as the
   * checks and the build do: a picture of a record that is never shown, of whatever class, and a picture that a net or a word holds back, is refused;
   * a photograph of the modern dead is written without its file, under the flag `modern-dead`. A picture that waits for a look is written: no file of
   * it is made, packed or shown before the look (content/reviews/media.json).
   */
  #pictures(): void {
    const lists = engineLists();
    const get = (id: string): Rec | undefined => this.#pending.get(id)?.rec ?? inner(this.run).shards.recs.get(id);
    const cleared = clearedBefore(loadMarks().cleared, get, lists);
    // The records of this step, with what they show, are about or belong to, to the end of the chain: a record of the museum closes a new picture as much as
    // a new record does, and so does the Companion whom the painting of a new picture shows.
    // An object or a work is also what it is a part, a copy or another record of; and an event and an object say who took part (tools/safety/pictures/closed.ts).
    const follows = (id: string, edge: string) => /^(?:depicts|features|about|member_of|had_participant|same_as)$/.test(edge) || (/^(?:object|work)\//.test(id) && /^(?:part_of|example_of)$/.test(edge));
    const pool = new Map<string, Rec>([...this.#pending.values()].map((p) => [p.rec.id, p.rec]));
    for (let from = [...pool.values()]; from.length;) {
      const more: Rec[] = [];
      for (const r of from) for (const e of r.rel ?? []) if (follows(r.id, e[0]) && !pool.has(e[1])) { const known = get(e[1]); if (known) { pool.set(known.id, known); more.push(known); } }
      from = more;
    }
    // A line with a fault lets nothing through. The hash of the file is compared by the check `depiction`: a new picture is derived after the import.
    const rule = pictureRule(pool.values(), { lists, looks: mustRead(readReviews()).looks, clearedPeople: cleared });
    const hide = (rec: Rec) => { if (rec.file) rec.x = { ...rec.x, base: rec.file.base }; delete rec.file; delete rec.play; };
    for (const [id, { rec, opts }] of [...this.#pending]) {
      if (!id.startsWith('media/')) continue;
      const refuse = (why: string) => { this.hold(`\`${id}\``, `not written: ${why}`); this.#pending.delete(id); };
      const path = opts.lines?.[0]?.[0];
      if (!path) { refuse('a picture needs the manifest line of its file'); continue; }
      const lic = this.licence(path, 'picture');
      if (!lic.copy) { if (!lic.look) this.hold(`\`${id}\``, `not written: the class "${this.line(path).license_class}" is not copied`); this.#pending.delete(id); continue; }
      rec.lic = lic.cls;
      // The hash of the file that the record stands for. The second reader's line of a framed page rests on it (site/lib/frames.ts):
      // another picture under the old path makes that line stale. While a file is away, the record stands for the one that was imported.
      const state = this.stateOf(path);
      rec.x = { ...rec.x, sha256: (state.state === 'live' ? state.sha256 : this.#was(path)?.sha256) ?? this.line(path).sha256.toLowerCase() };
      const kept = this.line(path).credit;
      if (kept && rec.credit !== undefined && one(kept) !== one(rec.credit)) { refuse('its credit is not the credit line of the manifest, word for word'); continue; }
      rec.credit ??= kept;
      if (!rec.credit) { refuse('it has no credit line'); continue; }
      if (rec.flags?.includes('prophet-depiction') || rec.flags?.includes('modern-dead')) { hide(rec); continue; }
      const v = rule.of(id);
      if (v.state !== 'never') continue;
      // A photograph of the modern dead, and a picture that a reader refused, keep their record and lose their file.
      if (v.owes && (v.why === 'photograph' || v.why === 'look')) { rec.flags = [...new Set([...(rec.flags ?? []), v.owes])].sort(); hide(rec); this.hold(`\`${id}\``, `written without its file, under the flag ${v.owes}: ${v.says}`); continue; }
      refuse(v.why === 'person' ? `it would stand as a picture of a record that is never shown: ${v.says}` : heldMessage(id, v).replace(`${id}: `, ''));
    }
    for (const { rec } of this.#pending.values()) {
      if (!rec.img || rec.id.startsWith('media/') || !rule.closed(rec.id)) continue;
      this.hold(`\`${rec.id}\``, 'it has no picture: it is never shown');
      delete rec.img;
    }
    // A person with a picture and a holy word in the texts needs the flag or a reason (check `depiction`).
    for (const { id, message } of unreviewed([...this.#pending.values()].map((p) => p.rec).filter((r) => r.id.startsWith('person/')), cleared)) { this.hold(`\`${id}\``, message); delete this.#pending.get(id)!.rec.img; }
  }

  /** A record that the museum has already under another id is not written a second time; what names it names the other one. */
  #twins(): void {
    for (const [id, { rec, opts }] of [...this.#pending]) {
      const cls = clsOf(id);
      if (rec.own || /^(?:media|source|period|area)$/.test(cls) || inner(this.run).shards.shardOf(id) === this.#shard) continue;
      // The files of the record itself must hold its identifiers.
      const files = [...new Set([...(opts.reads ?? []), ...(opts.lines?.flat() ?? [])])];
      // A number that leads to the record itself proves nothing, and to look for it would read every file again for every record.
      const ext = Object.fromEntries(Object.entries(rec.ext ?? {}).filter(([list, n]) => { const has = this.registry.lookup([`${list}:${n}`]); return has !== undefined && has !== id; }).map(([list, n]) =>
        [list, { id: String(n), line: files.find((f) => f !== undefined && this.#proves(list, { id: String(n), line: f }, [rec.label]) === undefined) ?? '' }]));
      const other = this.join(`\`${id}\``, { name: rec.label, start: rec.start, end: rec.end, desc: rec.desc, ext }, [cls], id);
      if (!other) continue;
      this.hold(`\`${id}\``, `not written: the museum has it as \`${other}\``);
      this.#heirs.set(id, other);
      this.#pending.delete(id);
    }
  }

  /** Edges lead to the record that stands, and never to the record itself. An edge to a record that is not there waits for it (shards.ts); one to a record that a private list holds back is dropped. */
  #edges(): void {
    const { shards, secret } = inner(this.run);
    for (const { rec } of this.#pending.values()) {
      if (rec.rel) rec.rel = rec.rel.flatMap((e): typeof rec.rel & object => {
        const to = this.#heirs.get(e[1]) ?? shards.heirOf(e[1]) ?? e[1];
        if (secret.has(to) || secret.has(e[1])) { touch(this.run, this.step, rec.id); return []; }
        if (to !== rec.id) return [e[2] ? [e[0], to, e[2]] : [e[0], to]];
        this.hold(`\`${rec.id}\``, `the edge ${e[0]} leads to the record itself and is left out`);
        return [];
      });
    }
  }

  /** What each line gave in this run: the records, each with the rows of `src` that stand for the line. */
  #gave(): Map<string, Map<string, string[]>> {
    const made = new Map<string, Map<string, string[]>>();
    const of = (p: string) => { let m = made.get(p); if (!m) made.set(p, m = new Map()); return m; };
    for (const { rec, opts } of this.#pending.values()) {
      opts.lines?.forEach((paths, i) => {
        const row = rec.src[i];
        // The row as the record holds it: the writer tidies it.
        const key = row && rowKey((JSON.parse(recordLine({ ...rec, src: [row], names: [], facts: [], rel: [], stops: [], start: undefined, end: undefined })) as Rec).src[0]!);
        for (const p of paths ?? []) if (key) { const rows = of(p).get(rec.id); if (rows) rows.push(key); else of(p).set(rec.id, [key]); }
      });
      for (const p of opts.reads ?? []) if (!of(p).has(rec.id)) of(p).set(rec.id, []);
    }
    return made;
  }

  /** Ends the step: applies the rules, takes back what is gone, and writes the records, the ledger and the reports. */
  finish(): StepResult {
    if (this.#ended) throw new Error(`the step "${this.step}" has ended`);
    this.#ended = true;
    const held = inner(this.run), { shards } = held;
    // A record of an earlier run whose item stands in a list today goes, whoever gave it and whether this run gave it again or not.
    const listed = shards.ofShard(this.#shard).filter((r) => !this.#pending.has(r.id)).filter((r) => { const secret = held.secret.has(r.id) || privateHit(r, held.lists); if (secret && secret !== true) hide(this.run, this.step, secret, r); return Boolean(secret); });
    for (const [id, p] of [...this.#pending]) if (!this.#rules(p)) this.#pending.delete(id);
    this.#twins();
    this.#flags();
    this.#pictures();
    this.#edges();

    const gave = this.#gave();
    const { gone } = this.#compared;
    const goneOf = new Set(gone.map((g) => g.line.path));
    const taken: string[] = [];
    for (const { line, why } of gone) taken.push(`\`${line.path}\`: ${why}; it had given ${line.made.map((id) => `\`${id}\``).join(', ')}`);
    // A line that changed gives what it gives now. What it gave before and does not any more is taken back like the gift of a withdrawn line.
    // A step that gives all its records needs no such list: what it does not give is gone.
    const changed = new Set(this.#whole ? [] : this.#compared.changed.filter((p) => this.stateOf(p).state === 'live'));
    const undone: LedgerLine[] = [];
    for (const { line } of this.#old()) {
      if (!changed.has(line.path)) continue;
      const made = line.made.filter((id) => !gave.get(line.path)?.has(id));
      if (!made.length) continue;
      undone.push({ ...line, made, cites: Object.fromEntries(made.map((id) => [id, line.cites[id] ?? []])) });
      taken.push(`\`${line.path}\`: the line changed; it does not give ${made.map((id) => `\`${id}\``).join(', ')} any more`);
    }
    const mine = this.#ledgerNow(gave, goneOf, changed);
    const others = held.entries.filter((e) => e.line.by !== this.by);
    const back = [...gone.map((g) => g.line), ...undone];
    // What the files of the museum put on a record is no reason for it to stay.
    const bare = back.length ? new Map([...shards.recs].map(([id, r]) => [id, undressed(r)])) : shards.recs;
    const out = takeOut(bare, back, [...others, ...mine].map((e) => e.line), false);
    const touched = new Set(back.flatMap((l) => l.made));
    for (const [id, next] of out.changed) if (touched.has(id)) taken.push(`\`${id}\` lost what only that file said (${lostWords(bare.get(id)!, next)})`);

    const removed = this.#whole ? shards.ofShard(this.#shard).filter((r) => !this.#pending.has(r.id)) : [...new Set([...out.removed, ...listed.map((r) => r.id)])].filter((id) => !this.#pending.has(id)).map((id) => shards.recs.get(id)!);
    const lost = new Set(removed.map((r) => r.id));
    const entries = [...others, ...mine.flatMap((e) => {
      if (!e.line.made.some((id) => lost.has(id))) return [e];
      const made = e.line.made.filter((id) => !lost.has(id));
      return made.length ? [{ ...e, line: { ...e.line, made, cites: Object.fromEntries(made.map((id) => [id, e.line.cites[id] ?? []])) } }] : [];
    })];
    // The day is asked for before anything is written.
    if (taken.length || removed.length) void this.run.on;

    if (!this.#whole) for (const [id, r] of out.changed) if (!this.#pending.has(id) && !out.removed.has(id)) shards.put(dress(this.run, r));
    const written: string[] = [];
    const formerly = new Set(formerIds(this.run));
    for (const { rec } of this.#pending.values()) if (shards.put(dress(this.run, numbers(rec)), this.#shard)) written.push(rec.id);
    shards.claim(this.#shard, this.step, this.#heirs, this.#whole);
    held.done.add(this.#shard);
    const again = [...this.#pending.keys()].filter((id) => formerly.has(id));
    if (removed.length || again.length) taken.push(...retire(this.run, this.step, removed, again));
    // What named one of them does not wait for it: the list of what waits stands in the repository too.
    for (const r of withoutRecords(shards.recs.values(), held.secret)) { shards.put(r); touch(this.run, this.step, r.id); }

    setEntries(this.run, entries);
    const left = [...lost].filter((id) => held.secret.has(id)).length;
    writeRun(this.run, taken, left);
    const { fresh, changed: other, same, waiting } = this.#compared;
    return { fresh: fresh.length, changed: other.length, same: same.length, gone: gone.length, waiting: waiting.length, records: this.#pending.size, written: written.sort(), removed: [...lost].filter((id) => !held.secret.has(id)).sort(), left };
  }

  /** The ledger lines of this importer after the step. A line that gives nothing has none: the next run asks for it again. */
  #ledgerNow(gave: Map<string, Map<string, string[]>>, gone: ReadonlySet<string>, changed: ReadonlySet<string>): Entry[] {
    const old = new Map(this.#old().map((e) => [e.line.path, e]));
    // What an untouched line gave before stands, but for the records that this run gave again.
    if (!this.#whole) for (const { line } of old.values()) {
      if (gone.has(line.path) || changed.has(line.path)) continue;
      const stay = line.made.filter((id) => !this.#pending.has(id));
      if (!stay.length) continue;
      const of = gave.get(line.path) ?? new Map<string, string[]>();
      for (const id of stay) of.set(id, line.cites[id] ?? []);
      gave.set(line.path, of);
    }
    return [...gave].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([path, of]): Entry => {
      const was = old.get(path);
      const gives = { made: [...of.keys()].sort(), cites: Object.fromEntries([...of].map(([id, rows]) => [id, [...new Set(rows)].sort()])) };
      const now = this.stateOf(path);
      // Nothing new of the line itself: it keeps its day.
      if (was && (now.state !== 'live' || (was.line.sha256 === now.sha256 && was.line.class === now.class && was.line.statement === now.statement && was.line.v === this.v))) return { source: was.source, line: { ...was.line, ...gives } };
      const { line } = this.run.harvest.find(path)!;
      return { source: was?.source ?? line.source, line: { path, sha256: now.sha256!, at: line.timestamp_utc, class: line.license_class, statement: now.statement!, by: this.by, v: this.v, ...gives, on: this.run.on } };
    });
  }
}

/** "2 names, 1 fact": how much a record lost. */
function lostWords(a: Rec, b: Rec): string {
  const n = (k: 'names' | 'facts' | 'rel' | 'img' | 'src', word: string) => { const d = (a[k]?.length ?? 0) - (b[k]?.length ?? 0); return d ? [`${d} ${word}${d > 1 ? 's' : ''}`] : []; };
  return [...n('src', 'source'), ...n('names', 'name'), ...n('facts', 'fact'), ...n('rel', 'edge'), ...n('img', 'picture')].join(', ') || 'a date';
}
