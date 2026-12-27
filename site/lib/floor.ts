// The floor: which records get a page of their own. Half of the object pages of the first museum were catalogue lines
// with no picture and no text (pitfall E10), so a page exists only when it has something to read or to see. A record
// below the floor stays in the lists, in the search and in the open data.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { floorNumber } from '../../tools/lib/floors.ts';
import { ROOT } from '../../tools/lib/paths.ts';
import { allAsRead, frameOf } from './frames.ts';
import { picturesOf } from './labels.ts';
import { ruleOf } from './rule.ts';
import type { R, Store } from './store.ts';

/** The classes to which the floor applies. A place, a source or a chapter always has its page. */
export const FLOOR_CLASSES = ['person', 'object', 'monument', 'event', 'work', 'group', 'topic', 'route'];

export type Standing = { account: boolean; picture: boolean; connections: number; tie: boolean };

/** The museum has written an account of this record, or copied the text of islam.museum. */
export const hasAccount = (r: Pick<R, 'cls' | 'slug' | 'x'>): boolean =>
  typeof r.x?.summary === 'string' || existsSync(join(ROOT, 'content', 'en', r.cls, `${r.slug}.md`));

/** What a record holds that a visitor can read or see. */
export function standingOf(store: Pick<Store, 'byId'>, r: R, account = hasAccount(r)): Standing {
  const others = new Set<string>();
  const stops = (r.stops ?? []).flatMap((s) => (s.id ? [s.id] : []));
  for (const id of [...(r.rel ?? []).map((e) => e[1]), ...r.inb.map((e) => e[1]), ...stops]) {
    const x = store.byId.get(id);
    if (x && x !== r && !['media', 'source', 'period', 'area'].includes(x.cls)) others.add(x.id);
  }
  return {
    account, connections: others.size,
    // A picture counts when a visitor can see it: shown, or behind its notice (the rule of the pictures).
    picture: picturesOf(store, r).some((id) => Boolean(store.byId.get(id)?.file) && ['shown', 'veiled'].includes(ruleOf(store).of(id).state)),
    // What binds it to the country: the line that says so, or its area or chapter, which only a link to the country gives.
    tie: Boolean(r.tie ?? r.area ?? r.chapter ?? r.away) || Boolean(r.rel?.some((e) => store.byId.get(e[1])?.cls === 'place')),
  };
}

/** True when the record has enough for a page. `least` is the number of connections that count as something to read. */
export const standsAbove = (s: Standing, least: number): boolean => s.tie && (s.account || s.picture || s.connections >= least);

/** Marks every record that gets no page (`low`). A record of any class with the flag `below-floor` gets none either: an ingest tool set it, or its frame waits for two readers (ingest/frames.json). */
export function applyFloor(store: Store): void {
  let least: number | undefined;
  // The count of the addresses that only wait takes every page as read.
  for (const r of store.byId.values()) if (r.flags?.includes('below-floor') && !(allAsRead() && frameOf(r.id))) r.low = true;
  for (const cls of FLOOR_CLASSES) {
    for (const r of store.byClass.get(cls) ?? []) {
      least ??= floorNumber('connections', 'how many connections to other records give a record without an account and without a picture a page');
      if (!standsAbove(standingOf(store, r), least)) r.low = true;
    }
  }
}

/** True for a record that has a page of its own. */
export const hasPage = (store: Pick<Store, 'schema'>, r: Pick<R, 'cls' | 'low'>): boolean => store.schema.classes[r.cls]?.page === true && !r.low;
