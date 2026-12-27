// Which files a media record publishes. Pure functions: no file access.
import type { Rec } from '../../ingest/lib/types.ts';
import { keysOf } from './widths.ts';

/**
 * True for a picture that carries a flag which hides it for good (`prophet-depiction`, `modern-dead`): it has no file. This reads the flag alone; whether
 * a picture is shown is the question of the rule (tools/safety/pictures/rule.ts), which also holds back what carries no flag.
 */
export function isHidden(rec: Pick<Rec, 'flags'>): boolean {
  return Boolean(rec.flags?.some((f) => f === 'prophet-depiction' || f === 'modern-dead'));
}

/**
 * True for a record whose flag asks for a review mark that is not there: it shows or is human remains, or islam.museum withholds its pictures
 * (`x.reviewed`, written from the list `seen` of schema/media-review/). This reads the flag and the mark alone; the rule asks more.
 */
export function waitsForReview(rec: Pick<Rec, 'flags' | 'x'>): boolean {
  const mark = (rec.x as { reviewed?: { by?: string; at?: string } } | undefined)?.reviewed;
  return Boolean(rec.flags?.some((f) => f === 'human-remains' || f === 'image-withheld')) && !(mark?.by && mark.at);
}

/** The base of a media record's picture: from its file, or, for a hidden picture, from `x.base`. */
export function baseOf(rec: Pick<Rec, 'file' | 'x'>): string | undefined {
  const x = (rec.x as { base?: unknown } | undefined)?.base;
  return rec.file?.base ?? (typeof x === 'string' ? x : undefined);
}

/** The kinds of media record that open, turn or play, and the one type of file that each may have. */
export const PLAY_TYPES: Readonly<Record<string, string>> = { model: '.glb', film: '.mp4', sound: '.m4a' };

/**
 * The name of a record's original in the probe index. Most pictures are published under the name that the harvest
 * gives them. A plate is published under the number of its library, and `x.original` names the harvested file.
 */
export function originalOf(rec: Pick<Rec, 'file' | 'x'>): string | undefined {
  const x = (rec.x as { original?: unknown } | undefined)?.original;
  return typeof x === 'string' ? x : rec.file?.base;
}

export { underCaution } from '../../safety/pictures/rule.ts';

/** Every file that a media record names: one for each width of its picture, the veil for human remains, and the model, film or sound itself. */
export function keysOfRecord(rec: Pick<Rec, 'file' | 'play' | 'flags'>): string[] {
  const keys = rec.file ? keysOf({ base: rec.file.base, w: rec.file.w ?? [], fmt: rec.file.fmt }, Boolean(rec.flags?.includes('human-remains'))) : [];
  if (rec.play) keys.push(rec.play.key);
  return keys;
}

/**
 * The keys of the files that a media record publishes: all of its files where the rule of the pictures lets them be made (`make` of its verdict,
 * tools/safety/pictures/rule.ts), and none where it does not. A picture that is never shown, or that waits, publishes nothing.
 */
export function publishedKeys(rec: Pick<Rec, 'file' | 'play' | 'flags'>, verdict: { make: boolean }): string[] {
  return verdict.make ? keysOfRecord(rec) : [];
}

/** True when a key of the index belongs to the picture with this base: `met/5-960.avif` belongs to `met/5`. */
export function keyOfBase(key: string, base: string): boolean {
  return key.startsWith(base + '-') && /^(?:\d+|veil)\.[a-z0-9]+$/.test(key.slice(base.length + 1));
}

/** The base of a key: `met/546454-960.avif` gives `met/546454`. The key of a card has no base: it belongs to a record. */
export function baseOfKey(key: string): string {
  return key.replace(/-(?:\d+|veil)\.[a-z0-9]+$/, '');
}
