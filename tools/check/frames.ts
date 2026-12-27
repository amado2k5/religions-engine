// check:frames. A page of contested or painful history holds what its frame provides for and nothing else (docs/engineering/08-editorial-method.md):
//
//   1. schema/perspectives.json of the museum: every label has a form of the engine and stands in the closed list; the labels of a frame
//      stand in the order of section 4; two pages of one frame have one order.
//   2. Every record or story that it names carries the frame, has an agreed core with a source, and has every label of the frame and no
//      other, in that order, each account with a source.
//   3. The museum's own voice uses none of the words that the frame leaves to others. A text under a label is free.
//      Nor does it use a word that carries a judgment or an adjective of feeling (schema/own-voice.json), whatever the frame lists.
//   4. A record of mass violence, of a forced movement or with the flag `contested` (`needs_frame`) has a frame as soon as the museum has a text on it.
//   5. Every card of content/tensions/ has its question, two readings or more, a label of the closed list on each, and sources that exist.
//
// A word of a frame is named by its number in the list and never printed, and no text of the page is repeated: what a check prints is public.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isGap, startsAsGap, formOf, frameOf, hasViews, needsFrame, orderOf, painfulEvent, PERSPECTIVES_FILE, perspectives, splitViews, stepOf, tensions, TENSIONS, textFile, textOf, unframedPages, type Frame, type Matter, type Perspectives, type Tension } from '../../site/lib/frames.ts';
import { kindLabel } from '../../site/lib/labels.ts';
import { splitFront } from '../../site/lib/prose.ts';
import { schemaWords } from '../../site/lib/store.ts';
import { loadStories, type Story } from '../../site/lib/story.ts';
import { isDay } from '../safety/never-shown/review-line.ts';
import { lostLines, type LostRow } from '../ingest/lib/reports.ts';
import { isSlug } from '../ingest/lib/slug.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { country } from '../lib/config.mjs';
import { ENGINE } from '../lib/paths.ts';
import { schema } from '../lib/schema.ts';
import { records, trackedFiles, type Check, type Problem } from './lib.ts';
import { ownWords, wordRe, withoutNames, type OwnVoice } from './own-voice.ts';

const FRAME_KEYS = ['frame', 'kind', 'order', 'labels', 'left_to_others', 'way_out'];
const texts = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string' && x.trim() === x && x !== '');
const twice = (list: readonly string[]): string[] => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];

/** What is wrong with the frames of a museum. `base` is the file of the engine, `p` the same with what the museum adds. Pure. */
export function perspectivesFaults(base: Perspectives, p: Perspectives): string[] {
  const out: string[] = [];
  for (const k of ['forms', 'stated_gap', 'orders', 'kinds', 'needs_frame', 'review'] as const) if (JSON.stringify(base[k]) !== JSON.stringify(p[k])) out.push(`"${k}" belongs to the engine; a museum adds nothing to it`);
  for (const k of Object.keys(p)) if (!['about', 'forms', 'stated_gap', 'orders', 'kinds', 'needs_frame', 'review', 'labels', 'frames'].includes(k)) out.push(`"${k}" is no key of the file`);
  if (out.length) return out;
  if (!texts(p.labels)) return ['"labels" must be the closed list of the labels of the museum'];
  for (const l of twice(p.labels)) out.push(`the label "${l}" stands twice in "labels"`);
  for (const l of p.labels) if (!formOf(l, p.forms)) out.push(`the label "${l}" has none of the forms of a label: ${Object.values(p.forms).flat().join('; ').replaceAll('{0}', '…')}`);
  const closed = new Set(p.labels);
  const orders = new Map<string, { id: string; labels: string[] }>();
  for (const [id, f] of Object.entries(p.frames)) {
    const say = (message: string) => out.push(`${id}: ${message}`);
    if (!/^[a-z]+\/[a-z0-9-]+$/.test(id)) say('a frame belongs to the id of a record or of a story');
    if (typeof f !== 'object' || f === null) { say('the frame is no object'); continue; }
    for (const k of Object.keys(f)) if (!FRAME_KEYS.includes(k)) say(`"${k}" is no key of a frame`);
    if (typeof f.frame !== 'string' || !isSlug(f.frame)) say('"frame" must be the slug of the frame');
    if (!Object.hasOwn(p.kinds, f.kind)) say(`the kind ${JSON.stringify(f.kind)} is none of ${Object.keys(p.kinds).join(', ')}`);
    if (!texts(f.left_to_others) || !f.left_to_others.length) say('"left_to_others" must list the words that the museum\'s own voice does not use on this page');
    if (typeof f.way_out !== 'string' || !f.way_out) say('"way_out" must be the id of the calmer page to which the last line leads');
    else if (Object.hasOwn(p.frames, f.way_out)) say(`the way out leads to ${f.way_out}, which stands under a frame itself`);
    if (!texts(f.labels) || !f.labels.length) { say('"labels" must list the labels of the page in their order'); continue; }
    if (new Set(f.labels).size < 2) say('one account alone is no page of several perspectives: "labels" must list two labels or more');
    for (const l of twice(f.labels)) say(`the label "${l}" stands twice`);
    for (const l of f.labels) if (!closed.has(l)) say(`the label "${l}" is not in "labels", the closed list of the museum`);
    if (Object.hasOwn(p.kinds, f.kind)) {
      const order = orderOf(f, p);
      if (!order) say(`"order" must be one of ${p.kinds[f.kind]!.orders.join(', ')} for the kind ${f.kind}`);
      else {
        const { steps } = p.orders[order]!;
        const at = f.labels.map((l) => stepOf(l, steps, p.forms));
        f.labels.forEach((l, i) => {
          if (at[i] === -1) { if (formOf(l, p.forms)) say(`the label "${l}" has no place in the order "${order}"`); }
          else { const before = at.findIndex((x, j) => j < i && x > at[i]!); if (before >= 0) say(`the label "${l}" must stand before "${f.labels[before]}": the order "${order}" of section 4`); }
        });
      }
    }
    // The same order on every page of one subject.
    const first = orders.get(f.frame);
    if (!first) orders.set(f.frame, { id, labels: f.labels });
    else {
      const shared = f.labels.filter((l) => first.labels.includes(l));
      if (shared.join('\n') !== first.labels.filter((l) => shared.includes(l)).join('\n')) say(`its labels stand in another order than those of ${first.id}, and both pages belong to the frame "${f.frame}"`);
    }
  }
  return out;
}

const CITED = /\{cite:[^{}\n]+\}/;
/** What one matter of a framed page lacks: its agreed core, the labels and their order, the sources. Pure. */
export function matterFaults(m: Matter, f: Pick<Frame, 'labels'>): string[] {
  const out: string[] = [];
  if (!m.text) out.push('it has no agreed core before the first label');
  else if (!CITED.test(m.text)) out.push('its agreed core names no source');
  const has = m.views.map((v) => v.label);
  for (const l of f.labels) if (!has.includes(l)) out.push(`the label "${l}" of the frame is missing`);
  for (const l of new Set(has)) if (!f.labels.includes(l)) out.push(`the label "${l}" is not one of the frame`);
  for (const l of twice(has)) out.push(`the label "${l}" stands twice`);
  const known = has.filter((l) => f.labels.includes(l));
  known.forEach((l, i) => { const next = known[i + 1]; if (next && f.labels.indexOf(next) < f.labels.indexOf(l)) out.push(`the label "${next}" must stand before "${l}": the order of the frame`); });
  // One account may say that the museum found nothing to cite. It has one form, also where a source stands beside it.
  const gap = perspectives().stated_gap;
  for (const v of m.views) {
    if (isGap(v.text, v.label)) continue;
    if (startsAsGap(v.text, gap)) out.push(`the account under "${v.label}" begins as a stated gap ("${gap}"), which is one sentence: it names whose account is missing, as its label does, and nothing more, and ends with a full stop`);
    else if (!CITED.test(v.text)) out.push(`the account under "${v.label}" names no source`);
  }
  if (m.views.filter((v) => isGap(v.text, v.label)).length > 1) out.push('two accounts of this page have no source: the page waits');
  return out;
}

/** A text of the museum's own voice on a framed page: where it stands, and its words. */
export type Said = { what: string; text: string };
/**
 * The texts that use a word which the frame leaves to others, a word that carries a judgment, or an adjective of feeling (section 5). The last two hold on every
 * page, whatever the frame lists. The word is named by its number in its list. Pure.
 */
export function wordFaults(said: readonly Said[], f: Pick<Frame, 'left_to_others'>, voice: Partial<OwnVoice> = {}, slug: string = country().slug): string[] {
  const lists = [{ name: '"left_to_others"', words: f.left_to_others, clean: (t: string) => t.replace(/\{cite:[^{}]*\}/g, ' ').replace(/\]\([^)]*\)/g, ']') },
    { name: '"words" (schema/own-voice.json)', words: voice.words ?? [], clean: ownWords }, { name: '"feeling" (schema/own-voice.json)', words: voice.feeling ?? [], clean: ownWords }]
    .map((l) => ({ ...l, res: l.words.map((w) => wordRe([w])) }));
  return said.flatMap(({ what, text }) => lists.flatMap(({ name, res, clean }) => {
    const plain = withoutNames(clean(text), voice.names ?? [], slug);
    return res.flatMap((re, i) => (re.test(plain) ? [`${what} uses word ${i + 1} of ${name} in the museum's own voice: it belongs to those who use it, inside a labelled account`] : []));
  }));
}
const mattersSaid = (list: readonly Matter[]): Said[] => list.flatMap((m) => [{ what: 'the agreed core', text: m.text }, { what: 'the text after the accounts', text: m.after },
  // A stated gap is a sentence of the museum, though it stands under the label of another.
  ...m.views.filter((v) => startsAsGap(v.text)).map((v) => ({ what: 'a stated gap', text: v.text }))]);
/** What the museum itself says on the page of a framed record. */
export function recordSays(rec: Rec, m: Matter | undefined): Said[] {
  const lines = Object.values((rec.x?.chapter_lines ?? {}) as Record<string, unknown>);
  const cls = rec.id.slice(0, rec.id.indexOf('/'));
  return [{ what: 'the label', text: rec.label }, { what: 'the printed kind', text: rec.kind ? kindLabel({ schema: schemaWords() }, { cls, kind: rec.kind }) : '' }, { what: 'the description', text: rec.desc ?? '' }, { what: 'the line "tie"', text: rec.tie ?? '' },
    { what: 'the summary', text: String(rec.x?.summary ?? '') }, { what: 'a line of a chapter', text: lines.join('\n') },
    { what: 'a fact', text: (rec.facts ?? []).map((x) => `${x.k}\n${x.v}`).join('\n') }, ...mattersSaid(m ? [m] : [])];
}
export function storySays(s: Story): Said[] {
  return [{ what: 'the title', text: s.title }, { what: 'the line under the title', text: s.line }, { what: 'the opening', text: s.intro }, { what: 'the title of a part', text: s.parts.map((p) => p.title).join('\n') }, ...mattersSaid(s.parts)];
}

/** What is wrong with one card. An unknown key fails, so no reading can be marked as right. Pure. */
export function tensionFaults(card: unknown, labels: ReadonlySet<string>, sources: ReadonlySet<string>): string[] {
  const c = card as Partial<Tension> | null;
  if (typeof c !== 'object' || c === null || Array.isArray(c)) return ['the card is no JSON object'];
  const out = Object.keys(c).filter((k) => !['by', 'written', 'question', 'agreed', 'open', 'readings'].includes(k)).map((k) => `"${k}" is no key of a card`);
  for (const k of ['by', 'question', 'agreed', 'open'] as const) if (typeof c[k] !== 'string' || !c[k]!.trim()) out.push(`"${k}" must be a text`);
  if (!isDay(c.written)) out.push('"written" must be the day on which the card was written (2026-12-26)');
  const readings: unknown[] = Array.isArray(c.readings) ? c.readings : [];
  if (readings.length < 2) out.push('"readings" must hold two readings or more');
  readings.forEach((x, i) => {
    const at = `reading ${i + 1}`;
    const r = (typeof x === 'object' && x !== null ? x : {}) as Partial<Tension['readings'][number]>;
    for (const k of Object.keys(r)) if (!['label', 'says', 'sources'].includes(k)) out.push(`${at}: "${k}" is no key of a reading`);
    if (typeof r.label !== 'string' || !labels.has(r.label)) out.push(`${at}: its label is not in "labels" of ${PERSPECTIVES_FILE}, the closed list of the museum`);
    if (typeof r.says !== 'string' || !r.says.trim()) out.push(`${at}: "says" must be a text`);
    if (!texts(r.sources) || !r.sources.length) out.push(`${at} names no source`);
    else for (const s of r.sources) if (!sources.has(s)) out.push(`${at}: there is no record ${s} in data/source/`);
  });
  return out;
}

export const framesCheck: Check = {
  name: 'frames',
  about: 'a framed page has its agreed core and every label of its frame, in order and with sources; the museum\'s own voice leaves the words of others to them; a tension card has two readings or more',
  run() {
    const p = perspectives();
    const base = JSON.parse(readFileSync(join(ENGINE, 'schema', 'perspectives.json'), 'utf8')) as Perspectives;
    const problems: Problem[] = perspectivesFaults(base, p).map((message) => ({ file: PERSPECTIVES_FILE, message }));
    if (problems.length) return problems;
    const voice = schema<OwnVoice>('own-voice');
    const need: { file: string; line: number; rec: Rec }[] = [];
    const seen = new Set<string>();
    const sources = new Set<string>();
    const framed = new Map<string, { file: string; line: number; rec: Rec }>();
    for (const { file, line, rec } of records()) {
      seen.add(rec.id);
      if (rec.id.startsWith('source/')) sources.add(rec.id);
      const f = frameOf(rec.id);
      if (needsFrame(rec) || painfulEvent(rec)) need.push({ file, line, rec });
      if (f) framed.set(rec.id, { file, line, rec });
      if (rec.x?.frame !== f?.frame) problems.push({ file, line, message: f ? `${rec.id} stands under the frame "${f.frame}", and the record does not carry it ("x.frame"): a record of an importer gets it from ingest/frames.json, one of a list by hand from the list` : `${rec.id} carries a frame ("x.frame"), and ${PERSPECTIVES_FILE} has none for it` });
    }
    const stories = new Map(loadStories().map((s) => [`story/${s.slug}`, s]));
    for (const id of stories.keys()) seen.add(id);
    // A frame whose record is gone is counted and not named (lostLines says why).
    const lost: LostRow[] = [];
    for (const [id, f] of Object.entries(p.frames)) {
      const say = (file: string, list: string[]) => { for (const message of list) problems.push({ file, message: `${id}: ${message}` }); };
      if (!seen.has(f.way_out)) lost.push({ file: PERSPECTIVES_FILE, row: `${id}: the way out leads to ${f.way_out}, and there is no such record` });
      const story = stories.get(id);
      const at = framed.get(id);
      if (story) {
        const parts = story.parts.filter((x) => x.views.length);
        if (!parts.length) say(story.file, ['no part of the story has the labelled accounts of the frame']);
        for (const x of parts) say(story.file, matterFaults(x, f).map((m) => `the part "${x.title}": ${m}`));
        say(story.file, wordFaults(storySays(story), f, voice));
      } else if (at) {
        const text = textOf(id);
        if (text === undefined) { say(at.file, [`the record stands under a frame and has no text: ${textFile(id)} holds the agreed core and the accounts`]); say(at.file, wordFaults(recordSays(at.rec, undefined), f, voice)); continue; }
        let m: Matter;
        try { m = splitViews(splitFront(text, textFile(id)).body, textFile(id)); } catch (e) { say(textFile(id), [(e as Error).message]); continue; }
        say(textFile(id), [...matterFaults(m, f), ...wordFaults(recordSays(at.rec, m), f, voice)]);
      } else lost.push({ file: PERSPECTIVES_FILE, row: `${id}: there is no record or story with this id` });
    }
    for (const l of lostLines('museum check frames', lost)) problems.push({ file: PERSPECTIVES_FILE, message: l.replace(/^[^:]+: /, '') });
    for (const file of trackedFiles()) {
      const id = /^content\/en\/([^/]+\/[^/]+)\.md$/.exec(file)?.[1];
      if (id && !id.startsWith('story/') && !frameOf(id) && hasViews(textOf(id) ?? '')) problems.push({ file, message: `labelled accounts (":: view") need a frame of the record in ${PERSPECTIVES_FILE}` });
    }
    for (const [id, text] of unframedPages(need.map((x) => x.rec))) {
      const at = need.find((x) => x.rec.id === id);
      problems.push({ file: at?.file ?? textFile(id), ...(at ? { line: at.line } : {}), message: at
        ? `${id} tells of mass violence, a forced movement or contested matter (its kind or its flag), and the museum has a text of its own on it (${text}): it needs a frame in ${PERSPECTIVES_FILE}, and is left out of the build until it has one`
        : `${id} tells of ${text.replace(/^the record /, '').replace(', which it names', '')}, a painful or contested event: the story must stand under a frame in ${PERSPECTIVES_FILE}, and is left out of the build until it does` });
    }
    const cards = tensions();
    for (const [slug, card] of cards) {
      const file = `${TENSIONS}/${slug}.json`;
      if (!isSlug(slug)) problems.push({ file, message: 'the name of the file is no legal slug' });
      for (const message of tensionFaults(card, new Set(p.labels), sources)) problems.push({ file, message });
    }
    framesCheck.note = `${Object.keys(p.frames).length} framed pages, ${cards.size} tension cards`;
    return problems;
  },
};
