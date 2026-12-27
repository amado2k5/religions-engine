// Proposes the list of items that the importer of Wikidata makes records of (contracts/wikidata.md, section 0): how many of each class, and what each row of the
// must-have list is asked with, stands in `ingest/wikidata-rows.json` of the museum; how the rows take turns in lib/wikidata-pick.ts.
//
//   node .engine/tools/ingest/wikidata-compact.ts          first: the compact file of the harvest
//   node .engine/tools/ingest/wikidata-choose.ts [--write]
//
// It asks the questions of the importer (lib/wikidata-build.ts) before it proposes an item, and the hard block and the private lists too, so that nothing that
// the gate would hold back is written into the repository, not even as a number. It says how many such items there were, and no more.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ROOT } from '../lib/paths.ts';
import { museumSchema } from '../lib/schema.ts';
import { privateHit, readPrivateLists } from '../safety/private/lists.ts';
import { keepRules, typesFile } from './lib/leftout.ts';
import { blockReader } from './lib/names-in.ts';
import { ids, wdEntities, wdLabels, type WdEntity } from './lib/wd.ts';
import { datesOf, judge, namesOf, rulesOf, type ChosenList } from './lib/wikidata-build.ts';
import { candidateOf, closeTo, countsOf, honouredBy, namedBy, pick, rowsFaults, type Candidate, type RowsFile, type Taken } from './lib/wikidata-pick.ts';
import { LIST, nameFaults, readSettings, SETTINGS } from './wikidata.ts';

export const ROWS = 'ingest/wikidata-rows.json';
const text = (file: string): string => { if (!existsSync(join(ROOT, file))) throw new Error(`the museum has no ${file}`); return readFileSync(join(ROOT, file), 'utf8'); };

export function choose(): { list: ChosenList; out: Map<string, number>; empty: string[] } {
  const settings = readSettings(text(SETTINGS)), rows = JSON.parse(text(ROWS)) as RowsFile;
  const faults = rowsFaults(rows, new Set((museumSchema<{ wanted?: { id: string }[] }>('gaps', { wanted: [] }).wanted ?? []).map((w) => w.id)));
  if (faults.length) throw new Error(`${ROWS}:\n  ${faults.join('\n  ')}`);
  const lists = readPrivateLists();
  const labels = wdLabels(), entities = [...wdEntities()];
  if (!entities.length) throw new Error('the compact file of Wikidata is not there: run tools/ingest/wikidata-compact.ts first');
  const { wrong } = nameFaults(settings, (q) => labels.get(q)?.en);
  // The rows are asked by their numbers, so a wrong number there would ask for another church without a word.
  for (const r of rows.rows) for (const named of [r.take, r.churches, r.orders === 'any' ? [] : r.orders, r.types, r.offices, r.occupations]) for (const [q, name] of named ?? []) {
    const have = labels.get(q)?.en;
    if (have !== undefined && have !== name) wrong.push(`${r.row}: ${q} is "${have}" in the harvest, and the row calls it "${name}"`);
  }
  if (wrong.length) throw new Error(`names that differ from the harvest:\n  ${wrong.join('\n  ')}`);

  const keep = keepRules(labels, entities), rules = rulesOf(settings, keep, typesFile().map);
  // Every item is asked as one that a row asks for: a short item is no reason to leave it out, and neither is one without an English article.
  for (const e of entities) keep.asked.add(e.q);
  const score = namedBy(entities), honoured = honouredBy(entities);
  const work = new Set(rows.work.map((r) => r[0])), offices = new Set(settings.offices.map((r) => r[0])), named = new Set(rows.rows.flatMap((r) => (r.take ?? []).map((x) => x[0])));
  const held = new Set(settings.records.map((r) => r[0])), left = new Map(rows.leave.map((r) => [r[0], r[1]]));
  // What others name as their religion is a church of many congregations, and what others name as their type is a type: neither is one building.
  const notOne = new Set(entities.flatMap((e) => [...ids(e, 'P140'), ...ids(e, 'P31')]));
  const out = new Map<string, number>(), all = new Map<string, Candidate>();
  const leave = (why: string): void => { out.set(why, (out.get(why) ?? 0) + 1); };
  const asked = (e: WdEntity): void => {
    if (held.has(e.q)) return leave('the museum has a record of it from another step');
    if (left.has(e.q)) return leave('read, and not what its type says ("leave")');
    const j = judge(e, rules);
    if (!j.keep) return leave(j.why);
    if (rows.targets[j.cls] === undefined) return leave('a class that the rows do not ask for');
    if (j.cls !== 'person' && !named.has(e.q) && notOne.has(e.q)) return leave('a church of many congregations, or a type');
    const close = j.cls !== 'person' || closeTo(e, work, offices);
    if (!close && !named.has(e.q) && !honoured.has(e.q)) return leave('a person whose work or honour is not of this religion');
    const dates = datesOf(e, j.cls, rules);
    if (dates.wrong) return leave(`dates that cannot be (${dates.wrong})`);
    if (j.cls === 'event' && !dates.start) return leave('an event without a date');
    if ([e.en, e.ar, e.den, e.dar, ...(e.aen ?? []), ...(e.aar ?? [])].some((t) => t && blockReader(t).length)) return leave('the content-safety block');
    const names = namesOf(e, j.cls, (dates.end ?? dates.start)?.y, { rules, count: () => {} });
    if (!names) return leave('no name that the museum may print');
    if (privateHit({ id: `${j.cls}/x`, label: names.label, names: names.names, ext: { wikidata: e.q } }, lists)) return leave('a private list');
    all.set(e.q, candidateOf(e, j.cls, score.get(e.q) ?? 0, dates, rows.woman, rows.man, close));
  };
  for (const e of entities) asked(e);
  const items: Taken[] = Object.entries(rows.targets).flatMap(([cls, n]) => pick([...all.values()], rows.rows, cls, n));
  const served = new Set(items.map((i) => i.for));
  return {
    list: { v: 1, about: 'The items of Wikidata that become records. "for" is the row of the must-have list (schema/gaps.json) that asked for the item: it says why the item is here, and nothing of what a person believed.', by: 'tools/ingest/wikidata-choose.ts of the engine, with ingest/wikidata-rows.json', counts: countsOf(items, all, rows), items },
    out, empty: [...new Set(rows.rows.map((r) => r.row))].filter((r) => !served.has(r)),
  };
}

if (import.meta.main) {
  const { list, out, empty } = choose();
  console.log(JSON.stringify(list.counts, null, 1));
  console.log(`left out before the choice:\n${[...out].sort((a, b) => b[1] - a[1]).map(([k, n]) => `  ${n}: ${k}`).join('\n')}`);
  if (empty.length) console.log(`rows that found nothing in the harvest:\n${empty.map((r) => `  ${r}`).join('\n')}`);
  if (process.argv.includes('--write')) {
    mkdirSync(dirname(join(ROOT, LIST)), { recursive: true });
    const { items, ...head } = list;
    // One item on a line, so that a change of the list can be read.
    writeFileSync(join(ROOT, LIST), `${JSON.stringify(head, null, 1).slice(0, -2)},\n "items": [\n${items.map((i) => `  ${JSON.stringify(i)}`).join(',\n')}\n ]\n}\n`);
    console.log(`${items.length} items written to ${LIST}`);
  }
}
