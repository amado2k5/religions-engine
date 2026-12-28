// check:fonts. No character of a built page falls to a typeface of the device (docs/decisions.md, E18).
//
// The face that sets a text is the first family of the font stack that reaches it. That family must be a face of the museum that sets the script of the
// text; a face of the device, or a generic one, may stand only behind the faces of the museum, where nothing needs it. A character that the
// first family lacks must be held by a later face of the museum in the same stack (the ayin of an interface face by the reading face).
//
// What is read:
// - the words of every page: its body, `alt`, `title`, `aria-label`, `placeholder`, the `value` of a button, the `label` of a choice, the attributes that
//   `content: attr()` prints, the signs that the styles print, and the files of the search from which a script fills a page (`data-fills`);
// - the stack that reaches them. The page needs a root stack (`html`, `body` or `:root`), and each script needs one through its language: `:lang(ar)`,
//   `[lang="ar"]`, or the `<bdi>` that the kit writes. A run of text is judged by the stack of the nearest element around it whose language, direction or
//   `<bdi>` such a rule names, else by the root stack. So Arabic under a rule for `body` alone fails, whatever another rule says;
// - every other rule that names typefaces, also in a `style` attribute and a `<style>` element. Nobody knows here which words it sets, so its faces must hold
//   all Latin text of the museum and all text of the other scripts that they set. `font: caption` and the like are typefaces of the device;
// - italics on their own: the text of `<i>`, `<em>` and their kind and of the elements that a rule slants must be in the italic files, if the family has any;
// - a letter and the combining mark on it: one file must hold both, or the browser takes the mark from elsewhere;
// - the manifest site/fonts/fonts.json: it is not believed, the character map of each served file is compared with it (tools/fonts/cmap.ts). The
//   sources and their licences must lie in the repository;
// - the names: a cut file is a changed file, and the SIL Open Font License lets no changed file bear a name that it reserves. Neither the names inside a
//   file nor the styles may call it so, and a page must say from which face it was cut (tools/fonts/licence.ts).
//
// What a static check cannot see:
// - which words a rule with a class or a place (`.card h2`) sets. Text in another script that such a rule reaches without its language is judged by the root stack;
// - `<input>`, `<button>`, `<select>` and `<textarea>` keep the typeface of the device until a rule gives them one (`font: inherit`), and no rule is missed here;
// - text that a script makes itself, or fetches from the graph service, and whether it marks other scripts with their language as the kit does;
// - the styles of other makers (assets/vendor/), and typefaces that a script sets;
// - whether a file arrives, whether marks stand in the right place, and whether letters join. A browser shows that.
import { partsOfSign } from '../fonts/ranges.ts';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { FontFile } from '../../site/lib/assets.ts';
import { scriptById, scriptOfCode } from '../../site/lib/scripts.ts';
import { readCmap, readNames } from '../fonts/cmap.ts';
import { holdsReserved } from '../fonts/licence.ts';
import { codesOf, heldBy, joins, readDesign, readSources, readyFaces, scriptsOf, servedNames, sourceFaults, sourceMark, statedCodes } from '../fonts/faces.ts';
import { byScript, isRoot, matches, rightmost, type Setting } from '../fonts/selectors.ts';
import { addStyled, builtPages, insertedText, langsOf, needOfPage, sheetsOf } from '../fonts/subset.ts';
import { kitSetting, nameOf, pairIn, readStyles, type Run, type Stack, type StyleFacts, type Text } from '../fonts/text.ts';
import { config, type MuseumConfig } from '../lib/config.mjs';
import { DIST, ROOT, type Check, type Problem } from './lib.ts';

const TEST_MUSEUM = 'testland';
const MANIFEST = 'site/fonts/fonts.json';
const AGAIN = 'run `museum fonts:subset`';
const titled = (script: string) => (script === 'latn' ? 'Latin' : scriptById(script)?.name ?? script);
const same = (a: ReadonlySet<number>, b: ReadonlySet<number>) => a.size === b.size && [...a].every((x) => b.has(x));
const some = (codes: readonly number[], most = 12) => `${codes.slice(0, most).map(nameOf).join(', ')}${codes.length > most ? ` and ${codes.length - most} more` : ''}`;

/** What the check looks at. `root` is the museum, `dist` its built site. */
export type FontInput = { root: string; dist: string; config: Pick<MuseumConfig, 'country' | 'scripts'> & { budgets?: unknown } };
export type FontFindings = { fonts: Problem[]; weight: Problem[]; note?: string };

/** What is wrong with the manifest: a file that is gone, that holds other characters than stated, or that was cut from other sources or for other roles. */
function manifestFaults(rows: readonly FontFile[], { root, dist, config: c }: FontInput, { faces: faceRules, stacks }: Pick<StyleFacts, 'faces' | 'stacks'>): string[] {
  const out: string[] = [];
  const fonts = join(root, 'site', 'fonts');
  for (const r of rows) {
    const file = join(dist, 'assets', 'fonts', r.file);
    if (!existsSync(file)) { out.push(`the manifest names ${r.file}, which is not in the build: ${AGAIN} and build again`); continue; }
    let map: Set<number>;
    try { map = readCmap(readFileSync(file)); } catch (e) { out.push(`${r.file} cannot be read: ${(e as Error).message}`); continue; }
    if (!same(map, statedCodes(r))) out.push(`the manifest is stale: ${r.file} holds other characters than the manifest states (${some([...map, ...statedCodes(r)].filter((x) => !map.has(x) || !statedCodes(r).has(x)))}); ${AGAIN}`);
    const rule = faceRules.find((x) => x.family === r.family && x.urls.includes(`/assets/fonts/${r.file}`));
    if (!rule) out.push(`no @font-face rule of the built styles loads ${r.file} as ${r.family}: site/museum.ts must name fonts.css in styles.sheet`);
    else if (!same(codesOf(rule.range), statedCodes(r))) out.push(`the unicode-range of ${r.file} in the built styles differs from the manifest: ${AGAIN} and build again`);
  }
  // A second rule under the name of a museum's face would put another file, or a face of the device, in its place.
  for (const x of faceRules) if (rows.some((r) => r.family === x.family) && !rows.some((r) => r.family === x.family && x.urls.includes(`/assets/fonts/${r.file}`))) out.push(`an @font-face rule of the built styles gives the name ${x.family} to something that the manifest does not name (${x.urls.join(', ') || 'a typeface of the device'})`);
  const served = join(dist, 'assets', 'fonts');
  const listed = new Set(rows.map((r) => r.file));
  for (const f of existsSync(served) ? (readdirSync(served, { recursive: true }) as string[]).filter((x) => x.endsWith('.woff2')).sort() : []) if (!listed.has(f)) out.push(`the build serves ${f}, which the manifest does not name: delete site/fonts/${f}, or cut the typefaces again, and build`);

  const faces = readSources(fonts);
  const design = readDesign(root);
  const roles = design.faces;
  if (!roles) return [...out, 'site/design.json names no typefaces ("faces")'];
  if (!faces) return [...out, 'site/fonts/sources.json is missing, so nobody can say what the files were cut from'];
  const wrong = sourceFaults(roles, faces, fonts, c.scripts);
  out.push(...wrong);
  if (!Array.isArray(roles.arabic) || !Array.isArray(faces)) return out;
  const { names, faults } = servedNames(design, faces, fonts, c.scripts);
  out.push(...faults);
  const ready = readyFaces(roles);
  for (const [family, { served, reserved }] of names) {
    const why = `the licence of ${family} reserves ${reserved.map((x) => `"${x}"`).join(' and ')}, and a cut file is a changed file`;
    for (const r of rows.filter((x) => (x.cutFrom ?? x.family) === family)) {
      if (holdsReserved(r.family, reserved)) out.push(`the manifest calls ${r.file} "${r.family}": ${why}; ${AGAIN}, which calls it "${served}"`);
      let called: string[] = [];
      try { called = readNames(readFileSync(join(dist, 'assets', 'fonts', r.file))); } catch { /* A file that is gone or broken is named above. */ }
      const bad = called.find((x) => holdsReserved(x, reserved));
      if (bad) out.push(`${r.file} calls itself "${bad}": ${why}; ${AGAIN}`);
    }
    if (served === family) continue;
    for (const s of stacks) if (s.families.includes(family)) out.push(`the rule "${s.selector}" names ${family}: ${why}. Its files are served as "${served}": name that`);
    for (const x of faceRules) if (x.family === family) out.push(`an @font-face rule of the built styles is called ${family}: ${why}; ${AGAIN}, which calls it "${served}"`);
  }
  const marks = new Set<string>();
  for (const face of faces) {
    const source = join(fonts, 'src', face.file);
    if (!face.file || !existsSync(source)) continue;
    const mark = sourceMark(face, readFileSync(source), scriptsOf(face.family, roles, faces, c.scripts), names.get(face.family)!.served);
    marks.add(mark);
    // A face that waits for a sign or a script which no page shows yet has nothing to cut.
    if (ready.has(face.family) && !rows.some((r) => (r.cutFrom ?? r.family) === face.family)) continue;
    if (!rows.some((r) => r.source === mark)) out.push(`the manifest is stale: ${face.family} (${face.file}) has no file that was cut from this source with these settings; ${AGAIN}`);
  }
  for (const r of rows) if (!r.source || !marks.has(r.source)) out.push(`the manifest is stale: ${r.file} was cut from a source that site/fonts/sources.json no longer names in this form; ${AGAIN}`);
  for (const family of new Set([roles.reading, roles.interface, ...roles.arabic])) if (!ready.has(family) && !rows.some((r) => (r.cutFrom ?? r.family) === family)) out.push(`site/design.json names ${family}, and the manifest has no file of it; ${AGAIN}`);
  return out;
}

/** The budget of the typefaces of one page in bytes, or what is wrong with it. */
export function fontBudget(budgets: unknown): number | string {
  const n = (budgets as { fonts?: unknown } | undefined)?.fonts;
  return Number.isSafeInteger(n) && (n as number) > 0 ? n as number : 'the museum serves typefaces and states no budget for those of one page: "budgets": { "fonts": <bytes> }';
}

/** The characters of one setting over all pages, each with the first page that shows it. */
type Told = { chain: readonly Setting[]; italic: boolean; codes: Map<number, string>; pairs: Map<number, string> };
const shortList = (families: readonly string[]) => families.join(' and ');

/** What is wrong with the font stacks. `told` is the text by setting; `all` the characters of each script. */
function stackFaults(styles: StyleFacts, told: Iterable<Told>, all: ReadonlyMap<string, ReadonlyMap<number, { file: string }>>, rows: readonly FontFile[], c: FontInput['config']): string[] {
  const out = new Set<string>();
  const held = { upright: heldBy(rows), italic: heldBy(rows, true) };
  const familiesOf = (script: string) => [...held.upright.keys()].filter((f) => rows.some((r) => r.family === f && r.scripts?.includes(script)));
  const langs = langsOf(c.scripts);
  const nameStack = (s: Stack) => `the rule "${s.selector}" (${s.families.join(', ')})`;
  const own = (s: Stack) => s.families.filter((f) => held.upright.has(f));

  const rules = styles.stacks.flatMap((stack, order) => rightmost(stack.selector).map((part) => ({ stack, part, order })));
  const last = (list: typeof rules) => list.toSorted((a, b) => a.part.specificity - b.part.specificity || a.order - b.order).at(-1)?.stack;
  const roots = rules.filter((r) => isRoot(r.part));
  const plain = roots.filter((r) => !r.stack.conditional);
  const root = last(plain.filter((r) => r.part.tag === 'body')) ?? last(plain);
  if (!root) out.add('no rule of the styles gives the page a typeface: `body { font-family: … }` must name the reading face first');
  const scripted = rules.filter((r) => byScript(r.part) && !r.part.more);
  const simple = scripted.filter((r) => !r.part.prefix && !r.stack.conditional && !r.part.classes.length && !r.part.ids.length);
  const reaches = (chain: readonly Setting[]): Stack | undefined => {
    for (let i = chain.length - 1; i >= 0; i--) { const got = last(simple.filter((r) => matches(r.part, chain[i]!))); if (got) return got; }
    return root;
  };

  for (const s of new Set(styles.stacks)) {
    if (!own(s).length) out.add(`the rule "${s.selector}" sets its text in ${s.families.join(', ')}, and none of these is a face of the museum`);
    else if (!held.upright.has(s.families[0]!)) out.add(`the rule "${s.selector}" names ${s.families[0]} before ${own(s)[0]}: the first family sets the text, so it must be a face of the museum, and a face of the device stands behind it`);
  }
  for (const r of rules) if (!r.part.tag && !r.part.prefix && !r.part.more && !byScript(r.part) && !r.part.classes.length && !r.part.ids.length) out.add(`the rule "${r.stack.selector}" gives every element a typeface, so no element keeps the one of its language: set it on body`);
  if (root && own(root).length && !familiesOf('latn').includes(root.families[0]!)) out.add(`${nameStack(root)} sets the page, and its first family does not set the Latin script`);

  // Each script has a stack of its own, and the first family of it sets the script.
  for (const { id } of c.scripts) {
    const script = scriptById(id);
    if (!script || !familiesOf(id).length) continue;
    const at = kitSetting(script, langs);
    const got = last(simple.filter((r) => matches(r.part, at)));
    if (!got) out.add(`no rule of the styles gives the ${titled(id)} script a typeface by its language: \`:lang(${at.spoken}) { font-family: "${familiesOf(id)[0]}", … }\``);
    else if (own(got).length && !familiesOf(id).includes(got.families[0]!)) out.add(`${nameStack(got)} sets the ${titled(id)} script, and ${got.families[0]} is no face for it: name ${shortList(familiesOf(id))} first`);
  }

  // Each run of text in the stack that reaches it, and in every narrower rule for its language.
  const anyFace = (script: string, code: number) => familiesOf(script).some((f) => held.upright.get(f)!.has(code));
  const scriptOf = (code: number) => [...all].find(([, codes]) => codes.has(code))?.[0] ?? 'latn';
  for (const { chain, italic, codes, pairs } of told) {
    const at = chain.at(-1)!;
    const main = reaches(chain);
    const narrow = scripted.filter((r) => !simple.includes(r) && chain.length > 1 && matches({ ...r.part, classes: [], ids: [] }, at)).map((r) => r.stack);
    const others = chain.length === 1 || main === root ? roots.filter((r) => r.stack.conditional).map((r) => r.stack) : [];
    for (const stack of new Set([...(main ? [main] : []), ...narrow, ...others])) {
      const faces = own(stack);
      if (!faces.length) continue;
      const set = italic ? held.italic : held.upright;
      const where = `${italic ? 'the italics' : 'the text'} in "${at.spoken}"`;
      // What no face of the script holds is reported with its page already.
      const gone = [...codes.keys()].filter((x) => !faces.some((f) => set.get(f)!.has(x)) && ([...all].some(([script, seen]) => seen.has(x) && anyFace(script, x)))).sort((a, b) => a - b);
      if (gone.length) {
        const upright = italic && gone.every((x) => faces.some((f) => held.upright.get(f)!.has(x)));
        out.add(`${where} is set by ${nameStack(stack)}, ${upright ? `and the italic files of ${shortList(faces)} do not hold` : 'which names no face that holds'} ${some(gone)}, first shown on dist/${codes.get(gone[0]!)}: ${upright ? 'choose a source whose italic has it, or set the word upright' : `name ${familiesOf(scriptOf(gone[0]!)).filter((f) => set.get(f)!.has(gone[0]!)).join(' or ') || 'a face of the script'} there, or give the words their language and the language a rule`}`);
      }
      const split = [...pairs.keys()].filter((p) => { const [base, mark] = pairIn(p); return [base, mark].every((x) => codes.has(x) && faces.some((f) => set.get(f)!.has(x))) && !faces.some((f) => joins(rows, f, italic, base, mark)); });
      if (split.length) out.add(`${where}: no file of ${shortList(faces)} holds a letter together with the mark on it: ${split.slice(0, 6).map((p) => pairIn(p).map(nameOf).join(' with ')).join(', ')}${split.length > 6 ? ` and ${split.length - 6} more` : ''}, first shown on dist/${pairs.get(split[0]!)}; ${AGAIN}`);
    }
  }

  // The other rules: nobody knows which words they set.
  const told2 = new Set<string>();
  for (const { stack, part } of rules) {
    const id = stack.families.join(', ');
    if (byScript(part) || told2.has(id)) continue;
    told2.add(id);
    const faces = own(stack);
    if (faces.length) for (const [script, codes] of all) {
      const set = familiesOf(script);
      if (script !== 'latn' && !faces.some((f) => set.includes(f))) continue;
      const missing = [...codes.keys()].filter((x) => set.some((f) => held.upright.get(f)!.has(x)) && !faces.some((f) => held.upright.get(f)!.has(x))).sort((a, b) => a - b);
      if (missing.length) out.add(`${nameStack(stack)} names no face that holds ${some(missing)} of the ${titled(script)} script, first shown on dist/${codes.get(missing[0]!)!.file}: name ${set.filter((f) => held.upright.get(f)!.has(missing[0]!)).join(' or ')} after ${faces.at(-1)}`);
    }
  }
  return [...out];
}

export function findFontFaults(input: FontInput): FontFindings {
  const { root, dist, config: c } = input;
  const found: FontFindings = { fonts: [], weight: [] };
  if (!existsSync(join(dist, 'index.html'))) { found.fonts.push({ file: 'dist/', message: 'the site is not built; run `npm run build` first' }); return found; }
  const at = join(root, MANIFEST);
  const rows = existsSync(at) ? JSON.parse(readFileSync(at, 'utf8')) as FontFile[] : [];
  // The test museum shows the reference theme in the typefaces of the device. Its text is read all the same.
  const bare = !rows.length && c.country.slug === TEST_MUSEUM;
  if (!rows.length && !bare) found.fonts.push({ file: MANIFEST, message: `the museum has no typefaces of its own, so the device draws every word: ${AGAIN}` });
  const sheets = sheetsOf(dist);
  const styles = readStyles(sheets);
  if (rows.length) found.fonts.push(...manifestFaults(rows, input, styles).map((message) => ({ file: MANIFEST, message })));
  const held = heldBy(rows);
  const familiesOf = (script: string) => [...held.keys()].filter((f) => rows.some((r) => r.family === f && r.scripts?.includes(script)));
  /** Scripts that the museum leaves to the device on purpose, `"device": true` in museum.json: Chinese characters, whose typeface alone weighs more than the whole page. */
  const device = new Set(c.scripts.filter((s) => s.device === true).map((s) => s.id));
  // A declared script may have a source kept ready for a future record. A page that uses it
  // still needs a cut file, as checked against the actual characters below.
  const roles = readDesign(root).faces;
  const sources = readSources(join(root, 'site', 'fonts')) ?? [];
  const ready = roles ? readyFaces(roles) : new Set<string>();
  const waiting = new Set(roles ? sources.filter((f) => ready.has(f.family)).flatMap((f) => scriptsOf(f.family, roles, sources, c.scripts)) : []);
  for (const id of new Set(c.scripts.map((r) => r.id))) {
    if (rows.length && !device.has(id) && !familiesOf(id).length && !waiting.has(id)) found.fonts.push({ file: MANIFEST, message: `museum.json declares the script "${id}" (${titled(id)}), and no face sets it: name one in "subsets" of site/fonts/sources.json` });
  }

  const budget = rows.length ? fontBudget(c.budgets) : 0;

  if (typeof budget === 'string') found.weight.push({ file: 'museum.json', message: budget });
  const langs = langsOf(c.scripts);
  /** Each character of each script, with the first page that shows it and the number of pages. */
  const shown = new Map<string, Map<number, { file: string; pages: number }>>();
  const told = new Map<string, Told>();
  const pageCss = new Set<string>();
  const add = (file: string, { need, runs }: { need: Text['need']; runs: ReadonlyMap<string, Run> }) => {
    for (const [script, codes] of need) {
      if (device.has(script)) continue;
      let all = shown.get(script);
      if (!all) shown.set(script, all = new Map());
      // A sign of two parts needs both of them in the font (tools/fonts/ranges.ts).
      for (const code of new Set([...codes, ...[...codes].flatMap(partsOfSign)])) { const seen = all.get(code); if (seen) seen.pages++; else all.set(code, { file, pages: 1 }); }
    }
    for (const [key, run] of runs) {
      let all = told.get(key);
      if (!all) told.set(key, all = { chain: run.chain, italic: run.italic, codes: new Map(), pairs: new Map() });
      for (const x of run.codes) if (!all.codes.has(x) && !device.has(scriptOfCode(x)?.id ?? '')) all.codes.set(x, file);
      for (const x of run.pairs) if (!all.pairs.has(x)) all.pairs.set(x, file);
    }
  };
  let heavy: { file: string; bytes: number; files: string[]; pages: number } | undefined;
  let most = 0;
  // The faces that are served under another name: a page (the colophon) says from which face each was cut.
  const unsaid = new Map(rows.flatMap((r) => (r.cutFrom ? [[r.cutFrom, r.family] as const] : [])));
  for (const { file, html } of builtPages(dist)) {
    for (const from of unsaid.keys()) if (html.includes(from)) unsaid.delete(from);
    const text = needOfPage(html, langs, styles);
    for (const message of text.faults) found.fonts.push({ file: `dist/${file}`, message });
    for (const css of text.css) pageCss.add(css);
    if (!rows.length) continue;
    add(file, text);
    const loads = new Set<FontFile>();
    for (const m of html.matchAll(/<link\b[^>]*\shref="\/assets\/fonts\/([^"]+)"/g)) for (const r of rows) if (r.file === m[1]) loads.add(r);
    for (const [script, codes] of text.need) for (const r of rows) if (r.scripts?.includes(script) && !loads.has(r) && [...codes].some((x) => statedCodes(r).has(x))) loads.add(r);
    const bytes = [...loads].reduce((n, r) => { const f = join(dist, 'assets', 'fonts', r.file); return n + (existsSync(f) ? statSync(f).size : 0); }, 0);
    most = Math.max(most, bytes);
    if (typeof budget === 'number' && bytes > budget) heavy = { ...(heavy && heavy.bytes >= bytes ? heavy : { file, bytes, files: [...loads].map((r) => r.file) }), pages: (heavy?.pages ?? 0) + 1 };
  }
  if (heavy) found.weight.push({ file: `dist/${heavy.file}`, message: `the page can load ${heavy.bytes} bytes of typefaces (${heavy.files.join(', ')}); the budget of the museum is ${budget}${heavy.pages > 1 ? `; ${heavy.pages} pages are above it, and this is the heaviest` : ''}` });
  if (bare) { found.note = 'the test museum has no typefaces: only private-use and unassigned characters were looked for'; return found; }
  if (!rows.length) return found;
  for (const { file, text } of insertedText(root, dist, langs)) { addStyled(text, { content: '', capitals: styles.capitals }, langs); add(file, text); }
  // What single pages say of their own style counts for all text: nobody knows here which words it sets.
  const every = pageCss.size ? readStyles(sheets, [...pageCss]) : styles;
  if (every.content !== styles.content || every.capitals !== styles.capitals) {
    const text: Text = { need: new Map([...shown].map(([s, x]) => [s, new Set(x.keys())])), marks: new Map(), runs: new Map([...told].map(([k, x]) => [k, { chain: x.chain, italic: x.italic, codes: new Set(x.codes.keys()), pairs: new Set(x.pairs.keys()) }])), faults: [], css: new Set() };
    addStyled(text, every, langs);
    add('index.html', text);
  }

  for (const [script, codes] of shown) {
    const families = familiesOf(script);
    for (const [code, { file, pages }] of codes) if (!families.some((f) => held.get(f)!.has(code))) {
      found.fonts.push({ file: `dist/${file}`, message: `${nameOf(code)} would fall to a typeface of the device: ${families.length ? `${families.join(' and ')} ${families.length > 1 ? 'set' : 'sets'} the ${titled(script)} script here and ${families.length > 1 ? 'do' : 'does'} not hold it; ${AGAIN}, and if the source lacks it too, choose another face or another character`
        : `no face of the manifest sets the ${titled(script)} script`}${pages > 1 ? ` (on ${pages} pages)` : ''}` });
    }
  }
  for (const [from, family] of unsaid) found.fonts.push({ file: 'dist/', message: `no page says that "${family}" was cut from ${from}: the colophon names the face, its copyright line and its licence (\`typefaceCredits\` of site/lib/assets.ts gives them)` });
  const named = new Set(every.stacks.flatMap((s) => s.families));
  for (const family of held.keys()) if (!named.has(family) && !ready.has(rows.find((r) => r.family === family)?.cutFrom ?? family)) found.fonts.push({ file: 'dist/assets/', message: `no rule of the styles names ${family}, so nothing is set in it` });
  found.fonts.push(...stackFaults(every, told.values(), shown, rows, c).map((message) => ({ file: 'dist/assets/', message })));
  found.note = `${rows.length} files, ${[...shown.values()].reduce((n, x) => n + x.size, 0)} characters; the heaviest page can load ${most} bytes of them`;
  return found;
}

let cache: FontFindings | undefined;
const findings = (): FontFindings => (cache ??= findFontFaults({ root: ROOT, dist: DIST, config: config() }));
/** The part of the check `weight` (built.ts) that counts the typefaces of a page. */
export const fontWeight = (): Problem[] => findings().weight;

export const fontsCheck: Check = {
  name: 'fonts',
  about: 'every character of every page is in the face of the museum that sets it: the first family of the stack that reaches it, and the manifest of the typefaces is true',
  run() { fontsCheck.note = findings().note; return findings().fonts; },
};
