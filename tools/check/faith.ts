// The checks that a museum of a religion needs beside those of a country (framework.md, section 7).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fromInside } from '../../site/kit/views.ts';
import { hasPage } from '../../site/lib/floor.ts';
import { load } from '../../site/lib/store.ts';
import { t } from '../../site/lib/strings.ts';
import { DIST, records, ROOT, type Check, type Problem } from './lib.ts';
import { schema } from '../lib/schema.ts';
import { feastTables, TABLES, tableFaults } from '../lib/feast-days.ts';
import { storedTexts, textFaults, TEXTS } from '../lib/passages.ts';
import type { Rec } from '../ingest/lib/types.ts';

const allIds = (): Set<string> => new Set([...records()].map(({ rec }) => rec.id));

export const passagesCheck: Check = {
  name: 'passages',
  about: 'the words of every passage are those that were imported, letter for letter; each version names its edition, translator, licence and source; versions are lit together only where a source says that they count alike',
  run() {
    const ids = allIds();
    const licences = schema('licences').classes as Record<string, { copy: boolean }>;
    return storedTexts().flatMap((s) => textFaults(s, (id) => ids.has(id), (l) => licences[l]?.copy === true).map((message): Problem => ({ file: `${TEXTS}/${s.dir}`, message })));
  },
};

/** A day of a feast that a record states itself: it belongs in a table, where the rule, the test and the maker stand beside it. Pure. */
export function feastFaults(rec: Pick<Rec, 'id' | 'start' | 'end'>): string[] {
  return (['start', 'end'] as const).filter((k) => rec[k]?.d !== undefined || rec[k]?.m !== undefined).map((k) => `${rec.id}: "${k}" names a day or a month; the days of a feast come from a table in ${TABLES}/`);
}

export const feastDaysCheck: Check = {
  name: 'feast-days',
  about: 'every day of a feast comes from a table that states its rule, its source, who computed it and what it was compared with; a community that counts differently has a line of its own',
  run() {
    const ids = allIds();
    const calendars = schema('calendars').calendars as Record<string, string>;
    return [
      ...feastTables().flatMap((t) => tableFaults(t, (id) => ids.has(id), calendars).map((message): Problem => ({ file: `${TABLES}/${t.id}.json`, message }))),
      ...[...records(['feast'])].flatMap(({ file, line, rec }) => feastFaults(rec).map((message): Problem => ({ file, line, message }))),
    ];
  },
};

/** The kinds of sentence (docs/engineering/01-shared-parts.md, section 6). Every kind but a finding and a record belongs to someone who says it. */
export const SAID_KINDS: readonly string[] = ['told', 'taught', 'found', 'view', 'record', 'witness'];
const NEEDS_OWNER = new Set(['told', 'taught', 'view', 'witness']);
const FAITH = new Set(['tradition', 'passage', 'feast', 'practice']);
/** Words by which a sentence takes the side of a belief. In small letters only: "Holy Week" is a name. */
const BELIEF = /(?<![\p{L}-])(?:holy|sacred|divine|divinely|miracle|miracles|miraculous|miraculously|blessed|enlightened|incarnate|incarnation|saviour|savior|revealed|resurrected)(?![\p{L}-])/u;

/** What is wrong with the sentences of a record: who says it, and from which source. Pure. */
export function saidFaults(rec: Pick<Rec, 'id' | 'desc' | 'said'>, known: (id: string) => boolean): string[] {
  const out: string[] = [];
  const cls = rec.id.slice(0, rec.id.indexOf('/'));
  const word = FAITH.has(cls) && rec.desc ? BELIEF.exec(rec.desc)?.[0] : undefined;
  if (word) out.push(`${rec.id}: the description says "${word}" in the museum's own voice; put the sentence into "said", with the one who says it`);
  for (const [i, s] of (rec.said ?? []).entries()) {
    const at = `${rec.id}: said[${i}]`;
    if (!SAID_KINDS.includes(s.k)) out.push(`${at}: "${s.k}" is not one of ${SAID_KINDS.join(', ')}`);
    if (typeof s.t !== 'string' || !s.t.trim()) out.push(`${at}: no sentence`);
    if (!Number.isInteger(s.s)) out.push(`${at}: must name its source itself (s), also where the record has only one`);
    if (s.by !== undefined && !known(s.by)) out.push(`${at}: there is no record ${s.by}`);
    if (NEEDS_OWNER.has(s.k) && s.by === undefined) out.push(`${at}: a sentence of the kind "${s.k}" belongs to someone: say who in "by"`);
  }
  return out;
}

export const saidCheck: Check = {
  name: 'said',
  about: 'every sentence of belief has the one who says it and a source of its own, and no description of a tradition, a passage, a feast or a practice takes the side of a belief',
  run() {
    const ids = allIds();
    return [...records()].flatMap(({ file, line, rec }) => saidFaults(rec, (id) => ids.has(id)).map((message): Problem => ({ file, line, message })));
  },
};

export const insideCheck: Check = {
  name: 'inside',
  about: 'a page of a tradition, a passage, a feast or a practice says so as long as it has no source from inside a tradition (`x.inside` of the source), and no page is closed to robots',
  run() {
    const store = load();
    const problems: Problem[] = [];
    for (const r of store.byId.values()) {
      const file = `${r.url.slice(1)}index.html`;
      if (!hasPage(store, r) || !existsSync(join(DIST, file))) continue;
      const html = readFileSync(join(DIST, file), 'utf8');
      const says = html.includes(' data-outside>');
      if (html.includes('<meta name="robots" content="noindex">')) problems.push({ file: `dist/${file}`, message: 'is closed to robots, and the founder let them all in (docs/decisions.md, S55)' });
      if (says === fromInside(store, r)) problems.push({ file: `dist/${file}`, message: says ? 'says that it has no source from inside its tradition, and has one' : 'has no source from inside its tradition and does not say so' });
    }
    return problems;
  },
};

/** The files of a built site that do not say the sentence. Pure but for the reading. */
export function silentPages(dist: string, sentence: string): string[] {
  if (!existsSync(dist)) return [];
  return readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((f) => f === '404.html' || f === 'index.html' || f.endsWith('/index.html')).filter((f) => !readFileSync(join(dist, f), 'utf8').includes(sentence)).sort();
}

export const uncheckedCheck: Check = {
  name: 'unchecked',
  about: 'every page says that AI models wrote it and that no person has checked it (the string `site.unchecked`); the sentence changes only when it is no longer true',
  run: () => silentPages(DIST, t('site.unchecked')).map((f) => ({ file: `dist/${f}`, message: 'does not say that no person has checked it' })),
};

export const ownLayoutCheck: Check = {
  name: 'own-layout',
  about: 'the pages have the layouts that the design of the museum draws, and not the plain structure of the first pieces (site/faith/)',
  run() {
    const file = 'site/museum.ts';
    return existsSync(join(ROOT, file)) && /site\/faith\//.test(readFileSync(join(ROOT, file), 'utf8')) ? [{ file, message: 'the pages stand in the plain structure of the first pieces; the layouts of the design are not built yet' }] : [];
  },
};
