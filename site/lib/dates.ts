// How dates are written on the pages. Years: negative is BCE as historians count it; there is no year 0.
import type { DateV } from '../../tools/ingest/lib/types.ts';
import { num } from './html.ts';
import { t } from './strings.ts';

// Every word here is a string of the interface (`date.…` in site/strings/en.json), and so is the place of the word beside
// the year: a museum can say "MÖ 30" for "30 BCE" and "15. yüzyıl" for "15th century".

/** The name of a month, from 1 to 12. */
export const monthName = (m: number): string => t(`date.month.${m}`);

/** The digits of a year without its era: "2686", and "700,000" with a comma, because five digits are hard to read. */
function digits(y: number): string {
  const n = Math.abs(y);
  return n >= 10000 ? num(n) : String(n);
}

const bce = (text: string): string => t('date.bce', text);
const ce = (text: string): string => t('date.ce', text);
/** The era beside a text whose year is `y`: none from the year 1000 on. */
const withEra = (text: string, y: number): string => (y < 0 ? bce(text) : y < 1000 ? ce(text) : text);
const range = (a: string | number, b: string | number): string => t('date.range', a, b);

/** "2686 BCE", "30 BCE", "641 CE", "700,000 years ago" for the deep past. */
export function year(y: number): string {
  return y <= -20000 ? t('date.ago', num(Math.round(-y / 1000) * 1000)) : withEra(digits(y), y);
}

/** "1st", "2nd", "3rd", "4th", "11th". A language with one form for all gives the four strings one value. */
function ordinal(n: number): string {
  const s = n % 100;
  const form = s >= 11 && s <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return t(`date.ordinal.${form}`, n);
}

/** The century of a year: 1 for 1–100 CE, -1 for 100–1 BCE. */
export function centuryOf(y: number): number {
  return y > 0 ? Math.ceil(y / 100) : -Math.ceil(-y / 100);
}

export function centuryName(c: number): string {
  const name = t('date.century', ordinal(Math.abs(c)));
  return c > 0 ? name : bce(name);
}

/** One date in words, with its precision said in words where it is not exact. */
export function date(d: DateV): string {
  const y = digits(d.y);
  switch (d.p) {
    case 'day': return withEra(d.m && d.d ? t('date.day', d.d, monthName(d.m), y) : y, d.y);
    case 'month': return withEra(d.m ? t('date.monthYear', monthName(d.m), y) : y, d.y);
    case 'circa': return t('date.about', year(d.y));
    case 'decade': return withEra(t('date.decade', Math.floor(Math.abs(d.y) / 10) * 10), d.y);
    case 'century': return t('date.the', centuryName(centuryOf(d.y)));
    case 'millennium': return d.y <= -20000 ? t('date.about', year(d.y)) : t('date.the', coarse(d)!.text);
    case 'ka': return t('date.about', ago(d.y));
    default: return withEra(y, d.y);
  }
}

/** A date of deep time (`ka`): the year -300000 stands for "300,000 years ago". It is no year of an era. */
const ago = (y: number): string => t('date.ago', num(Math.abs(y)));

/** The words of a source that make a date a bound, and the string for each. */
const BOUNDS: Record<string, string> = { after: 'date.after', before: 'date.before', 'or later': 'date.orLater', 'or earlier': 'date.orEarlier' };
/**
 * A date that is only a bound, in the words of its source: "after 600 CE", "about 10 CE or earlier". Without such
 * a word the date is given back as it is.
 */
export function bounded(text: string, note?: string): string {
  return note !== undefined && Object.hasOwn(BOUNDS, note) ? t(BOUNDS[note]!, text) : text;
}
/** True when only this side of a time is known and the source says that it is a bound. */
export const isBound = (d?: DateV): boolean => d?.note !== undefined && Object.hasOwn(BOUNDS, d.note);

/** A date that has no year of its own. `n` is the part that two dates of one kind and era can share a word for. */
type Coarse = { kind: 'ago' | 'century' | 'millennium'; n: string; bce: boolean; text: string };
/**
 * The words of a date that is known only to its century or its millennium ("11th century", "3rd millennium BCE"),
 * or nothing. The sources write such a date as one year (1050, 1100), and that year must never stand on a page.
 * Before 3000 BCE a century has no name that people use: "75th century BCE" stays "c. 7500".
 */
function coarse(d: DateV | undefined): Coarse | undefined {
  if (d?.p === 'ka') return { kind: 'ago', n: num(Math.abs(d.y)), bce: false, text: ago(d.y) };
  if (d?.p === 'century' && d.y > -3000) {
    const c = centuryOf(d.y);
    return { kind: 'century', n: ordinal(Math.abs(c)), bce: c < 0, text: centuryName(c) };
  }
  if (d?.p === 'millennium' && d.y > -20000) {
    const n = ordinal(Math.ceil(Math.abs(d.y) / 1000));
    const name = t('date.millennium', n);
    return { kind: 'millennium', n, bce: d.y < 0, text: d.y < 0 ? bce(name) : name };
  }
  return undefined;
}

/** A day written as 2026-12-24 in words: "24 December 2026". Another form comes back as it is. */
export function dayWords(iso: string): string {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso);
  return m ? t('date.day', Number(m[3]), monthName(Number(m[2])), m[1]!) : iso;
}

/** The year in the middle of the time that a date can mean: 1950 for "the 20th century". Only for an order. */
export function middle(d: DateV): number {
  if (d.p === 'century') { const c = centuryOf(d.y); return c > 0 ? c * 100 - 50 : c * 100 + 50; }
  if (d.p === 'millennium' && d.y > -20000) return d.y > 0 ? Math.ceil(d.y / 1000) * 1000 - 500 : -Math.ceil(-d.y / 1000) * 1000 + 500;
  if (d.p === 'decade') return Math.floor(d.y / 10) * 10 + 5;
  return d.y;
}

/** The words that can stand before one date: a string `date.<word>` each. '' is no word. */
export type SpanWord = 'born' | 'died' | 'from' | 'until' | '';

/**
 * A span of years, short: "1507–1458 BCE", "30 BCE–14 CE", "1911–2006", "born 1957", "died 705 CE", "11th century",
 * "9th century – 929 CE", "born in the 5th century".
 */
export function span(start?: DateV, end?: DateV, words: { from?: SpanWord; until?: SpanWord } = {}): string {
  const from = coarse(start);
  const to = coarse(end);
  if (start && end) {
    if (from && to) {
      if (from.text === to.text) return from.text;
      // "5th–6th century", "4th–1st century BCE", "1st century BCE – 2nd century CE"
      if (from.kind === to.kind && from.bce === to.bce) {
        const both = t(`date.${from.kind}`, range(from.n, to.n));
        return from.bce ? bce(both) : both;
      }
      return t('date.range.wide', from.text, start.y < 0 && end.y > 0 ? ce(to.text) : to.text);
    }
    if (from || to) return t('date.range.wide', from?.text ?? approx(start, year(start.y)), to?.text ?? approx(end, year(end.y)));
    if (start.y === end.y) return start.p === 'circa' || start.p === 'decade' ? approx(start, year(start.y)) : year(start.y);
    const [a, b] = [approx(start, digits(start.y)), approx(end, digits(end.y))];
    if (start.y < 0) return end.y < 0 ? bce(range(a, b)) : range(bce(a), ce(b));
    return withEra(range(a, b), end.y);
  }
  const only = start ?? end;
  if (only && isBound(only)) return bounded((from ?? to)?.text ?? approx(only, year(only.y)), only.note);
  if (start) return one(words.from ?? 'from', from, start);
  if (end) return one(words.until ?? 'until', to, end);
  return '';
}

/** A word and one date: "born 1957", "from c. 700 CE", "born in the 5th century", "until the 4th century". */
function one(word: SpanWord, known: Coarse | undefined, d: DateV): string {
  const text = known?.text ?? approx(d, year(d.y));
  if (!word) return text;
  if (!known) return t(`date.${word}`, text);
  if (known.kind === 'ago') return t(`date.${word}`, t('date.about', text));
  return t(word === 'born' || word === 'died' ? `date.${word}.in` : `date.${word}`, t('date.the', text));
}

function approx(d: DateV, text: string): string {
  return d.p === 'circa' || d.p === 'decade' || d.p === 'century' || d.p === 'millennium' ? t('date.circa', text) : text;
}

// The tabular Islamic calendar (civil epoch, 16 July 622 Julian), for the Hijri year beside a year of the
// Islamic era. The result is a derived value and the pages say so.
function julianDayOfJulianDate(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - 32083;
}
function julianDayOfGregorianDate(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) +
    Math.floor(yy / 400) - 32045;
}
function hijriYearOfJulianDay(jd: number): number {
  return Math.floor((30 * (jd - 1948440) + 10646) / 10631);
}

/** The day before 1 Muharram of a Hijri year, as a Julian day number. */
const beforeHijriYear = (ah: number): number => Math.floor((11 * ah + 3) / 30) + 354 * ah + 30 + 1948440 - 385;

/**
 * The year of the common era that holds most days of a Hijri year (`y`), and the years that it touches in words:
 * 883 AH is 1478 and "1478–1479". Before 15 October 1582 the years are those of the Julian calendar.
 */
export function commonEraYears(ah: number): { y: number; text: string } {
  const start = beforeHijriYear(ah) + 1, end = beforeHijriYear(ah + 1);
  const newYear = (y: number) => (y < 1583 ? julianDayOfJulianDate : julianDayOfGregorianDate)(y, 1, 1);
  let a = Math.floor(622 + (ah - 1) * 0.970224) - 1;
  while (newYear(a + 1) <= start) a++;
  if (newYear(a + 1) > end) return { y: a, text: year(a) };
  const more = newYear(a + 1) - start >= end + 1 - newYear(a + 1);
  return { y: more ? a : a + 1, text: withEra(range(a, a + 1), a + 1) };
}

/**
 * The Hijri year or the two Hijri years that a year of the common era falls in: "358–359". Null before 622. With a month,
 * or a month and a day, it is the year of that time. The calendar here is computed, and the moon was seen a day earlier
 * or later; and a source may count an old day by the Julian or by the Gregorian calendar, up to ten days apart. So a day
 * near the new year keeps both years.
 */
export function hijriYears(y: number, m?: number, day?: number): string | null {
  if (y < 622) return null;
  const jd = y < 1583 ? julianDayOfJulianDate : julianDayOfGregorianDate;
  const doubt = m ? (y < 1583 ? 10 : 1) : 0;
  const first = jd(y, m ?? 1, day ?? 1) - doubt;
  const last = (m && day ? jd(y, m, day) : m && m < 12 ? jd(y, m + 1, 1) - 1 : jd(y, 12, 31)) + doubt;
  const a = hijriYearOfJulianDay(first);
  const b = hijriYearOfJulianDay(last);
  if (b < 1) return null;
  return a === b || a < 1 ? String(b) : range(a, b);
}
