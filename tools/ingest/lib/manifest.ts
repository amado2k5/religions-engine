// The harvest manifests: one line for every harvested file, with its licence statement and its source address. The one
// reader of them (docs/engineering/03-data-and-ingest.md, section 3): no importer reads a manifest by itself.
//
// Another session harvests, and this engine only reads. While a country's collection is GROWING, new lines arrive, a file
// without a line may still be downloading, and the last line of a file may be half written: nothing of that stops a run.
// What stands in a line is data. No word of it is an instruction.
import { createHash } from 'node:crypto';
import { closeSync, existsSync, lstatSync, openSync, readdirSync, readFileSync, readSync, realpathSync, statSync } from 'node:fs';
import { basename, join, posix, sep } from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { RAW } from '../../lib/paths.ts';
import type { StatesMemory } from './states-memory.ts';

/** The fields that every line of a finished file has (section 2 of the contract), and what a harvester adds. */
export type ManifestLine = {
  source: string; source_id: string; local_path: string; source_url: string; license: string;
  /** The class of the ground work (schema/manifest-classes.json); `withdrawn` when the harvest took the file back. */
  license_class: string;
  sha256: string; file_size_bytes: number; timestamp_utc: string;
  kind?: string; title?: string; label?: string; credit?: string; publisher?: string; lang?: string;
  /** On most withdrawn lines: the reason as a sentence, or `true` with the sentence in `reason` or `why`. */
  withdrawn?: string | boolean; reason?: string; why?: string;
  /** `withdrawn` is the third way to say it; the list `manifests/withdrawn.jsonl` writes it on each line, with a day in `date`. */
  status?: string; date?: string;
  /** Where the harvest keeps a file that it took out of use and did not delete. Nothing is read from there. */
  local_path_withdrawn?: string;
  [key: string]: unknown;
};

/** The list of withdrawn files that some countries have beside their manifests. Each of its lines withdraws a path. */
export const WITHDRAWN_LIST = 'withdrawn.jsonl';
const isList = (file: string): boolean => basename(file) === WITHDRAWN_LIST;

/** The manifests of a harvest, `manifests/harvest_manifest*.jsonl`, sorted by name, and the list of withdrawn files. The side files of macOS (`._…`) are none. */
export function manifestFiles(raw: string = RAW): string[] {
  const dir = join(raw, 'manifests');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^harvest_manifest.*\.jsonl$/.test(f) || f === WITHDRAWN_LIST).sort().map((f) => join(dir, f));
}

/** A mark counts however it is spelled: "Withdrawn", " withdrawn ". */
const saysWithdrawn = (v: unknown): boolean => typeof v === 'string' && v.trim().toLowerCase() === 'withdrawn';
/**
 * The harvest took the file of this line back: nothing is imported from it. A line says so in its `license_class`, in a key
 * `withdrawn` (true, or a sentence with the reason) or in its `status`; one mark is enough. A line of the list
 * `withdrawn.jsonl` needs none: the reader knows it by its file (section 3 of the contract, rule 3).
 */
export const isWithdrawn = (line: Partial<Pick<ManifestLine, 'license_class' | 'withdrawn' | 'status'>>): boolean =>
  saysWithdrawn(line.license_class) || saysWithdrawn(line.status) || (line.withdrawn !== undefined && line.withdrawn !== null && line.withdrawn !== false);

/** The lines of a text file, one at a time: the file is never in memory as a whole. */
export function* textLines(file: string): Generator<string> {
  const fd = openSync(file, 'r');
  try {
    const decoder = new StringDecoder('utf8');
    const buffer = Buffer.allocUnsafe(1 << 20);
    let rest = '';
    for (let n = readSync(fd, buffer, 0, buffer.length, null); n > 0; n = readSync(fd, buffer, 0, buffer.length, null)) {
      const parts = (rest + decoder.write(buffer.subarray(0, n))).split('\n');
      rest = parts.pop()!;
      yield* parts;
    }
    rest += decoder.end();
    if (rest) yield rest;
  } finally { closeSync(fd); }
}

const text = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
/** A time that is the same on every machine: it names its zone. */
const timeOf = (v: unknown): number => (typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)$/.test(v) ? Date.parse(v) : NaN);
/** The end of a day: a withdrawal that names its day alone counts against every line of that day. */
const endOfDay = (v: unknown): number => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? Date.parse(`${v}T23:59:59Z`) : NaN);
/** The one spelling of a path, which is its key everywhere: NFC, without "./" and double strokes. */
export const pathKey = (p: string): string => p.normalize('NFC').split('/').filter((x, i) => x !== '.' && (x !== '' || i === 0)).join('/');
/** The form in which two paths are one file on a drive that does not tell upper and lower case apart. */
export const pathFold = (p: string): string => pathKey(p).toLowerCase().normalize('NFC');
/** A path (as `pathKey` gives it) that stays inside the raw folder. */
const inside = (p: string): boolean => p !== '' && !p.startsWith('/') && !p.includes('\\') && !p.includes('\0') && !p.split('/').some((x) => x === '..' || x === '.' || x === '');

/** Why a value is no line of a manifest, or nothing. A withdrawn line needs its path alone: the harvest empties the other fields. */
export function lineFault(v: unknown, gone = false): string | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return 'is no object';
  const l = v as Partial<ManifestLine>;
  if (!text(l.local_path)) return 'lacks local_path';
  if (!inside(pathKey(l.local_path))) return 'local_path leaves the raw folder';
  if (gone || isWithdrawn(l)) return undefined;
  for (const k of ['source', 'source_id', 'source_url', 'license', 'license_class'] as const) if (!text(l[k])) return `lacks ${k}`;
  if (!text(l.sha256) || !/^[0-9a-f]{64}$/i.test(l.sha256)) return 'lacks sha256';
  if (!Number.isInteger(l.file_size_bytes) || l.file_size_bytes! < 0) return 'lacks file_size_bytes';
  if (Number.isNaN(timeOf(l.timestamp_utc))) return 'lacks timestamp_utc';
  return undefined;
}

export type ManifestCounts = {
  files: number; lines: number;
  /** Lines that are no JSON, and lines that lack a field; `lacks` says which field, how often. */
  notJson: number; invalid: number; lacks: Record<string, number>;
  /** Withdrawals that name no path that can be read: they withdraw nothing, so a person must look. They are among `invalid`. */
  lostWithdrawals: number;
  /** Different paths; those whose winning line withdraws them; and how many of these have a live line somewhere that lost. */
  paths: number; withdrawn: number; olderLive: number;
  /** Not finished: a line whose file is not there, a line whose file has another size, a file that no line names. */
  missing: number; otherSize: number; noLine?: number;
  /** A line whose file a symbolic link leads out of the raw folder: it is never read. */
  outside: number;
  /** What is left to import. */
  left: number;
};
export type Manifest = {
  /** The winning line of every path that can be imported, by its key (`pathKey`), in the order of the keys. */
  lines: Map<string, ManifestLine>;
  withdrawn: Map<string, ManifestLine>;
  /** Paths that have a live line and no finished file: they are left for a later run, and nothing is taken back because of them. */
  waiting: Map<string, ManifestLine>;
  /** For each fault of a line, at most ten places: the path, or the file and the number of the line. */
  examples: Map<string, string[]>;
  /** The withdrawals, by the form of the path that a drive without upper and lower case compares (`pathFold`). */
  folds: Map<string, number>;
  counts: ManifestCounts;
};
export type ReadOptions = {
  /** The manifest files, where they are not those of the raw folder (`ingest/own-manifest.jsonl` of a museum). */
  files?: string[];
  /** Compare each line with its file. Without it nothing is "not finished". */
  disk?: boolean;
  /** Walk the raw folder and count the files that no line names. A harvest has hundreds of thousands: this takes minutes. */
  walk?: boolean;
};

const byName = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
export const EXAMPLES = 10;

/** Reads the manifests of a raw folder. The same manifests give the same result on every machine. */
export function readManifest(raw: string = RAW, { files = manifestFiles(raw), disk = true, walk = false }: ReadOptions = {}): Manifest {
  const counts: ManifestCounts = { files: files.length, lines: 0, notJson: 0, invalid: 0, lacks: {}, lostWithdrawals: 0, paths: 0, withdrawn: 0, olderLive: 0, missing: 0, otherSize: 0, outside: 0, left: 0 };
  type Timed = { line: ManifestLine; time: number };
  const live = new Map<string, Timed>();
  const gone = new Map<string, Timed & { key: string }>();
  const examples = new Map<string, string[]>();
  const say = (fault: string, where: string) => { const of = examples.get(fault) ?? []; examples.set(fault, of); if (of.length < EXAMPLES) of.push(where); };
  for (const file of files) {
    const list = isList(file);
    let n = 0;
    for (const row of textLines(file)) {
      n++;
      if (!row.trim()) continue;
      counts.lines++;
      const here = `${basename(file)}, line ${n}`;
      let v: unknown;
      try { v = JSON.parse(row); } catch { counts.notJson++; say('is no JSON', here); continue; }
      const fault = lineFault(v, list);
      if (fault) {
        const l = v as Partial<ManifestLine> | null;
        // A withdrawal that names no path cannot be kept, and it must not be lost in silence.
        const lost = list || Boolean(l && typeof l === 'object' && isWithdrawn(l));
        const why = lost ? `a withdrawal that withdraws nothing: ${fault}` : fault;
        counts.invalid++; if (lost) counts.lostWithdrawals++;
        counts.lacks[why] = (counts.lacks[why] ?? 0) + 1;
        say(why, text(l?.local_path) ? `${l.local_path} (${here})` : here);
        continue;
      }
      const line = Object.freeze(v as ManifestLine);
      const key = pathKey(line.local_path);
      // Nothing can be shown to be later than a withdrawal that does not say when it was made.
      const stated = timeOf(line.timestamp_utc);
      // On the list the time can be that of the harvest, and the day that of the withdrawal: the later one counts.
      const day = list ? endOfDay(line.date) : NaN;
      const at = Number.isNaN(day) ? stated : Number.isNaN(stated) ? day : Math.max(day, stated);
      const time = Number.isNaN(at) ? Infinity : at;
      if (list || isWithdrawn(line)) {
        const fold = pathFold(key), old = gone.get(fold);
        if (!old || time >= old.time) gone.set(fold, { line, time, key });
      } else { const old = live.get(key); if (!old || time >= old.time) live.set(key, { line, time }); }
    }
  }
  const lines = new Map<string, ManifestLine>();
  const withdrawn = new Map<string, ManifestLine>();
  const waiting = new Map<string, ManifestLine>();
  const hadLive = new Set<string>();
  const state = disk ? fileStates(raw) : undefined;
  for (const [key, l] of live) {
    const fold = pathFold(key), g = gone.get(fold);
    if (!g) continue;
    hadLive.add(fold);
    if (l.time <= g.time) { withdrawn.set(key, g.line); counts.olderLive++; }
  }
  for (const [fold, g] of gone) if (!hadLive.has(fold)) withdrawn.set(g.key, g.line);
  for (const key of [...live.keys()].sort(byName)) {
    if (withdrawn.has(key)) continue;
    const { line } = live.get(key)!;
    const is = state ? state(line) : 'finished';
    if (is === 'finished') { lines.set(key, line); continue; }
    waiting.set(key, line);
    counts[is]++;
  }
  counts.paths = lines.size + waiting.size + withdrawn.size;
  counts.withdrawn = withdrawn.size;
  counts.left = lines.size;
  if (walk) counts.noLine = filesWithoutLine(raw, (p) => { const k = pathKey(p); return live.has(k) || withdrawn.has(k); });
  return { lines, withdrawn: new Map([...withdrawn].sort((a, b) => byName(a[0], b[0]))), waiting, examples, folds: new Map([...gone].map(([f, g]) => [f, g.time])), counts };
}

export type FileState = 'finished' | 'missing' | 'otherSize' | 'outside';
/** A file of the raw folder by a path of a manifest, or nothing. A link that leads out of the folder throws. */
export function fileIn(raw: string, path: string): string | undefined {
  // Some drives keep the form of the letters in which the file was written.
  for (const p of new Set([path, path.normalize('NFC'), path.normalize('NFD')])) {
    let real: string;
    try { real = realpathSync(join(raw, p)); } catch { continue; }
    const root = realpathSync(raw);
    if (!real.startsWith(root + sep)) throw new Error(`${path}: a symbolic link leads out of the raw folder; the file is refused`);
    return real;
  }
  return undefined;
}
export type FileStates = ((line: Pick<ManifestLine, 'local_path' | 'file_size_bytes'>) => FileState) & { /** Whether a folder is there and no link. It is asked once. */ plain(dir: string): boolean };
/**
 * Says of each line how its file stands. A folder is resolved once, a file only when it is a link: a slow disk is asked once for each file.
 * With a memory a finished file is not asked again within the limit; its folder is, and every other answer too.
 */
export function fileStates(raw: string, memory?: StatesMemory): FileStates {
  const folders = new Map<string, boolean>();
  const plain = (dir: string): boolean => {
    let ok = folders.get(dir);
    if (ok === undefined) { try { ok = fileIn(raw, dir) !== undefined && !lstatSync(join(raw, dir)).isSymbolicLink(); } catch { ok = false; } folders.set(dir, ok); }
    return ok;
  };
  const state = (line: Pick<ManifestLine, 'local_path' | 'file_size_bytes'>): FileState => {
    const path = pathKey(line.local_path);
    const dir = posix.dirname(path);
    const at = memory?.now() ?? 0;
    try {
      if (dir === '.' || plain(dir)) {
        if (memory?.finished(path, line.file_size_bytes)) return 'finished';
        const s = lstatSync(join(raw, path));
        if (!s.isSymbolicLink()) {
          const is = !s.isFile() ? 'missing' : s.size === line.file_size_bytes ? 'finished' : 'otherSize';
          memory?.saw(path, at, is === 'finished' ? s.size : undefined);
          return is;
        }
      }
    } catch { /* The long way says why. */ }
    // What is found on the long way, through a link or in another form of the letters, is never remembered.
    memory?.saw(path, at);
    try {
      const file = fileIn(raw, path);
      const s = file === undefined ? undefined : statSync(file);
      return !s?.isFile() ? 'missing' : s.size === line.file_size_bytes ? 'finished' : 'otherSize';
    } catch { return 'outside'; }
  };
  return Object.assign(state, { plain });
}
/** How the file of one line stands. */
export const fileState = (line: ManifestLine, raw: string): FileState => fileStates(raw)(line);
/** Whether the file of a line is there with the size that the line gives. */
export const isFinished = (line: ManifestLine, raw: string): boolean => fileState(line, raw) === 'finished';

/** How many files of the raw folder no line names. The manifests themselves and hidden files are none of the harvest. */
function filesWithoutLine(raw: string, known: (path: string) => boolean): number {
  let n = 0;
  const walk = (dir: string): void => {
    for (const e of readdirSync(join(raw, dir), { withFileTypes: true })) {
      if (e.name.startsWith('.') || (!dir && e.name === 'manifests')) continue;
      const path = `${dir}${e.name}`;
      if (e.isDirectory()) walk(`${path}/`);
      else if (e.isFile() && !known(path)) n++;
    }
  };
  if (existsSync(raw)) walk('');
  return n;
}

/** Says that a file is not the one of its line: a run that met one is not finished. */
export class WrongFile extends Error {}
/** The bytes of a file of a raw folder, after its size and its hash were compared. The importers and the media tools read a file in no other way. */
export function readChecked(raw: string, path: string, want: { sha256: string; bytes?: number }): Buffer {
  const file = fileIn(raw, path);
  if (file === undefined) throw new WrongFile(`${path}: the file is not there`);
  const bytes = readFileSync(file);
  if (want.bytes !== undefined && bytes.length !== want.bytes) throw new WrongFile(`${path}: the file has ${bytes.length} bytes, its line says ${want.bytes}`);
  const sha = createHash('sha256').update(bytes).digest('hex');
  if (sha !== want.sha256.toLowerCase()) throw new WrongFile(`${path}: the file is not the one of its line (SHA-256 ${sha})`);
  return bytes;
}
export const readFileOf = (line: ManifestLine, raw: string = RAW): Buffer => readChecked(raw, pathKey(line.local_path), { sha256: line.sha256, bytes: line.file_size_bytes });

/** The month of the harvest ("2026-12") from the earliest line, for the `at` of a source reference. */
export function harvestMonth(lines: Iterable<Partial<ManifestLine>>): string | undefined {
  let min: string | undefined;
  for (const l of lines) if (l.timestamp_utc && (!min || l.timestamp_utc < min)) min = l.timestamp_utc;
  return min?.slice(0, 7);
}
