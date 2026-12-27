// Which names of an item come into the museum (contracts/places.md, section 3.2): the languages and the scripts that the museum sets,
// and the hard block, asked of each name alone, before the record goes to the gate. The importers of places, of islam.museum and of
// Wikidata use this one function. A caught name leaves this file as the number of its entry, and never as a name.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findBlocked } from '../../safety/blocked.ts';
import { ROOT } from '../../lib/paths.ts';
import { config } from '../../lib/config.mjs';

/** The languages in which a museum keeps names, each with its scripts by their four letters: { "ku": ["Latn"], "ar": ["Arab"] }. */
export type NameLanguages = Record<string, string[]>;
/** Says which entries of the hard block a text names, by their numbers. A test puts a reader of its own here. */
export type BlockReader = (text: string) => number[];
export const blockReader: BlockReader = (text) => [...new Set(findBlocked(text).map((h) => h.entry))].sort((a, b) => a - b);

/** Where a museum states its `name_languages`: the first of these files that has the key. A museum of a religion can have its Wikidata step before its places. */
export const NAME_FILES = ['ingest/places.json', 'ingest/wikidata.json'] as const;
/** The faults of `name_languages`: its form, and a language of museum.json that is not in it. Pure. */
export function languageFaults(v: unknown, museum: readonly string[]): string[] {
  if (!v || typeof v !== 'object' || Array.isArray(v) || !Object.keys(v).length) return ['"name_languages" is { "<language>": ["<script>"] }'];
  const out: string[] = [];
  for (const [lang, scripts] of Object.entries(v)) {
    if (!Array.isArray(scripts) || !scripts.length) { out.push(`"name_languages": ${lang} names no script`); continue; }
    for (const s of scripts) if (!known(s)) out.push(`"name_languages": ${lang} names the script ${JSON.stringify(s)}, and there is none of this name (four letters: Latn, Arab)`);
  }
  for (const l of museum) if (!Object.hasOwn(v, l)) out.push(`"name_languages" lacks ${l}, a language of museum.json`);
  return out;
}
/** The languages of museum.json: its own, and those of its scripts. */
export const museumLanguages = (): string[] => { const c = config() as { lang: string; scripts?: { lang?: string }[] }; return [...new Set([c.lang, ...(c.scripts ?? []).flatMap((s) => s.lang ?? [])])]; };
/** `name_languages` of the museum, or a stop that names every fault. */
export function nameLanguages(root: string = ROOT): NameLanguages {
  let v: unknown, file: string = NAME_FILES[1];
  for (const f of NAME_FILES) {
    if (!existsSync(join(root, f))) continue;
    try { v = (JSON.parse(readFileSync(join(root, f), 'utf8')) as { name_languages?: unknown }).name_languages; } catch (e) { throw new Error(`${f}: ${(e as Error).message}`); }
    if (v !== undefined) { file = f; break; }
  }
  const faults = languageFaults(v, museumLanguages());
  if (faults.length) throw new Error(`${file}:\n  ${faults.join('\n  ')}`);
  return v as NameLanguages;
}

const tests = new Map<string, RegExp | undefined>();
/** The test of one letter for a script, or nothing for a name that is no script. */
function known(script: string): RegExp | undefined {
  if (!tests.has(script)) { let r: RegExp | undefined; try { r = /^[A-Z][a-z]{3}$/.test(script) ? new RegExp(`^\\p{Script=${script}}$`, 'u') : undefined; } catch { r = undefined; } tests.set(script, r); }
  return tests.get(script);
}
const ANY = /^[\p{Script=Common}\p{Script=Inherited}]$/u;
/** True when a name has letters, and every letter is of one of these scripts. A letter that belongs to no script (ʿ, ʾ) counts for none. */
export function inScript(text: string, scripts: readonly string[]): boolean {
  const letters = (text.match(/\p{L}/gu) ?? []).filter((c) => !ANY.test(c));
  return letters.length > 0 && letters.every((c) => scripts.some((s) => known(s)?.test(c)));
}

export type KeptName = { t: string; lang: string };
export type NamesAsked = {
  /** The labels and the aliases by language; "mul", the name that many languages share, counts as English. */
  labels: Readonly<Record<string, string>>; aliases?: Readonly<Record<string, readonly string[]>>;
  /** The title of the English article: the last English name that can be the label. */
  title?: string;
  /** Other names that the item states, with their language: P1448, P1705. */
  more?: readonly KeptName[];
  languages: NameLanguages;
  /** The class of the record: a place stays when a name of it is caught. */
  cls: string;
  /** The last year of the item: a death, an end, a dissolution. A birth or a founding alone is none. */
  last?: number;
  reader?: BlockReader;
};
export type NamesFound = {
  /** The English name, and where it stands: "en", "mul", "title", or the language of the label that took its place. */
  label?: { t: string; from: string };
  names: KeptName[]; aliases: KeptName[]; more: KeptName[];
  /** The entries that a kept name was caught by, each once: numbers and nothing else. */
  caught: number[];
  /** The whole record stays out: a name was caught and the item is no place and did not end before 1900, or no name is left for the label. */
  hold: boolean;
};
const one = (s: string): string => s.normalize('NFC').replace(/\s+/g, ' ').trim();
const isLatin = (s: string): boolean => inScript(s, ['Latn']);

export function namesIn({ labels, aliases = {}, title, more = [], languages, cls, last, reader = blockReader }: NamesAsked): NamesFound {
  const caught = new Set<number>();
  /** Asked of every name that would be kept, and of no other: a language that the museum does not show decides nothing. */
  const free = (t: string): boolean => { const hits = reader(t); for (const n of hits) caught.add(n); return !hits.length; };
  const kept = (lang: string, t: string): boolean => Object.hasOwn(languages, lang) && inScript(t, languages[lang]!);

  const chain: { t: string; from: string }[] = [];
  const link = (t: string | undefined, from: string): void => { const s = t === undefined ? '' : one(t); if (s && isLatin(s) && !/^Q\d+$/.test(s)) chain.push({ t: s, from }); };
  link(labels.en, 'en'); link(labels.mul, 'mul'); link(title?.replace(/_/g, ' ').replace(/ \([^()]*\)$/, ''), 'title');
  for (const [lang, scripts] of Object.entries(languages)) if (lang !== 'en' && scripts.includes('Latn')) link(labels[lang], lang);
  let label: NamesFound['label'];
  for (const c of chain) if (free(c.t)) { label = c; break; }

  const names: KeptName[] = [];
  for (const lang of Object.keys(languages)) {
    if (lang === 'en' || labels[lang] === undefined) continue;
    const t = one(labels[lang]!);
    if (t !== label?.t && kept(lang, t) && free(t)) names.push({ t, lang });
  }
  const others = (list: readonly KeptName[]): KeptName[] => {
    const seen = new Set<string>();
    return list.flatMap(({ t: raw, lang: l }) => {
      const [t, lang] = [one(raw), l === 'mul' ? 'en' : l];
      if (!t || seen.has(`${lang}|${t}`) || !kept(lang, t) || !free(t)) return [];
      seen.add(`${lang}|${t}`);
      return [{ t, lang }];
    });
  };
  const said = Object.keys(aliases);
  const order = ['mul', ...Object.keys(languages)].filter((l) => said.includes(l));
  const [also, stated] = [others(order.flatMap((lang) => aliases[lang]!.map((t) => ({ t, lang })))), others(more)];
  const old = last !== undefined && last < 1900;
  return { ...(label ? { label } : {}), names, aliases: also, more: stated, caught: [...caught].sort((a, b) => a - b),
    hold: caught.size > 0 && (!label || (cls !== 'place' && !old)) };
}
