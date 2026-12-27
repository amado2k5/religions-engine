// check:own-voice. A word that carries a judgment belongs to the one who uses it (docs/engineering/08-editorial-method.md, section 5), and the
// museum uses no adjective of feeling. The museum speaks itself in its strings, the titles and lines of its chapters, the names of its classes and
// kinds, in what it wrote on its own records, in its texts and stories outside labelled accounts and quotations, and in its tension cards: none of
// them holds a word of schema/own-voice.json.
//
// The label of a record is a name, and an import brings thousands. A label with such a word is a fault at once on a page of a frame; any other
// waits for a decision (another label, or a line in `names`), and the launch check asks for it. The list: node tools/check/own-voice.ts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { frameOf, needsFrame, tensions, TENSIONS, unframedPages } from '../../site/lib/frames.ts';
import { hasString, strings } from '../../site/lib/strings.ts';
import { schemaWords } from '../../site/lib/store.ts';
import { country } from '../lib/config.mjs';
import { museumSchema, schema } from '../lib/schema.ts';
import { copiedFromIm, type Rec } from '../ingest/lib/types.ts';
import { records, ROOT, trackedFiles, type Check, type Problem } from './lib.ts';

export type OwnVoice = { words: string[]; feeling: string[]; names: { name: string; why: string }[] };
/** One text of the museum's own voice: the file, what it is there, and the words. */
export type Said = { file: string; what: string; text: string };

/** The listed word as a whole word, in any letter case, and its plain plural ("coups"). */
export const wordRe = (words: readonly string[]) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${words.map((w) => w.normalize('NFC').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})s?(?![\\p{L}\\p{M}\\p{N}])`, 'iu');

/** The words of both lists: those that carry a judgment and the adjectives of feeling. */
const listed = ({ words, feeling }: Pick<OwnVoice, 'words' | 'feeling'>): string[] => [...words, ...(feeling ?? [])];

/** What is wrong with the exceptions: each is a name of several words with a capital letter, which holds a listed word, and says why. */
export function nameFaults(list: OwnVoice): string[] {
  const { names } = list;
  const re = wordRe(listed(list));
  return names.flatMap(({ name, why }) => {
    const at = `the name ${JSON.stringify(name ?? '')}`;
    if (typeof name !== 'string' || !re.test(name.normalize('NFC'))) return [`${at} holds no word of the list, so it needs no exception`];
    const out: string[] = [];
    if (name.trim() !== name || !/\s/.test(name) || !/\p{Lu}/u.test(name)) out.push(`${at} is no settled name: a name has more than one word, and a capital letter`);
    if (typeof why !== 'string' || !why.trim()) out.push(`${at} has no reason ("why")`);
    return out;
  });
}

/**
 * The rule on armed groups as the founder approved it, word for word (E25, number 12). It says which list the museum asks, so it holds a word that the museum's own
 * voice does not use. It may stand whole and unchanged, and in no other form: a museum that shortens or changes it is read like any other text.
 */
export const FOUNDERS_SENTENCE = 'This museum names an armed group of the modern period only if it became a government, an army or a legal party, or signed a published agreement with a state, and no official list of terrorist organisations holds it. For every other group it tells what was done, where, when and to whom.';
/**
 * The sentences that the founder decided for one museum on 26 December 2026 (its frames, section 4; the exceptions follow E25, number 24). Each says which list holds a group.
 * The whole sentence, word for word, may stand in that museum. A changed word, a part of it, and the same sentence in another museum are read like any other text.
 */
export const DECIDED_SENTENCES: Readonly<Record<string, string>> = {
  turkey: 'Turkey, the United States and the European Union list this group as a terrorist organisation.',
  syria: 'The war was fought by the army and its allies, by armed opposition groups, by Kurdish-led forces in the north-east, and by armed groups that the United Nations lists as terrorist.',
};
/** A sentence where a sentence can begin: at the start of a text or of a line, also of a list, or behind the end of another sentence. A citation in front of its full stop is gone by now, and has left a space. */
const whole = (sentence: string): RegExp => new RegExp(`(?<=^|\\n|[.!?:]\\s)(\\s*(?:[-*]\\s+|\\d+\\.\\s+)?)${sentence.slice(0, -1).split(' ').map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')}\\s*\\.(?=\\s|$)`, 'gu');
const WHOLE = whole(FOUNDERS_SENTENCE);
const DECIDED = new Map(Object.entries(DECIDED_SENTENCES).map(([slug, sentence]) => [slug, whole(sentence)]));

/** A text without the founder's sentence and the one that was decided for this museum, and without the settled names that hold a word of the list. */
export function withoutNames(text: string, names: OwnVoice['names'], slug: string = country().slug): string {
  let rest = text.normalize('NFC').replace(WHOLE, '$1 · ');
  const own = DECIDED.get(slug);
  if (own) rest = rest.replace(own, '$1 · ');
  for (const name of names.map((n) => n.name.normalize('NFC')).sort((a, b) => b.length - a.length)) rest = rest.split(name).join(' · ');
  return rest;
}

/** What the museum says itself in a piece of Markdown: without quotations, the markers of citations and the addresses of links. */
export const ownWords = (text: string): string => text.replace(/\{cite:[^{}]*\}/g, ' ').replace(/^[ \t]*>.*$/gm, ' ').replace(/^ {0,3}\[[^\]]+\]:.*$/gm, ' ')
  .replace(/\]\([^)]*\)/g, ']').replace(/\]\[[^\]]*\]/g, ']').replace(/<https?:[^>]*>/g, ' ').replace(/“[^”]*”|"[^"]*"/g, ' “” ');

/** The texts that hold a word of the list outside a settled name. */
export function voiceFaults(said: Iterable<Said>, list: OwnVoice, slug: string = country().slug): Problem[] {
  const re = wordRe(listed(list));
  const out: Problem[] = [];
  for (const { file, what, text } of said) {
    const plain = withoutNames(text, list.names, slug);
    const at = re.exec(plain);
    if (!at) continue;
    const from = Math.max(0, at.index - 60);
    out.push({ file, message: `${what} says "${at[0]}" in the museum's own voice ("${from ? '…' : ''}${plain.slice(from, from + 100)}"): the word belongs to the one who uses it, inside a labelled account. Say what happened in plain words` });
  }
  return out;
}

type Chapter = { id: string } & Partial<Record<(typeof TITLES)[number], unknown>>;
const TITLES = ['label', 'long', 'title', 'shown_start', 'shown_end'] as const;
const STRINGS = 'site/strings/en.json';

/** Every text of the museum's own voice, as it is printed: the words of the engine count where the museum has not replaced them. */
export function* ownVoice(): Generator<Said> {
  const { classes, kinds } = schemaWords();
  const kindKeys = new Set(Object.entries(kinds).flatMap(([cls, rows]) => Object.keys(rows).flatMap((k) => [`kind.${cls}.${k}`, `kind.${cls}.${k}.plural`])));
  for (const [key, text] of Object.entries(strings)) if (!kindKeys.has(key)) yield { file: STRINGS, what: `the string "${key}"`, text };
  for (const c of museumSchema<{ chapters?: Chapter[] }>('periods', {}).chapters ?? []) for (const k of TITLES) if (typeof c[k] === 'string') yield { file: 'schema/periods.json', what: `the "${k}" of ${c.id}`, text: c[k] };
  for (const [cls, c] of Object.entries(classes)) for (const k of ['label', 'plural'] as const) if (c[k]) yield { file: 'schema/classes.json', what: `the "${k}" of the class ${cls}`, text: c[k] };
  for (const [cls, rows] of Object.entries(kinds)) for (const [kind, words] of Object.entries(rows)) for (const [i, text] of words.entries()) {
    const key = `kind.${cls}.${kind}${i ? '.plural' : ''}`;
    yield hasString(key) ? { file: STRINGS, what: `the string "${key}"`, text } : { file: 'schema/kinds.json', what: `the printed kind of ${cls} (the string "${key}" of the museum replaces it)`, text };
  }
}

/** What the museum wrote on a record. A description that is the text of a source (`x.ds`), the words of the holder of a picture, the title of a source, and the texts of islam.museum are not its own. */
export function* recordVoice(rec: Rec, file: string): Generator<Said> {
  const cls = rec.id.slice(0, rec.id.indexOf('/'));
  const say = (what: string, v: unknown): Said[] => (typeof v === 'string' && v ? [{ file, what: `${what} of ${rec.id}`, text: ownWords(v) }] : []);
  if (!copiedFromIm(rec)) {
    if (rec.x?.ds === undefined && cls !== 'media' && cls !== 'source') yield* say('the description', rec.desc);
    yield* say('the summary', rec.x?.summary);
  }
  yield* say('the alt text', rec.x?.alt);
  yield* say('the line "tie"', rec.tie);
  for (const [chapter, line] of Object.entries((rec.x?.chapter_lines ?? {}) as Record<string, unknown>)) yield* say(`the line of ${chapter}`, line);
}

/** What the museum says itself in a text of content/en/: the title, the line, and each paragraph outside a labelled account and a quotation. */
export function* textVoice(text: string, file: string): Generator<Said> {
  const front = /^---\n([\s\S]*?)\n---\n/.exec(text);
  for (const k of ['title', 'line']) { const v = new RegExp(`^${k}:\\s*(.+)$`, 'm').exec(front?.[1] ?? '')?.[1]; if (v) yield { file, what: `the ${k}`, text: v }; }
  let inView = false;
  const own = (front ? text.slice(front[0].length) : text).split('\n').filter((l) => {
    if (/^::\s*view\b/.test(l)) inView = true;
    else if (/^::\s*end\b/.test(l) || /^##\s/.test(l)) inView = false;
    return !inView && !/^::/.test(l);
  }).join('\n');
  for (const p of own.split(/\n\s*\n/)) { const said = ownWords(p).trim(); if (said) yield { file, what: /^#/.test(said) ? 'a heading' : 'the text', text: said }; }
}

/** The texts of the records, of content/en/ and of the tension cards. The captions of films (`av`) are the words of those who speak. */
export function* writtenVoice(): Generator<Said> {
  for (const { file, rec } of records()) yield* recordVoice(rec, file);
  for (const file of trackedFiles()) if (/^content\/en\/(?!av\/).+\.md$/.test(file) && existsSync(join(ROOT, file))) yield* textVoice(readFileSync(join(ROOT, file), 'utf8'), file);
  for (const [slug, c] of tensions()) for (const k of ['question', 'agreed', 'open'] as const) if (typeof c[k] === 'string') yield { file: `${TENSIONS}/${slug}.json`, what: `"${k}" of the card`, text: ownWords(c[k]) };
}

/** The classes whose label is a title that somebody else gave: a book, a work, a picture. */
const TITLED = new Set(['source', 'work', 'media']);
export type Label = { id: string; label: string; file: string; line: number };
/** The labels of the museum's own records that hold a word of the lists and are no settled name (the title of a source, a work or a picture is its author's word): those of a page that has a frame or needs one (`now`), and the others (`waiting`). */
export function labelFaults(recs: Iterable<{ rec: Rec; file: string; line: number }>, list: OwnVoice, unframed: (recs: Rec[]) => { has: (id: string) => boolean } = unframedPages, framed: (id: string) => boolean = (id) => Boolean(frameOf(id))): { now: Label[]; waiting: Label[] } {
  const re = wordRe(listed(list));
  const hits: { rec: Rec; at: Label }[] = [];
  for (const { rec, file, line } of recs) if (!copiedFromIm(rec) && !TITLED.has(rec.id.slice(0, rec.id.indexOf('/'))) && re.test(withoutNames(rec.label, list.names))) hits.push({ rec, at: { id: rec.id, label: rec.label, file, line } });
  const need = unframed(hits.map((x) => x.rec).filter((r) => needsFrame(r)));
  const isNow = (id: string) => framed(id) || need.has(id);
  return { now: hits.filter((x) => isNow(x.rec.id)).map((x) => x.at), waiting: hits.filter((x) => !isNow(x.rec.id)).map((x) => x.at).sort((a, b) => (a.id < b.id ? -1 : 1)) };
}

export const LABELS_REPORT = 'reports/own-voice-labels.md';
/** The list of the labels that wait. An empty list is a file too: it says that nothing waits. */
export const labelsReport = (waiting: readonly Label[]): string => `# Labels that wait for a decision

Each label holds a word that the museum's own voice does not use (\`schema/own-voice.json\`). Give the record another label, or, where it is a settled name,
add the name with its reason to \`names\` in the museum's \`schema/own-voice.json\`. \`museum check:launch\` fails while one is left.
\`node tools/check/own-voice.ts\` of the engine writes this file.

${waiting.length ? waiting.map((l) => `- \`${l.id}\`: ${l.label}`).join('\n') : 'None.'}
`;
const labelProblem = ({ id, label, file, line }: Label): Problem => ({ file, line, message: `the label of ${id} ("${label.slice(0, 100)}") holds a word that the museum's own voice does not use: give it another label, or add the settled name with its reason to "names" of schema/own-voice.json` });

export const ownVoiceCheck: Check = {
  name: 'own-voice',
  about: 'no word that carries a judgment and no adjective of feeling in the museum\'s own voice: its strings, chapters, classes and kinds, records, texts and tension cards',
  run() {
    const list = schema<OwnVoice>('own-voice');
    const faults = nameFaults(list);
    ownVoiceCheck.note = undefined;
    if (faults.length) return faults.map((message) => ({ file: 'schema/own-voice.json', message }));
    const { now, waiting } = labelFaults(records(), list);
    const report = join(ROOT, LABELS_REPORT);
    const written = existsSync(report) ? readFileSync(report, 'utf8') === labelsReport(waiting) : !waiting.length;
    if (waiting.length || !written) ownVoiceCheck.note = `${waiting.length} labels wait for a decision, and the launch asks for them: ${LABELS_REPORT}${written ? '' : ' (not up to date: node tools/check/own-voice.ts writes it)'}`;
    return [...voiceFaults(ownVoice(), list), ...voiceFaults(writtenVoice(), list), ...now.map(labelProblem)];
  },
};

export const ownVoiceLaunchCheck: Check = {
  name: 'own-voice',
  about: 'every label of the museum\'s own records that holds a word of schema/own-voice.json has another label or is a settled name with its reason',
  run() { const { now, waiting } = labelFaults(records(), schema<OwnVoice>('own-voice')); return [...now, ...waiting].map(labelProblem); },
};

if (import.meta.main) {
  await import('../safety/guard.ts');
  const { waiting } = labelFaults(records(), schema<OwnVoice>('own-voice'));
  mkdirSync(join(ROOT, 'reports'), { recursive: true });
  writeFileSync(join(ROOT, LABELS_REPORT), labelsReport(waiting));
  console.log(`${LABELS_REPORT}: ${waiting.length} labels wait`);
}
