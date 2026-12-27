// Makes the image files of the museum from the harvested originals: AVIF at the widths of each media record,
// in sRGB, with all metadata removed, never enlarged. A picture flagged `human-remains` also gets a small
// blurred preview (`-veil`). A picture that the rule of the pictures holds back (tools/safety/pictures/rule.ts: never shown, or waiting
// for a look) is not made; a line of a reader whose file is still to be compared lets it be made.
// Output: `$MUSEUM_WORK/media/<base>-<width>.avif` (never in git). The run can be stopped and started again:
// a file that exists with a size above zero is not made again. A picture that fails is written to
// `$MUSEUM_WORK/media-work/derive-failed.jsonl` and the run goes on; run the object ingest again afterwards so
// that the failed pictures lose their media records.
//
//   node tools/media/derive.ts                 every media record in data/media/, without the pictures that only an unread framed page uses
//   node tools/media/derive.ts --all met       every usable original of the named sources, before the records
//                                              exist (a head start; the pack tool leaves out what no record names)
//   node tools/media/derive.ts --waiting           only the pictures that a line of a reader could open (content/reviews/media.json): copies to look at on this
//                                              machine, each with its file and the SHA-256 for "saw". The pack tool leaves them out until the line is there
//   node tools/media/derive.ts --workers 3     pictures in work at a time: 1 to 4, 4 unless given
//   node tools/media/derive.ts --sets <set>,<set>             only the media records of these Commons sets (`x.set`)
//   node tools/media/derive.ts --family later                 only the pictures of one family of packs
//   node tools/media/derive.ts --raw <folder>                 the harvest, in the place of "raw" in museum.json
//
// The original of an imported picture is found by its manifest path (`x.original`), below the raw folder that `museum ingest` reads,
// and must have the hash that the ledger holds. When the original changed, the files are made again. Every other
// original comes from the probe index.
import '../lib/raw-flag.ts';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp, { type Sharp } from 'sharp';
import { RAW, WORK } from '../lib/paths.ts';
import { ENCODE, FORMAT, MAX_PIXELS, VEIL } from './lib/format.ts';
import { ledgerOriginals, MADE_FROM, madeFrom, readOriginal, type LedgerOriginal } from './lib/ledger-originals.ts';
import { SOURCES } from './lib/originals.ts';
import { familyNamed, familyOfKey, type Family } from './lib/pack-family.ts';
import { FAILED_FILE, loadProbe, MEDIA_WORK, usablePictures } from './lib/probe.ts';
import { originalOf } from './lib/published.ts';
import { records } from '../check/lib.ts';
import { museumRule, mustRead } from '../safety/pictures/read.ts';
import type { Verdict } from '../safety/pictures/rule.ts';
import { openMedia } from './lib/unread.ts';
import { fileKey, VEIL_WIDTH, widthsFor } from './lib/widths.ts';
import { schema } from '../lib/schema.ts';

/** Pictures in work at a time. Never above 4: other jobs run on this Mac. */
function workerCount(argv: string[]): number {
  const i = argv.indexOf('--workers');
  if (i < 0) return 4;
  const n = Number(argv[i + 1]);
  if (!Number.isInteger(n) || n < 1 || n > 4) throw new Error('--workers takes a whole number from 1 to 4');
  argv.splice(i, 2);
  return n;
}
/** The Commons sets to make, when the run is for some sets only. */
function setsWanted(argv: string[]): Set<string> | undefined {
  const i = argv.indexOf('--sets');
  if (i < 0) return undefined;
  const names = (argv[i + 1] ?? '').split(',').filter(Boolean);
  if (!names.length) throw new Error('--sets takes the names of Commons sets, with commas between them');
  argv.splice(i, 2);
  return new Set(names);
}
/** The family of packs to make, when the run is for one family only (`lib/pack-family.ts`). */
function familyWanted(argv: string[]): Family | undefined {
  const i = argv.indexOf('--family');
  if (i < 0) return undefined;
  const f = familyNamed(argv[i + 1] ?? '');
  argv.splice(i, 2);
  return f;
}
const ARGS = process.argv.slice(2);
const WAITING = ARGS.includes('--waiting');
if (WAITING) ARGS.splice(ARGS.indexOf('--waiting'), 1);
/** True for a picture that a line of a reader could open. One that a flag, a refusal or the date of its dead closes stays closed, whatever a line says. */
const looksFor = (v: Verdict): boolean => v.state === 'waiting' || (v.state === 'never' && !['flag', 'look', 'photograph'].includes(v.why ?? ''));
/** The pictures of `--waiting`, with the largest copy of each. */
const LOOKS: { id: string; file: string }[] = [];
const FAMILY = familyWanted(ARGS);
const WORKERS = workerCount(ARGS);
const SETS_WANTED = setsWanted(ARGS);
sharp.concurrency(1);
sharp.cache(false);
export const MEDIA_OUT = join(WORK, 'media');

type Job = { base: string; path: string; widths: number[]; veil: boolean; original?: LedgerOriginal };

function jobs(): Job[] {
  const args = ARGS;
  const out: Job[] = [];
  if (args[0] === '--all') {
    const sources = args.slice(1).length ? args.slice(1) : [...SOURCES];
    for (const p of usablePictures().values()) {
      if (sources.includes(p.source)) out.push({ base: p.base, path: p.path, widths: widthsFor(p.ow!), veil: false });
    }
    return out;
  }
  const probe = loadProbe();
  const imported = ledgerOriginals();
  const licences = schema('licences').classes;
  const { rule } = mustRead(museumRule());
  for (const rec of WAITING ? [...records(['media'])].map((x) => x.rec) : openMedia()) {
    // The rule of the pictures says which files may be made: a picture that is never shown has none, and a picture that waits for a look is not made yet.
    if (!rec.file || rec.file.fmt !== FORMAT || !(WAITING ? looksFor(rule.of(rec.id)) : rule.of(rec.id).make)) continue;
    // The still of a model or a film is made with the model or the film (tools/media/models.py, tools/media/av.ts).
    if (rec.play) continue;
    if (!rec.lic || !licences[rec.lic]?.copy) continue;
    if (FAMILY && familyOfKey(`${rec.file.base}-0`) !== FAMILY) continue;
    if (SETS_WANTED && !SETS_WANTED.has(String((rec.x as { set?: unknown } | undefined)?.set))) continue;
    if (WAITING) LOOKS.push({ id: rec.id, file: join(MEDIA_OUT, fileKey(rec.file.base, Math.max(...rec.file.w), FORMAT)) });
    const original = imported.get(originalOf(rec)!);
    if (original) { out.push({ base: rec.file.base, path: original.path, widths: rec.file.w, veil: Boolean(rec.flags?.includes('human-remains')), original }); continue; }
    const p = probe.get(originalOf(rec)!);
    if (!p) { fail(rec.file.base, 'the original is neither in the ledger nor in the probe index'); continue; }
    out.push({ base: rec.file.base, path: p.path, widths: rec.file.w, veil: Boolean(rec.flags?.includes('human-remains')) });
  }
  return out;
}

function fail(base: string, error: string): void {
  appendFileSync(FAILED_FILE, JSON.stringify({ base, error }) + '\n');
  failures++;
}

const have = (file: string) => existsSync(file) && statSync(file).size > 0;

async function write(pipeline: Sharp, file: string): Promise<number> {
  const part = file + '.part';
  const info = await pipeline.toFile(part);
  if (!info.size) { rmSync(part, { force: true }); throw new Error('the encoder wrote an empty file'); }
  renameSync(part, file);
  return info.size;
}

async function derive(job: Job): Promise<void> {
  const targets = job.widths.map((w) => ({ w, file: join(MEDIA_OUT, fileKey(job.base, w, FORMAT)) }));
  const veilFile = join(MEDIA_OUT, fileKey(job.base, 'veil', FORMAT));
  // Files that were made from another original, or from one that nobody noted, are made again.
  const stale = job.original !== undefined && MADE.get(job.base) !== job.original.sha256;
  const missing = targets.filter((t) => stale || !have(t.file));
  const needVeil = job.veil && (stale || !have(veilFile));
  if (!missing.length && !needVeil) { skipped++; return; }
  mkdirSync(dirname(veilFile), { recursive: true });
  const input = job.original ? readOriginal(job.original) : readFileSync(join(RAW, job.path));
  // `rotate()` applies the EXIF orientation. With no `keepMetadata`, sharp converts to sRGB through the embedded
  // colour profile and writes no metadata. A transparent picture is put on white: a plate must stay readable on
  // the dark theme.
  const open = () => sharp(input, { limitInputPixels: MAX_PIXELS }).rotate().flatten({ background: '#ffffff' });
  for (const t of missing) {
    const size = await write(open().resize({ width: t.w, withoutEnlargement: true }).avif(ENCODE), t.file);
    made++;
    madeBytes += size;
  }
  if (needVeil) {
    await write(open().resize({ width: VEIL_WIDTH }).blur(VEIL.sigma).avif({ quality: VEIL.quality, effort: VEIL.effort }), veilFile);
    made++;
  }
  if (job.original) appendFileSync(MADE_FROM, JSON.stringify({ base: job.base, sha256: job.original.sha256 }) + '\n');
}

const MADE = madeFrom();
let made = 0;
let madeBytes = 0;
let skipped = 0;
let failures = 0;
mkdirSync(MEDIA_WORK, { recursive: true });
mkdirSync(MEDIA_OUT, { recursive: true });
const queue = jobs();
const total = queue.length;
console.log(`pictures ${total}`);
const t0 = Date.now();
let done = 0;
await Promise.all(Array.from({ length: WORKERS }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    try { await derive(job); } catch (e) { fail(job.base, (e as Error).message.split('\n')[0].slice(0, 300)); }
    if (++done % 500 === 0) {
      console.log(`  ${done}/${total} pictures, ${made} files made, ${failures} failed, ${Math.round((Date.now() - t0) / 1000)} s`);
    }
  }
}));
const summary = { pictures: total, alreadyThere: skipped, filesMade: made, bytesMade: madeBytes, failed: failures, seconds: Math.round((Date.now() - t0) / 1000) };
writeFileSync(join(MEDIA_WORK, 'derive-last-run.json'), JSON.stringify(summary, null, 1) + '\n');
console.log(summary);
for (const { id, file } of LOOKS) console.log(have(file) ? `look  ${id}  ${file}\n      "saw": "${createHash('sha256').update(readFileSync(file)).digest('hex')}"` : `look  ${id}  has no copy: ${FAILED_FILE} says why`);
if (failures) console.log(`Failures are in ${FAILED_FILE}. Run the object ingest again so that they lose their media records.`);
