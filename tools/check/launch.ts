// The launch checks: what must be true before a museum opens, and need not be true while it is built.
//
// `museum check` is green on a museum that is not full: its checks are rules ("no record without a source"), and a rule
// holds for one record as for a million. These checks are about fullness. The deploy of the public host runs them and does
// not publish when one fails.
//
// Every number is the museum's own (`floors` of museum.json, measured from its own build). The engine has no default for
// any of them: a museum that does not state one is told which one is missing.
//
//   coverage          prose and pictures by class and by chapter, written to derived/coverage.json and held to the floors
//   places-complete   every unit of the administrative list has a page, its names, a position and a line for every chapter
//   verified          no text still holds a note "verify-at-launch"
//   ready             the ways into the museum: stories, guides, the media index, the graph, the built home page
//   registry          every shared subject of which this museum is the home, or that names it in "also", has its record
//   second-reader     every page under an editorial frame and every tension card has been read by a second reader, so that the build holds it
//   own-voice         no label of a record of the museum's own waits for a decision on a word that carries a judgment
//   protected-folder  islam.museum's cleanup spares the folder of the museum, where the buckets are shared with it (ours are our own, and nothing is asked)
import { flagsLockCheck } from '../safety/pictures/flags-lock.ts';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hasPage } from '../../site/lib/floor.ts';
import { picturesOf } from '../../site/lib/labels.ts';
import { ruleOf } from '../../site/lib/rule.ts';
import { scriptsIn } from '../../site/lib/scripts.ts';
import { load, type R, type Store } from '../../site/lib/store.ts';
import { projectData } from '../graph/project.ts';
import { config } from '../lib/config.mjs';
import { floorNumber } from '../lib/floors.ts';
import { adminList, holdings, unitOf, type Unit } from '../lib/units.ts';
import { museumSchema } from '../lib/schema.ts';
import { protectedFolderCheck } from '../deploy/protected-folder.mjs';
import { DIST, records, ROOT, trackedFiles, type Check, type Problem } from './lib.ts';
import { registryLaunchCheck } from './museum.ts';
import { ownVoiceLaunchCheck } from './own-voice.ts';
import { secondReaderLaunchCheck } from './second-reader.ts';

export type Text = { words: number; citations: number };
/** The words and the citations of an account: the front part, the markers and the Markdown signs are no words. */
export function measure(text: string): Text {
  const body = text.replace(/^---\n[\s\S]*?\n---\n/, '');
  const plain = body.replace(/\{[a-z]+:[^{}]*\}/g, ' ').replace(/\]\([^)]*\)/g, ' ').replace(/^:: .*$/gm, ' ');
  return { words: plain.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0, citations: body.match(/\{cite:[^{}]*\}/g)?.length ?? 0 };
}
const accountOf = (r: Pick<R, 'id'>): Text | undefined => {
  const file = join(ROOT, 'content', 'en', `${r.id}.md`);
  return existsSync(file) ? measure(readFileSync(file, 'utf8')) : undefined;
};

export type Share = { records: number; pages: number; accounts: number; pictures: number };
export type Coverage = {
  about: string;
  classes: Record<string, Share>;
  /** By importance: 1 cornerstone, 2 major, 3 the rest. */
  importance: Record<'1' | '2' | '3', Share>;
  chapters: Record<string, Share & Text>;
};
/** What the museum holds, counted from its records and its texts. */
export function coverageOf(store: Store, account: (r: R) => Text | undefined = accountOf): Coverage {
  const empty = (): Share => ({ records: 0, pages: 0, accounts: 0, pictures: 0 });
  const out: Coverage = { about: 'Written by "museum check:launch": how many records have a page, an account of their own and an open picture, by class, by importance and by chapter, with the length of the account of each chapter.',
    classes: {}, importance: { 1: empty(), 2: empty(), 3: empty() }, chapters: {} };
  for (const c of store.chapters) out.chapters[c.id] = { ...empty(), ...(account(store.byId.get(c.id) ?? { id: c.id } as R) ?? { words: 0, citations: 0 }) };
  for (const [cls, list] of [...store.byClass].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (['media', 'source'].includes(cls)) continue;
    const own = out.classes[cls] = empty();
    for (const r of list) {
      const has = { records: true, pages: hasPage(store, r), accounts: cls === 'story' || Boolean(account(r)), pictures: picturesOf(store, r).some((id) => Boolean(store.byId.get(id)?.file) && ['shown', 'veiled'].includes(ruleOf(store).of(id).state)) };
      const groups: Share[] = [own];
      if (!['period', 'area', 'story', 'holder'].includes(cls)) {
        groups.push(out.importance[String(r.imp ?? 3) as '1' | '2' | '3']);
        const chapter = r.chapter ? out.chapters[r.chapter] : undefined;
        if (chapter) groups.push(chapter);
      }
      for (const g of groups) for (const k of ['records', 'pages', 'accounts', 'pictures'] as const) if (has[k]) g[k]++;
    }
  }
  return out;
}

/** Where the museum is under its own floors. */
export function coverageFaults(c: Coverage, floors: Record<string, number> | undefined = config().floors, label: (id: string) => string = (id) => id): string[] {
  const out: string[] = [];
  const floor = (name: string, meaning: string): number | undefined => {
    try { return floorNumber(name, meaning, floors); } catch (e) { out.push((e as Error).message); return undefined; }
  };
  // A museum without chapters has no floor of a chapter to state.
  const some = Object.keys(c.chapters).length > 0;
  const words = !some ? undefined : floor('chapter_words', 'the least number of words of the account of a chapter');
  const citations = !some ? undefined : floor('chapter_citations', 'the least number of citations of the account of a chapter');
  const pages = !some ? undefined : floor('chapter_pages', 'the least number of record pages of a chapter, so that no age stands empty beside a full one');
  for (const [id, x] of Object.entries(c.chapters)) {
    if (words !== undefined && x.words < words) out.push(`the account of ${label(id)} has ${x.words} words; the floor is ${words}`);
    if (citations !== undefined && x.citations < citations) out.push(`the account of ${label(id)} has ${x.citations} citations; the floor is ${citations}`);
    if (pages !== undefined && x.pages < pages) out.push(`${label(id)} has ${x.pages} record pages; the floor is ${pages}`);
  }
  for (const [name, imp, what] of [['cornerstone_accounts', '1', 'cornerstone records'], ['major_accounts', '2', 'major records']] as const) {
    const least = floor(name, `the share of the ${what} with an account of the museum's own, from 0 to 1`);
    const x = c.importance[imp];
    if (least !== undefined && x.records && x.accounts / x.records < least) out.push(`${x.accounts} of ${x.records} ${what} have an account; the floor is ${Math.round(least * 100)}%`);
  }
  return out;
}

export const COVERAGE_FILE = 'derived/coverage.json';
export const coverageCheck: Check = {
  name: 'coverage',
  about: 'prose and pictures by class and by chapter reach the floors that the museum states',
  run() {
    const store = load();
    const c = coverageOf(store);
    mkdirSync(join(ROOT, 'derived'), { recursive: true });
    writeFileSync(join(ROOT, COVERAGE_FILE), `${JSON.stringify(c, null, 1)}\n`);
    coverageCheck.note = `measured in ${COVERAGE_FILE}`;
    return coverageFaults(c, config().floors, (id) => store.byId.get(id)?.label ?? id).map((message) => ({ file: COVERAGE_FILE, message }));
  },
};

export type { Unit } from '../lib/units.ts';
/**
 * What a unit of the list still needs. `chapters` are the ids of all chapters; a place holds its lines in `x.chapter_lines`, and in `x.chapter_none` the ages for
 * which the page says that the museum holds nothing yet. That counts as a line, and is a fault where the museum does hold a record (`held`).
 */
export function unitFaults(u: Unit, r: (Pick<R, 'label' | 'names' | 'geo' | 'x'> & { page: boolean }) | undefined, chapters: readonly string[], held: (chapter: string) => number = () => 0): string[] {
  if (!r) return [`${u.name} (${u.kind} ${u.unit}) has no record`];
  const out: string[] = [];
  if (!r.page) out.push(`${u.name} has no page`);
  if (!r.label?.trim()) out.push(`${u.name} has no English name`);
  if (!r.names?.some((n) => scriptsIn(n.t).length)) out.push(`${u.name} has no name in a script of the country`);
  if (!r.geo) out.push(`${u.name} has no position`);
  const lines = (r.x?.chapter_lines ?? {}) as Record<string, string>;
  const none = (r.x?.chapter_none ?? []) as string[];
  const without = chapters.filter((c) => !lines[c]?.trim() && !none.includes(c));
  if (without.length) out.push(`${u.name} has no line for ${without.length} of ${chapters.length} chapters (${without.slice(0, 3).join(', ')}${without.length > 3 ? ', …' : ''})`);
  for (const c of none) if (held(c)) out.push(`${u.name} says that the museum holds nothing for ${c}, and it holds ${held(c)} record(s) there: write a line (ingest/unit-lines.json)`);
  return out;
}

export const placesCheck: Check = {
  name: 'places-complete',
  about: 'every unit of the administrative list has a page, its names, a position and a line for every chapter',
  run() {
    const file = 'schema/admin.json';
    // A museum of a religion is no country: it has no chapters and no list of units, and nothing is asked. A list without chapters, or chapters without a list, is a fault.
    if (!existsSync(join(ROOT, file)) && !load().chapters.length) { placesCheck.note = 'no chapters and no administrative list: this museum is not of a country'; return []; }
    const admin = adminList();
    if (!admin.unit_key || !admin.units?.length) return [{ file, message: 'the administrative list is not there: "units" must hold every unit of the country as { unit, kind, name }, and "unit_key" the key of `x` that names it on a place' }];
    const store = load();
    const by = new Map<string, R>();
    for (const r of store.byClass.get('place') ?? []) { const u = unitOf(r, admin); if (u && (u.record !== r.id || r.x?.[admin.unit_key] === u.unit)) by.set(`${u.kind} ${u.unit}`, r); }
    const chapters = store.chapters.map((c) => c.id);
    const none = [...by.values()].reduce((n, r) => n + ((r.x?.chapter_none ?? []) as string[]).filter((c) => chapters.includes(c)).length, 0);
    placesCheck.note = `${admin.units.length} units${none ? `; ${none} of ${admin.units.length * chapters.length} lines say that the museum holds nothing for the age yet` : ''}`;
    const lost = admin.units.filter((u) => !by.has(`${u.kind} ${u.unit}`)).length;
    if (lost) placesCheck.note += `; ${lost} have no record: name it in ${file} ("record"), museum unit-lines proposes`;
    const held = none ? holdings([...records()].map(({ rec }) => rec), admin) : undefined;
    return admin.units.flatMap((u) => { const r = by.get(`${u.kind} ${u.unit}`); return unitFaults(u, r && { ...r, page: hasPage(store, r) }, chapters, (c) => held?.of(u.unit, c).length ?? 0); }).map((message) => ({ file, message }));
  },
};

/** The notes of a writer who could not verify a sentence. */
export function openNotes(text: string): { line: number; says: string }[] {
  return text.split('\n').flatMap((line, i) => { const m = /<!--\s*verify-at-launch:\s*(.*?)(?:-->|$)/.exec(line); return m ? [{ line: i + 1, says: m[1]!.trim().slice(0, 160) }] : []; });
}
export const verifiedCheck: Check = {
  name: 'verified',
  about: 'no text holds a claim that still has to be verified',
  run: () => trackedFiles().filter((f) => f.startsWith('content/') && f.endsWith('.md')).flatMap((file) =>
    openNotes(readFileSync(join(ROOT, file), 'utf8')).map(({ line, says }) => ({ file, line, message: `a claim is not yet verified: ${says}` }))),
};

/** The index of the media packs: a deploy stops before it publishes while it is not in git (tools/media/pack.ts writes it). */
export const MEDIA_PACKS = 'derived/media/packs.json';
type Guides = { guides?: unknown[]; typed?: unknown[]; typed_words?: unknown[]; start?: { people?: Record<string, unknown> } };
export type Ways = { stories: number; guides: number; start_people: number; typed_queries: number };
/** The ways into the museum that are under the museum's own floors. */
export function wayFaults(has: Ways, floors: Record<string, number> | undefined = config().floors): string[] {
  const words: Record<keyof Ways, string> = { stories: 'stories', guides: 'subject guides of the search', start_people: 'people to start with', typed_queries: 'typed queries that the search check asks' };
  return (Object.keys(words) as (keyof Ways)[]).flatMap((k) => {
    try { const least = floorNumber(k, `the least number of ${words[k]}`, floors); return has[k] < least ? [`${has[k]} ${words[k]}; the floor is ${least}`] : []; } catch (e) { return [(e as Error).message]; }
  });
}
export const readyCheck: Check = {
  name: 'ready',
  about: 'the stories, the guides, the media index, the graph and the home page are there',
  run() {
    const out: Problem[] = [];
    const store = load();
    const g = museumSchema<Guides>('search-guides', {});
    for (const message of wayFaults({ stories: store.stories.size, guides: g.guides?.length ?? 0, start_people: Object.keys(g.start?.people ?? {}).length, typed_queries: (g.typed?.length ?? 0) + (g.typed_words?.length ?? 0) })) out.push({ file: 'museum.json', message });
    if (!existsSync(join(ROOT, MEDIA_PACKS))) out.push({ file: MEDIA_PACKS, message: 'the index of the media packs is not in git, so a deploy stops before it publishes; tools/media/pack.ts writes it' });
    // The graph must not be smaller than the museum says.
    const least = floorNumber('min_nodes', 'the least number of nodes of the graph, a guard against a build that lost its records');
    const nodes = projectData().nodes.length;
    if (nodes < least) out.push({ file: 'museum.json', message: `the graph of the records has ${nodes} nodes; the floor is ${least}` });
    const home = join(DIST, 'index.html');
    if (!existsSync(home)) out.push({ file: 'dist/', message: 'the site is not built; run `museum build`' });
    else if (!/<meta property="og:image" content="https:\/\/[^"]+\.jpg"/.test(readFileSync(home, 'utf8'))) out.push({ file: 'dist/index.html', message: 'the home page names no card for a link preview' });
    return out;
  },
};

export const LAUNCH: Check[] = [flagsLockCheck, verifiedCheck, coverageCheck, placesCheck, readyCheck, registryLaunchCheck, secondReaderLaunchCheck, ownVoiceLaunchCheck, protectedFolderCheck];
