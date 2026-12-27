// The words of a record that the search, the titles, the kit and every template use: its kind, its years, its names,
// its keeper, and which of its pictures a page may show. Plain text and data, no markup.
import { ruleOf } from './rule.ts';
import { country } from '../../tools/lib/config.mjs';
import { span } from './dates.ts';
import { hasString, t } from './strings.ts';
import { langOf, scriptById, scriptOfCode, subtag, type Script } from './scripts.ts';
import type { Name } from '../../tools/ingest/lib/types.ts';
import type { R, Store } from './store.ts';

export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The kind of a record in words: "pyramid", "city", "person". */
export function kindLabel(store: Pick<Store, 'schema'>, r: Pick<R, 'cls' | 'kind'>, plural = false): string {
  const k = store.schema.kinds[r.cls]?.[r.kind];
  return k ? k[plural ? 1 : 0] : r.kind.replace(/-/g, ' ');
}

/** The years of a record, short. People: "1507–1458 BCE" or "born 1957". */
export function years(r: R): string {
  if (r.cls === 'person') return span(r.start, r.end, { from: 'born', until: 'died' });
  if (r.cls === 'period') return '';
  return span(r.start, r.end, { from: ['event', 'work', 'object', 'source'].includes(r.cls) ? '' : 'from', until: 'until' }).trim();
}

const langBase = (tag: string) => tag.split('-')[0]!.toLowerCase();

/** The script of a text: that of its first letter which is not Latin. */
export function scriptOfText(text: string): Script | undefined {
  for (const ch of text) { const s = scriptOfCode(ch.codePointAt(0)!); if (s) return s; }
  return undefined;
}

/**
 * The language tag and the direction with which a string is marked. The letters decide the direction, not the tag
 * alone: Ladino is printed in Latin letters today and was written in Hebrew letters before.
 */
export function markOf(text: string, lang?: string): { lang: string; dir?: 'rtl'; script?: string } {
  const s = scriptOfText(text);
  // A tag that says "Latin letters" (`ar-Latn`) is right about a romanised name, also beside a sign of another block.
  if (!s || /-Latn\b/i.test(lang ?? '')) return { lang: lang ?? 'und' };
  return { lang: lang ?? langOf(s.id), script: s.id, ...(s.dir === 'rtl' ? { dir: 'rtl' as const } : {}) };
}

/** The language of the Latin form of a name, for `lang`: "ar-Latn", "akk-Latn", "und-Latn" for a language that is not known. */
export const latinTag = (lang: string): string => `${langBase(lang)}-Latn`;

/** The name of a language in words, from the strings of the museum (`rec.lang.<code>`), else its tag. */
export function langName(lang: string): string {
  for (const key of [`rec.lang.${lang}`, `rec.lang.${langBase(lang)}`]) if (hasString(key)) return t(key);
  return lang;
}

/** The first name of a record in a language, never an older name in place of the name of today. */
export function nameIn(r: Pick<R, 'names'>, lang: string): Name | undefined {
  const names = r.names?.filter((n) => n.lang === lang && n.type !== 'old');
  return names?.find((n) => n.type !== 'variant') ?? names?.[0];
}

/** The names of a record in one script, by its ISO 15924 code: the names of today first. */
export function namesInScript(r: Pick<R, 'names'>, id: string): Name[] {
  const s = scriptById(id);
  if (!s) throw new Error(`site/lib/scripts.ts has no script "${id}" (${subtag(id)})`);
  const list = (r.names ?? []).filter((n) => scriptOfText(n.t) === s);
  return [...list.filter((n) => n.type !== 'old' && n.type !== 'variant'), ...list.filter((n) => n.type === 'variant'), ...list.filter((n) => n.type === 'old')];
}

/** True for a record of which the museum never shows a picture (the flag `no-depiction`, schema/no-depiction.json). */
export const neverShown = (r: Pick<R, 'flags'>): boolean => Boolean(r.flags?.includes('no-depiction'));

/**
 * The pictures of a record that a page may name, the lead picture first. A record that is never shown in a picture has none, whatever the record,
 * its flags or the picture links say (the rule of the pictures, tools/safety/pictures/rule.ts): every template takes the pictures of a record from here,
 * and `figureParts` says of each whether it is shown, veiled or withheld.
 */
export const picturesOf = (store: Pick<Store, 'byId'>, r: Pick<R, 'id' | 'img'>): string[] => ruleOf(store).pictures(r);

/** True for a picture that no list, no preview card and no page shows without a notice. */
export const guarded = (m: Pick<R, 'flags'>): boolean => Boolean(m.flags?.some((f) => f === 'prophet-depiction' || f === 'human-remains' || f === 'no-depiction' || f === 'image-withheld' || f === 'modern-dead'));

/** True when a list may show the small picture of a record: it has one, and the picture is neither hidden nor veiled. */
export function hasThumb(store: Pick<Store, 'byId'>, r: Pick<R, 'id' | 'flags' | 'img' | 'x'>): boolean {
  const first = picturesOf(store, r)[0];
  const m = first ? store.byId.get(first) : undefined;
  return Boolean(m?.file) && !guarded(m!) && ruleOf(store).of(first!).state === 'shown';
}

/**
 * The facts that hold the number that a museum gives to one object. The "accession lot" of the Smithsonian is not
 * among them: it is the number of a gift or a purchase, and many objects share it.
 */
const NUMBER_FACTS = ['accession number', 'inventory number', 'museum number', 'USNM number', 'ID number'];

/** The number that the museum gave to an object, when the record has one. */
export function museumNumber(r: Pick<R, 'id' | 'facts'>): string | undefined {
  if (!r.id.startsWith('object/')) return undefined;
  const v = r.facts?.find((f) => NUMBER_FACTS.includes(f.k))?.v;
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

/** The museum that holds an object and the number that it gave: "The Metropolitan Museum of Art, 26.7.1394". */
export function keptBy(store: Pick<Store, 'byId'>, r: R): string {
  const holder = r.rel?.find((e) => e[0] === 'held_by')?.[1];
  const label = holder ? store.byId.get(holder)?.label : undefined;
  const number = museumNumber(r);
  return label ? (number ? `${label}, ${number}` : label) : number ?? '';
}

/** The words with which Wikidata says that it knows only the kind of a thing: "Building in <country>". */
const BARE = ['building', 'structure', 'archaeological site', 'archeological site'];
/** True when the line of a record says no more than its kind, which a list shows already, and that it is in the country. */
export function saysNothing(kind: string, desc: string, land: string = country().name): boolean {
  const m = /^(.+) in (?:the )?(.+?)\.?$/i.exec(desc.trim());
  return Boolean(m) && m![2]!.toLowerCase().replace(/^(?:kingdom|republic) of /, '') === land.toLowerCase() && [kind.toLowerCase(), ...BARE].includes(m![1]!.toLowerCase());
}

/** The alternative text of a picture: the museum's own words (ingest/alt.json), else those of the holder: the description, or the title of the file. */
export const altOf = (m: Pick<R, 'x' | 'desc' | 'label'>): string => (typeof m.x?.alt === 'string' && m.x.alt ? m.x.alt : m.desc ?? m.label);
