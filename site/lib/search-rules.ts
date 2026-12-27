// The rules of the search of this museum: what it states in schema/search.json, the paths of its classes, the
// letters of its scripts, and the words with which its units of government are named. The build uses them to write the
// index, and the index carries them to the page.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../../tools/lib/config.mjs';
import { ROOT } from '../../tools/lib/paths.ts';
import { museumSchema, schema } from '../../tools/lib/schema.ts';
import { useRules, type Rules, type WordLists } from '../scripts/search-keys.js';
import { ownPages, pathOf } from './address.ts';
import { classOfScript, scriptById } from './scripts.ts';

/** schema/search.json. A museum without the file has the folds that are neutral for every language and the English words, and no similar spellings. */
export type SearchFile = Pick<Rules, 'folds' | 'article' | 'words' | 'own' | 'pages'>;
function searchFile(): SearchFile {
  // The file had another name and another form: its folds were names of rows of the engine.
  if (existsSync(join(ROOT, 'schema', 'search-folds.json'))) throw new Error('schema/search-folds.json is now schema/search.json, and a fold is a list of spellings: ["ş", "sh"]');
  return museumSchema<SearchFile>('search', { words: ['en'] });
}
/** The levels of schema/admin.json whose units a visitor can name behind a place: `words` are the words of their names ("Province"). */
export type UnitLevel = { kind: string; rank: number; words?: string[] };

export const unitLevels = (): UnitLevel[] => museumSchema<{ levels: UnitLevel[] }>('admin', { levels: [] }).levels;

export function searchRules(file: SearchFile = searchFile(), levels: UnitLevel[] = unitLevels()): Rules {
  const paths = Object.fromEntries(Object.keys(schema('classes').classes).filter((c) => pathOf(c) !== c).map((c) => [pathOf(c), c]));
  // "Test Province" and "in Test Province": the word of the unit stands between two names. Arabic joins "in" to it.
  const around = levels.flatMap((l) => l.words ?? []).flatMap((w) => (/[\u0600-\u06ff]/.test(w) ? [w, `ب${w}`] : [w]));
  const pages = { ...file.pages, ...ownPages() };
  const own: WordLists = { ...file.own, around: [file.own?.around ?? [], around].flat().join(' ') };
  const scripts = config().scripts.flatMap((s) => { const row = scriptById(s.id); return row ? [[classOfScript(row), s.lang, row.dir] as [string, string, 'rtl' | 'ltr']] : []; });
  return { folds: file.folds ?? [], ...(file.article ? { article: file.article } : {}), words: file.words ?? [], own, ...(Object.keys(paths).length ? { paths } : {}), ...(Object.keys(pages).length ? { pages } : {}), scripts };
}

let set = false;
/** Puts the rules of this museum in force for the build and the tools: once for a process. */
export function readySearch(): void { if (!set) { useRules(searchRules()); set = true; } }
