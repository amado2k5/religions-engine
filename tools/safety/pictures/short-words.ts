// Three short words of which one reading is a dead body and the other is harmless. The words for human remains (word-flags.ts) and the words of the modern
// dead (tools/check/depiction-modern.ts) ask here, so that both lists read them in one way. Pure functions.
import { normalise } from '../normalise.ts';

const fold = (s: string): string => normalise(s, { join: true }).text;
const either = (words: string): string => fold(words).split(' ').join('|');
const MAYYIT = fold('ميت');
/**
 * "ميت" as a dead person: the whole of a text, or beside a word that says so in Arabic, Persian or Urdu ("رجل ميت", "غسل میت", "شاہ کی میت", "میت کا جلوس").
 * By itself it is also the first word of the names of many villages of Egypt ("ميت غمر", "ميت رهينة"), and it stands in the name of the Dead Sea.
 */
const OF_THE_DEAD = new RegExp([
  `^\\P{L}*(?:ال)?${MAYYIT}\\P{L}*$`,
  `(?<!\\p{L})(?:${either('کی کے کا ایک یہ وہ اس این آن غسل کفن تدفین تکفین تجهیز تشییع حمل دفن رجل طفل شخص انسان جندي جسد جثة جثمان')}) (?:ال)?${MAYYIT}(?!\\p{L})`,
  // With the article it is no village; "البحر الميت" is the Dead Sea.
  `(?<!\\p{L}|${fold('بحر')} )ال${MAYYIT}(?!\\p{L})`,
  `(?<!\\p{L})${MAYYIT} (?:${either('کا کی کے کو پر سے میں را')})(?!\\p{L})`,
].join('|'), 'u');
/** The word for the dead in a text where it means a dead person, or nothing. */
export const ofTheDead = (text: string): string | undefined => OF_THE_DEAD.exec(fold(text))?.[0].trim();

/** A text in the small letters of Turkish, where "I" is "ı". Its own letters tell apart what the normal form writes alike. */
const turkish = (text: string): string => text.replaceAll('İ', 'i').replaceAll('I', 'ı').toLowerCase();
/** True where "naaş", a dead body, stands in a text with its own "ş", which tells it from "Naas", the last surah; with a closed list of endings. */
export const isNaash = (text: string): boolean => /(?<!\p{L})naaş(?:lar)?(?:ımız|ınız|ım|ın|ı)?n?(?:ın|ı|a|[dt]an?|la|yla)?(?:ki|[dt]ır)?(?!\p{L})/u.test(turkish(text.normalize('NFC')));
/** A text without "insan dışı", not human: in the normal form it is one with "insan dişi", a human tooth. */
export function withoutNotHuman(source: string): string {
  const text = source.normalize('NFC');
  const small = turkish(text);
  if (small.length !== text.length) return text;
  let out = text;
  for (const m of small.matchAll(/(?<!\p{L})[iı]nsan dışı(?!\p{L})/gu)) out = out.slice(0, m.index) + ' '.repeat(m[0].length) + out.slice(m.index + m[0].length);
  return out;
}
