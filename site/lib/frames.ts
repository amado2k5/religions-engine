// The editorial frames of a museum (docs/engineering/08-editorial-method.md): which records and stories stand under one, how their
// texts hold the agreed core and the labelled accounts, and which of these pages a second reader has read. A framed page that nobody
// has read, or whose text changed since, is not built (store.ts leaves its record out). The same holds for a tension card, and for a page
// that needs a frame and has none. This file needs no npm package: the graph database and the media tools ask it too.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { records } from '../../tools/check/lib.ts';
import { ROOT } from '../../tools/lib/paths.ts';
import { schema } from '../../tools/lib/schema.ts';
import type { Link } from '../../tools/ingest/lib/pictures.ts';
import { copiedFromIm, type Rec } from '../../tools/ingest/lib/types.ts';
import { authorName, isReader, lineFaults, roleFault, sameReader, type Second } from '../../tools/safety/never-shown/review-line.ts';
import { altOf } from './labels.ts';
import { idOfAddress, ownHosts } from './address.ts';
import { leavesOf } from './leaves.ts';
import { partAt } from './source-parts.ts';
import { hasString, t } from './strings.ts';

/** One frame of a museum, for one record or one story. */
export type Frame = {
  /** The slug of the frame; the record carries it in `x.frame`. Several pages of one subject may share it. */
  frame: string;
  /** A to G (`kinds`). */
  kind: string;
  /** Which order of section 4 holds; only where the kind may have several. */
  order?: string;
  /** Every label of the page, in the order of the page. */
  labels: string[];
  /** The words that the museum's own voice does not use on this page. */
  left_to_others: string[];
  /** The record of the calmer page to which the last line of the page leads. */
  way_out: string;
};
export type Perspectives = {
  forms: Record<string, string[]>;
  /** How an account begins that has no source because the museum found none. */
  stated_gap: string;
  orders: Record<string, { about: string; steps: string[][] }>;
  kinds: Record<string, { name: string; orders: string[] }>;
  /** The kinds of event and the flags whose record, when the museum has a text of its own on it, must stand under a frame. */
  needs_frame: { kinds: string[]; flags: string[] };
  /** The questions of the second reader (section 9), each with the answers that let a page through. */
  review: Record<string, { question: string; answers: Record<string, string> }>;
  /** The closed list of the museum. */
  labels: string[];
  frames: Record<string, Frame>;
};
export const PERSPECTIVES_FILE = 'schema/perspectives.json';
export const perspectives = (): Perspectives => schema<Perspectives>('perspectives');
/** The frame of a record or a story, or nothing. */
export const frameOf = (id: string): Frame | undefined => { const { frames } = perspectives(); return Object.hasOwn(frames, id) ? frames[id] : undefined; };

/** The form of a label ("official") and whom it names ("Testland"); nothing for a text that has no form of the schema. */
export function formOf(label: string, forms: Perspectives['forms']): { form: string; who?: string } | undefined {
  const text = label.normalize('NFC').replace(/’/g, "'");
  for (const [form, texts] of Object.entries(forms)) for (const pattern of texts) {
    const [before = '', after] = pattern.split('{0}');
    if (after === undefined) { if (text === before) return { form }; continue; }
    const who = text.slice(before.length, text.length - after.length);
    if (text.startsWith(before) && text.endsWith(after) && text.length > before.length + after.length && who === who.trim()) return { form, who };
  }
  return undefined;
}

/** The order that holds for a frame, by name, or nothing where the frame has to state it. */
export const orderOf = (f: Pick<Frame, 'kind' | 'order'>, p: Perspectives): string | undefined => {
  const may = p.kinds[f.kind]?.orders ?? [];
  return f.order === undefined ? (may.length === 1 ? may[0] : undefined) : may.includes(f.order) ? f.order : undefined;
};
/** The place of a label in an order: the number of its step, or -1 where the order has no place for it. "community:Sunni" is a label of that form whose holder is named with the word. */
export function stepOf(label: string, steps: readonly string[][], forms: Perspectives['forms']): number {
  const at = formOf(label, forms);
  if (!at) return -1;
  return steps.findIndex((step) => step.some((s) => { const [form, word] = s.split(':'); return form === at.form && (!word || ownWord(at.who ?? '', word)); }));
}
/** True when a name holds the word as a word of its own: not inside another word ("Sunnite"), not as a part of a compound and not denied ("non-Sunni", "non Sunni"). */
const ownWord = (name: string, word: string): boolean => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?<![\\p{L}\\p{N}]\\s?\\p{Pd}\\s?)(?<!(?:^|[^\\p{L}])(?:non|not)\\s+)${word}(?![\\p{L}\\p{M}\\p{N}])(?!\\p{Pd}\\p{L})`, 'iu').test(name);

// ---- The texts --------------------------------------------------------------------------------------------------

/** One matter: the agreed core, the labelled accounts, and what stands after them. A part of a story has the same fields. */
export type Matter = { text: string; views: { label: string; text: string }[]; after: string };
const DIRECTIVE = /^::\s*([a-z]+)\s*(.*?)\s*$/;
export const hasViews = (body: string): boolean => /^::/m.test(body);

/**
 * Cuts the account of a framed record as a part of a story is cut (story.ts): the text before the first `:: view <label>` is the agreed
 * core, each `:: view` starts one account, and text after `:: end` stands after them. No other directive has a place in an account.
 */
export function splitViews(body: string, file: string): Matter {
  const out: Matter = { text: '', views: [], after: '' };
  let view: Matter['views'][number] | undefined;
  const lines = body.split('\n');
  const free = (l: string | undefined) => l === undefined || !l.trim() || DIRECTIVE.test(l);
  lines.forEach((line, i) => {
    const d = DIRECTIVE.exec(line);
    if (!d) {
      if (view) view.text += `${line}\n`; else if (out.views.length) out.after += `${line}\n`; else out.text += `${line}\n`;
      return;
    }
    if (!free(lines[i - 1]) || !free(lines[i + 1])) throw new Error(`${file}: leave an empty line between "${line}" and the text`);
    const [, name, value] = d;
    if (name === 'view' && value) out.views.push(view = { label: value, text: '' });
    else if (name === 'end' && view) view = undefined;
    else throw new Error(`${file}: "${line}" has no place in the account of a record: only ":: view <label>", and ":: end" after a view`);
  });
  return { text: out.text.trim(), after: out.after.trim(), views: out.views.map((v) => ({ label: v.label, text: v.text.trim() })) };
}

/** True for an account that begins as a stated gap does, in the right form or in another one. */
export const startsAsGap = (text: string, phrase = perspectives().stated_gap): boolean => text.trim().replace(/\s+/g, ' ').startsWith(phrase);
/** A name as a gap may hold it: letters, spaces and apostrophes, a hyphen inside a word, a full stop behind a short form of one or two letters ("St. Thomas", "U.S. Army"), 80 signs at most. */
const GROUP = /^(?=.{1,80}$)[\p{L}\p{M}]+(?:(?: |(?<=(?:^|[ .])\p{L}{1,2})\. ?|[-']|' )[\p{L}\p{M}]+)*'?$/u;
/**
 * True for a stated gap: the whole account is one sentence, this beginning, the name of whose account is missing, and a full stop. The name is the one of the label ("The
 * Gammans' own account" gives "the Gammans"), so nothing else can stand in the sentence. A label that names nobody ("Academic consensus") has no gap.
 */
export function isGap(text: string, label: string, { stated_gap, forms }: Pick<Perspectives, 'stated_gap' | 'forms'> = perspectives()): boolean {
  const who = formOf(label, forms)?.who;
  if (!who || !GROUP.test(who)) return false;
  const said = text.normalize('NFC').replace(/’/g, "'").trim().replace(/[ \t]*\r?\n[ \t]*(?=\S)/g, ' ');
  return [who, who.replace(/^The /, 'the '), `the ${who}`].some((name) => said === `${stated_gap} ${name}.`);
}
/** The accounts of a text, of a record or of a story, that say that the museum found no text, in the right form or in another one: the second reader answers for each. */
export const gapsOf = (text: string): number => [...text.matchAll(/^::\s*view\s.*\n([\s\S]*?)(?=^::|^#{1,6} |$(?![\s\S]))/gm)].filter((m) => startsAsGap(m[1]!)).length;

/** The file with the text of a record or a story. */
export const textFile = (id: string): string => `content/en/${id}.md`;
export const textOf = (id: string): string | undefined => { const f = join(ROOT, textFile(id)); return existsSync(f) ? readFileSync(f, 'utf8') : undefined; };

// ---- What needs a frame -----------------------------------------------------------------------------------------

/** A story as a file: its id, its title, its text, and the records that it names, by a directive or by a link of any form; `told` are those of the directives alone. */
export type StoryFile = { id: string; title: string; text: string; names: ReadonlySet<string>; told: ReadonlySet<string> };
export function storyFile(slug: string, text: string): StoryFile {
  const names = new Set<string>();
  for (const m of text.matchAll(/^::\s*(?:see|place|period|picture)\s+(.*)$/gm)) for (const id of m[1]!.split(',')) if (id.trim()) names.add(id.trim());
  const told = new Set(names);
  // An address at a host of the museum is an address of the museum; one at any other host is not.
  const here = text.replace(/https?:\/\/([^/\s)>]+)[^\s)>]*/gi, (whole, host: string) => (ownHosts().includes(host.toLowerCase()) ? ` ${whole.slice(whole.indexOf(host) + host.length)}` : ' '));
  for (const m of here.matchAll(/(?<![\w-])\/[a-z0-9-]+\/[a-z0-9-]+(?=[/\s)>"'?#]|$)/gm)) { const id = idOfAddress(`${m[0]}/`); if (id) names.add(id); }
  return { id: `story/${slug}`, title: /^title:\s*(.+?)\s*$/m.exec(text)?.[1] ?? slug, text, names, told };
}
export function storyFiles(): StoryFile[] {
  const dir = join(ROOT, 'content', 'en', 'story');
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md') && !f.startsWith('.')).sort().map((f) => storyFile(f.slice(0, -3), readFileSync(join(dir, f), 'utf8'))) : [];
}

type Matters = Pick<Rec, 'id' | 'kind' | 'flags'>;
const isEvent = (id: string): boolean => id.startsWith('event/');
const painful = (rec: Matters, need: Perspectives['needs_frame']): boolean => (isEvent(rec.id) && need.kinds.includes(rec.kind)) || Boolean(rec.flags?.some((f) => need.flags.includes(f)));
/** True for a record of the museum's own that tells of mass violence, of a forced movement, or of contested matter. A record copied from islam.museum has that museum's words. */
export const needsFrame = (rec: Matters & Pick<Rec, 'own'> & Partial<Pick<Rec, 'prov'>>, need = perspectives().needs_frame): boolean => !copiedFromIm(rec) && painful(rec, need);
/** True for an event of that kind, whoever owns the record: a story that tells of it is the museum's own text. A place or a person puts no story under a frame. */
export const painfulEvent = (rec: Matters, need = perspectives().needs_frame): boolean => isEvent(rec.id) && painful(rec, need);
/**
 * The pages that need a frame and have none, each with the text that asks for it.
 * - A story that names a painful event in a directive (`:: see`), whoever owns the event and whether or not the event has a frame.
 * - A record of the museum's own that needs one and has a text of the museum: a file, a summary, or, for an event, a story without a frame that names it in any
 *   way; that story goes with it. A story under a frame of its own may name a record that has no text.
 */
export function unframedPages(recs: Iterable<Rec>, stories: readonly StoryFile[] = storyFiles(), p: Pick<Perspectives, 'frames' | 'needs_frame'> = perspectives(), hasText = (id: string) => existsSync(join(ROOT, textFile(id)))): Map<string, string> {
  const out = new Map<string, string>();
  const open = stories.filter((s) => !Object.hasOwn(p.frames, s.id));
  for (const r of recs) {
    if (r.id.startsWith('story/') || !painful(r, p.needs_frame)) continue;
    const event = isEvent(r.id);
    const why = `the record ${r.id}, which it names`;
    if (event) for (const s of open) if (s.told.has(r.id)) out.set(s.id, why);
    if (copiedFromIm(r) || Object.hasOwn(p.frames, r.id)) continue;
    const told = event ? open.filter((s) => s.names.has(r.id)) : [];
    const text = hasText(r.id) ? textFile(r.id) : String(r.x?.summary ?? '').trim() ? 'its summary' : told[0] ? textFile(told[0].id) : undefined;
    if (!text) continue;
    out.set(r.id, text);
    for (const s of told) out.set(s.id, why);
  }
  return out;
}

// ---- The text that a reader gets --------------------------------------------------------------------------------

/** What a page takes from other records: a record by its id, the picture links, and what names a record. */
export type Around = { rec: (id: string) => Rec | undefined; links: readonly Link[]; into: (id: string) => readonly string[] };
export function around(byId: ReadonlyMap<string, Rec>, links: readonly Link[], stories: readonly StoryFile[] = storyFiles()): Around {
  let into: Map<string, string[]> | undefined;
  const index = () => {
    const at = new Map<string, string[]>();
    const add = (id: string, line: string) => { const l = at.get(id); if (!l) at.set(id, [line]); else if (!l.includes(line)) l.push(line); };
    // The records of the stories come from their files: the graph database has none.
    for (const r of byId.values()) {
      if (r.id.startsWith('story/')) continue;
      for (const [p, id, more] of r.rel ?? []) add(id, `${named(r.id, byId.get(r.id))}: ${relation(p)}${extra(more)}`);
      for (const s of r.stops ?? []) if (s.id) add(s.id, `${named(r.id, r)}: a stop`);
    }
    for (const s of stories) for (const id of s.names) add(id, `${s.title} (${s.id})`);
    for (const l of at.values()) l.sort();
    return at;
  };
  return { rec: (id) => byId.get(id), links, into: (id) => (into ??= index()).get(id) ?? [] };
}

const named = (id: string, r: Pick<Rec, 'label'> | undefined): string => `${r?.label ?? '(no such record)'} (${id})`;
const extra = (v: unknown): string => (v && typeof v === 'object' && Object.keys(v).length ? ` ${JSON.stringify(v)}` : '');
const relation = (p: string): string => { const key = `relation.${p}`; return hasString(key) ? t(key) : (schema('predicates').predicates as Record<string, { out: string }>)[p]?.out ?? p; };
function printedKind(rec: Pick<Rec, 'id' | 'kind'>): string {
  const cls = rec.id.slice(0, rec.id.indexOf('/'));
  const key = `kind.${cls}.${rec.kind}`;
  return hasString(key) ? t(key) : (schema('kinds').kinds as Record<string, Record<string, string[]>>)[cls]?.[rec.kind]?.[0] ?? rec.kind;
}

/** A picture as a page shows it: its caption, its alt text, its file, its credit and its licence. */
function pictureLines(id: string, m: Rec | undefined): string[] {
  if (!m) return [`- ${named(id, m)}`];
  const more = m as Rec & Record<string, unknown>;
  // The hash of the picture where the record holds one: another picture under the old name is then another text.
  const hash = m.x?.sha256;
  const file: [string, unknown][] = typeof hash === 'string' && hash ? [['file, by its SHA-256', hash]] : [['file, by its name and size alone (the record holds no hash)', more.file ?? m.x?.base]];
  const said: [string, unknown][] = [['alt text and description', altOf(m)], ['other titles', m.names?.map((n) => n.t).join('; ')], ...file, ['film, sound or model', more.play],
    ['credit', more.credit], ['licence', [more.lic, ...(m.facts ?? []).filter((f) => f.k === 'licence').map((f) => f.v), m.x?.licence_url].filter(Boolean).join('; ')],
    ['page', more.page], ['original', m.src[0]?.url], ['flags', m.flags?.join(', ')]];
  return [`- ${named(id, m)}`, ...said.filter(([, v]) => v).map(([k, v]) => `  ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)];
}

const CITES = /\{cite:([a-z0-9-]+)(?:\s+([^}]*))?\}/g;
/** The sources of a text as the page lists them: title, place in the source, and the address that the note opens. */
function citedLines(texts: readonly string[], cites: string | null, rec: Around['rec']): string[] {
  const leaves = leavesOf(cites);
  const out = new Set<string>();
  for (const text of texts) for (const [, slug, words] of text.matchAll(CITES)) {
    const loc = (words ?? '').replace(/".*?"/g, '').trim();
    const at = /^v\.(\S+)\s+p\.(\d+)$/.exec(loc);
    const part = at ? partAt(`source/${slug}`, at[1], Number(at[2])) : undefined;
    const id = part?.id ?? `source/${slug}`;
    out.add(`- ${[named(id, rec(id)), part?.loc ?? loc, part?.url ?? leaves.get(`source/${slug}|${loc}`) ?? ''].filter(Boolean).join(', ')}`);
  }
  return [...out];
}

/**
 * The text of a framed page as a reader gets it: everything that the page prints of its own record, with the captions of its pictures, the titles of its sources,
 * the addresses of its citations and the names of the records that it names or that name it; then its account; for a story, its file. What the build works
 * out for every page alike (the chapter, the neighbours in time, what lies near, the books of the library) is not in it, and the flag `below-floor` neither: it goes
 * when the readers have read, and what they read must still be the same text.
 */
export function pageText(rec: Rec, text: string | undefined, a: Around): string {
  const out: string[] = [];
  const part = (title: string, lines: readonly string[]) => { if (lines.length) out.push(`${title}:`, ...lines, ''); };
  const line = (title: string, v: unknown) => { if (v !== undefined && v !== '') out.push(`${title}: ${typeof v === 'string' ? v : JSON.stringify(v)}`); };
  const story = rec.id.startsWith('story/');
  const file = story ? storyFile(rec.id.slice(6), text ?? '') : undefined;
  const of = (k: string): unknown => (rec as unknown as Record<string, unknown>)[k];
  out.push(`Page: ${rec.id}`);
  line('Title', rec.label); line('Kind', printedKind(rec)); line('Description', rec.desc);
  if (!story) {
    line('Line on this museum', rec.tie); line('Start', rec.start); line('End', rec.end); line('Position', rec.geo); line('Kind of position', of('geop'));
    line('Kept by the museum', rec.own); line('Flags', rec.flags?.filter((f) => f !== 'below-floor').join(', ')); line('Identifiers', rec.ext);
    line('Summary', rec.x?.summary);
  }
  out.push('');
  if (!story) {
    part('Names', (rec.names ?? []).map((n) => `- ${n.t}${extra({ ...n, t: undefined })}`));
    part('Facts', (rec.facts ?? []).map((f) => `- ${f.k}: ${f.v}${extra({ ...f, k: undefined, v: undefined })}`));
    part('Connections', (rec.rel ?? []).map(([p, id, more]) => `- ${relation(p)}: ${named(id, a.rec(id))}${extra(more)}`));
    part('Stops', (rec.stops ?? []).map((s) => `- ${s.id ? named(s.id, a.rec(s.id)) : s.t}${extra({ ...s, id: undefined, t: undefined })}`));
    part('Lines of the chapters', Object.entries((rec.x?.chapter_lines ?? {}) as Record<string, string>).map(([id, says]) => `- ${named(id, a.rec(id))}: ${says}`));
    const nothing = (rec.x?.chapter_none ?? []) as string[];
    if (nothing.length) part('Chapters for which the page says that the museum holds nothing yet', nothing.map((id) => `- ${named(id, a.rec(id))}`));
  } else part('Records that it names', [...file!.names].filter((id) => !id.startsWith('media/')).sort().map((id) => `- ${named(id, a.rec(id))}`));
  part('Named by', a.into(rec.id).map((l) => `- ${l}`));
  const pictures = story ? [...file!.names].filter((id) => id.startsWith('media/')) : [...(rec.img ?? []), ...a.links.filter((l) => l.id === rec.id).flatMap((l) => l.img)];
  part('Pictures', [...new Set(pictures)].flatMap((id) => pictureLines(id, a.rec(id))));
  const cites = join(ROOT, textFile(rec.id).replace(/\.md$/, '.cites.json'));
  part('Sources of the text', citedLines([text ?? '', ...(story ? [] : [String(rec.x?.summary ?? ''), rec.desc ?? '', rec.tie ?? ''])], text !== undefined && existsSync(cites) ? readFileSync(cites, 'utf8') : null, a.rec));
  if (!story) part('Sources of the record', rec.src.map(({ id, ...s }, i) => `- ${i}. ${named(id, a.rec(id))}${extra(s)}`));
  const way = frameOf(rec.id)?.way_out;
  if (way) out.push(`Way out: ${named(way, a.rec(way))}`, '');
  return `${out.join('\n')}\n${text ?? ''}`;
}
export const pageHash = (text: string): string => createHash('sha256').update(text.normalize('NFC')).digest('hex');

// ---- The second reader ------------------------------------------------------------------------------------------

/** The five questions of section 9, by the key of their answer. */
export const QUESTIONS = ['left_out', 'labels', 'own_voice', 'hard_block', 'pictures'] as const;
/** A line of content/reviews/pages.json. Each answer is one of the closed list (`review` of schema/perspectives.json), and `note` says which sources the reader opened. */
export type PageReview = { id: string; reader: string; date: string; saw: string; answers: Record<(typeof QUESTIONS)[number], string>; note: string; second: Second };
export const PAGE_REVIEWS = 'content/reviews/pages.json';
export const NOTE_LENGTH = 40;

/** Who wrote a text and changed it, each with a role (a name without one is the writer or the reviser), and the last day on which somebody did. */
export type Authors = { by: string[]; since: string };
export function authorsOf(text: string | undefined): Authors {
  const front = /^---\n([\s\S]*?)\n---\n/.exec(text ?? '')?.[1] ?? '';
  const revised = [...front.matchAll(/^revised:\s*(.+?),\s*(\d{4}-\d{2}-\d{2})\s*$/gm)];
  const days = [/^written:\s*(\S+)/m.exec(front)?.[1], ...revised.map((m) => m[2])].filter((d): d is string => Boolean(d)).sort();
  return { by: [...[...front.matchAll(/^by:\s*(.+?)\s*$/gm)].map((m) => authorName(m[1]!)), ...revised.map((m) => authorName(m[1]!, 'reviser'))], since: days.at(-1) ?? '' };
}
/** The writers of a page, from its file, or of a tension card, from the card. */
const writersOf = (id: string): Authors => {
  if (!id.startsWith('tension/')) return authorsOf(textOf(id));
  const c = tensions().get(id.slice('tension/'.length));
  return { by: typeof c?.by === 'string' ? [authorName(c.by)] : [], since: typeof c?.written === 'string' ? c.written : '' };
};
/** The latest day that it is anywhere on the earth: a reader east of the machine that checks is not in the future. */
const today = (): string => new Date(Date.now() + 14 * 3_600_000).toISOString().slice(0, 10);

/** Reads the list: the sound lines, and one sentence for each mistake. A line with a mistake lets no page through. Pure, but for the texts that `authors` reads. */
export function parsePageReviews(text: string | undefined, authors: (id: string) => Authors = writersOf, day = today(), review = perspectives().review,
  gaps: (id: string) => number = (id) => (id.startsWith('tension/') ? 0 : gapsOf(textOf(id) ?? ''))): { entries: PageReview[]; problems: string[] } {
  if (text === undefined) return { entries: [], problems: [] };
  let value: { v?: unknown; reviewed?: unknown } | null;
  try { value = JSON.parse(text); } catch { return { entries: [], problems: ['the file is not JSON'] }; }
  if (value?.v !== 1 || !Array.isArray(value.reviewed)) return { entries: [], problems: [`the file is not { "v": 1, "reviewed": [{ "id", "reader", "date", "saw", "answers": { ${QUESTIONS.map((q) => `"${q}"`).join(', ')} }, "note", "second": { "reader", "date" } }] }`] };
  const entries: PageReview[] = [];
  const problems: string[] = [];
  const seen = new Set<string>();
  value.reviewed.forEach((e: Partial<PageReview> | null, i) => {
    if (typeof e?.id !== 'string') { problems.push(`line ${i + 1}: "id" must be the id of a framed record or story, or of a tension card ("tension/<slug>")`); return; }
    if (seen.has(e.id)) { problems.push(`line ${i + 1}: ${e.id} is there twice`); return; }
    seen.add(e.id);
    const faults = lineFaults({ ...e, reason: e.note }).filter((f) => !f.startsWith('"reason"') && !f.startsWith('"saw"'));
    if (typeof e.saw !== 'string' || !/^[0-9a-f]{64}$/.test(e.saw)) faults.push('"saw" must be the SHA-256 of the text that was read');
    if (lineFaults({ reason: e.note }).some((f) => f.startsWith('"reason"')) || e.note!.trim().length < NOTE_LENGTH) faults.push(`"note" must say in ${NOTE_LENGTH} characters or more which sources the reader opened`);
    for (const q of QUESTIONS) {
      const may = Object.keys(review[q]?.answers ?? {});
      if (typeof e.answers?.[q] !== 'string' || !may.includes(e.answers[q])) faults.push(`the answer "${q}" must be one of ${may.join(', ')}`);
    }
    for (const k of Object.keys(e.answers ?? {})) if (!(QUESTIONS as readonly string[]).includes(k)) faults.push(`"${k}" is none of the questions ${QUESTIONS.join(', ')}`);
    if (e.answers?.left_out !== 'gap-stated' && gaps(e.id)) faults.push('an account of the page says that the museum has found no published text, so the answer "left_out" must be gap-stated');
    for (const [who, key] of [[e.reader, 'reader'], [e.second?.reader, 'second.reader']] as const) { const f = isReader(who) ? roleFault(who, key) : undefined; if (f) faults.push(f); }
    const { by, since } = authors(e.id);
    for (const [who, day_, what] of [[e.reader, e.date, 'the reader'], [e.second?.reader, e.second?.date, 'the second reader']] as const) {
      if (typeof who === 'string' && by.some((b) => sameReader(b, who))) faults.push(`${what} wrote the text or a part of it: a page is read by somebody else`);
      if (typeof day_ === 'string' && since && day_ < since) faults.push(`${what} read the page before its text was written (${since})`);
      if (typeof day_ === 'string' && day_ > day) faults.push(`the day of ${what} lies in the future`);
    }
    if (faults.length) problems.push(...faults.map((f) => `line ${i + 1}: ${e.id}: ${f}`)); else entries.push(e as PageReview);
  });
  return { entries, problems };
}
export const readPageReviews = () => { const f = join(ROOT, PAGE_REVIEWS); return parsePageReviews(existsSync(f) ? readFileSync(f, 'utf8') : undefined); };

let asRead = false;
/** From here on this process takes every page and card as read. Only the count of the addresses that wait (tools/check/waiting.ts) calls it, in a process that writes no file. */
export const takeAllAsRead = (): void => { asRead = true; };
/** Whether this process takes them so. */
export const allAsRead = (): boolean => asRead;
/** Why a page is not built: it needs a frame and has none, nobody has read it, or its text is another one than the text that was read. */
export type Unread = 'unframed' | 'unread' | 'changed';
const stateOf = (id: string, text: () => string, read: readonly PageReview[]): Unread | undefined => {
  if (asRead) return undefined;
  const line = read.find((e) => e.id === id);
  return !line ? 'unread' : line.saw !== pageHash(text()) ? 'changed' : undefined;
};
/** The pages of the museum that are not built, by id. `byId` holds the records as data/ has them. A frame without a record is a fault of the check `frames` and no page. */
export function unreadPages(byId: ReadonlyMap<string, Rec>, links: () => readonly Link[], p: Pick<Perspectives, 'frames' | 'needs_frame'> = perspectives(), read: readonly PageReview[] = readPageReviews().entries): Map<string, Unread> {
  if (asRead) return new Map();
  const stories = storyFiles();
  const out = new Map<string, Unread>([...unframedPages(byId.values(), stories, p).keys()].filter((id) => byId.has(id)).map((id) => [id, 'unframed']));
  const ids = Object.keys(p.frames).filter((id) => byId.has(id));
  if (!ids.length) return out;
  const a = around(byId, links(), stories);
  for (const id of ids) { const state = stateOf(id, () => pageText(byId.get(id)!, textOf(id), a), read); if (state) out.set(id, state); }
  return out;
}

type Ties = Pick<Rec, 'rel' | 'stops' | 'x'>;
/** `x` without the lines of the ages whose page waits (ingest/unit-lines.json), and without the numbers of their sources; undefined when none does. */
function linesLeft(x: Rec['x'], unread: { has: (id: string) => boolean }): Rec['x'] | undefined {
  const isMap = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
  const less = (v: unknown) => (isMap(v) ? Object.fromEntries(Object.entries(v).filter(([id]) => !unread.has(id))) : v);
  const none = x?.chapter_none as string[] | undefined;
  if (!x || ![...(isMap(x.chapter_lines) ? Object.keys(x.chapter_lines) : []), ...(none ?? [])].some((id) => unread.has(id))) return undefined;
  return { ...x, ...(x.chapter_lines ? { chapter_lines: less(x.chapter_lines) } : {}), ...(none ? { chapter_none: none.filter((id) => !unread.has(id)) } : {}),
    ...(isMap(x.s) && x.s.chapter_lines !== undefined ? { s: { ...x.s, chapter_lines: less(x.s.chapter_lines) } } : {}) };
}
/** A record without its edges to pages that are not built, without its stops there and without its lines of such an age: a page that waits leaves no trace. The check `second-reader` names the stops that wait. */
export function withoutUnread<T extends Ties>(r: T, unread: { has: (id: string) => boolean }): T {
  const x = linesLeft(r.x, unread);
  if (!x && !r.rel?.some((e) => unread.has(e[1])) && !r.stops?.some((s) => s.id && unread.has(s.id))) return r;
  return { ...r, ...(r.rel ? { rel: r.rel.filter((e) => !unread.has(e[1])) } : {}), ...(r.stops ? { stops: r.stops.filter((s) => !s.id || !unread.has(s.id)) } : {}), ...(x ? { x } : {}) };
}

/**
 * Takes every page that is not built out of the records, with the edges to it and the pictures that no other record shows, and returns what it
 * took. A place that waits is still the place of another record: that record keeps the edge under `away`, and its page says the name without a link.
 * The build of the site (store.ts), the graph database (tools/graph/project.ts) and the media tools (tools/media/lib/unread.ts) all ask this,
 * before anything is derived from the records.
 */
export function leaveOutUnread<T extends Rec>(byId: Map<string, T>, links: () => readonly Link[], read?: PageReview[]): Map<string, T> {
  const unread = new Map([...unreadPages(byId, links, undefined, read).keys()].map((id) => [id, byId.get(id)!]));
  if (!unread.size) return unread;
  // A picture belongs to these pages when one of them shows it, by its own list or by a link, or when it is a picture of one. It stays when a public record shows it.
  const theirs = new Set<string>();
  const shown = new Set<string>();
  for (const r of [...byId.values(), ...links()]) for (const m of r.img ?? []) (unread.has(r.id) ? theirs : shown).add(m);
  for (const r of byId.values()) if (r.id.startsWith('media/') && r.rel?.some((e) => e[0] === 'depicts' && unread.has(e[1]))) theirs.add(r.id);
  for (const m of theirs) { const r = byId.get(m); if (r && !shown.has(m)) unread.set(m, r); }
  for (const id of unread.keys()) byId.delete(id);
  for (const r of byId.values()) {
    const away = (r.rel ?? []).flatMap((e): [string, string][] => (e[1].startsWith('place/') && unread.has(e[1]) ? [[e[0], e[1]]] : []));
    Object.assign(r, withoutUnread(r, unread), away.length ? { away } : {});
  }
  return unread;
}

// ---- The tension cards ------------------------------------------------------------------------------------------

/** One fact that is read in two ways or more (section 8), with its writer and the day. No reading is marked as right, and the form has no key for it. */
export type Tension = { by: string; written: string; question: string; agreed: string; open: string; readings: { label: string; says: string; sources: string[] }[] };
export const TENSIONS = 'content/tensions';
/** All cards of the museum by slug, in the order of the names of their files. A page asks `openTensions`. */
export function tensions(): Map<string, Tension> {
  const dir = join(ROOT, TENSIONS);
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json') && !f.startsWith('.')).sort() : [];
  return new Map(files.map((f) => { try { return [f.slice(0, -5), JSON.parse(readFileSync(join(dir, f), 'utf8')) as Tension]; } catch (e) { throw new Error(`${TENSIONS}/${f} is no JSON: ${(e as Error).message}`); } }));
}

/** The text of a card as a reader gets it, with the titles of its sources. */
export function cardText(slug: string, c: Tension, rec: Around['rec']): string {
  return [`Card: ${cardId(slug)}`, `Written: ${c.by}, ${c.written}`, `Question: ${c.question}`, `Agreed: ${c.agreed}`, `Open: ${c.open}`, '',
    ...(c.readings ?? []).flatMap((r) => [`${r.label}: ${r.says}`, ...(r.sources ?? []).map((id) => `- ${named(id, rec(id))}`), ''])].join('\n');
}
/** The id by which content/reviews/pages.json names a card. */
export const cardId = (slug: string): string => `tension/${slug}`;
let titles: Map<string, Rec> | undefined;
const source = (id: string): Rec | undefined => (titles ??= new Map([...records(['source'])].map(({ rec }) => [rec.id, rec]))).get(id);
/** The cards that no page shows, by their id: a card needs a line of the second reader as a framed page does. */
export function waitingCards(read: readonly PageReview[] = readPageReviews().entries, cards = tensions(), rec: Around['rec'] = source): Map<string, Unread> {
  return new Map([...cards].flatMap(([slug, c]) => { const state = stateOf(cardId(slug), () => cardText(slug, c, rec), read); return state ? [[cardId(slug), state] as const] : []; }));
}
let open: Map<string, Tension> | undefined;
/** The cards that have been read: the only ones that a page, a list or an index may show. */
export function openTensions(): Map<string, Tension> {
  if (!open) { const waits = waitingCards(); open = new Map([...tensions()].filter(([slug]) => !waits.has(cardId(slug)))); }
  return open;
}
