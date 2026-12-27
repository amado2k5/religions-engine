// check:fingerprint. Eight museums must not become one site in eight colours (docs/engineering/07-eight-designs.md, section 7).
//
// The engine keeps a copy of each museum's site/design.json in registry/designs/<slug>.json. In a museum, this check compares the
// museum's own file with the copies of the others, one value at a time. A value that two museums share, or two colours that nearly
// are one, fail unless registry/designs/rulings.json allows them: that file holds the rulings of 09-eight-designs-compared.md.
//
// Egypt and Morocco are in the registry too (egypt.json, morocco.json: read from their repositories, at the commit that each file
// names). They came first, so a value of theirs is taken: only a ruling that names the pair allows it, never one for all museums.
//
// How two values are compared:
// - words: without capitals, accents, signs and a leading article. A header word, a move word and the words of the search field are one
//   set: a header word of one museum is not free as a move word of another. The addresses (own, list, graph) are one set too, by their first part;
// - typefaces: the first family of the list, without capitals, spaces and quotes, whatever its role;
// - numbers: in one unit (2 and 2px, 1rem and 16px, 260ms and .26s), and equal when they are within 2 per cent. The numbers of the type and
//   the corners are compared as a set: one line height that two museums have in common says nothing, and the same size, scale, measure and
//   line height together is the same page. A curve is compared alone, by its points (within .02), so another duration does not hide it;
// - colours: by CIEDE2000 (tools/lib/colour.ts). Light is compared with light and dark with dark, the first ground with the first, the second
//   (`tokens.ground2`) with the second, the link with the link.
// With Egypt and Morocco four more things are compared, because section 1 of the charter names them: the name, the footer words, the words of
// the home page ("Today"), and the duration of a movement.
//
// A design states its colours twice: by role, and in the surfaces that the check `contrast` measures. The two must agree (`designFaults`), and
// the check `painted` holds the built style sheet to them, so what is compared here is what a visitor sees.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { config, country, MUSEUMS } from '../lib/config.mjs';
import { ENGINE } from '../lib/paths.ts';
import { ciede2000 } from '../lib/colour.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

const TEST_MUSEUM = 'testland';
const RELEASE = /^v\d+\.\d+\.\d+$/;
const DESIGN = 'site/design.json';
export const DESIGNS = join(ENGINE, 'registry', 'designs');
/** The country museums of the same zone. Their designs were copied with the engine, so that none of our four looks like one of them. */
export const SISTERS = ['algeria', 'egypt', 'indonesia', 'iraq', 'morocco', 'pakistan', 'sudan', 'syria', 'turkey', 'yemen'] as const;
/** The two among them whose designs were read from their repositories, and whose copies say of which commit they are. */
export const FIRST = ['egypt', 'morocco'] as const;
const isSister = (slug: string) => (FIRST as readonly string[]).includes(slug);
/**
 * Two colours that are closer than this are near, in units of CIEDE2000. The lead set the numbers from the table of all pairs: a ground or a
 * second ground under 4 is hard to tell from the other on a whole page, and a link under 10 reads as the same hue in a line of text.
 */
export const NEAR = { ground: 4, 'second ground': 4, link: 10 } as const;
export type Part = keyof typeof NEAR;

type SurfaceOf = { name: string; ground: string; text: string[]; ui: string[] };
type ThemeOf = { ground: string; link: string; surfaces: SurfaceOf[]; tokens: Record<string, string> };
/** The part of site/design.json that this check reads. */
export type DesignFile = {
  museum: string;
  name: string;
  title: string;
  header: string[];
  moves: string[];
  own: string[];
  lists: string;
  graph: string;
  /** Egypt and Morocco have several search fields, each with its words. */
  field: string | string[];
  /** `made` is a footer link: its words and its address. `other` is filled in for Egypt and Morocco only: words of the home page and the switches. */
  words: { kept: string | Record<string, string>; footer?: string[]; made?: string[]; other?: string[] };
  faces: { reading: string; interface: string; arabic: string[] };
  type: { base: number; scale: number; measure: number; leading: number; steps: Record<string, number> };
  radius: Record<'control' | 'panel' | 'figure', number | string>;
  layout: { kind: string };
  /** The ground of the page itself (`html` or `body`), when it is the second one: the reading surface then lies on it. The check `painted` holds both. */
  page?: 'ground' | 'ground2';
  motion: Record<string, { ms: number | string; easing: string }>;
  themes: { light: ThemeOf; dark: ThemeOf };
};
export type Ruling = { kind: string; value?: string; museums?: string[]; values?: Record<string, string>; why: string };
/** A value that two museums share: `value` as the first museum writes it, `other` as the second does. `distance` is there for two near colours only. */
export type Shared = { kind: string; value: string; other: string; distance?: number };

const CURVES: Record<string, string> = { linear: '0,0,1,1', ease: '.25,.1,.25,1', 'ease-in': '.42,0,1,1', 'ease-out': '0,0,.58,1', 'ease-in-out': '.42,0,.58,1' };
const STEPS: Record<string, string> = { 'step-start': 'steps(1,start)', 'step-end': 'steps(1,end)' };
/** One form for one curve: "ease-out" and "cubic-bezier(0, 0, 0.58, 1)" are the same movement, "steps(4)" and "steps(4, jump-end)" too. */
function curve(easing: string): string {
  const plain = easing.toLowerCase().replace(/\s+/g, '');
  const steps = /^steps\((\d+)(?:,(?:jump-)?(\w+))?\)$/.exec(STEPS[plain] ?? plain);
  if (steps) return `steps(${steps[1]}, ${steps[2] ?? 'end'})`;
  const points = CURVES[plain] ?? /^cubic-bezier\(([^)]*)\)$/.exec(plain)?.[1];
  return points === undefined ? plain : `cubic-bezier(${points.split(',').map(Number).join(',')})`;
}
const fold = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const word = (s: string) => fold(s).replace(/^(?:the|an?) (?=.)/, '');
const firstPart = (address: string) => address.split('/')[1] ?? '';
/** The first family of a list, as one word: `"EB Garamond", serif` and "eb-garamond" are the same face. */
const family = (s: string) => fold(s.split(',')[0]!).replace(/ /g, '');

const UNITS: Record<string, number> = { px: 1, rem: 16, em: 16, ms: 1, s: 1000 };
/** A value cut into its numbers, in one unit, and the text around them. Four equal corners are one. */
function numbersOf(value: string | number): { text: string; numbers: number[] } {
  const numbers: number[] = [];
  let text = String(value).toLowerCase().replace(/(?<![\w.])(-?\d*\.?\d+)(px|rem|em|ms|s)?(?![\w.])/g, (_m, n: string, unit: string | undefined) => { numbers.push(Number(n) * (unit ? UNITS[unit]! : 1)); return '#'; }).replace(/\s+/g, ' ').trim();
  if (/^#(?: #)+$/.test(text) && new Set(numbers).size === 1) { text = '#'; numbers.length = 1; }
  return { text, numbers };
}
const within = (a: number, b: number) => Math.abs(a - b) <= 0.02 * Math.max(Math.abs(a), Math.abs(b)) + 1e-9;
/** The same text around the same numbers, each within 2 per cent. */
function sameNumbers(a: string | number, b: string | number): boolean {
  const [x, y] = [numbersOf(a), numbersOf(b)];
  return x.text === y.text && x.numbers.length === y.numbers.length && x.numbers.every((n, i) => within(n, y.numbers[i]!));
}
function sameCurve(a: string, b: string): boolean {
  const [x, y] = [numbersOf(curve(a)), numbersOf(curve(b))];
  const slack = curve(a).startsWith('steps') ? 0 : 0.02;
  return x.text === y.text && x.numbers.length === y.numbers.length && x.numbers.every((n, i) => Math.abs(n - y.numbers[i]!) <= slack + 1e-9);
}
/** A corner that is rounder than any control is high is a pill, whatever its number. */
const corner = (r: number | string) => { const { text, numbers } = numbersOf(r); return text === '#' ? Math.min(numbers[0]!, 100) : r; };
const time = (ms: number | string) => numbersOf(ms).numbers[0] ?? NaN;

const all = (v: string | string[]) => (typeof v === 'string' ? [v] : v);
/** The values that are compared by what they say, in groups: within a group every kind is compared with every kind. */
function namesOf(d: DesignFile): { same: (s: string) => string; kinds: Record<string, string[]> }[] {
  return [
    { same: word, kinds: { 'header word': d.header, 'move word': d.moves, 'words of the search field': all(d.field) } },
    { same: fold, kinds: { 'own address': d.own.map(firstPart), 'list address': [firstPart(d.lists)], 'graph address': [firstPart(d.graph)] } },
    { same: family, kinds: { 'reading face': [d.faces.reading], 'interface face': [d.faces.interface], 'Arabic-script face': d.faces.arabic } },
    { same: fold, kinds: { 'layout': [d.layout.kind] } },
    // The places for the name and the city of the holder are no words.
    { same: (s) => word(s.replace(/<[^>]*>/g, ' ')), kinds: { 'caption of the holder': typeof d.words.kept === 'string' ? [d.words.kept] : Object.values(d.words.kept) } },
    { same: (s) => s.toLowerCase(), kinds: { 'focus ring on the accent': [d.themes.light, d.themes.dark].map((x) => x.tokens.focus_on_accent!) } },
  ];
}
/** The kind of a value that stands in two museums, whichever is named first. */
const pairOf = (a: string, b: string) => (a === b ? a : [a, b].sort().join(' and '));
function sharedNames(a: DesignFile, b: DesignFile): Shared[] {
  const out: Shared[] = [];
  const theirs = namesOf(b);
  for (const [i, { same, kinds }] of namesOf(a).entries()) {
    const seen = new Set<string>();
    const add = (kind: string, value: string, other: string) => { if (!seen.has(same(value))) { seen.add(same(value)); out.push({ kind, value, other }); } };
    // The same kind first: "People" in two headers is one finding.
    for (const sameKind of [true, false]) for (const [k, values] of Object.entries(kinds)) for (const value of values) for (const [k2, others] of Object.entries(theirs[i]!.kinds)) {
      if ((k === k2) !== sameKind) continue;
      const other = others.find((x) => same(x) === same(value));
      if (other !== undefined && same(value)) add(pairOf(k, k2), value, other);
    }
  }
  return out;
}

const movesOf = (d: DesignFile) => Object.values(d.motion).filter((m) => time(m.ms) > 0 && curve(m.easing) !== 'none');
const typeOf = ({ type: t }: DesignFile) => [t.base, t.scale, t.measure, t.leading].join(' / ');
const cornersOf = ({ radius: r }: DesignFile) => [r.control, r.panel, r.figure].join(' / ');
function sharedNumbers(a: DesignFile, b: DesignFile): Shared[] {
  const out: Shared[] = [];
  if (sameNumbers(typeOf(a), typeOf(b))) out.push({ kind: 'type (size, scale, measure, line height)', value: typeOf(a), other: typeOf(b) });
  const widths = Object.keys(a.type.steps).filter((w) => b.type.steps[w] !== undefined).sort((x, y) => Number(x) - Number(y));
  const steps = (d: DesignFile) => widths.map((w) => d.type.steps[w]).join(' / ');
  if (widths.length > 1 && sameNumbers(steps(a), steps(b))) out.push({ kind: 'type sizes on large screens', value: steps(a), other: steps(b) });
  if ((['control', 'panel', 'figure'] as const).every((k) => sameNumbers(corner(a.radius[k]), corner(b.radius[k])))) out.push({ kind: 'corners (control, panel, figure)', value: cornersOf(a), other: cornersOf(b) });
  const seen = new Set<string>();
  for (const m of movesOf(a)) {
    const twin = movesOf(b).find((x) => sameCurve(m.easing, x.easing));
    if (twin && !seen.has(curve(m.easing))) { seen.add(curve(m.easing)); out.push({ kind: 'curve of a movement', value: curve(m.easing), other: curve(twin.easing) }); }
  }
  return out;
}
/** What only Egypt and Morocco have taken for all others: section 1 of the charter names these. */
function takenBySister(own: DesignFile, sister: DesignFile): Shared[] {
  const out: Shared[] = [];
  const said = fold(sister.name.split(':').at(-1)!);
  for (const [kind, value] of [['name', own.name], ['title', own.title]] as const) if (` ${fold(value)} `.includes(` ${said} `)) out.push({ kind, value, other: sister.name });
  const find = (kind: string, mine: readonly string[], theirs: readonly string[]) => { for (const value of new Set(mine)) { const other = theirs.find((x) => word(x) === word(value)); if (other !== undefined) out.push({ kind, value, other }); } };
  find('footer word', [...own.words.footer ?? [], ...own.words.made?.slice(0, 1) ?? []], sister.words.footer ?? []);
  find('word of the home page', [...own.header, ...own.moves, ...all(own.field)], sister.words.other ?? []);
  for (const m of movesOf(own)) { const twin = movesOf(sister).find((x) => within(time(m.ms), time(x.ms))); if (twin) out.push({ kind: 'duration of a movement', value: `${time(m.ms)} ms`, other: `${time(twin.ms)} ms` }); }
  return out;
}

/** What a design does not state. A file with a hole would be compared on less than the others, and pass. */
export function designFaults(d: unknown, slug: string): string[] {
  const at = (path: string): unknown => path.split('.').reduce<unknown>((v, k) => (v as Record<string, unknown> | null | undefined)?.[k], d);
  const words = (v: unknown) => typeof v === 'string' && v.trim() !== '';
  const list = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every(words);
  const number = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const colour = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const filled = (v: unknown, each: (x: unknown) => boolean) => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length > 0 && Object.values(v).every(each);
  const address = (v: unknown) => typeof v === 'string' && /^\/[^/\s]+\//.test(v);
  const out: string[] = [];
  const ask = (path: string, right: (v: unknown) => boolean, what: string) => { if (!right(at(path))) out.push(`"${path}" must be ${what}`); };
  ask('museum', (v) => v === slug, `"${slug}"`);
  for (const k of ['header', 'moves', 'faces.arabic']) ask(k, list, 'a list of words');
  ask('own', (v) => list(v) && (v as unknown[]).every(address), 'a list of addresses');
  for (const k of ['lists', 'graph']) ask(k, address, 'an address');
  for (const k of ['name', 'title', 'faces.reading', 'faces.interface', 'layout.kind']) ask(k, words, 'a text');
  ask('field', (v) => words(v) || (isSister(slug) && list(v)), 'a text');
  ask('words.kept', (v) => words(v) || filled(v, words), 'a caption, or one for each case');
  for (const k of ['base', 'scale', 'measure', 'leading']) ask(`type.${k}`, number, 'a number');
  ask('page', (v) => v === undefined || v === 'ground' || v === 'ground2', '"ground" or "ground2", or absent');
  ask('type.steps', (v) => filled(v, number), 'the size at each width');
  for (const k of ['control', 'panel', 'figure']) ask(`radius.${k}`, (v) => number(v) || words(v), 'a radius');
  ask('motion', (v) => filled(v, (m) => /^[\d.]+(?:ms|s)?$/.test(String((m as { ms?: unknown } | null)?.ms)) && words((m as { easing?: unknown }).easing)), 'the movements, each { "ms", "easing" }');
  for (const theme of ['light', 'dark']) for (const k of ['ground', 'link', 'tokens.ground2', 'tokens.focus_on_accent']) ask(`themes.${theme}.${k}`, colour, 'a six-digit colour');
  return out.length ? out : colourFaults(d as DesignFile);
}

/** A colour that the design states twice, and not the same: by its role, in `tokens` and in the surface that the check `contrast` measures. */
function colourFaults(d: DesignFile): string[] {
  const out: string[] = [];
  const same = (a: unknown, b: unknown) => String(a).toLowerCase() === String(b).toLowerCase();
  for (const theme of ['light', 'dark'] as const) {
    const { ground, link, tokens, surfaces } = d.themes[theme];
    const at = `themes.${theme}`;
    if (!same(tokens.ground, ground)) out.push(`"${at}.tokens.ground" is ${tokens.ground ?? 'missing'}, and "${at}.ground" is ${ground}`);
    if (!same(tokens.link, link)) out.push(`"${at}.tokens.link" is ${tokens.link ?? 'missing'}, and "${at}.link" is ${link}`);
    const named = new Map((Array.isArray(surfaces) ? surfaces : []).map((s) => [s?.name, s]));
    for (const name of ['ground', 'ground2']) if (!named.has(name)) out.push(`"${at}.surfaces" has no surface with the name "${name}"`);
    // Every surface with the name of a token is that colour: the ground, the second ground, the accent.
    for (const [name, s] of named) if (tokens[name] !== undefined && !same(tokens[name], s.ground)) out.push(`the surface "${name}" of ${at} is ${s.ground}, and "${at}.tokens.${name}" is ${tokens[name]}`);
    if (named.has('ground') && !named.get('ground')!.text?.some((c) => same(c, link))) out.push(`the surface "ground" of ${at} does not name the link ${link} among its text`);
  }
  return out;
}

/** The colours of one part of a design. Egypt and Morocco have two second grounds: the raised and the sunken one. */
export const coloursOf = (d: DesignFile, theme: 'light' | 'dark', part: Part): string[] =>
  (part === 'second ground' ? [d.themes[theme].tokens.ground2!, ...(d.themes[theme].tokens.ground3 ? [d.themes[theme].tokens.ground3!] : [])] : [d.themes[theme][part]]);

/** Everything that two designs share, or nearly share, before any ruling. */
export function sharedValues(a: DesignFile, b: DesignFile): Shared[] {
  const out = [...sharedNames(a, b), ...sharedNumbers(a, b), ...(isSister(b.museum) ? takenBySister(a, b) : [])];
  for (const part of Object.keys(NEAR) as Part[]) for (const theme of ['light', 'dark'] as const) for (const value of coloursOf(a, theme, part)) for (const other of coloursOf(b, theme, part)) {
    const distance = ciede2000(value, other);
    if (distance < NEAR[part]) out.push({ kind: `${theme} ${part}`, value, other, distance });
  }
  return out;
}

/** The ruling that allows a shared value between two museums. One without names is for the eight: what is of Egypt or Morocco needs a ruling that names the pair. */
export function rulingFor(s: Shared, a: string, b: string, rulings: readonly Ruling[]): Ruling | undefined {
  const open = !isSister(a) && !isSister(b);
  return rulings.find((r) => r.kind === s.kind && (r.museums ? r.museums.includes(a) && r.museums.includes(b) : open)
    && (s.distance === undefined ? r.value !== undefined && fold(r.value) === fold(s.value)
      : r.values !== undefined && fold(r.values[a] ?? '') === fold(s.value) && fold(r.values[b] ?? '') === fold(s.other)));
}

const COLOURS = new Set(['light', 'dark'].flatMap((theme) => Object.keys(NEAR).map((part) => `${theme} ${part}`)));
/** What is wrong with the list of rulings: a row that would allow more than was ruled, or that gives no reason. */
export function rulingFaults(file: unknown, slugs: ReadonlySet<string>): string[] {
  const rows = (file as { rulings?: unknown } | null)?.rulings;
  if (!Array.isArray(rows)) return ['the file must hold { "rulings": [ { "kind", "value", "why" } ] }'];
  return rows.flatMap((r: Partial<Ruling> | null, i) => {
    const out: string[] = [];
    const say = (m: string) => out.push(`ruling ${i + 1}: ${m}`);
    if (!r || typeof r.kind !== 'string') { say('it names no kind of value'); return out; }
    if (typeof r.why !== 'string' || !r.why.trim()) say('it gives no reason ("why")');
    if (r.museums && (!Array.isArray(r.museums) || r.museums.length < 2 || r.museums.some((m) => !slugs.has(m)))) say('"museums" must name two museums or more');
    if (COLOURS.has(r.kind)) {
      if (!r.museums || !r.values || r.museums.some((m) => !/^#[0-9a-f]{6}$/i.test(r.values![m] ?? ''))) say('a near colour is allowed between named museums, each with its colour in "values"');
    } else if (typeof r.value !== 'string' || !r.value.trim()) say('it names no value');
    return out;
  });
}

/** The values of one museum that another museum has too and that no ruling allows, each with the other museum. */
export function fingerprintFaults(slug: string, own: DesignFile, others: Readonly<Record<string, DesignFile>>, rulings: readonly Ruling[]): { faults: string[]; ruled: number } {
  const faults: string[] = [];
  let ruled = 0;
  for (const [other, design] of Object.entries(others)) {
    if (other === slug) continue;
    for (const s of sharedValues(own, design)) {
      if (rulingFor(s, slug, other, rulings)) { ruled++; continue; }
      faults.push(s.distance === undefined ? `${s.kind}: "${s.value}" is also in the design of ${other}${s.other === s.value ? '' : ` as "${s.other}"`}, and no ruling allows it`
        : `${s.kind}: ${s.value} is too near to ${s.other} of ${other}: the distance is ${s.distance.toFixed(1)}, and it must be ${NEAR[s.kind.replace(/^(?:light|dark) /, '') as Part]} or more`);
    }
  }
  return { faults, ruled };
}

export const COPY_COMMAND = 'MUSEUM_ENGINE_DEV=1 node .engine/bin/museum.ts design:copy';
/** What is wrong with the copy of the museum's own design in the engine. A museum that runs a working copy of the engine is still at work on both. */
export function copyFault(own: unknown, copy: unknown, ref: string): string | undefined {
  if (!RELEASE.test(ref) || isDeepStrictEqual(own, copy)) return undefined;
  return `the engine ${ref} ${copy === undefined ? 'has no copy of this design' : 'holds another version of this design'}, so the other museums are compared with something else. A design changes through a pull request in the engine too: `
    + `with .engine as a link to a working copy of the engine, run \`${COPY_COMMAND}\`, merge registry/designs/ there, and raise engine.ref in museum.json to the release that holds it`;
}

const readJson = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));
/** The copies of the engine and the rulings. A copy that is missing or has a hole is a fault: nothing would be compared with it. */
export function readRegistry(dir = DESIGNS): { designs: Record<string, DesignFile>; rulings: Ruling[]; faults: Problem[]; waiting: string[] } {
  const waiting: string[] = [];
  const designs: Record<string, DesignFile> = {};
  const faults: Problem[] = [];
  const read = (name: string, faultsOf: (v: unknown) => string[]): unknown => {
    const at = `registry/designs/${name} (engine)`;
    if (!existsSync(join(dir, name))) { faults.push({ file: at, message: 'the engine has no such file' }); return undefined; }
    let value: unknown;
    try { value = readJson(join(dir, name)); } catch (e) { faults.push({ file: at, message: `the file is no JSON: ${(e as Error).message}` }); return undefined; }
    const wrong = faultsOf(value);
    faults.push(...wrong.map((message) => ({ file: at, message })));
    return wrong.length ? undefined : value;
  };
  const slugs = [...Object.keys(MUSEUMS).filter((s) => s !== TEST_MUSEUM), ...SISTERS];
  for (const slug of slugs) {
    // One of our own museums that has not stated its design yet is named in the note of the check: nobody is compared with it.
    if (slug in MUSEUMS && !existsSync(join(dir, `${slug}.json`))) { waiting.push(slug); continue; }
    const d = read(`${slug}.json`, (v) => designFaults(v, slug)); if (d) designs[slug] = d as DesignFile;
  }
  const list = read('rulings.json', (v) => rulingFaults(v, new Set(slugs))) as { rulings: Ruling[] } | undefined;
  return { designs, rulings: list?.rulings ?? [], faults, waiting };
}

export const fingerprintCheck: Check = {
  name: 'fingerprint',
  about: 'the design of the museum shares no word, address, typeface, number or colour with another museum, except by a ruling',
  run() {
    fingerprintCheck.note = undefined;
    const { slug } = country();
    if (slug === TEST_MUSEUM) { fingerprintCheck.note = 'skipped: the test museum has no design of its own'; return []; }
    const file = join(ROOT, DESIGN);
    if (!existsSync(file)) return [{ file: DESIGN, message: 'the museum does not state its design' }];
    const own = readJson(file);
    const holes = designFaults(own, slug);
    if (holes.length) return holes.map((message) => ({ file: DESIGN, message }));
    const { designs, rulings, faults: broken, waiting } = readRegistry();
    const { faults, ruled } = fingerprintFaults(slug, own as DesignFile, designs, rulings);
    const copy = join(DESIGNS, `${slug}.json`);
    const stale = copyFault(own, existsSync(copy) ? readJson(copy) : undefined, config().engine.ref);
    fingerprintCheck.note = `${ruled} shared values stand by a ruling${waiting.some((s) => s !== slug) ? `; not compared, because the engine has no copy of the design yet: ${waiting.filter((s) => s !== slug).join(', ')}` : ''}`;
    // The copy of this museum is judged by `stale`, not by its form.
    return [...broken.filter((p) => !p.file.startsWith(`registry/designs/${slug}.json`)), ...[...faults, ...(stale ? [stale] : [])].map((message) => ({ file: DESIGN, message }))];
  },
};

/** `museum design:copy`: puts the museum's design into the engine's registry. Returns the exit code. */
export function copyDesign(say: (line: string) => void = console.log): number {
  const { slug } = country();
  if (slug === TEST_MUSEUM) { say('The test museum has no design of its own: nothing was copied.'); return 1; }
  if (process.env.MUSEUM_ENGINE_DEV !== '1') {
    say(`The copy belongs into a working copy of the engine, from which it goes into a pull request. Link it (ln -s ../religions-engine .engine) and run: ${COPY_COMMAND}`);
    return 1;
  }
  const text = readFileSync(join(ROOT, DESIGN), 'utf8');
  const holes = designFaults(JSON.parse(text), slug);
  if (holes.length) { for (const m of holes) say(`${DESIGN}: ${m}`); return 1; }
  writeFileSync(join(DESIGNS, `${slug}.json`), text);
  say(`registry/designs/${slug}.json of the engine is now the design of this museum. Open a pull request there.`);
  return 0;
}
