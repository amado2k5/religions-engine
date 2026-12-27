// The typefaces of a museum: which face sets which script, and the source files that they are cut from. The command
// `museum fonts:subset` writes this into the manifest site/fonts/fonts.json, and the check `fonts` reads it there.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FontFile } from '../../site/lib/assets.ts';
import type { ScriptUse } from '../lib/config.mjs';
import { scriptById } from '../../site/lib/scripts.ts';
import { cutNamed } from './ranges.ts';
import { copyrightOf, holdsReserved, reservedNames } from './licence.ts';

/** The mark of a face that stands ready for a sign or a script which no page shows yet. */
export const WHEN_NEEDED = 'when a record needs it';
/** A face beside the three roles: a sign, or a script of its own. `used` is WHEN_NEEDED for one that no page may show yet. */
export type FaceRow = { face: string; role?: string; used?: string; [key: string]: unknown };
/** `faces` of site/design.json: the family of each role, by the name of the face that the files are cut from. */
export type Roles = { reading: string; interface: string; arabic: string[]; sign?: FaceRow; scripts?: FaceRow[] };
/** The part of site/design.json that the typefaces need. */
export type Design = { name?: string; faces?: Roles; type?: { headingWeight?: number } };
export function readDesign(root: string): Design {
  const file = join(root, 'site', 'design.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Design : {};
}
/** The families that may lie ready without a page, a rule or a file: their row in design.json says so. */
export const readyFaces = (roles: Roles): Set<string> => new Set([roles.sign, ...(Array.isArray(roles.scripts) ? roles.scripts : [])].flatMap((r) => (r?.used === WHEN_NEEDED ? [r.face] : [])));
/** One face of site/fonts/sources.json (the keys are explained in tools/fonts/subset-text.py). */
export type SourceFace = { family: string; file: string; weight: string; style?: string; subsets?: string[]; covers?: string; licence?: string; fallback?: [name: string, path: string]; [key: string]: unknown };

/** The scripts that a family sets: the Latin script for the reading and the interface face, the Arabic script for the Arabic faces, and each script that its `subsets` or the `font` of museum.json names. */
export function scriptsOf(family: string, roles: Roles, faces: readonly SourceFace[], declared: readonly ScriptUse[]): string[] {
  const out = new Set<string>();
  if (family === roles.reading || family === roles.interface) out.add('latn');
  if (roles.arabic.includes(family)) out.add('arab');
  for (const f of faces) if (f.family === family) for (const s of f.subsets ?? []) { const script = cutNamed(s)?.script; if (script) out.add(script); }
  for (const s of declared) if (s.font === family) out.add(s.id);
  return [...out].sort();
}

/** What the cut files of a family are called, and why. `reserved` are the names that its licence keeps for the unchanged font. */
export type Served = { served: string; reserved: string[]; copyright: string };
/**
 * The name under which each family is served. A cut file is a changed file, and condition 3 of the SIL Open Font License (licence.ts) lets no changed file use a
 * reserved name. So a family whose name holds one is served under the museum's own word and its role ("Naqsh Text", "Naqsh Arabic"); every other family keeps its name.
 * site/design.json and the colophon go on naming the face from which it was cut.
 */
export function servedNames(design: Design, faces: readonly SourceFace[], fonts: string, declared: readonly ScriptUse[]): { names: Map<string, Served>; faults: string[] } {
  const names = new Map<string, Served>();
  const faults: string[] = [];
  const word = (design.name ?? '').replace(/^The\s+/, '').trim();
  const taken = new Set(faces.map((f) => f.family));
  for (const family of new Set(faces.map((f) => f.family))) {
    const reserved = new Set<string>();
    const copyright = new Set<string>();
    for (const f of faces) {
      const at = f.family === family && f.licence ? join(fonts, 'src', f.licence) : undefined;
      if (!at || !existsSync(at)) continue;
      const text = readFileSync(at, 'utf8');
      const got = reservedNames(text);
      if (got.unread) faults.push(`site/fonts/src/${f.licence}: the licence of ${family} speaks of a reserved font name, and the engine cannot read which: "${got.unread}" (tools/fonts/licence.ts)`);
      for (const n of got.names) reserved.add(n);
      if (copyrightOf(text)) copyright.add(copyrightOf(text));
    }
    let served = family;
    if (holdsReserved(family, [...reserved])) {
      const { faces: roles } = design;
      const arabic = roles?.arabic.indexOf(family) ?? -1;
      const script = scriptsOf(family, roles!, faces, declared).find((s) => s !== 'latn');
      const role = family === roles?.reading ? 'Text' : family === roles?.interface ? 'Interface' : arabic >= 0 ? 'Arabic' : (script && scriptById(script)?.name) || 'Sign';
      for (let n = 1; served === family || taken.has(served); n++) served = `${word} ${role}${n > 1 ? ` ${n}` : ''}`;
      if (!word) faults.push(`the licence of ${family} reserves its name, so the cut file needs a name of the museum's own, and site/design.json states no "name"`);
      else if (holdsReserved(served, [...reserved])) faults.push(`the licence of ${family} reserves a name that also stands in "${served}", the name that its cut file would get from "name" of site/design.json`);
      taken.add(served);
    }
    names.set(family, { served, reserved: [...reserved], copyright: [...copyright].join('\n') });
  }
  return { names, faults };
}

/** The mark of what a file was cut from: the bytes of the source, its settings, the scripts it sets, and the name it is served under when that is another. */
export const sourceMark = (face: SourceFace, bytes: Buffer, scripts: readonly string[], served = face.family): string =>
  createHash('sha256').update(JSON.stringify([Object.entries(face).sort(([a], [b]) => (a < b ? -1 : 1)), scripts, ...(served === face.family ? [] : [served])])).update(bytes).digest('hex').slice(0, 16);

/** site/fonts/sources.json, or nothing. */
export function readSources(fonts: string): SourceFace[] | undefined {
  const file = join(fonts, 'sources.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as { faces: SourceFace[] }).faces : undefined;
}

/** What is wrong with the roles and the sources before anything is cut. */
export function sourceFaults(roles: Roles | undefined, faces: readonly SourceFace[] | undefined, fonts: string, declared: readonly ScriptUse[]): string[] {
  if (!roles || typeof roles.reading !== 'string' || typeof roles.interface !== 'string' || !Array.isArray(roles.arabic)) return ['site/design.json must name the typefaces: "faces": { "reading", "interface", "arabic": […] }'];
  if (!Array.isArray(faces) || !faces.length) return ['site/fonts/sources.json must list the faces: { "faces": [{ "family", "file", "weight", "style", "licence" }] }'];
  const out: string[] = [];
  for (const family of new Set([roles.reading, roles.interface, ...roles.arabic])) if (!faces.some((f) => f.family === family)) out.push(`site/design.json names ${family}, and site/fonts/sources.json has no file of it`);
  for (const f of faces) {
    const at = `site/fonts/sources.json, ${f.family} (${f.file})`;
    if (!f.file || !existsSync(join(fonts, 'src', f.file))) out.push(`${at}: the file is not in site/fonts/src/`);
    if (!f.licence || !existsSync(join(fonts, 'src', f.licence))) out.push(`${at}: its licence is not in site/fonts/src/ ("licence")`);
    for (const s of f.subsets ?? []) if (!cutNamed(s)) out.push(`${at}: "${s}" is no cut of tools/fonts/ranges.ts`);
    if (!scriptsOf(f.family, roles, faces, declared).length) out.push(`${at}: nothing says which script it sets: a role in site/design.json, or a script in "subsets"`);
  }
  return out;
}

/** A face of the device that stands in for one of the museum's until its file has come: for one weight and one style, measured on its own. */
export type StandIn = { family: string; weight: number; style: string; file: string; axes?: Record<string, number>; local: string; path: string };
/**
 * The stand-ins of every family of which one row names a `fallback`: one for each weight and style that the design has. A variable font has a row for a range of weights;
 * there the weights are those of the design (400, and `type.headingWeight`). The heavier and the slanted face of the device lie beside the plain one ("Georgia Bold.ttf"
 * beside "Georgia.ttf"). Without one there is no row: the browser then thickens or slants the plain stand-in itself.
 */
export function standIns(faces: readonly SourceFace[], heading = 700, exists: (path: string) => boolean = existsSync): StandIn[] {
  const out: StandIn[] = [];
  for (const f of faces) {
    const pair = f.fallback ?? faces.find((x) => x.family === f.family && x.fallback)?.fallback;
    if (!pair) continue;
    const style = f.style ?? 'normal';
    const [from, to] = f.weight.split(/\s+/).map(Number) as [number, number | undefined];
    const asked = to === undefined ? [from] : [...new Set([400, heading])].filter((w) => w >= from && w <= to).sort((a, b) => a - b);
    for (const weight of asked.length ? asked : [from]) {
      const more = `${weight >= 600 ? ' Bold' : ''}${style === 'normal' ? '' : ' Italic'}`;
      const beside = pair[1].replace(/(\.[^./]+)$/, `${more}$1`);
      const stated = f.fallback !== undefined && to === undefined;
      const [local, path] = !more || stated ? pair : [`${pair[0]}${more}`, beside];
      // The plain face is wanted; without it the command stops and says so.
      if (more && !stated && !exists(path)) continue;
      if (out.some((x) => x.family === f.family && x.weight === weight && x.style === style)) continue;
      out.push({ family: f.family, weight, style, file: f.file, ...(to === undefined && !f.regular ? {} : { axes: { ...(f.regular as Record<string, number> | undefined), ...(to === undefined ? {} : { wght: weight }) } }), local, path });
    }
  }
  return out;
}

const RANGES = new WeakMap<FontFile, Set<number>>();
/** The code points that the manifest states for a file. */
export function statedCodes(f: FontFile): Set<number> {
  let set = RANGES.get(f);
  if (set) return set;
  RANGES.set(f, set = codesOf(f.range ?? ''));
  return set;
}
export function codesOf(range: string): Set<number> {
  const set = new Set<number>();
  for (const part of range.split(',')) {
    const m = /^\s*(?:U\+)?([0-9a-f]+)(?:-([0-9a-f]+))?\s*$/i.exec(part);
    if (m) for (let c = parseInt(m[1]!, 16); c <= parseInt(m[2] ?? m[1]!, 16); c++) set.add(c);
  }
  return set;
}

/** The files that set the upright letters of a family, or its italics. A family without an italic file is slanted by the browser from the upright one. */
export function filesOf(rows: readonly FontFile[], family: string, italic: boolean): FontFile[] {
  const all = rows.filter((r) => r.family === family);
  const style = all.filter((r) => (r.style !== 'normal') === italic);
  return style.length ? style : all;
}
const byWeight = (rows: readonly FontFile[]) => [...Map.groupBy(rows, (r) => r.weight).values()];
/** The characters of each family, upright or in italics. A family with several weights holds what each of its weights holds: a letter that the bold lacks would fall out of a heading. */
export function heldBy(rows: readonly FontFile[], italic = false): Map<string, Set<number>> {
  const out = new Map<string, Set<number>>();
  for (const family of new Set(rows.map((r) => r.family))) {
    const weights = byWeight(filesOf(rows, family, italic)).map((files) => new Set(files.flatMap((r) => [...statedCodes(r)])));
    out.set(family, weights.reduce((a, b) => new Set([...a].filter((x) => b.has(x)))));
  }
  return out;
}
/** True when one file of the family, in every weight, holds a letter and the mark on it. A browser takes a letter and its mark from one file, or from another typeface. */
export const joins = (rows: readonly FontFile[], family: string, italic: boolean, base: number, mark: number): boolean =>
  byWeight(filesOf(rows, family, italic)).every((files) => files.some((r) => statedCodes(r).has(base) && statedCodes(r).has(mark)));
