// The schema of a museum: the base lists of the engine (schema/<name>.json) with what the museum adds in its own file
// of the same name. A museum adds keys and rows. It never changes the meaning of a base key: a record has to mean the
// same thing in every museum of the family (docs/engineering/02-architecture.md, section 6). A file that tries stops
// the tool with the key and both values.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ownLicenceFaults } from '../ingest/lib/licence.ts';
import { ENGINE, ROOT } from './paths.ts';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

/** The lists that the engine holds. Every other name is a file of the museum alone. */
export const BASE_SCHEMAS = ['classes', 'kinds', 'predicates', 'flags', 'licences', 'values', 'wikidata-types', 'no-depiction',
  'calendars', 'own-voice', 'graph', 'perspectives', 'quran-suras', 'quran-grams'] as const;
export type BaseSchema = (typeof BASE_SCHEMAS)[number];

/** The words of a class are the museum's own; what the class means is not. A changed `path` of a class of the engine is found by the check `class-paths`. */
const OWN_WORDS: Partial<Record<string, readonly string[]>> = { classes: ['path', 'label', 'plural'] };
/** In these files an array is one value ("city", "cities") and not a list that a museum makes longer. */
const ARRAY_IS_VALUE = new Set(['kinds']);
/** These files hold facts that no museum adds to. */
const CLOSED = new Set(['quran-suras', 'quran-grams']);

const isObj = (v: Json | undefined): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const same = (a: Json, b: Json) => JSON.stringify(a) === JSON.stringify(b);
/** What names a row of a list: the first cell of a row, the Wikidata id or the record id of an entry, or the whole value. */
const rowKey = (v: Json): string => {
  if (Array.isArray(v)) return `row ${JSON.stringify(v[0])}`;
  if (isObj(v)) return v.wikidata !== undefined ? `wikidata ${JSON.stringify(v.wikidata)}` : v.id !== undefined ? `id ${JSON.stringify(v.id)}` : JSON.stringify(v);
  return JSON.stringify(v);
};

/** The base list with the museum's additions. Throws where the museum gives a base key another value. */
export function mergeSchema<T = Obj>(name: string, base: unknown, own: unknown): T {
  if (!isObj(base as Json) || !isObj(own as Json)) throw new Error(`schema/${name}.json must hold an object`);
  if (CLOSED.has(name)) throw new Error(`schema/${name}.json belongs to the engine; a museum has no file of this name`);
  if (name === 'licences') {
    const faults = ownLicenceFaults(base as Parameters<typeof ownLicenceFaults>[0], own as Parameters<typeof ownLicenceFaults>[1]);
    if (faults.length) throw new Error(`schema/licences.json of the museum: ${faults.join('; ')}`);
  }
  const stop = (path: string[], a: Json, b: Json): never => {
    throw new Error(`schema/${name}.json of the museum changes the base key "${path.join('.')}": the engine says ${JSON.stringify(a)}, the museum says ${JSON.stringify(b)}. ` +
      'A museum may add a key; it may not change one. Choose another key, or change the engine through a decision.');
  };
  const merge = (a: Json, b: Json, path: string[]): Json => {
    const key = path[path.length - 1] ?? '';
    if (path.length === 1 && key === 'about') return a;
    if (isObj(a) && isObj(b)) {
      const out: Obj = { ...a };
      for (const [k, v] of Object.entries(b)) out[k] = Object.hasOwn(a, k) ? merge(a[k]!, v, [...path, k]) : v;
      return out;
    }
    if (Array.isArray(a) && Array.isArray(b) && !ARRAY_IS_VALUE.has(name)) {
      const seen = new Map(a.map((v) => [rowKey(v), v]));
      const out = [...a];
      for (const v of b) {
        const had = seen.get(rowKey(v));
        if (had === undefined) { out.push(v); seen.set(rowKey(v), v); } else if (!same(had, v)) stop([...path, rowKey(v)], had, v);
      }
      return out;
    }
    if (same(a, b)) return a;
    if (OWN_WORDS[name]?.includes(key)) return b;
    return stop(path, a, b);
  };
  return merge(base as Json, own as Json, []) as T;
}

const read = (file: string): unknown => {
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new Error(`${file}: ${(e as Error).message}`); }
};
const held = new Map<string, unknown>();

/** One base list as the museum uses it: the engine's file, and the museum's additions where it has a file of the same name. */
export function schema<T = Record<string, any>>(name: BaseSchema): T {
  let v = held.get(name);
  if (v === undefined) {
    const base = read(join(ENGINE, 'schema', `${name}.json`));
    const file = join(ROOT, 'schema', `${name}.json`);
    v = existsSync(file) ? mergeSchema(name, base, read(file)) : base;
    held.set(name, v);
  }
  return v as T;
}

/** A schema file that only a museum has (periods, areas, sources, …). A museum without the file gets `fallback`, or a stop that names the file. */
export function museumSchema<T = Record<string, any>>(name: string, fallback?: T): T {
  if ((BASE_SCHEMAS as readonly string[]).includes(name)) throw new Error(`schema/${name}.json is a base list: read it with schema('${name}')`);
  const file = join(ROOT, 'schema', `${name}.json`);
  if (existsSync(file)) return read(file) as T;
  if (fallback !== undefined) return fallback;
  throw new Error(`the museum has no schema/${name}.json (${file})`);
}
