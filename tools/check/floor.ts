// check:floor. A record has a page only when it holds something to read or to see and a stated tie to the country
// (site/lib/floor.ts, pitfall E10). The builder applies the rule; this check counts again from the files, with code of its
// own, so that a fault of the builder does not pass its own test.
//
// check:ledes. No page opens with the raw description of Wikidata ("Mamluk sultana d.1257", pitfall D7): the line under a
// title is written or edited by the museum, or it is not there.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { FLOOR_CLASSES } from '../../site/lib/floor.ts';
import { load } from '../../site/lib/store.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { floorNumber } from '../lib/floors.ts';
import { records, ROOT, type Check, type Problem } from './lib.ts';

export type Holds = { account: boolean; picture: boolean; connections: number };
/** Why a record is below the floor, or nothing. */
export function belowFloor(h: Holds, least: number): string | undefined {
  if (h.account || h.picture || h.connections >= least) return undefined;
  return `it has no account, no open picture and ${h.connections} connection${h.connections === 1 ? '' : 's'}; the floor of the museum is ${least}`;
}

export const floorCheck: Check = {
  name: 'floor',
  about: 'a record has a page only with an account, an open picture or enough connections, and a stated tie to the country',
  run() {
    const problems: Problem[] = [];
    const least = floorNumber('connections', 'how many connections to other records give a record without an account and without a picture a page');
    const store = load();
    const all: { file: string; line: number; rec: Rec }[] = [...records()];
    const open = new Set(all.filter(({ rec }) => rec.id.startsWith('media/') && rec.file && !rec.flags?.includes('prophet-depiction')).map(({ rec }) => rec.id));
    const ties = new Map<string, Set<string>>();
    const tie = (a: string, b: string) => {
      if (a === b || /^(?:media|source|period|area)\//.test(b)) return;
      if (!ties.has(a)) ties.set(a, new Set());
      ties.get(a)!.add(b);
    };
    for (const { rec } of all) {
      for (const e of rec.rel ?? []) { tie(rec.id, e[1]); tie(e[1], rec.id); }
      for (const s of rec.stops ?? []) if ('id' in s && s.id) { tie(rec.id, s.id); tie(s.id, rec.id); }
    }
    let low = 0;
    for (const { file, line, rec } of all) {
      const cls = rec.id.slice(0, rec.id.indexOf('/'));
      if (!FLOOR_CLASSES.includes(cls)) continue;
      const r = store.byId.get(rec.id);
      if (!r) continue;
      if (r.low) { low++; continue; }
      const why = belowFloor({
        account: typeof rec.x?.summary === 'string' || existsSync(join(ROOT, 'content', 'en', `${rec.id}.md`)),
        picture: (r.img ?? []).some((id) => open.has(id)), connections: ties.get(rec.id)?.size ?? 0,
      }, least);
      if (why) problems.push({ file, line, message: `${rec.id} has a page, and ${why}` });
      // A record that another museum owns is here for one reason, and the page must say it.
      if (rec.own !== undefined && !rec.tie?.trim()) problems.push({ file, line, message: `${rec.id} belongs to "${rec.own}" and does not state its tie to this country ("tie")` });
    }
    floorCheck.note = `${low} records are below the floor and stand in the lists only`;
    return problems;
  },
};

const RAW: [RegExp, string][] = [
  [/^\p{Ll}/u, 'begins with a small letter, as a description of Wikidata does'],
  [/\b(?:Wikimedia|Wikidata|Wikipedia)\b/i, 'speaks of Wikimedia'],
  [/(?<![\p{L}.])[bd]\.\s?\d{3,4}\b/iu, 'has the short form "d.1257" of a description of Wikidata'],
  [/\(\s*(?:c\.|ca\.?|b\.|d\.|born|died|fl\.)?\s*\d{1,4}\??\s*[-–—]\s*(?:c\.|ca\.?|d\.|died)?\s*(?:\d{1,4}\??)?\s*(?:BCE?|CE|AD)?\s*\)\s*$/i, 'ends with the years in parentheses, which the page prints already'],
  [/^(?:human settlement|Wikimedia disambiguation page|family name|given name|male given name|female given name|species of|scientific article)\b/i, 'is a label for a class of Wikidata and says nothing of the subject'],
];
/** What makes a line a raw description, or nothing. */
export function rawLede(desc: string): string | undefined {
  const line = desc.trim();
  return RAW.find(([re]) => re.test(line))?.[1];
}

export const ledesCheck: Check = {
  name: 'ledes',
  about: 'no page opens with a raw description of Wikidata',
  run() {
    const problems: Problem[] = [];
    // A media record has no page: its description is an alternative text. A source is described by its own words.
    for (const { file, line, rec } of records()) {
      if (/^(?:media|source)\//.test(rec.id) || !rec.desc) continue;
      const why = rawLede(rec.desc);
      if (why) problems.push({ file, line, message: `${rec.id}: the line "${rec.desc.slice(0, 80)}" ${why}: write it for the museum, or leave it out` });
    }
    return problems;
  },
};
