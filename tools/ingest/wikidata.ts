// The importer of Wikidata: the items that the museum chose, and no others (contracts/wikidata.md, section 0). `ingest/selected/wikidata-ids.json` of the
// museum names each item with its class and with the row of the must-have list, or the record, that asks for it; tools/ingest/wikidata-choose.ts proposes
// such a list. The settings stand in `ingest/wikidata.json`.
//
// The part files of the harvest are read through the gate, each one whole and checked against its line, because the names of what an item speaks of stand
// in other parts than the item. What an item becomes is decided in lib/wikidata-build.ts; the private lists, the hard block, the name guard, the flags, the
// twins and the ledger are the gate's. The report ingest/reports/wikidata.md says what was left out and why, in numbers and without a name.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { ROOT } from '../lib/paths.ts';
import { museumSchema, schema } from '../lib/schema.ts';
import { COMPACT_V, partLines } from './lib/compact.ts';
import { fixesFile, leftOutReader } from './lib/fixes.ts';
import { Gate } from './lib/gate.ts';
import { HEAD_PROPS, keepRules, typesFile } from './lib/leftout.ts';
import { nameLanguages } from './lib/names-in.ts';
import { loadMarks, NO_DEPICTION, wdMarks } from './lib/no-depiction.ts';
import { valueReader, valuesFile } from './lib/values.ts';
import { ids, type WdEntity, type WdLabel } from './lib/wd.ts';
import { buildRecord, CHOSEN_CLASSES, datesOf, judge, listFaults, namesOf, rulesOf, settingsFaults, slugsOf, type ChosenList, type Named, type WikidataSettings } from './lib/wikidata-build.ts';
import type { Rec } from './lib/types.ts';
import type { Importer } from './run.ts';
import { compactItem, type RawItem } from './wikidata-compact.ts';

export const LIST = 'ingest/selected/wikidata-ids.json';
export const SETTINGS = 'ingest/wikidata.json';
const V = 1, BY = 'ingest/wikidata';

function parse<T>(text: string, file: string, faults: (v: T) => string[]): T {
  if (!text) throw new Error(`the museum has no ${file}`);
  let v: T;
  try { v = JSON.parse(text) as T; } catch (e) { throw new Error(`${file}: ${(e as Error).message}`); }
  const wrong = faults(v);
  if (wrong.length) throw new Error(`${file}:\n  ${wrong.join('\n  ')}`);
  return v;
}
export const readSettings = (text: string): WikidataSettings => parse<WikidataSettings>(text, SETTINGS, settingsFaults);
export const readList = (text: string): ChosenList => parse<ChosenList>(text, LIST, (l) => [...listFaults(l, CHOSEN_CLASSES), ...rowFaults(l)]);
/** The rows of the must-have list that a list names and that do not exist. */
function rowFaults(l: ChosenList): string[] {
  const rows = new Set((museumSchema<{ wanted?: { id: string }[] }>('gaps', { wanted: [] }).wanted ?? []).map((w) => w.id));
  const classes = Object.keys(schema('classes').classes as object);
  return [...new Set((l.items ?? []).map((c) => c.for))].filter((x) => typeof x === 'string' && !rows.has(x) && !classes.includes(x.slice(0, x.indexOf('/')))).map((x) => `"${x}" is no row of the must-have list (schema/gaps.json) and no record`);
}
/** The rows of the settings whose name is not the name of the harvest: a wrong number looks exactly like a right one. */
export function nameFaults(s: WikidataSettings, label: (q: string) => string | undefined): { wrong: string[]; unread: number } {
  const wrong: string[] = [];
  let unread = 0;
  for (const key of ['communities', 'orders', 'general', 'saint', 'about_dates', 'occupations', 'offices', 'records'] as const) for (const [q, name] of s[key] as Named[]) {
    const have = label(q);
    if (have === undefined) unread++;
    else if (have !== name) wrong.push(`"${key}": ${q} is "${have}" in the harvest, and the settings call it "${name}"`);
  }
  return { wrong, unread };
}

export const importer: Importer = {
  v: V,
  inputs({ run, fileText }) {
    const list = fileText(LIST), settings = fileText(SETTINGS);
    readSettings(settings); readList(list);
    return [settings, list, fileText('ingest/places.json'), String(COMPACT_V), ...[...partLines(run.harvest)].map(([path, line]) => JSON.stringify({ ...line, timestamp_utc: undefined, finished: run.harvest.find(path)!.state === 'finished' }))];
  },
  run(run, step) {
    const settings = readSettings(readFileSync(join(ROOT, SETTINGS), 'utf8')), list = readList(readFileSync(join(ROOT, LIST), 'utf8'));
    const languages = nameLanguages();
    const gate = new Gate(run, { by: BY, v: V, step: step.name, shard: 'wikidata', whole: true });
    const paths = [...partLines(run.harvest).keys()];
    gate.want(paths);

    // One pass over the harvest: the names of all items, and the whole of the chosen ones. Of an item in two parts the newer one counts.
    const chosen = new Map(list.items.map((c) => [c.q, c]));
    const labels = new Map<string, WdLabel & { f: string }>(), items = new Map<string, WdEntity>(), heads = new Map<string, WdEntity>(), when = new Map<string, string>();
    for (const path of paths) {
      if (!gate.usable(path)) continue;
      const bytes = gate.look(path);
      // Without one part a name or an item would be missing, and its record would go as if the harvest had taken it back.
      if (!bytes) throw new Error(`${path} was imported and cannot be read today: is the disk there, and is the file whole? Nothing was changed.`);
      for (const row of gunzipSync(bytes).toString('utf8').split('\n')) {
        if (!row.trim()) continue;
        const raw = JSON.parse(row) as RawItem, modified = raw.modified ?? '';
        if (!raw.id || (when.get(raw.id) ?? '') > modified) continue;
        when.set(raw.id, modified);
        const e = compactItem(raw, path, languages);
        labels.set(e.q, { q: e.q, f: path, ...(e.en ? { en: e.en } : {}), ...(e.ar ? { ar: e.ar } : {}), ...(e.den ? { den: e.den } : {}), P31: ids(e, 'P31') });
        if (chosen.has(e.q)) items.set(e.q, e);
        heads.delete(e.q);
        if (Object.keys(HEAD_PROPS).some((p) => e.c[p])) heads.set(e.q, e);
      }
    }
    const { wrong, unread } = nameFaults(settings, (q) => labels.get(q)?.en);
    if (wrong.length) throw new Error(`${SETTINGS}: nothing was written.\n  ${wrong.join('\n  ')}`);
    const renamed = [...items.values()].filter((e) => (e.en ?? '') !== chosen.get(e.q)!.label);
    // The number alone: the name that the harvest has today has passed no guard yet.
    if (renamed.length) throw new Error(`${LIST}: ${renamed.length} item(s) have another name in the harvest than in the list. Read them, and choose again:\n  ${renamed.slice(0, 20).map((e) => e.q).join(', ')}\nNothing was written.`);

    const keep = keepRules(labels, heads.values());
    // A row of the must-have list or a record asks for each of these, so a short item is no reason to leave one out.
    for (const q of chosen.keys()) keep.asked.add(q);
    const rules = rulesOf(settings, keep, typesFile().map);
    const marks = loadMarks(), wrongs = leftOutReader(fixesFile().leftOut.filter((r) => items.has(r[0]!))), values = valueReader(valuesFile());
    const counts = new Map<string, number>(), looks: string[] = [], out = new Map<string, number>();
    const count = (what: string, n = 1): void => { counts.set(what, (counts.get(what) ?? 0) + n); };
    const leave = (why: string): void => { out.set(why, (out.get(why) ?? 0) + 1); };

    // First every id, then the records: a relation can lead to an item that comes later in the list.
    const ready: { e: WdEntity; id: string; kind: string; label: string; names: NonNullable<Rec['names']> }[] = [];
    // A record that a later step makes can be named here too: the relation waits for it (lib/shards.ts).
    const recordOf = new Map(settings.records.map((r) => [r[0], r[2]]));
    for (const c of list.items) {
      const e = items.get(c.q);
      if (!e) { leave('not in the harvest'); continue; }
      const never = wdMarks(e, marks, []);
      if (never.length) e.never = never;
      wrongs.apply(e);
      const j = judge(e, rules, c.named);
      if (!j.keep) { leave(j.why); continue; }
      if (j.cls !== c.class) { leave('the harvest gives it another class than the list'); continue; }
      const has = recordOf.get(e.q) ?? gate.registry.lookup([`wikidata:${e.q}`]);
      if (has) { recordOf.set(e.q, has); leave('the museum has a record of it from another step'); continue; }
      const { start, end } = datesOf(e, j.cls, rules);
      const named = namesOf(e, j.cls, (end ?? (j.cls === 'event' ? start : undefined))?.y, { rules, count });
      if (!named) { leave('no name that the museum may print'); continue; }
      const slugs = slugsOf(named.label, start, end);
      if (!slugs[0]) { leave('a name that makes no address'); continue; }
      const id = gate.registry.mint(j.cls, slugs, [`wikidata:${e.q}`]);
      recordOf.set(e.q, id);
      ready.push({ e, id, kind: j.kind, ...named });
    }
    wrongs.done();
    const predicates = schema('predicates').predicates as object;
    let secret = 0;
    for (const r of ready) {
      const built = buildRecord(r.e, r, {
        rules, by: BY, v: V, dayOf: (f) => gate.dayOf(f), predicate: (p) => Object.hasOwn(predicates, p),
        label: (q) => { const l = labels.get(q); return l?.en ? { t: l.en, f: l.f } : undefined; },
        record: (q) => recordOf.get(q) ?? gate.registry.lookup([`wikidata:${q}`]),
        value: (kind, word, id) => values.read(kind, word, id), count, look: (what, id) => { looks.push(`\`${id}\`: ${what}`); },
      });
      if (r.e.never) built.rec.flags = [NO_DEPICTION];
      if (!gate.add(built.rec, { lines: [[built.f]], reads: built.reads, raw: built.raw, words: built.words })) secret++;
    }
    values.done();
    if (secret) leave('held back by a private list');
    if (secret > 1) out.set('held back by a private list', secret);
    const result = gate.finish();
    const rows = (of: ReadonlyMap<string, number>): string[] => [...of].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, n]) => `${n}: ${k}`);
    run.report('wikidata.md', 'What the import of Wikidata left out', 'Written by the step of Wikidata. Numbers alone: an item that is left out is not named.', new Map([
      ['Items of the list without a record', [`${list.items.length} items in the list, ${result.records} records`, ...rows(out)]],
      ['Statements that are not printed', [...rows(counts), ...(unread ? [`${unread}: rows of the settings whose name the harvest does not have, so that nobody compared it`] : [])]],
      ['For a reader', looks.sort()],
    ]));
    return [result];
  },
};
