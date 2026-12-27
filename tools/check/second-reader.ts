// check:second-reader. A page under an editorial frame, and a tension card, is in the museum only when two readers have read its text as it is today: a
// line of content/reviews/pages.json names them, holds the five answers of docs/engineering/08-editorial-method.md (section 9) from the closed list of
// schema/perspectives.json, a note on the sources that they opened, and the hash of the text that was read. What has no such line is left out of the
// build and of every list, index and file of it (site/lib/store.ts), which is no fault while the museum is built; the launch check of the same name asks
// for each. A line that is stale, broken or of a page without a frame is a fault at once. A program cannot prove that somebody read.
//
// The text to read, with its hash: node tools/check/second-reader.ts <id of the record or the story, or tension/<slug>>
import { fontFiles, type FontFile } from '../../site/lib/assets.ts';
import { nameOf } from '../fonts/text.ts';
import { statedCodes } from '../fonts/faces.ts';
import { around, cardId, cardText, PAGE_REVIEWS, pageHash, pageText, perspectives, readPageReviews, tensions, textOf, unreadPages, waitingCards, type Unread } from '../../site/lib/frames.ts';
import { idOfAddress } from '../../site/lib/address.ts';
import { loadStories, storyRecord } from '../../site/lib/story.ts';
import { schema } from '../lib/schema.ts';
import { lockLines, readLock } from './addresses.ts';
import { readLinks } from '../ingest/lib/pictures.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { records, type Check, type Problem } from './lib.ts';

/** Every record and every story by its id, as the files have them. */
export function allRecords(): Map<string, Rec> {
  const out = new Map<string, Rec>();
  for (const { rec } of records()) out.set(rec.id, rec);
  for (const s of loadStories()) out.set(`story/${s.slug}`, storyRecord(s, () => true));
  return out;
}
/** The records and stories that stand under a frame and exist. */
export function framedRecords(all = allRecords()): Map<string, Rec> {
  return new Map(Object.keys(perspectives().frames).flatMap((id) => { const rec = all.get(id); return rec ? [[id, rec] as const] : []; }));
}

/** The pages that the build leaves out, each with the reason. */
export const waitingPages = (all = allRecords()): Map<string, Unread> => unreadPages(all, readLinks);
/** The stops of the roads that are not printed, because the page of the stop waits. */
export const waitingStops = (all: Iterable<Rec>, waiting: { has: (id: string) => boolean }): string[] => [...all].flatMap((r) => (r.stops ?? []).flatMap((s) => (s.id && waiting.has(s.id) ? [`${s.id} on ${r.id}`] : [])));

/** What is wrong with the lines themselves. `framed` are the ids under a frame and those of the cards. Pure. */
export function lineProblems(read: ReturnType<typeof readPageReviews>, framed: ReadonlySet<string>, waiting: ReadonlyMap<string, Unread>): string[] {
  return [...read.problems, ...read.entries.flatMap(({ id }) => (!framed.has(id) ? [`${id} is read, and no frame of schema/perspectives.json and no tension card has this id`]
    : waiting.get(id) === 'changed' ? [`${id}: the line is stale: the text of the page is another one than the text that was read, so the page is left out of the build until it is read again`] : []))];
}

/** The words of a page as a visitor will see them: its title, its line, its names and its text, without the citations and the addresses. */
const wordsOf = (rec: Rec): string => [rec.label, rec.desc, rec.tie, ...(rec.names ?? []).map((n) => n.t), (textOf(rec.id) ?? '').replace(/\{cite:[^{}]*\}/g, ' ').replace(/\]\([^)]*\)/g, ' ')].filter(Boolean).join('\n');
/** The words of every page that waits: `museum fonts:subset` cuts their letters too, though no built page shows them yet. */
export const waitingWords = (all = allRecords()): Map<string, string> => new Map([...[...waitingPages(all).keys()].map((id) => [id, wordsOf(all.get(id)!)] as const),
  ...[...waitingCards().keys()].map((id) => { const c = tensions().get(id.slice('tension/'.length))!; return [id, [c.question, c.agreed, c.open, ...(c.readings ?? []).flatMap((r) => [r.label, r.says])].filter(Boolean).join('\n')] as const; })]);
/**
 * The links of a text to an address of the site that is no page of a record and stands in no list of addresses (site/addresses.lock): the check `links` finds them on a built
 * page alone. A link to a record that is not there is a fault for `textlinks` already. `paged`: whether a record is there and its class has pages. Pure.
 */
export function deadLinks(text: string, paged: (id: string) => boolean | undefined, locked: ReadonlySet<string>): string[] {
  if (!locked.size) return [];
  return [...new Set([...text.matchAll(/\]\((\/[^)#?\s]*)(?:[#?][^)]*)?\)/g)].map((m) => m[1]!))].filter((href) => {
    // A file, such as /data/index.json, is no page.
    if (/\.[a-z0-9]+$/i.test(href)) return false;
    const url = href.endsWith('/') ? href : `${href}/`;
    const id = idOfAddress(url);
    const known = id ? paged(id) : undefined;
    return !known && !locked.has(url) && !locked.has(url.replace(/[1-9]\d*\/$/, ''));
  });
}
/**
 * The letters of a waiting page that no cut typeface holds. No built page shows it, so the check `fonts` is silent today, and would fail on the day on which the
 * second reader's line lets the page in. The citations and the links of a waiting text are read by `cites` and `textlinks` like those of every other. Pure.
 */
export function lettersMissing(text: string, rows: readonly FontFile[]): string[] {
  if (!rows.length) return [];
  const held = new Set(rows.flatMap((r) => [...statedCodes(r)]));
  return [...new Set([...text].filter((ch) => !/[\p{Cc}\p{Cf}\p{Zs}]/u.test(ch)).map((ch) => ch.codePointAt(0)!))].filter((c) => !held.has(c)).sort((a, b) => a - b).map(nameOf);
}

export const secondReaderCheck: Check = {
  name: 'second-reader',
  about: `every line of ${PAGE_REVIEWS} is of a framed page or a tension card, names two readers, their answers and their sources, and holds the hash of the text of today`,
  run() {
    const all = allRecords();
    const framed = framedRecords(all);
    const cards = [...tensions().keys()].map(cardId);
    const pages = waitingPages(all);
    const waiting = new Map([...pages, ...waitingCards()]);
    const stops = waitingStops(all.values(), pages);
    secondReaderCheck.note = framed.size || cards.length || waiting.size ? `${framed.size} framed pages and ${cards.length} tension cards${waiting.size ? `; left out of the build: ${[...waiting.keys()].join(', ')}` : ', all read'}${stops.length ? `; stops that wait: ${stops.join(', ')}` : ''}` : 'no page under a frame';
    const rows = fontFiles();
    const later = [...waitingWords(all)].flatMap(([id, text]) => { const lost = lettersMissing(text, rows); return lost.length ? [`${id}: ${lost.slice(0, 12).join(', ')}${lost.length > 12 ? ` and ${lost.length - 12} more` : ''}`] : []; });
    if (later.length) secondReaderCheck.note += `. Once they are read, the check fonts will fail for letters that no cut typeface holds (run museum fonts:subset, which reads the waiting pages too): ${later.join('; ')}`;
    const locked = new Set(lockLines(readLock() ?? ''));
    const classes = schema('classes').classes as Record<string, { page?: boolean }>;
    const dead = [...pages.keys()].flatMap((id) => { const lost = deadLinks(textOf(id) ?? '', (x) => (all.has(x) ? classes[x.slice(0, x.indexOf('/'))]?.page !== false : undefined), locked); return lost.length ? [`${id}: ${lost.join(', ')}`] : []; });
    if (dead.length) secondReaderCheck.note += `. Once they are read, the check links will fail for addresses that the site does not have: ${dead.join('; ')}`;
    return lineProblems(readPageReviews(), new Set([...framed.keys(), ...cards]), waiting).map((message) => ({ file: PAGE_REVIEWS, message }));
  },
};

const WHY: Record<Unread, string> = { unframed: 'it needs a frame and has none', unread: 'no second reader has read it', changed: 'its text changed after it was read' };
export const secondReaderLaunchCheck: Check = {
  name: 'second-reader',
  about: 'every page under a frame and every tension card has been read by a second reader and is in the build',
  run: (): Problem[] => [...waitingPages(), ...waitingCards()].map(([id, why]) => ({ file: PAGE_REVIEWS, message: `${id} is not in the museum: ${WHY[why]}` })),
};

if (import.meta.main) {
  await import('../safety/guard.ts');
  const id = process.argv[2] ?? '';
  const all = allRecords();
  const rec = framedRecords(all).get(id);
  const card = [...tensions()].find(([slug]) => cardId(slug) === id);
  if (!rec && !card) { console.error('Name a record or a story that stands under a frame, or a tension card: node tools/check/second-reader.ts <id>, or tension/<slug>'); process.exit(2); }
  const text = rec ? pageText(rec, textOf(id), around(all, readLinks())) : cardText(card![0], card![1], (x) => all.get(x));
  console.log(`${text}\n\nsaw: ${pageHash(text)}`);
}
