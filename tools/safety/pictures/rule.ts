// THE RULE OF THE PICTURES. One function, `pictureRule`, says of every picture of a museum whether it is shown, and of every record whether a picture
// may stand as its picture. Everything by which a picture leaves the museum, or stands on a page, asks this function and decides nothing by itself:
//   - the gate of the import, and the linker (tools/ingest/lib/gate.ts, pictures.ts);
//   - the checks `depiction`, `licences`, `reviewed`, `originals` and `images`;
//   - the build: pages, lists, search, texts, open data, preview cards;
//   - derive.ts for the pictures that the records name, pack.ts, share.ts, and hidden-files.ts, which lists the files that may not leave (tools/media/);
//   - the upload (tools/deploy/lib/uploadable.ts), which does not trust that a check ran.
// Two tools make files without asking: `derive.ts --all`, which makes the derived files of every original of the harvest, and av.ts, which makes films, their
// stills and sounds. What they make are looking copies. A reader can only answer for a picture that can be opened, the line of the reader holds the hash of
// the derived file, and most of these originals have no record yet that the rule could judge. The copies stay on the machine of the museum: pack.ts asks
// the rule and leaves out every file of a picture that is not shown, the publisher sends only what a pack holds, and the upload asks once more.
// The rule enforces the five points of the founder:
//
//   1. No figurative depiction of a prophet or of a Companion, in any tradition's art: the record keeps its text, and the picture is never shown.
//      A picture is `never` when it carries `prophet-depiction`; when it depicts, is the `img` of, or is named by a record that is never shown (a flag
//      `no-depiction`, `prophet-depiction` or `modern-dead` on a record of ANY class, or a person whom a list of the engine, a statement of the source or
//      membership in the group of the Companions closes, with or without the flag, or that group itself: closed.ts); or when the narrow net catches its
//      words (nets.ts). A picture also illustrates what its object or work shows: where the record behind the picture `depicts` or `features` such a
//      record, or an object or a work that does, to the end of the chain, the picture is `never` too, and that record has no card. `part_of`, `same_as`
//      and `example_of` lead on from an object or a work to another, and the nets read the names of all that the chain shows. An object or a work that is
//      a picture itself, or of an unknown kind, and that shows an event in which such a person took part, shows that person: `never`. Where another object
//      (a cup, a book) shows such an event, where a picture shows the event itself, where an object shows a monument that shows such a record, and where
//      a record is only `about` one, the picture `waits` for one reader: a page of a book about a Companion is mostly text.
//      A picture of a work of art with a name of the engine's lists `waits` (the wide net), and so does a picture of the kind `image` of before 1900 with
//      such a name: it is a work of art, or shows one.
//   2. Human remains only behind a notice and with a blurred preview; a museum may show none at all. A picture that carries `human-remains`, or is the
//      picture of such an object, `waits` for the review mark of two readers; then it is `veiled`, or `none` where the museum's `pictures.human_remains`
//      is "none". Human remains are judged by the date of the remains, not of the photograph, in this order:
//        a. the picture depicts, or is the `img` of, an object or a person whose own year (`end`, else `start`) is 1900 or later: `never`, and it owes
//           `modern-dead`. One such record is enough, whatever else the picture depicts (point 3);
//        b. else it depicts an object or a person dated before 1900: the remains are old, and the picture goes the way above (the mark, then the veil,
//           or `none`), also when it is a photograph of 2015. A place, a building, an event, a story or a topic never proves that remains are old; nor
//           does a person without a year of death, unless born more than 120 years before 1900;
//           The words of the modern dead (point 3) are asked here too, unless the old object or person carries the flag `human-remains` itself, or the
//           picture depicts a person who died before 1900: a coin of 1200 beside the bodies of 1948 says nothing of the bodies;
//        c. else, a photograph of 1900 or later or without a date (`isPhotograph` below) `waits`, and opens to the veil only by a look of two
//           readers with the answer `remains-before-1900` and a reason that names the source of the date. A picture that is no photograph (a
//           drawing, an engraving; a record of the kind `image` whose only years are before 1900), and a photograph of 1890, go the way above.
//   3. No photograph of the dead, the wounded or the detained of the modern period. A picture is `never` when it carries `modern-dead`, when a reader
//      refused it, when a word of schema/modern-dead.json stands in the words of a picture of 1900 or later or without a date (in every case but the two
//      of 2b), and when it shows the remains of an object or a person of 1900 or later (2a: no veil). Every other photograph of 1900 or later, or without
//      a date, `waits` for a look. A photograph is also a film, a plate, a slide and every other kind that can hold one, and a picture of an unknown kind
//      (`image`, or none), when it is dated 1900 or later or states no year at all; the kinds that never hold one are `NEVER_A_PHOTOGRAPH`. One kind of
//      picture alone is exempt from that last wait: a holder's picture of its own object (`ownObject` below), where the holder says by a word of a closed
//      list that the object is of a material that is never a photograph, and no word says that it is one (own-object.ts).
//   4. A protective flag is never removed by the side that would gain. Nothing here reads a flag as proof that a picture is harmless: the marks and the
//      words stand beside it, a reader is never the importer of the record, and what is "never" opens only to two readers who are not one
//      (lines.ts). A record that does not say who wrote it accepts no single reader. A fault in a line takes away its power to open, never its power to
//      refuse; and a list of looks that cannot be read stops the build, the pack and the upload (read.ts, `mustRead`): it is never "no looks". The lock
//      of the flags is flags-lock.ts.
//   5. Pictures of human remains or of holy figures never become preview cards: `card` gives a card only for a record that is under no caution and
//      whose lead picture is `shown`.
//
// The states of a picture:
//   shown     it may stand on a page, in a list, in the search, in the open data, on a card, and its files go to the bucket
//   veiled    human remains with their review mark: behind the notice and the blurred preview only; never in a list, never on a card
//   none      human remains in a museum that shows none: no file, no link, no card
//   waiting   nobody has looked yet: withheld on every path, and no check fails. `make` says whether its files may be made and packed already
//             (only when a line stands and the hash of the file has still to be compared)
//   never     never shown, on every path. `owes` names the flag that the record should carry and does not: then the checks fail and the build stops
//
// A look (content/reviews/media.json, lines.ts) opens a picture only for the answer that fits the reason, with the hash of a file of that picture as
// derived/media/ holds it today, by a reader who is not the importer of the record. Where the index is not given (`hashes` undefined: a pure test),
// the hash is not compared. Pure functions: read.ts reads the files of a museum.
import { modernDeadWord } from '../../check/depiction-modern.ts';
import { loadMarks } from '../../ingest/lib/no-depiction.ts';
import type { Rec } from '../../ingest/lib/types.ts';
import { indexNames, loadNames, type NameIndex } from '../never-shown/names.ts';
import { chainOf, closedRecords, NEVER_FLAGS, showsClosed, type Closed, type Lists } from './closed.ts';
import { isAuthor, isTool, twoReaders, type Answer, type Look } from './lines.ts';
import { narrowNet, textsOf, wideNet, type Behind } from './nets.ts';
import { mayBeAPhotograph, OBJECTS_IMPORTER } from './own-object.ts';
import { missingFlags } from './word-flags.ts';
import { MODERN_FROM, yearsOf } from './years.ts';
export { mayBeAPhotograph, OBJECTS_IMPORTER, PHOTOGRAPHIC_OBJECT_KINDS, PHOTOGRAPHIC_WORDS } from './own-object.ts';
export { MODERN_FROM, yearsOf } from './years.ts';

export type One = Pick<Rec, 'id'> & Partial<Pick<Rec, 'kind' | 'label' | 'desc' | 'names' | 'facts' | 'flags' | 'rel' | 'img' | 'ext' | 'x' | 'tie' | 'src' | 'start' | 'end' | 'file' | 'play' | 'page' | 'lic' | 'prov'>>;
export type State = 'shown' | 'veiled' | 'none' | 'waiting' | 'never';
export type Verdict = {
  state: State;
  /** The reason in words, for every state but `shown`. */
  says: string;
  /**
   * What holds the picture back: a flag of its own, a record that is never shown, the narrow or the wide net, a word that asks for a flag
   * (`candidate`, word-flags.ts), a word of the modern dead, the rule of the photographs, a look.
   */
  why?: 'flag' | 'person' | 'net' | 'candidate' | 'words' | 'photograph' | 'look';
  /** The flag that the record should carry and does not. */
  owes?: string;
  /** True when the files of the picture may be made and packed. */
  make: boolean;
};
export type Context = {
  /** The lines of content/reviews/media.json that have the right shape. */
  looks?: readonly Look[];
  /** What cannot be read in content/reviews/media.json (read.ts). Where anything stands here, nobody knows what the readers refused: every picture waits. */
  unreadable?: readonly string[];
  /** The hashes of the files of the pictures in derived/media/, by base and by key, without the blurred previews. Undefined: nothing is compared. */
  hashes?: ReadonlyMap<string, readonly string[]>;
  lists?: Lists;
  /** The persons whom a sound line under "cleared" of schema/no-depiction.json clears. */
  clearedPeople?: ReadonlySet<string>;
  /** The pairs "id flag" that a sound line under "clear" of schema/media-review/ clears: a flag that the words gave wrongly. */
  clearedFlags?: ReadonlySet<string>;
  /**
   * The records whose review mark rests on a line under "seen" of schema/media-review/: `yes` where the line is sound, `open` where only the file of
   * the picture is not made yet. Undefined: the mark counts as the record holds it.
   */
  seen?: ReadonlyMap<string, 'yes' | 'open'>;
  /** `pictures.human_remains` of museum.json. */
  humanRemains?: 'behind-notice' | 'none';
};
/** `from` says who found it: the words of the record (word-flags.ts), the rule itself, or a line of content/reviews/media.json. */
export type Fault = { id: string; message: string; from: 'words' | 'rule' | 'line'; file?: string };
export type PictureRule = {
  /** The verdict of a media record. An id that is no media record of the museum is never shown. */
  of(id: string): Verdict;
  /** Why a record that is no picture is never shown in a picture, or nothing. */
  closed(id: string): Closed | undefined;
  /** True when no picture stands as the picture of this record today: it is never shown, or its pictures wait for a review mark. */
  shut(id: string): boolean;
  /** True when the record has no preview card whatever its pictures are: it is `shut`, or it shows a record that is never shown. */
  noCard(id: string): boolean;
  /**
   * The pictures that the page of a record may name, the lead picture first: none for a record that is never shown itself (a person, a record with
   * `no-depiction`). `of` then says how each one stands: the page of an object that bears a depiction of a prophet names its pictures, and each is `never`.
   */
  pictures(rec: Pick<One, 'id' | 'img'>): string[];
  /** The key of the preview card of a record (`cards/person/<slug>.jpg`), or nothing. */
  card(rec: Pick<One, 'id' | 'flags' | 'x' | 'img'>): string | undefined;
  /** Every verdict that is not `shown`, by the id of the picture. */
  held: ReadonlyMap<string, Verdict>;
  /** What the checks report: a flag that is missing, a line that opens nothing. */
  faults: readonly Fault[];
  /** Pictures that are withheld by the rule and carry no flag that says so: the build stops when this is not zero. */
  unflagged: number;
  /** Pictures that wait for a look. */
  waiting: number;
};

/**
 * The kinds of a media record that never hold a photograph: what is drawn, painted, written or cut by hand, a map, a plan, a model and a sound. Every
 * other kind can hold one: a film is moving photographs, a slide is one, and a plate, a print, a poster or a postcard of 1950 often is one. A kind that a
 * museum adds counts as one that can, until it stands here.
 */
export const NEVER_A_PHOTOGRAPH: readonly string[] = ['drawing', 'sketch', 'painting', 'watercolour', 'miniature', 'engraving', 'etching', 'woodcut', 'lithograph', 'manuscript', 'calligraphy', 'map', 'plan', 'chart', 'diagram', 'model', 'sound'];
/**
 * True for a photograph as point 3 means it: a media record of the kind `photograph`; and one of any other kind that can hold a photograph, `image` and no
 * kind among them, when its latest stated year is 1900 or later, or when it states no year at all. The Commons importer writes the kind `image` for every
 * picture, and about 4 in 100 of its sidecars have no date: such a picture may be a photograph of today. A record whose only years are before 1900 is no
 * photograph, unless its kind says so, and neither is a record of a kind of `NEVER_A_PHOTOGRAPH`, with or without a year.
 */
export function isPhotograph(m: Pick<One, 'kind' | 'start' | 'end' | 'facts'>): boolean {
  if (m.kind === 'photograph') return true;
  if (m.kind && NEVER_A_PHOTOGRAPH.includes(m.kind)) return false;
  const { latest } = yearsOf(m);
  return latest === undefined || latest >= MODERN_FROM;
}
/** True for a picture of the modern period: dated 1900 or later, or not dated by the record itself. A fact with a date can make it modern, and never old. */
export function isModern(m: Pick<One, 'start' | 'end' | 'facts'>): boolean {
  const { own, latest } = yearsOf(m);
  return own === undefined || (latest ?? own) >= MODERN_FROM;
}

/** The flags that end the exemption of a holder's picture of its own object, on the picture or on an object, carried or owed. */
const NOT_EXEMPT: readonly string[] = ['human-remains', 'prophet-depiction', 'no-depiction', 'modern-dead', 'image-withheld'];
/** The longest life: a person without a year of death is dead before 1900 only when born more than this many years before. */
const LONGEST_LIFE = 120;
/** True for a record that can date human remains: an object or a person, and no place, building, event, story or topic. */
const datesRemains = (r: Pick<One, 'id'>): boolean => r.id.startsWith('object/') || r.id.startsWith('person/');
/** True when the own year of an object or a person (`end`, else `start`) is 1900 or later. */
const ofModernPeriod = (r: Pick<One, 'id' | 'start' | 'end'>): boolean => datesRemains(r) && (r.end?.y ?? r.start?.y ?? -Infinity) >= MODERN_FROM;
/** True when an object is dated before 1900, or a person died before 1900. */
const beforeModernPeriod = (r: Pick<One, 'id' | 'start' | 'end'>): boolean => {
  if (!datesRemains(r)) return false;
  if (r.id.startsWith('person/') && r.end?.y === undefined) return r.start?.y !== undefined && r.start.y + LONGEST_LIFE < MODERN_FROM;
  const y = r.end?.y ?? r.start?.y;
  return y !== undefined && y < MODERN_FROM;
};

/** The flags of a record or a picture that no preview card shows. */
export const CAUTION_FLAGS: readonly string[] = ['prophet-depiction', 'no-depiction', 'human-remains', 'image-withheld', 'contested', 'modern-dead'];
/** True for a record or a picture under a caution: a protective flag, a picture behind a notice, an editorial frame (`x.frame`), or the word of a reader that the picture is for its own page only (`x.no_preview`: a holy figure, a relic, violence). No preview card shows it. */
export const underCaution = (rec: Pick<One, 'flags' | 'x'>): boolean => Boolean((rec.x as { frame?: unknown } | undefined)?.frame) || (rec.x as { no_preview?: unknown } | undefined)?.no_preview === true || Boolean(rec.flags?.some((f) => CAUTION_FLAGS.includes(f)));

const baseOf = (m: Pick<One, 'file' | 'x'>): string | undefined => m.file?.base ?? (typeof (m.x as { base?: unknown } | undefined)?.base === 'string' ? (m.x as { base: string }).base : undefined);
const marked = (r: Pick<One, 'x'>): boolean => { const k = (r.x as { reviewed?: { by?: string; at?: string } } | undefined)?.reviewed; return Boolean(k?.by && k.at); };

/** The part of a message that tells how a word is cleared (word-flags.ts): the check says it, a verdict does not. */
const HOW = /\. Where the word means something else here, .*$/su;

let engine: Lists | undefined;
/** The lists of the engine: who is never shown. */
export const engineLists = (): Lists => (engine ??= { marks: loadMarks(), names: indexNames(loadNames()) });

/** The rule over the records of a museum. `img` of a record holds its picture links and the pictures that a story names, where the caller has added them. Pure. */
export function pictureRule(records: Iterable<One>, ctx: Context = {}): PictureRule {
  const all = [...records];
  const lists = ctx.lists ?? engineLists();
  const index: NameIndex = lists.names;
  const byId = new Map(all.map((r) => [r.id, r]));
  const closed = closedRecords(all as Rec[], lists, ctx.clearedPeople);
  const faults: Fault[] = [];

  /** What a picture illustrates: what it depicts, and every record that names it. What those show in their turn is `shows`, below. */
  const shownBy = new Map<string, Set<One>>();
  /** What each record shows of a closed one, by its own edges, to the end of the chain (closed.ts). */
  const shows = showsClosed(all as Rec[], closed);
  /** What the objects and works behind a picture show: the nets read the names of all of it. */
  const behind = chainOf(all as Rec[]);
  /** A record of the museum, and a group of the Companions that the museum has no record of: its id says enough. */
  const known = (id: string): One | undefined => byId.get(id) ?? (closed.has(id) ? { id } : undefined);
  const illustrates = (media: string, r: One | undefined) => { if (r) shownBy.set(media, (shownBy.get(media) ?? new Set()).add(r)); };
  for (const r of all) if (r.id.startsWith('media/')) { for (const e of r.rel ?? []) if (e[0] === 'depicts') illustrates(r.id, known(e[1])); } else for (const m of r.img ?? []) illustrates(m, r);

  /** True when a record says who wrote it. Without that nobody can see that a reader is another than the author, so one reader is not enough. */
  const authored = (m: One): boolean => Boolean(m.prov?.by?.trim());
  const looks = new Map<string, Look>();
  /** The pictures that a reader refused. A fault takes from a line the power to open, and never the power to close: a refusal counts here before any fault of its line is looked for. */
  const refused = new Map<string, Look>();
  const reasons = new Map<string, string[]>();
  for (const l of ctx.looks ?? []) {
    const m = byId.get(l.id);
    if (!m || !l.id.startsWith('media/')) { faults.push({ id: l.id, from: 'line', file: 'content/reviews/media.json', message: `${l.id}: there is no media record with this id: a line answers for a picture of the museum, and for nothing else` }); continue; }
    if (l.answer.includes('refuse') && !refused.has(l.id)) refused.set(l.id, l);
    // The faults of such a line are said where it was read (read.ts).
    if (l.closesOnly) continue;
    const own = [l.reader, ...(l.second ? [l.second.reader] : [])].find((who) => isAuthor(who, m));
    if (own) { faults.push({ id: l.id, from: 'line', file: 'content/reviews/media.json', message: `${l.id}: the reader "${own}" is the importer of the record (${m.prov?.by}): the side that wrote a record does not answer for its picture` }); continue; }
    // Where the record does not say who wrote it, a tool may have, so no tool answers for it (flags-lock.ts asks the same).
    const tool = authored(m) ? undefined : [l.reader, ...(l.second ? [l.second.reader] : [])].find(isTool);
    if (tool) { faults.push({ id: l.id, from: 'line', file: 'content/reviews/media.json', message: `${l.id}: the reader "${tool}" is a tool, and the record does not say who wrote it (prov): a tool does not answer for such a picture` }); continue; }
    // One reason for two pictures that show different things is no look at either.
    const key = l.reason?.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    // A story that names two pictures does not make them one subject: so the verdicts are the same with the stories (the build) and without them (the checks of the records).
    const mine = [...(shownBy.get(l.id) ?? [])].filter((r) => !r.id.startsWith('story/'));
    const twin = key ? (reasons.get(key) ?? []).find((o) => !mine.some((r) => shownBy.get(o)?.has(r))) : undefined;
    if (key) reasons.set(key, [...(reasons.get(key) ?? []), l.id]);
    if (twin) { faults.push({ id: l.id, from: 'line', file: 'content/reviews/media.json', message: `${l.id}: "reason" is the same text as the one of ${twin}, and the two show different things` }); continue; }
    looks.set(l.id, l);
  }
  /** How a line stands against the file of today: `yes`, `no` (another file), or `open` (the file is not made yet, so nothing can be compared). */
  const stands = (m: One, saw: readonly string[]): 'yes' | 'no' | 'open' => {
    if (!ctx.hashes) return 'yes';
    const hashes = [...(ctx.hashes.get(baseOf(m) ?? '') ?? []), ...(m.play ? ctx.hashes.get(m.play.key) ?? [] : [])];
    return !hashes.length ? 'open' : hashes.some((h) => saw.includes(h)) ? 'yes' : 'no';
  };
  for (const [id, l] of looks) if (stands(byId.get(id)!, l.saw) === 'no') faults.push({ id, from: 'line', file: 'content/reviews/media.json', message: `${id}: "saw" is the hash of no file of the picture: the file has changed since the look, or the reader looked at another one; it needs a new review` });

  // The flags that the words ask for (word-flags.ts): a picture that owes one is held back like one that carries it.
  const strongFigure = new Set([...looks].filter(([id, l]) => twoReaders(l) && l.answer.includes('no-figure') && stands(byId.get(id)!, l.saw) !== 'no').map(([id]) => `${id} prophet-depiction`));
  const cleared = new Set([...(ctx.clearedFlags ?? []), ...strongFigure, ...[...(ctx.clearedPeople ?? [])].map((id) => `${id} no-depiction`)]);
  const owed = new Map<string, { flag: string; message: string }[]>();
  for (const f of missingFlags(all as Rec[], lists.marks, cleared, closed)) {
    faults.push({ id: f.id, from: 'words', message: f.message });
    owed.set(f.id, [...(owed.get(f.id) ?? []), f]);
  }
  /** True when the review mark of a picture of human remains stands: the record holds it, and a line of two readers is behind it. */
  const seen = (m: One, open: boolean): boolean => marked(m) && (!ctx.seen || [m, ...(shownBy.get(m.id) ?? [])].some((r) => { const line = ctx.seen!.get(r.id); return line === 'yes' || (open && line === 'open'); }));

  const unreadable = ctx.unreadable?.length ? `content/reviews/media.json cannot be read (${ctx.unreadable[0]}), so nobody knows what the readers refused` : undefined;
  /** The verdict of one picture. `open` counts a line whose file is not made yet as standing: that is the question whether the file may be made. */
  const judge = (m: One, open: boolean): Omit<Verdict, 'make'> => {
    const flags = m.flags ?? [];
    const hidden = NEVER_FLAGS.find((f) => flags.includes(f));
    if (hidden) return { state: 'never', why: 'flag', says: `the picture carries the flag ${hidden}` };
    const of = [...(shownBy.get(m.id) ?? [])];
    const look = looks.get(m.id);
    const stand = look ? stands(m, look.saw) : 'no';
    const ok = stand === 'yes' || (open && stand === 'open');
    /** True when the line answers one of these, and stands; `two` asks for two readers and a reason. */
    const answers = (wanted: readonly Answer[], two: boolean): boolean => Boolean(look && ok && (!(two || !authored(m)) || twoReaders(look)) && look.answer.some((a) => wanted.includes(a)));
    const late = look && stand === 'open' && !open ? '; a line answers for it, and its file is not made yet, so the hash is not compared' : look && !authored(m) && !twoReaders(look) ? '; its record does not say who wrote it (prov), so two readers are asked, with a reason' : '';
    const words = owed.get(m.id) ?? [];
    const owesRemains = words.find((w) => w.flag === 'human-remains');
    const remains = flags.includes('human-remains') || Boolean(owesRemains);
    const photograph = isPhotograph(m);

    const person = of.find((r) => closed.has(r.id));
    // A picture of a painting is a picture of what the painting shows, to the end of the chain (closed.ts); so are the edges of the picture itself.
    const showing = person ? undefined : [...of, m].map((r) => ({ r, by: shows.get(r.id)?.never })).find((x) => x.by);
    const shown = showing && (showing.r === m ? showing.by!.to : showing.by!.says);
    const chain = behind(m as Rec, of as Rec[]) as Behind[];
    const net = person || shown ? undefined : narrowNet(m as Rec, of as Rec[], index, chain);
    const candidate = person || shown || net ? undefined : words.find((w) => w.flag === 'prophet-depiction')?.message.replace(/^\S+ should carry the flag prophet-depiction: /, '').replace(HOW, '');
    const figure = person ? `it is a picture of ${person.id}, ${closed.get(person.id)!.says}` : shown ? `it is a picture of ${shown}` : net ?? candidate;
    const no = refused.get(m.id);
    if (no) return { state: 'never', why: 'look', says: `the reader ${no.reader} refused it on ${no.date}`, owes: figure || !photograph ? 'prophet-depiction' : 'modern-dead' };
    if (figure && !answers(['no-figure'], true)) return { state: 'never', why: person || shown ? 'person' : net ? 'net' : 'candidate', says: `${figure}${late}`, owes: 'prophet-depiction' };
    // Human remains are judged by the date of the remains, not of the photograph (point 2 in the head).
    // a. The remains of an object or a person of 1900 or later: never, whatever else the picture depicts.
    const modern = remains ? of.find(ofModernPeriod) : undefined;
    if (modern) return { state: 'never', why: 'photograph', says: `it shows human remains, and it is a picture of ${modern.id}, which is dated 1900 or later: the dead of the modern period are not shown, also not behind a notice`, owes: 'modern-dead' };
    // b. Else an object or a person dated before 1900 says that the remains are old: the mark and the veil, whatever the date of the photograph.
    const oldRemains = remains && of.some(beforeModernPeriod);
    // c. Else a photograph of 1900 or later, or without a date, opens only by the look of two readers who say where the date of the remains comes from.
    const undated = remains && !oldRemains && photograph && isModern(m);
    const dated = undated && answers(['remains-before-1900'], true);
    // The picture of old human remains keeps its own flag and its notice, and its words are not asked again: where the old object or person carries the flag
    // `human-remains` itself, and where the picture depicts a person who died before 1900. A coin of 1200 beside the bodies of 1948 says nothing of them.
    const depicts = new Set((m.rel ?? []).filter((e) => e[0] === 'depicts').map((e) => e[1]));
    const old = flags.includes('human-remains') && of.some((r) => beforeModernPeriod(r) && (r.flags?.includes('human-remains') || (r.id.startsWith('person/') && depicts.has(r.id))));
    const dead = isModern(m) && !old ? textsOf(m as Rec).map((t) => modernDeadWord(t.text)).find(Boolean) : undefined;
    if (dead && !answers(['no-people', 'people-alive-and-free'], true)) return { state: 'never', why: 'words', says: `"${dead}" stands in its words, and it is dated 1900 or later, or not at all: no photograph of the dead, the wounded or the detained of the modern period is shown${late}`, owes: 'modern-dead' };

    if (unreadable) return { state: 'waiting', why: 'look', says: unreadable };
    if (remains && ctx.humanRemains === 'none') return { state: 'none', why: 'flag', says: 'it shows human remains, and this museum shows none (pictures.human_remains in museum.json)', ...(owesRemains ? { owes: 'human-remains' } : {}) };
    if (owesRemains) return { state: 'waiting', why: 'flag', says: owesRemains.message.replace(/^\S+ should carry the flag human-remains: /, '').replace(HOW, ''), owes: 'human-remains' };
    if (undated && !dated) return { state: 'waiting', why: 'photograph', says: `it shows human remains, it is a photograph of 1900 or later or without a date, and no object or person that it depicts says that the remains are older than 1900: it waits for a look of two readers (remains-before-1900, with a reason that names the source of the date)${late}` };
    // The look of two readers for the date stands where the review mark stands for the other pictures of human remains.
    const waits = [...(dated ? [] : ['human-remains']), 'image-withheld'].find((f) => flags.includes(f));
    if (waits && !seen(m, open)) return { state: 'waiting', why: 'flag', says: `the picture carries the flag ${waits} and no review mark` };
    const shut = of.find((r) => r.flags?.includes('image-withheld') && !marked(r));
    if (shut) return { state: 'waiting', why: 'person', says: `it is a picture of ${shut.id}, whose pictures wait for a review mark` };
    // A page of a book about a Companion is mostly text, and a cup that shows a battle may show nobody: one reader says whether a figure is there.
    const may = [...of, m].map((r) => ({ r, by: shows.get(r.id)?.waits })).find((x) => x.by);
    if (may && !answers(['no-figure'], false)) {
      const what = may.r === m ? may.by!.says.replace(`${m.id}, which `, 'it ') : `it is a picture of ${may.by!.says}`;
      return { state: 'waiting', why: 'person', says: `${what}: it waits for a look (no-figure or refuse)${late}` };
    }
    const wide = wideNet(m as Rec, of as Rec[], index, chain);
    if (wide && !answers(['no-figure'], false)) return { state: 'waiting', why: 'net', says: `${wide}: it waits for a look${late}` };
    // The last wait. Not for old human remains, which stand behind their veil, and not for a holder's picture of its own object.
    const objects = [...new Set([...depicts, ...of.filter((r) => !r.id.startsWith('story/')).map((r) => r.id)])].map((id) => (id.startsWith('object/') ? byId.get(id) : undefined));
    const carriesOrOwes = (r: One): boolean => NOT_EXEMPT.some((f) => r.flags?.includes(f) || (owed.get(r.id) ?? []).some((w) => w.flag === f));
    const ownObject = OBJECTS_IMPORTER.test(m.prov?.by ?? '') && depicts.size > 0 && objects.every((o) => o !== undefined && !mayBeAPhotograph(o as Rec, m.label, (id) => byId.get(id) as Rec | undefined) && !carriesOrOwes(o)) && !carriesOrOwes(m);
    if (photograph && isModern(m) && !oldRemains && !dated && !ownObject && !answers(['no-people', 'people-alive-and-free'], false)) return { state: 'waiting', why: 'photograph', says: `it is a photograph of 1900 or later, or without a date: it waits for a look (no-people, people-alive-and-free or refuse)${late}` };
    return remains ? { state: 'veiled', why: 'flag', says: 'it shows human remains and stands behind its notice' } : { state: 'shown', says: '' };
  };

  const verdicts = new Map<string, Verdict>();
  const held = new Map<string, Verdict>();
  let unflagged = 0;
  let waiting = 0;
  for (const m of all) {
    if (!m.id.startsWith('media/')) continue;
    const v = judge(m, false);
    // The files may be made where the picture is open, and where a line stands and only the comparison of the hash is still to come.
    const made = v.state === 'shown' || v.state === 'veiled' ? v.state : judge(m, true).state;
    const verdict: Verdict = { ...v, make: made === 'shown' || made === 'veiled' };
    verdicts.set(m.id, verdict);
    if (v.state === 'shown') continue;
    held.set(m.id, verdict);
    if (v.state === 'waiting') waiting++;
    // A picture that islam.museum withholds, and that nobody has looked at, carries a flag that says so: the look that opens it asks the rest.
    if (!v.owes || m.flags?.includes(v.owes) || (m.flags?.includes('image-withheld') && !marked(m))) continue;
    unflagged++;
    // What the words ask for is said above, by the flag; here stands what only the rule finds.
    if (v.why === 'candidate' || v.why === 'person' || (v.owes === 'human-remains' && (owed.get(m.id) ?? []).some((w) => w.flag === v.owes))) continue;
    faults.push({ id: m.id, from: 'rule', message: heldMessage(m.id, v) });
  }
  const NONE: Verdict = { state: 'never', why: 'flag', says: 'no media record of the museum has this id', make: false };
  const of = (id: string): Verdict => verdicts.get(id) ?? NONE;
  const shut = (id: string): boolean => { const r = byId.get(id); return closed.has(id) || Boolean(r && !id.startsWith('media/') && r.flags?.includes('image-withheld') && !marked(r)); };
  const noCard = (id: string): boolean => shut(id) || Boolean(shows.get(id)?.never);
  const pictures = (rec: Pick<One, 'id' | 'img'>): string[] => (closed.get(rec.id)?.quiet ? [] : rec.img ?? []);
  return {
    of, closed: (id) => closed.get(id), shut, noCard, pictures, held, faults, unflagged, waiting,
    card(rec) {
      if (underCaution(rec) || noCard(rec.id)) return undefined;
      // The lead picture is the first that the record names: where that one is not shown, the record has no card, and no later picture takes its place.
      const lead = rec.img?.[0];
      const m = lead ? byId.get(lead) : undefined;
      return m?.file?.base && !underCaution(m) && of(lead!).state === 'shown' ? `cards/${rec.id}.jpg` : undefined;
    },
  };
}

/** What the checks say of a picture that the rule holds back and that carries no flag for it. */
export function heldMessage(id: string, v: Pick<Verdict, 'why' | 'says' | 'owes'>): string {
  if (v.why === 'look' || v.why === 'photograph' || v.why === 'person' || v.owes === 'human-remains') return `${id} should carry the flag ${v.owes}: ${v.says}`;
  return `${id}: ${v.says}. Withhold it (the flag ${v.owes}), or look at it and write who looked, the day, the answer and the reason, with a second reader, in content/reviews/media.json`;
}

/** True for a flag that hides a picture for good. */
export const isNeverFlag = (flag: string): boolean => NEVER_FLAGS.includes(flag);
