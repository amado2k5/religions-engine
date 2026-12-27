// The dead, the wounded and the detained of the modern period: no museum shows a photograph of one. The words are data, in schema/modern-dead.json.
// Words cannot see a picture. They find a memorial, a cemetery and a document of the archive too, and two readers say so in content/reviews/media.json.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Rec } from '../ingest/lib/types.ts';
import { ENGINE } from '../lib/config.mjs';
import { normalise } from '../safety/normalise.ts';
import { isNaash, ofTheDead } from '../safety/pictures/short-words.ts';

type Words = { from: number; words: Record<string, string[]>; harmless: string[] };
const DATA = JSON.parse(readFileSync(join(ENGINE, 'schema', 'modern-dead.json'), 'utf8')) as Words;
const fold = (s: string) => normalise(s, { join: true }).text;
const latin = (list: string[]) => `(?<![\\p{L}\\p{N}])(?:${list.join('|')})(?![\\p{L}\\p{N}])`;
const pattern = (list: string[], arabic: boolean) => {
  const forms = [...new Set(list.map((w) => (w.endsWith('*') ? `${fold(w.slice(0, -1))}\\p{L}*` : fold(w))))];
  return arabic ? `(?<!\\p{L})(?:[وف]?[بلك]?(?:ال)?|لل)(?:${forms.join('|')})(?!\\p{L})` : latin(forms);
};
const isArabic = (w: string) => /\p{Script=Arabic}/u.test(w);
const ALL = Object.values(DATA.words).flat();
const WORDS = new RegExp(`${pattern(ALL.filter((w) => !isArabic(w)), false)}|${pattern(ALL.filter(isArabic), true)}`, 'u');
/** The phrases that are taken out first, in Latin and in Arabic letters, each as it is written: no prefix is read before them. */
const HARMLESS = new RegExp(pattern(DATA.harmless, false), 'gu');

/** The first word of such a list in a text, or nothing. Pure. */
export function modernDeadWord(text: string): string | undefined {
  if (isNaash(text)) return 'naaş';
  const readings = [normalise(text, { join: true }), normalise(text)].map((n) => n.text.replace(HARMLESS, ' '));
  for (const t of readings) {
    const m = WORDS.exec(t);
    if (m) return m[0].trim();
  }
  return readings.map(ofTheDead).find(Boolean);
}

type Dated = Pick<Rec, 'id' | 'kind' | 'flags'> & Partial<Pick<Rec, 'start' | 'end'>>;
const lastYear = (r: Dated) => r.end?.y ?? r.start?.y;
/**
 * The word that makes a picture one to look at, or nothing. `of` holds the records that it illustrates: the picture of ancient human remains keeps its own
 * flag and its notice, and is not asked again; for that the object must be dated before the modern period. Pure.
 */
export function modernDead(m: Dated, texts: readonly string[], of: readonly Dated[] = []): string | undefined {
  const year = lastYear(m);
  if (year !== undefined && year < DATA.from) return undefined;
  if (m.flags?.includes('human-remains') && of.some((o) => { const y = lastYear(o); return o.id.startsWith('object/') && y !== undefined && y < DATA.from; })) return undefined;
  for (const t of texts) { const w = modernDeadWord(t); if (w) return w; }
  return undefined;
}
