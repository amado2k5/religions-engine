// museum texts:import and museum texts:compare. The words of a passage come from one file of the harvest and go into texts/ without any change: no letter is typed,
// tidied, normalised or put in another order. `ingest/texts.json` of the museum says which file and which version of it becomes which file of the store.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, normalize } from 'node:path';
import { ROOT } from '../lib/paths.ts';
import { hashOf, storedTexts, TEXTS, type Aligned, type Line, type Version } from '../lib/passages.ts';

type Pick1 = { /** The language with its letters where the file names the language alone: "sa-Latn" for Sanskrit in Latin letters. */ lang?: string; id: string; version: number; lic: string; source: string; /** The first and the last reference, when the store takes a part of the file. */ from?: string; to?: string; /** In the place of the address in the file, when that is not the one of the page that was read. */ url?: string };
export type Plan = { passages: { passage: string; file: string; system?: string; title?: string; versions: Pick1[]; aligned: Aligned[]; notes?: string[] }[] };
type Raw = { title: string; reference_system: string; versions: { lang: string; dir: 'ltr' | 'rtl'; edition: string; translator?: string | null; licence: string; source_url: string; lines: Line[] }[] };

const readPlan = (root: string): Plan => JSON.parse(readFileSync(join(root, 'ingest', 'texts.json'), 'utf8')) as Plan;
function rawOf(raw: string, file: string): Raw {
  if (isAbsolute(file) || normalize(file).startsWith('..')) throw new Error(`ingest/texts.json: ${file} must be a file inside the harvest`);
  return JSON.parse(readFileSync(join(raw, file), 'utf8')) as Raw;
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
  for (const p of readPlan(root).passages) {
    const dir = p.passage.slice('passage/'.length);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(dir)) throw new Error(`ingest/texts.json: ${p.passage} is no id of a passage`);
    const from = rawOf(raw, p.file);
    const to = join(root, TEXTS, dir);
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
  const plan = existsSync(join(root, 'ingest', 'texts.json')) ? readPlan(root) : { passages: [] };
  for (const { text, versions } of storedTexts(root)) {
    const p = plan.passages.find((x) => x.passage === text.passage);
    if (!p) { out.push(`${text.passage} is in the store and not in ingest/texts.json`); continue; }
    for (const v of versions) {
      const pick = p.versions.find((x) => x.id === v.id);
      if (!pick) { out.push(`${text.passage}, ${v.id}: not in ingest/texts.json`); continue; }
      const want = versionOf(rawOf(raw, p.file), p.file, pick);
      const bad = want.lines.findIndex((l, i) => l[0] !== v.lines[i]?.[0] || l[1] !== v.lines[i]?.[1]);
      if (bad >= 0) out.push(`${text.passage}, ${v.id}: ${want.lines[bad]![0]} differs from the harvest`);
      else if (want.lines.length !== v.lines.length) out.push(`${text.passage}, ${v.id}: ${v.lines.length} lines, and the harvest has ${want.lines.length}`);
      for (const k of ['edition', 'translator', 'terms', 'lang', 'dir'] as const) if (want[k] !== v[k]) out.push(`${text.passage}, ${v.id}: "${k}" differs from the harvest`);
    }
  }
  return out;
}
