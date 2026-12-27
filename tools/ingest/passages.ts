// museum texts:import and museum texts:compare. The words of a passage come from one file of the harvest and go into texts/ without any change: no letter is typed,
// tidied, normalised or put in another order. `ingest/texts.json` of the museum says which file and which version of it becomes which file of the store.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW, RAW_SHARED, ROOT } from '../lib/paths.ts';
import { Harvest, OWN_RAW } from './lib/harvest.ts';
import { classOfLine, mayCopy, needsTerms, unsettled, verdictWith } from './lib/licence-class.ts';
import { readFileOf } from './lib/manifest.ts';
import { hashOf, storedTexts, TEXTS, type Aligned, type Line, type Version } from '../lib/passages.ts';

type Pick1 = { /** For a file of more than one licence: the words of the note of its line that give this version its `lic`. */ note?: string; /** The language with its letters where the file names the language alone: "sa-Latn" for Sanskrit in Latin letters. */ lang?: string; id: string; version: number; lic: string; source: string; /** The first and the last reference, when the store takes a part of the file. */ from?: string; to?: string; /** In the place of the address in the file, when that is not the one of the page that was read. */ url?: string };
export type Plan = { passages: { passage: string; file: string; system?: string; title?: string; versions: Pick1[]; aligned: Aligned[]; notes?: string[] }[] };
/** The harvest that the texts of a museum come from. A test names a folder of its own, which has no shared part. */
const harvestOf = (raw: string, root: string): Harvest => new Harvest(raw, join(root, 'ingest', 'own-manifest.jsonl'), OWN_RAW, raw === RAW ? RAW_SHARED : undefined);
type Raw = { title: string; reference_system: string; versions: { lang: string; dir: 'ltr' | 'rtl'; edition: string; translator?: string | null; licence: string; source_url: string; lines: Line[] }[] };

const readPlan = (root: string): Plan => JSON.parse(readFileSync(join(root, 'ingest', 'texts.json'), 'utf8')) as Plan;
/** The file of a passage, read by its line and compared with its checksum. Undefined: the harvest took it back. A file without a finished line stops the import. */
function rawOf(harvest: Harvest, p: Plan['passages'][number]): Raw | undefined {
  const where = `ingest/texts.json, ${p.passage}: ${p.file}`;
  const found = harvest.find(p.file);
  if (!found) {
    if (harvest.isWithdrawn(p.file)) return undefined;
    throw new Error(`${where}: no manifest has a line for it`);
  }
  if (found.state !== 'finished') throw new Error(`${where} is not there as its line says it (${found.state})`);
  for (const v of p.versions) {
    if (needsTerms(found.line)) {
      if (v.note === undefined) throw new Error(`${where} ${unsettled(found.line)}: the version "${v.id}" must give in "note" the words of the line that say its licence`);
      const verdict = verdictWith(found.line, { lic: v.lic, note: v.note });
      if (verdict.look || !mayCopy(verdict, 'text')) throw new Error(`${where}, version "${v.id}": "lic" and "note" are refused: ${verdict.look ?? `the class "${v.lic}" is not copied`}`);
    } else if (v.note !== undefined) throw new Error(`${where}: its line settles the licence, so the version "${v.id}" gives no "note"`);
  }
  if (!needsTerms(found.line)) {
    const whole = classOfLine(found.line);
    if (!mayCopy(whole, 'text')) throw new Error(`${where}: its words may not be copied: ${whole.look ?? `the class is "${found.line.license_class}"`}`);
  }
  return JSON.parse(readFileOf(found.line, found.raw).toString('utf8')) as Raw;
}

/** One version as the harvest gives it. The lines are taken as they are. */
export function versionOf(raw: Raw, file: string, p: Pick1): Version {
  const v = raw.versions[p.version];
  if (!v) throw new Error(`${file} has no version ${p.version}`);
  const at = (ref: string | undefined, or: number): number => { if (ref === undefined) return or; const i = v.lines.findIndex((l) => l[0] === ref); if (i < 0) throw new Error(`${file}: version ${p.version} has no passage ${ref}`); return i; };
  const lines = v.lines.slice(at(p.from, 0), at(p.to, v.lines.length - 1) + 1).map(([ref, words]): Line => [ref, words]);
  if (!lines.length) throw new Error(`${file}: no passage from ${p.from} to ${p.to}`);
  return { v: 1, id: p.id, lang: p.lang ?? v.lang, dir: (v.dir as string) === 'ltr or vertical' ? 'ltr' : v.dir, edition: v.edition, translator: v.translator ?? null, lic: p.lic, terms: v.licence, source: p.source, url: p.url ?? v.source_url, from: { file, version: p.version }, hash: hashOf(lines), lines };
}

/** Writes the store from the harvest. */
export function importTexts(raw: string, root = ROOT): string[] {
  const said: string[] = [];
  const harvest = harvestOf(raw, root);
  for (const p of readPlan(root).passages) {
    const dir = p.passage.slice('passage/'.length);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(dir)) throw new Error(`ingest/texts.json: ${p.passage} is no id of a passage`);
    const from = rawOf(harvest, p);
    const to = join(root, TEXTS, dir);
    if (!from) { rmSync(to, { recursive: true, force: true }); said.push(`${p.passage}: taken back, because the harvest withdrew ${p.file}`); continue; }
    mkdirSync(to, { recursive: true });
    const write = (name: string, value: unknown) => writeFileSync(join(to, name), JSON.stringify(value, null, 1) + '\n');
    for (const pick of p.versions) write(`${pick.id}.json`, versionOf(from, p.file, pick));
    write('text.json', { v: 1, passage: p.passage, title: p.title ?? from.title, system: p.system ?? from.reference_system, versions: p.versions.map((x) => x.id), aligned: p.aligned, ...(p.notes?.length ? { notes: p.notes } : {}) });
    said.push(`${p.passage}: ${p.versions.length} versions`);
  }
  return said;
}

/** Reads the harvest again and compares every letter of every stored version with it. */
export function compareTexts(raw: string, root = ROOT): string[] {
  const out: string[] = [];
  const harvest = harvestOf(raw, root);
  const plan = existsSync(join(root, 'ingest', 'texts.json')) ? readPlan(root) : { passages: [] };
  for (const { text, versions } of storedTexts(root)) {
    const p = plan.passages.find((x) => x.passage === text.passage);
    if (!p) { out.push(`${text.passage} is in the store and not in ingest/texts.json`); continue; }
    const from = rawOf(harvest, p);
    if (!from) { out.push(`${text.passage}: the harvest withdrew ${p.file}: run "museum texts:import"`); continue; }
    for (const v of versions) {
      const pick = p.versions.find((x) => x.id === v.id);
      if (!pick) { out.push(`${text.passage}, ${v.id}: not in ingest/texts.json`); continue; }
      const want = versionOf(from, p.file, pick);
      const bad = want.lines.findIndex((l, i) => l[0] !== v.lines[i]?.[0] || l[1] !== v.lines[i]?.[1]);
      if (bad >= 0) out.push(`${text.passage}, ${v.id}: ${want.lines[bad]![0]} differs from the harvest`);
      else if (want.lines.length !== v.lines.length) out.push(`${text.passage}, ${v.id}: ${v.lines.length} lines, and the harvest has ${want.lines.length}`);
      for (const k of ['edition', 'translator', 'terms', 'lang', 'dir'] as const) if (want[k] !== v[k]) out.push(`${text.passage}, ${v.id}: "${k}" differs from the harvest`);
    }
  }
  return out;
}
