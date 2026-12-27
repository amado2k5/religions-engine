// The text store: the words of a passage, one file for each version, exactly as its edition prints them.
//
//   texts/<slug of the passage>/text.json     which versions there are, in which order, and which of them may be lit together, with the reason and its source
//   texts/<slug of the passage>/<version>.json  one version: language, edition, translator, licence, source, and its lines [reference, words]
//
// The words are never typed, corrected, normalised or tidied here. A version is made by `museum texts:import` from a file of the harvest, it keeps the hash of its
// lines, and `museum texts:compare` reads the harvest again and compares every letter. A page quotes from here and from nowhere else.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.ts';

export const TEXTS = 'texts';
export type Line = [ref: string, words: string];
export type Version = {
  v: 1; id: string; lang: string; dir: 'ltr' | 'rtl';
  /** The edition with its name, as a reader cites it. */
  edition: string;
  /** Who translated it. null: this version is no translation. */
  translator: string | null;
  /** The class of the licence (schema/licences.json), and what the edition says of its terms. */
  lic: string; terms: string;
  /** The source record of the edition, and the address where it was read. */
  source: string; url: string;
  /** The file of the harvest that the words come from. */
  from: { file: string; version: number };
  /** sha256 of the lines: a change by hand is found. */
  hash: string;
  lines: Line[];
};
/** Versions that share one count of verses, so that the same reference is the same passage. `why` and `source` say who states it. */
export type Aligned = { versions: string[]; why: string; source: string };
export type Text = { v: 1; passage: string; title: string; system: string; versions: string[]; aligned: Aligned[]; notes?: string[] };
export type Stored = { dir: string; text: Text; versions: Version[] };

export const hashOf = (lines: readonly Line[]): string => createHash('sha256').update(JSON.stringify(lines)).digest('hex');

/** Every stored passage of a museum, in the order of its folders. A file that is no JSON throws with its name. */
export function storedTexts(root = ROOT): Stored[] {
  const at = join(root, TEXTS);
  if (!existsSync(at)) return [];
  const json = (f: string): unknown => { try { return JSON.parse(readFileSync(join(at, f), 'utf8')); } catch (e) { throw new Error(`${TEXTS}/${f}: ${(e as Error).message}`); } };
  return readdirSync(at, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name).sort().map((dir) => ({
    dir,
    text: json(`${dir}/text.json`) as Text,
    versions: readdirSync(join(at, dir)).filter((f) => f.endsWith('.json') && f !== 'text.json' && !f.startsWith('.')).sort().map((f) => json(`${dir}/${f}`) as Version),
  }));
}

/** True when the store says that these two versions of a text count alike. */
export const together = (text: Pick<Text, 'aligned'>, a: string, b: string): boolean => text.aligned.some((x) => x.versions.includes(a) && x.versions.includes(b));

/** What is wrong with a stored passage. `known` answers for the records, `copies` for a class of licence that allows copying. Pure. */
export function textFaults(s: Stored, known: (id: string) => boolean, copies: (lic: string) => boolean): string[] {
  const { text, versions, dir } = s;
  const out: string[] = [];
  const filled = (x: unknown): boolean => typeof x === 'string' && x.trim() !== '';
  if (text.passage !== `passage/${dir}`) out.push(`text.json: "passage" must be passage/${dir}, the name of the folder`);
  else if (!known(text.passage)) out.push(`text.json: there is no record ${text.passage}`);
  for (const k of ['title', 'system'] as const) if (!filled(text[k])) out.push(`text.json: "${k}" is missing`);
  const ids = versions.map((v) => v.id);
  if (!Array.isArray(text.versions) || [...text.versions].sort().join() !== [...ids].sort().join()) out.push(`text.json: "versions" must name each version file once (${ids.join(', ')})`);
  for (const a of text.aligned ?? []) {
    const at = `text.json: the aligned versions ${a.versions?.join(', ')}`;
    if (!Array.isArray(a.versions) || a.versions.length < 2 || a.versions.some((x) => !ids.includes(x))) { out.push(`${at}: two or more versions of this text`); continue; }
    if (!filled(a.why)) out.push(`${at}: "why" must say why the same reference is the same passage`);
    if (!filled(a.source) || !known(a.source)) out.push(`${at}: "source" must be the source record that states it`);
    const refs = a.versions.map((x) => versions.find((v) => v.id === x)!.lines.map((l) => l[0]));
    if (!refs.every((r) => r.some((x) => refs[0]!.includes(x)))) out.push(`${at} share no reference`);
  }
  if (!Array.isArray(text.aligned)) out.push('text.json: "aligned" is a list, and empty when nothing is aligned');
  for (const v of versions) {
    const at = `${v.id}.json`;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.id ?? '')) out.push(`${at}: "id" is not a name of a-z, 0-9 and hyphens`);
    if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(v.lang ?? '')) out.push(`${at}: "${v.lang}" is not a language tag`);
    if (v.dir !== 'ltr' && v.dir !== 'rtl') out.push(`${at}: "dir" must be ltr or rtl`);
    if (!filled(v.edition)) out.push(`${at}: no edition`);
    if (v.translator !== null && !filled(v.translator)) out.push(`${at}: "translator" must be a name, or null for a version that is no translation`);
    if (!copies(v.lic)) out.push(`${at}: the licence "${v.lic}" does not allow copying, so the words may not be here`);
    if (!filled(v.terms)) out.push(`${at}: "terms" must say what the edition states of its licence`);
    if (!filled(v.source) || !known(v.source)) out.push(`${at}: "source" must be a source record`);
    if (!/^https:\/\/\S+$/.test(v.url ?? '')) out.push(`${at}: no address of the edition`);
    if (!filled(v.from?.file)) out.push(`${at}: "from" must name the file of the harvest`);
    if (!Array.isArray(v.lines) || !v.lines.length || v.lines.some((l) => !Array.isArray(l) || l.length !== 2 || !filled(l[0]) || !filled(l[1]))) { out.push(`${at}: "lines" is a list of [reference, words]`); continue; }
    if (new Set(v.lines.map((l) => l[0])).size !== v.lines.length) out.push(`${at}: a reference stands twice`);
    if (v.hash !== hashOf(v.lines)) out.push(`${at}: the words are not the ones that were imported; import the version again, and never change it by hand`);
  }
  return out;
}
