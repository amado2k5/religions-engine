// The years that a picture states: the rule (rule.ts) and the wide net (nets.ts) read them in one way. Pure functions.
import type { Rec } from '../../ingest/lib/types.ts';

type Dated = Partial<Pick<Rec, 'start' | 'end' | 'facts'>>;
/** From this year on a picture is of the modern period. */
export const MODERN_FROM = 1900;
const DATE_FACT = /^(?:date|date taken|date created|created|taken|year|photographed)$/i;
/** The years that a media record states: its own dates, and a fact that holds a date. */
export function yearsOf(m: Dated): { own?: number; latest?: number } {
  const own = m.end?.y ?? m.start?.y;
  const stated = (m.facts ?? []).filter((f) => DATE_FACT.test(f.k)).flatMap((f) => [...String(f.v).matchAll(/(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)/g)].map((x) => Number(x[1])));
  const all = [...(own === undefined ? [] : [own]), ...stated];
  return { ...(own === undefined ? {} : { own }), ...(all.length ? { latest: Math.max(...all) } : {}) };
}
/** The kinds that say nothing of what the picture is: `image`, which the Commons importer writes for every picture, an empty one, and none. */
export const unknownKind = (kind: string | undefined): boolean => kind === undefined || kind === '' || kind === 'image';
