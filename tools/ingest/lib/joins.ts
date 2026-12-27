// A name is not a person. `resolve` proposes a record that answers to a name; whether it is the same person or thing is
// decided here, by what else the two say: an identifier that both have, or the years and the description together. A join
// that rests on a name alone is not made (docs/engineering/03-data-and-ingest.md, section 7). Pure.
import type { DateV, Rec } from './types.ts';

export type Known = Pick<Rec, 'start' | 'end' | 'desc'>;
export type Compared = { agree: boolean; says: string };

/** How far two years may lie apart and still be one date, by how exactly the source knows them. */
const WIDTH: Record<string, number> = { day: 1, month: 1, year: 1, circa: 10, decade: 10, century: 100, millennium: 1000, ka: 10000 };
const width = (d: DateV): number => WIDTH[d.p ?? 'year'] ?? 1;
const say = (r: Known): string => (r.start || r.end ? `${r.start?.y ?? '?'} to ${r.end?.y ?? '?'}` : 'no years');

/** The years agree when the two have a first or a last year in common to compare, and each such pair agrees. */
export function compareYears(a: Known, b: Known): Compared {
  const pairs = ([['start'], ['end']] as const).flatMap(([k]) => (a[k] && b[k] ? [[a[k]!, b[k]!] as const] : []));
  const says = `years ${say(a)} and ${say(b)}`;
  if (!pairs.length) return { agree: false, says: `${says}: nothing to compare` };
  const agree = pairs.every(([x, y]) => Math.abs(x.y - y.y) <= Math.max(width(x), width(y)));
  return { agree, says: `${says}: ${agree ? 'they agree' : 'they differ'}` };
}

const EMPTY = new Set(['the', 'and', 'for', 'from', 'with', 'who', 'was', 'were', 'which', 'that', 'this', 'his', 'her', 'its', 'their', 'into', 'made', 'of', 'in', 'a', 'an', 'to', 'on', 'at', 'by', 'is']);
const contentWords = (s: string): Set<string> => new Set((s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().match(/\p{L}+/gu) ?? []).filter((w) => w.length > 2 && !EMPTY.has(w)));

/** The descriptions agree when they share two words that say something, beside the words of the name, and at least half of the shorter one. */
export function compareDescriptions(a: Known, b: Known, name: string): Compared {
  if (!a.desc || !b.desc) return { agree: false, says: 'descriptions: one of the two has none' };
  const own = contentWords(name);
  const [x, y] = [a.desc, b.desc].map((d) => new Set([...contentWords(d)].filter((w) => !own.has(w))));
  const shared = [...x!].filter((w) => y!.has(w)).sort();
  const agree = shared.length >= 2 && shared.length * 2 >= Math.min(x!.size, y!.size);
  return { agree, says: `descriptions: ${shared.length ? `they share ${shared.map((w) => `"${w}"`).join(', ')}` : 'they share no word'}: ${agree ? 'they agree' : 'not enough'}` };
}

/** Whether a record that answers to a name is the one that is meant. */
export function sameSubject(asked: Known, found: Known, name: string): Compared {
  const years = compareYears(asked, found);
  const desc = compareDescriptions(asked, found, name);
  return { agree: years.agree && desc.agree, says: `${years.says}; ${desc.says}` };
}
