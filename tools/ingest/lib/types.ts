// The shape of a record. See docs/engineering/02-architecture.md, section 5.
import { schema } from '../../lib/schema.ts';

/** `ka` is a date of deep time, known in thousands of years before today: the year stands for it, the page prints "about 300,000 years ago". */
export type Precision = 'day' | 'month' | 'year' | 'circa' | 'decade' | 'century' | 'millennium' | 'ka';

/** A date. `y` is the year: negative is BCE as historians count it (-30 is 30 BCE). There is no year 0. `s` is an index into the record's `src`, where the date has another source than the record. */
export type DateV = { y: number; m?: number; d?: number; p?: Precision; cal?: string; note?: string; s?: number };

/**
 * A date in the calendar and in the words of its source ("3 Tishri 5787"). It is never converted here and never on the line of time: a year of the common era
 * stands in `start` or `end`, and only where a source or a table gives it.
 */
export type Dated = { k: 'start' | 'end' | 'on'; cal: string; t: string; s?: number };

/** A sentence and the one who says it: `by` is the id of a record. `s` is its source. */
export type Said = { k: 'told' | 'taught' | 'found' | 'view' | 'record' | 'witness'; by?: string; t: string; s: number };

/**
 * One form of a name. `lang` is a BCP 47 tag (ar, he, syc, fr, la, grc, akk);
 * `s` is an index into the record's `src`. `tr` is the form in Latin letters where a source gives one, and `by` says
 * who used the name ("the maps of a survey"). An older name of a place (`type: "old"`) names the older
 * books that have it (`w`); `inf` marks one that the author of the source inferred.
 */
export type Name = { t: string; lang: string; type?: string; tr?: string; by?: string; w?: string[]; inf?: boolean; s?: number };

/** An edge: predicate, target id, qualifiers. */
export type Rel = [string, string, Record<string, unknown>?];

/** One stop of a route: a record (`id`) or a named point (`t`, with `geo` as [latitude, longitude]); `s` is an index into the record's `src`. */
export type Stop = { id?: string; t?: string; geo?: [number, number]; s?: number };

/** A literal fact that is not an edge. */
export type Fact = { k: string; v: string | number; u?: string; at?: string; s?: number };

/** A source of the record. `id` is a `source/…` record; `loc` says where in it (page, identifier). */
export type Src = { id: string; loc?: string; url?: string; at?: string; note?: string };

/**
 * A file that is not a picture: a model to turn (.glb), a film (.mp4) or a sound (.m4a). `key` is its address
 * below `/media/` and `n` its size in bytes. A film also has its size in pixels, a film and a sound their length in
 * seconds, and a film or sound with speech the languages of its captions.
 */
export type Play = { key: string; n: number; w?: number; h?: number; dur?: number; captions?: string[] };

export type Rec = {
  id: string;
  kind: string;
  label: string;
  names?: Name[];
  desc?: string;
  /** For a person or a thing from elsewhere: the one line that says what ties it to the country. */
  tie?: string;
  start?: DateV;
  end?: DateV;
  /** Dates as the sources write them, in their own calendars. */
  dated?: Dated[];
  /** Sentences that belong to someone: what a tradition tells or teaches, one side's view, a finding, a record, a witness (tools/check/faith.ts). */
  said?: Said[];
  geo?: [number, number];
  geop?: 'exact' | 'approx' | 'centroid';
  rel?: Rel[];
  facts?: Fact[];
  /** A route only: its stops in order, each a record or a named point, with the index of the source that names it. */
  stops?: Stop[];
  ext?: Record<string, string>;
  img?: string[];
  /** Media records only: the stored file. */
  file?: { base: string; w: number[]; ow?: number; oh?: number; fmt: string };
  /** Media records of the kinds model, film and sound: the file that opens, turns or plays. `file` is then its still. */
  play?: Play;
  /** Media records only: licence class, credit line, page of the original. */
  lic?: string;
  credit?: string;
  page?: string;
  src: Src[];
  prov: { by: string; v: number; model?: string };
  own?: string;
  imp?: 1 | 2 | 3;
  flags?: string[];
  aliases?: string[];
  /** Free extra fields that a class needs (for example the key of a province). */
  x?: Record<string, unknown>;
};

/**
 * The classes of the museum: those of the engine's schema/classes.json and the ones that the museum adds in its own. There is no list of them in the code, so a class
 * is added in one place.
 */
export const CLASSES: readonly string[] = Object.keys(schema('classes').classes as object);

export function classOf(id: string): string {
  const c = id.slice(0, id.indexOf('/'));
  if (!CLASSES.includes(c)) throw new Error(`Unknown class in id "${id}"`);
  return c;
}

/**
 * True for a record that was copied from islam.museum with its words. A museum can also write a short record itself of a subject whose home is islam.museum
 * (contracts/selected.md, the key `own`): its words are the museum's own, so every rule on the museum's voice holds for them.
 */
export const copiedFromIm = (rec: { own?: string; prov?: { by?: string } }): boolean => rec.own === 'im' && !rec.prov?.by?.startsWith('ingest/selected-');
