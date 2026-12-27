// The rulers of the country under their chapters, for a page of the rulers and for tools/dev/rulers.ts: both read the
// same list, so a number in a document is the number of the page. The offices and the houses come from schema/rulers.json.
import { chapterForYear } from '../../tools/ingest/lib/chronology.ts';
import { reignsOf, rulersByChapter, ruleYears, type Reign, type RulerRules } from './calendar.ts';
import { editionYear } from './edition.ts';
import type { Store } from './store.ts';
import { inOrder, namedBefore, rulerRules, type Place } from './succession.ts';

export type Rulers = { got: ReturnType<typeof rulersByChapter>; reigns: Reign[]; rules: RulerRules };

export function rulersOf(store: Store): Rulers {
  const rules = rulerRules(store.chapters);
  for (const o of rules.offices) {
    const r = store.byId.get(o.id);
    // A museum that is not full may lack a record, so a missing one is no error; another label is one.
    if (r && r.label !== o.label) throw new Error(`schema/rulers.json expects the label "${o.label}" for ${o.id}; the record has "${r.label}"`);
  }
  const isHouse = (id: string) => store.byId.get(id)?.cls === 'state' && rules.houses.includes(id);
  const reigns = (store.byClass.get('person') ?? []).flatMap((r) => reignsOf(r, rules, isHouse));
  const person = (x: Reign) => store.byId.get(x.person)!;
  // A ruler with no years stands under the chapter of the person, or under the chapter of the ruling house.
  const placeOf = (x: Reign) => person(x).chapter ?? (x.house ? store.byId.get(x.house)?.chapter : undefined);
  const houseOrder = (id?: string) => { const s = id ? store.byId.get(id) : undefined; return s ? s.ty ?? 99999 : 100000; };
  const byHouse = reigns.slice().sort((p, q) => houseOrder(p.house) - houseOrder(q.house) || (person(p).ty ?? 99999) - (person(q).ty ?? 99999) || (person(p).sort < person(q).sort ? -1 : 1));
  const got = rulersByChapter(byHouse, store.chapters, (y) => chapterForYear(y)?.id, placeOf, editionYear());
  // The page and the steps "Earlier" and "Later" of the rulers keep one order (succession.ts).
  const said = namedBefore(store.byClass.get('person') ?? [], rules);
  const at = (r: (typeof got.chapters)[number]['rows'][number]): Place => {
    if (!r.reign) return { person: '', a: r.gap[0], b: r.gap[1], dynasty: 999 };
    const y = ruleYears(r.reign)!;
    return { person: r.reign.person, a: y[0], b: y[1], dynasty: r.reign.dynasty };
  };
  for (const c of got.chapters) c.rows = inOrder(c.rows, at, said);
  return { got, reigns, rules };
}
