// Which records are never shown in a picture. The rule follows the flag and the marks, not the class: a person, an object, an event or a topic that
// carries a never-shown flag closes every picture of it, and a person is closed by what the sources say even where the flag was lost. Pure functions.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { holyWords } from '../../check/depiction-words.ts';
import { listedByHand, personMark, type Marks } from '../../ingest/lib/no-depiction.ts';
import type { Rec } from '../../ingest/lib/types.ts';
import { ENGINE } from '../../lib/config.mjs';
import { listedAs, type NameIndex } from '../never-shown/names.ts';
import { authorName, lineFaults, sameReader, type ReviewLine } from '../never-shown/review-line.ts';
import { respelledAs } from '../never-shown/spellings.ts';

/** The flags that mean "never shown". On a record that is no picture they close every picture of it. */
export const NEVER_FLAGS: readonly string[] = ['no-depiction', 'prophet-depiction', 'modern-dead'];
/** The protective flags: the lock holds them (flags-lock.ts), and none leaves a record without two readers. */
export const PROTECTIVE_FLAGS: readonly string[] = ['prophet-depiction', 'no-depiction', 'human-remains', 'contested', 'modern-dead', 'image-withheld'];

export type Subject = Pick<Rec, 'id' | 'label'> & Partial<Pick<Rec, 'kind' | 'desc' | 'names' | 'facts' | 'flags' | 'ext' | 'rel' | 'start' | 'end' | 'x'>>;
export type Lists = { marks: Pick<Marks, 'wikidata' | 'records' | 'entities'> & Partial<Pick<Marks, 'im'>>; names: NameIndex };
/** Why a record is closed, and the flag that it should carry and does not. */
/** `quiet`: the record is never shown itself (a person, or any record with `no-depiction`): its page names no picture and prints no notice. Without it the record is an object that bears such a picture: its page says why no picture is there. */
export type Closed = { says: string; owes?: string; quiet?: true };

/** The ids by which islam.museum names the groups of the Companions and of the household, where the museum's list has none. */
const GROUPS = ['group/sahaba', 'group/muhajirun', 'group/ansar', 'group/ahl-al-bayt', 'group/mothers-of-the-believers'];
const closedGroups = (marks: Lists['marks']): readonly string[] => [...new Set([...GROUPS, ...(marks.im?.member_of ?? [])])];

/**
 * Why a person is on a list of the engine, by an identifier or by a whole name: the frozen list of names (schema/never-shown-names.json) and the hand
 * lists of schema/no-depiction.json. Nobody of these lists is cleared by a museum. Pure.
 */
export function onEngineList(r: Subject, { marks, names }: Lists): string | undefined {
  const listed = listedAs(r, names) ?? respelledAs(r, names);
  if (listed) return listed;
  return listedByHand(r as Rec, marks);
}

/**
 * The persons whom a line under "cleared" of schema/no-depiction.json frees before the hash is compared (at the gate, where the record is being
 * written): the line has the right shape, the person is on no list of the engine, and neither reader wrote the record. The check `depiction` and the
 * build ask more: the record must exist and the line must hold its hash (read.ts). Pure.
 */
export function clearedBefore(lines: readonly (Partial<ReviewLine> & { id: string })[] | undefined, get: (id: string) => (Subject & { prov?: { by?: string } }) | undefined, lists: Lists): Set<string> {
  const out = new Set<string>();
  for (const l of lines ?? []) {
    const rec = get(l.id);
    if (!l.id.startsWith('person/') || lineFaults(l, true).length || (rec && onEngineList(rec, lists))) continue;
    const by = rec?.prov?.by;
    if (by && [l.reader as string, (l.second as { reader: string }).reader].some((who) => sameReader(who, authorName(by)))) continue;
    out.add(l.id);
  }
  return out;
}

/** Why a group is the group of the Companions or of the household: by its id, by its id at islam.museum, or by its own name. */
function companionGroup(g: Subject | undefined, id: string, marks: Lists['marks']): string | undefined {
  const ids = closedGroups(marks);
  if (ids.includes(id)) return id;
  const im = g?.ext?.im;
  if (im && ids.includes(im)) return `${id} (${im} at islam.museum)`;
  for (const name of g ? [g.label, ...(g.names ?? []).map((n) => n.t)] : []) if (name && holyWords(name, 'text')) return `${id} ("${name}")`;
  return undefined;
}

/**
 * Why a person is never shown by marks that are not the flag: a list of the engine, a statement of the source (an occupation, an office), the words of
 * the label and the line, or membership in the group of the Companions. `byId` finds the group. Pure.
 */
export function personClosed(r: Subject, lists: Lists, byId: (id: string) => Subject | undefined = () => undefined): string | undefined {
  const listed = onEngineList(r, lists);
  if (listed) return listed;
  const mark = personMark(r as Rec, lists.marks);
  if (mark) return mark;
  for (const e of r.rel ?? []) {
    if (e[0] !== 'member_of') continue;
    const group = companionGroup(byId(e[1]), e[1], lists.marks);
    if (group) return `it is a member of ${group}, the Companions or the household of the Prophet`;
  }
  return undefined;
}

/**
 * Every record that is never shown, by id, with the reason: by its flag, a person also by the lists and by membership, and the groups of the Companions
 * and of the household themselves (by their ids also where the museum holds no such record). A media record is not here: the rule judges each picture by
 * itself. `clearedPeople` holds the persons whom a sound line under "cleared" of schema/no-depiction.json clears; it frees nobody of a list of the
 * engine. Pure.
 */
export function closedRecords(recs: readonly Subject[], lists: Lists, clearedPeople: ReadonlySet<string> = new Set()): Map<string, Closed> {
  const byId = new Map(recs.map((r) => [r.id, r]));
  const group: Closed = { says: 'the Companions or the household of the Prophet, who are never shown', quiet: true };
  const out = new Map<string, Closed>(closedGroups(lists.marks).map((id) => [id, group]));
  for (const r of recs) {
    if (r.id.startsWith('media/')) continue;
    const flag = NEVER_FLAGS.find((f) => r.flags?.includes(f));
    if (flag) { out.set(r.id, flag !== 'no-depiction' ? { says: `which carries the flag ${flag}` } : { says: r.id.startsWith('person/') ? 'who is never shown' : 'which is never shown (the flag no-depiction)', quiet: true }); continue; }
    if (r.id.startsWith('group/') && companionGroup(r, r.id, lists.marks)) out.set(r.id, group);
    if (!r.id.startsWith('person/')) continue;
    const listed = onEngineList(r, lists);
    const why = listed ?? (clearedPeople.has(r.id) ? undefined : personClosed(r, lists, (id) => byId.get(id)));
    if (why) out.set(r.id, { says: 'who is never shown', owes: `no-depiction: ${why}`, quiet: true });
  }
  return out;
}

/**
 * The kinds of an object or a work that is a picture itself: what is painted, drawn, printed, woven, laid or carved with figures. Where such a thing shows
 * an event in which a person took part who is never shown, it shows that person, until two readers say that it does not.
 */
export const PICTURE_KINDS: readonly string[] = ['painting', 'drawing', 'sketch', 'watercolour', 'print', 'engraving', 'etching', 'woodcut', 'lithograph', 'miniature', 'leaf', 'folio', 'album', 'album-leaf', 'icon', 'fresco', 'wall-painting', 'mosaic', 'relief', 'statue', 'figurine', 'sculpture',
  'stela', 'textile', 'carpet', 'tapestry', 'tile', 'banknote', 'stamp', 'medal', 'mask', 'photograph', 'plate', 'poster', 'postcard', 'film', 'television-series', 'illustration', 'cartoon', 'devotional-print', 'wayang', 'wayang-figure', 'shadow-puppet'];
/** The kinds of schema/kinds.json that say what a thing is. `artefact` and `work` are what an importer writes when it does not know. */
const KNOWN_KINDS: ReadonlySet<string> = (({ kinds }) => new Set([kinds.object, kinds.work].flatMap((k) => (Array.isArray(k) ? k : Object.keys(k ?? {}))).filter((k) => k !== 'artefact' && k !== 'work')))(
  JSON.parse(readFileSync(join(ENGINE, 'schema', 'kinds.json'), 'utf8')) as { kinds: Record<string, string[] | Record<string, unknown>> });
/** True for an object or a work that is a picture itself, or whose kind is not known to the engine. */
const isPicture = (r: Pick<Subject, 'kind'> | undefined): boolean => !r?.kind || PICTURE_KINDS.includes(r.kind) || !KNOWN_KINDS.has(r.kind);

/** The edges by which a record says what it shows. */
const SHOWING: ReadonlySet<string> = new Set(['depicts', 'features']);
/** The edges by which an object or a work is a part, a copy or another record of a second one: what the second shows, the first shows. */
const SAME_THING: ReadonlySet<string> = new Set(['part_of', 'same_as', 'example_of']);
/** The edges by which an object or a work names a person, beside those of `SHOWING`: a painting that says who took part in it shows that person. */
const NAMING: ReadonlySet<string> = new Set(['had_participant', 'same_as']);
const isThing = (id: string): boolean => id.startsWith('object/') || id.startsWith('work/');

/**
 * What a record shows of a closed one by its own edges. `never`: it shows one. `waits`: it may, and one reader says. `says` is the whole way in words, with
 * the record itself in front ("object/a, which shows work/b, which shows person/c, who is never shown"); `to` is the same way without the record.
 */
export type Shown = { says: string; to: string };
export type Shows = { never?: Shown; waits?: Shown };

/**
 * Every record that shows a closed record, by id, and every record that may. A story is not here: its record holds `features` for every record that its
 * text names, and it is a file of content/ that the checks of data/ do not read. A media record is here with its own edges.
 *
 *   never   it `depicts` or `features` a closed record, or an object or a work that does, to the end of the chain; so does an object or a work that is
 *           `part_of`, `same_as` or `example_of` another that does, or that names a closed person by `had_participant` or `same_as`. An object or a work
 *           that is a picture itself, or whose kind is not known, and that shows an event in which a closed person took part, or which shows one.
 *   waits   any other object or work that shows such an event, and what shows the event alone; an object or a work that shows a monument which shows a
 *           closed record; and what is `about` a closed record. All of it goes along the same chain.
 *
 * Any other record on the way ends the chain: a picture of a town is no picture of what happened there. The walk goes backwards from the closed records
 * and takes each record once, so a circle ends. Pure.
 */
export function showsClosed(recs: readonly Subject[], closed: ReadonlyMap<string, Closed>): Map<string, Shows> {
  const byId = new Map(recs.map((r) => [r.id, r]));
  const shownIn = new Map<string, string[]>();
  const sameIn = new Map<string, string[]>();
  const put = (map: Map<string, string[]>, key: string, id: string) => { const list = map.get(key); if (list) list.push(id); else map.set(key, [id]); };
  const naming: [string, string, string][] = [];
  const about: [string, string][] = [];
  const tookPart = new Map<string, string>();
  for (const r of recs) if (!r.id.startsWith('story/')) for (const [edge, to] of r.rel ?? []) {
    if (SHOWING.has(edge)) put(shownIn, to, r.id); else if (edge === 'about' && closed.has(to)) about.push([r.id, to]);
    if (SAME_THING.has(edge) && isThing(r.id) && isThing(to)) { put(sameIn, to, r.id); if (edge === 'same_as') put(sameIn, r.id, to); }
    const person = to.startsWith('person/') && closed.has(to);
    if (NAMING.has(edge) && isThing(r.id) && person) naming.push([r.id, edge, to]);
    if (edge === 'same_as' && r.id.startsWith('person/') && closed.has(r.id) && isThing(to)) naming.push([to, edge, r.id]);
    if (edge === 'had_participant' && r.id.startsWith('event/') && closed.has(to)) tookPart.set(r.id, to);
    if (edge === 'participated_in' && to.startsWith('event/') && closed.has(r.id)) tookPart.set(to, r.id);
  }
  const out = new Map<string, Shows>();
  const end = (id: string) => `${id}, ${closed.get(id)!.says}`;
  /** The way behind a record that was reached already. */
  const wayOf = (id: string, state: 'never' | 'waits') => (closed.has(id) ? end(id) : out.get(id)![state]!.says);
  const queue: string[] = [...closed.keys()];
  const later: string[] = [];
  const reach = (id: string, state: 'never' | 'waits', verb: string, to: string) => {
    if (closed.has(id) || out.get(id)?.[state]) return;
    out.set(id, { ...out.get(id), [state]: { says: `${id}, ${verb} ${to}`, to } });
    (state === 'never' ? queue : later).push(id);
  };
  /** Everything that shows an event of a closed person: a picture shows the person, anything else may. */
  const showsEvent = (id: string, to: string, others: 'never' | 'waits') => { for (const by of shownIn.get(id) ?? []) reach(by, isThing(by) ? (isPicture(byId.get(by)) ? 'never' : 'waits') : others, 'which shows', to); };
  for (const [id, edge, person] of naming) reach(id, 'never', edge === 'same_as' ? 'which is the same as' : 'which names among its persons', end(person));
  for (const [id, person] of tookPart) if (!closed.has(id)) { const says = `${id}, in which ${person} took part, ${closed.get(person)!.says}`; out.set(id, { waits: { says, to: end(person) } }); showsEvent(id, says, 'waits'); }
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i]!;
    const to = wayOf(id, 'never');
    if (closed.has(id) || isThing(id)) for (const by of shownIn.get(id) ?? []) reach(by, 'never', 'which shows', to);
    // What shows the event by an edge of a record that is no thing is asked by the rule itself: a picture of an event that shows a closed person is `never`.
    else if (id.startsWith('event/')) showsEvent(id, to, 'never');
    else if (id.startsWith('monument/')) for (const by of shownIn.get(id) ?? []) if (isThing(by)) reach(by, 'waits', 'which shows', to);
    if (isThing(id)) for (const by of sameIn.get(id) ?? []) reach(by, 'never', 'which is a part, a copy or another record of', to);
  }
  for (const [id, to] of about) reach(id, 'waits', 'which is about', end(to));
  for (let i = 0; i < later.length; i++) {
    const id = later[i]!;
    if (!isThing(id)) continue;
    for (const by of shownIn.get(id) ?? []) reach(by, 'waits', 'which shows', wayOf(id, 'waits'));
    for (const by of sameIn.get(id) ?? []) reach(by, 'waits', 'which is a part, a copy or another record of', wayOf(id, 'waits'));
  }
  return out;
}

/**
 * A reader of the chain behind a picture: everything that the picture's own `features` and the objects and works behind it show, at every step, each once,
 * with the record that shows it. `of` holds what the picture depicts and what names it; those records are not repeated. Pure.
 */
export function chainOf(recs: readonly Subject[]): (m: Pick<Subject, 'id' | 'rel'>, of: readonly Pick<Subject, 'id'>[]) => { r: Subject; by: string }[] {
  const byId = new Map(recs.map((r) => [r.id, r]));
  const same = new Map<string, string[]>();
  for (const r of recs) if (isThing(r.id)) for (const [edge, to] of r.rel ?? []) if (edge === 'same_as' && isThing(to)) same.set(to, [...(same.get(to) ?? []), r.id]);
  return (m, of) => {
    const seen = new Set([m.id, ...of.map((r) => r.id)]);
    const out: { r: Subject; by: string }[] = [];
    const from: string[] = of.map((r) => r.id).filter(isThing);
    const step = (id: string, by: string) => { const r = byId.get(id); if (!r || seen.has(id)) return; seen.add(id); out.push({ r, by }); if (isThing(id)) from.push(id); };
    for (const [edge, to] of m.rel ?? []) if (edge === 'features') step(to, m.id);
    for (let i = 0; i < from.length; i++) {
      for (const [edge, to] of byId.get(from[i]!)?.rel ?? []) if (SHOWING.has(edge) || (SAME_THING.has(edge) && isThing(to))) step(to, from[i]!);
      for (const id of same.get(from[i]!) ?? []) step(id, from[i]!);
    }
    return out;
  };
}
