// What an import remembers of the files that it found finished, so that a slow disk is not asked for the same hundred thousand sizes
// at every run (docs/upstream/engineering/03-data-and-ingest.md, section 3a). Off unless MUSEUM_STATES names a folder.
//
// Only "finished" is remembered, and only for a plain file. What is kept is no proof of the bytes: `readChecked` (manifest.ts) hashes
// every file that is read, whatever stands here. The file of answers holds paths of a harvest: it stays on this machine, outside every
// repository, and nothing prints a line of it.
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';

const HOUR = 3_600_000;
/** How long an answer counts, in hours, where MUSEUM_STATES_HOURS says nothing. */
export const HOURS = 24;
/** While a long look goes on, what it found is kept this often: a run that is stopped does not lose it. */
const EVERY = 60_000;

/** What identifies a raw folder: where it is, and when it was made. Another disk, or a folder that was made anew at the same place, is another one. */
type RawId = { path: string; made: number };
function idOf(raw: string): RawId | undefined {
  try { const path = realpathSync.native(raw), s = statSync(path); return s.isDirectory() ? { path, made: Math.floor(s.birthtimeMs) } : undefined; } catch { return undefined; }
}
const same = (a: RawId | undefined, b: Partial<RawId> | undefined): boolean => Boolean(a && b && a.path === b.path && a.made === b.made);

/** Stops when the folder of the answers lies in a repository, in the raw folder or on an outer disk: those are the slow ones, and the harvest is read-only. */
function placeFor(folder: string, raw: string): string {
  const want = resolve(folder);
  let there = want;
  while (!existsSync(there)) there = dirname(there);
  const real = realpathSync.native(there), at = real + want.slice(there.length);
  const no = (why: string) => new Error(`MUSEUM_STATES names ${want}, which ${why}: name a folder on the inner disk, outside every repository`);
  if (at === '/Volumes' || at.startsWith('/Volumes/')) throw no('lies on an outer disk or in an image');
  if (at === raw || at.startsWith(raw + sep)) throw no('lies in the raw folder');
  for (let d = real; ; d = dirname(d)) { if (existsSync(join(d, '.git'))) throw no('lies in a repository'); if (d === dirname(d)) break; }
  return want;
}

type Answer = { size: number; at: number; /** It stood in the file when the run began. */ old: boolean };
type Kept = { v: 1; raw: RawId; seen: [path: string, size: number, at: number][] };
const whole = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;

export class StatesMemory {
  readonly file: string;
  readonly #raw: string;
  readonly #id: RawId;
  readonly #limit: number;
  readonly #now: () => number;
  readonly #seen: Map<string, Answer>;
  /** The paths that were not finished when this run asked, and when: an older answer of another run does not bring them back. */
  readonly #not = new Map<string, number>();
  readonly #reused = new Set<string>();
  readonly #asked = new Set<string>();
  #dirty = false;
  #saved: number;

  private constructor(folder: string, raw: string, id: RawId, hours: number, now: () => number) {
    this.#raw = raw; this.#id = id; this.#limit = hours * HOUR; this.#now = now; this.#saved = now();
    this.file = join(placeFor(folder, id.path), `${createHash('sha256').update(id.path).digest('hex').slice(0, 16)}.json`);
    this.#seen = new Map(this.#read().map(([path, size, at]) => [path, { size, at, old: true }]));
  }

  /** The memory of a raw folder, or none: where no folder is named, or where the raw folder is not there. */
  static of(raw: string, { folder = process.env.MUSEUM_STATES, hours = process.env.MUSEUM_STATES_HOURS, now = Date.now }: { folder?: string | undefined; hours?: string | undefined; now?: () => number } = {}): StatesMemory | undefined {
    if (!folder) return undefined;
    const limit = hours ? Number(hours) : HOURS;
    if (!Number.isFinite(limit) || limit <= 0) throw new Error('MUSEUM_STATES_HOURS is a number of hours above 0');
    const id = idOf(raw);
    return id && new StatesMemory(folder, raw, id, limit, now);
  }

  /** An answer of the future is none: somebody set the clock. */
  #fresh(at: number): boolean { const age = this.#now() - at; return age >= 0 && age < this.#limit; }
  /** The answers of the file that still count. A file that is not there, is broken or belongs to another raw folder has none. */
  #read(): Kept['seen'] {
    try {
      const k = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<Kept> | null;
      if (k?.v !== 1 || !same(this.#id, k.raw) || !Array.isArray(k.seen)) return [];
      if (!k.seen.every((r) => Array.isArray(r) && r.length === 3 && typeof r[0] === 'string' && whole(r[1]) && whole(r[2]))) return [];
      return k.seen.filter((r) => this.#fresh(r[2]));
    } catch { return []; }
  }

  /** Whether the file of this path was seen with this size within the limit. */
  finished(path: string, size: number): boolean {
    const a = this.#seen.get(path);
    if (!a || a.size !== size || !this.#fresh(a.at)) return false;
    if (a.old) this.#reused.add(path);
    return true;
  }
  /** What the disk said of a path. `size`: of a plain file that is finished; without it nothing is remembered. `at`: when it was asked, not when it answered. */
  saw(path: string, at: number, size?: number): void {
    this.#asked.add(path);
    if (size === undefined) { this.#not.set(path, at); if (this.#seen.delete(path)) this.#dirty = true; return; }
    this.#not.delete(path);
    this.#seen.set(path, { size, at, old: false });
    this.#dirty = true;
  }
  now(): number { return this.#now(); }
  /** How many paths were answered from the file, and for how many the disk was asked. */
  get counts(): { remembered: number; asked: number } { return { remembered: this.#reused.size, asked: this.#asked.size }; }

  /**
   * Keeps the answers. Another run may have written since: its answers stay, and of two for one path the later one counts. The file
   * is replaced as a whole, so a reader never meets half of one; two that write in the same moment lose answers at most, and
   * the disk is then asked again. False: it could not be written, and the import goes on without it.
   */
  save(): boolean {
    this.#saved = this.#now();
    if (!this.#dirty) return true;
    // The disk may have been changed for another one while the run went on.
    if (!same(this.#id, idOf(this.#raw))) return false;
    const all = new Map<string, [size: number, at: number]>();
    for (const [path, size, at] of this.#read()) if (at > (this.#not.get(path) ?? -1)) all.set(path, [size, at]);
    for (const [path, a] of this.#seen) if (this.#fresh(a.at) && a.at >= (all.get(path)?.[1] ?? 0)) all.set(path, [a.size, a.at]);
    const kept: Kept = { v: 1, raw: this.#id, seen: [...all].map(([path, [size, at]]) => [path, size, at]) };
    const half = `${this.file}.${process.pid}-${randomUUID()}.tmp`;
    try {
      mkdirSync(dirname(this.file), { recursive: true, mode: 0o700 });
      writeFileSync(half, JSON.stringify(kept), { flag: 'wx', mode: 0o600 });
      renameSync(half, this.file);
      this.#dirty = false;
      return true;
    } catch { rmSync(half, { force: true }); return false; }
  }
  /** `save`, when the last one is a minute ago. */
  saveNowAndThen(): void { if (this.#now() - this.#saved >= EVERY) this.save(); }
}
