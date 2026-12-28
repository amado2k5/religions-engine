// `museum fonts:subset`: cuts the typefaces of site/fonts/src/ to the characters that the museum shows.
//
// It reads the built pages, not the records: only a page says what is really shown, in which language, with the words of the
// interface and the signs that a template prints, and the check `fonts` reads the same pages by the same reader (text.ts). Four things are
// added, because they may stand on a page later without a new cut: all of ASCII, the interface strings (a script prints some of them), the letters of
// the names in other scripts in the records (the check `scripts` asks for them), and the texts that wait for their second reader.
//
// The cutting itself is done by subset-text.py with fonttools. This file finds the characters, sorts them into the cuts of ranges.ts
// and hands them over. The same pages and the same sources give the same bytes.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fontFiles } from '../../site/lib/assets.ts';
import { scriptOfCode } from '../../site/lib/scripts.ts';
import { strings } from '../../site/lib/strings.ts';
import { DIST, records, ROOT } from '../check/lib.ts';
import { waitingWords } from '../check/second-reader.ts';
import { config } from '../lib/config.mjs';
import { ENGINE } from '../lib/paths.ts';
import { readCheckPages, SERVICES } from '../check/check-pages.ts';
import { heldBy, readDesign, readSources, scriptsOf, servedNames, sourceFaults, sourceMark, standIns, type Served } from './faces.ts';
import { cutNamed, LATIN_CUTS, partsOfSign, sortIntoCuts, wholeCut } from './ranges.ts';
import { addInserted, addMarks, addText, nameOf, readStyles, textOf, withCapitals, type Langs, type Marks, type Need, type StyleFacts, type Text } from './text.ts';

export const langsOf = (scripts: readonly { id: string; lang: string }[]): Langs => new Map(scripts.filter((s) => s.id !== 'latn').map((s) => [s.lang.toLowerCase(), s.id]));

/** The pages of a build, one at a time: a museum has too many to hold them all. */
export function* builtPages(dist: string): Generator<{ file: string; html: string }> {
  for (const file of (readdirSync(dist, { recursive: true }) as string[]).filter((f) => f.endsWith('.html')).sort()) yield { file, html: readFileSync(join(dist, file), 'utf8') };
}
/** The style sheets of a build. Those of other makers (assets/vendor/) are not the museum's: it sets their typefaces in its own sheets. */
export function sheetsOf(dist: string): string[] {
  const dir = join(dist, 'assets');
  return (existsSync(dir) ? readdirSync(dir, { recursive: true }) as string[] : []).filter((f) => f.endsWith('.css') && !/^vendor[\\/]/.test(f)).sort().map((f) => readFileSync(join(dir, f), 'utf8'));
}
/** The styles say more than the text of a page holds: signs, and capitals. */
export function addStyled(to: Text, styles: Pick<StyleFacts, 'content' | 'capitals'>, langs: Langs): void {
  if (styles.content) addInserted(to, styles.content, langs);
  if (styles.capitals) withCapitals(to);
}
/** The characters of one page, with what the styles add to it. */
export function needOfPage(html: string, langs: Langs, styles: StyleFacts): Text {
  const got = textOf(html, langs, styles);
  addStyled(got, styles, langs);
  return got;
}

const stringsIn = (v: unknown): string[] => (typeof v === 'string' ? (v.startsWith('/') ? [] : [v]) : v && typeof v === 'object' ? Object.values(v).flatMap(stringsIn) : []);
/**
 * The text of the files from which the museum's scripts fill the parts of a page that carry `data-fills`: the labels and the passages that
 * the search answers with. site/check-pages.json says which services a page asks; without that file all are read. The two lists that say how the search
 * cuts its words (index.json) are shown to nobody, and the graph service has no file.
 */
export function* insertedText(root: string, dist: string, langs: Langs): Generator<{ file: string; text: Text }> {
  const dir = join(dist, 'search');
  if (!existsSync(dir)) return;
  const services = readCheckPages(root)?.scripted?.map((s) => s.service) ?? Object.keys(SERVICES);
  for (const f of (readdirSync(dir, { recursive: true }) as string[]).sort()) {
    const file = `search/${f.replaceAll('\\', '/')}`;
    if (!file.endsWith('.json') || file.endsWith('/index.json') || !services.some((s) => SERVICES[s]?.test(`/${file}`))) continue;
    const text: Text = { need: new Map(), marks: new Map(), runs: new Map(), faults: [], css: new Set() };
    for (const s of stringsIn(JSON.parse(readFileSync(join(dist, file), 'utf8')))) addInserted(text, s, langs);
    yield { file, text };
  }
}
const addTo = <K>(to: Map<K, Set<number>>, from: ReadonlyMap<K, ReadonlySet<number>>) => { for (const [s, set] of from) { const all = to.get(s) ?? new Set<number>(); for (const c of set) all.add(c); to.set(s, all); } };

const INSTALL = 'In the museum: `uv venv .venv && uv pip install --python .venv -r .engine/tools/fonts/requirements.txt` (or `python3 -m venv .venv && .venv/bin/pip install -r .engine/tools/fonts/requirements.txt`). '
  + 'The command uses .venv/bin/python by itself; MUSEUM_PYTHON names another one.';

export async function subsetFonts({ whole = false }: { whole?: boolean } = {}, say: (line: string) => void = console.log): Promise<number> {
  const fonts = join(ROOT, 'site', 'fonts');
  const design = readDesign(ROOT);
  const roles = design.faces;
  const faces = readSources(fonts);
  const declared = config().scripts;
  const wrong = sourceFaults(roles, faces, fonts, declared);
  const { names: served, faults: unnamed } = wrong.length ? { names: new Map<string, Served>(), faults: [] } : servedNames(design, faces!, fonts, declared);
  wrong.push(...unnamed);
  if (wrong.length) { for (const m of wrong) say(m); return 1; }

  // What the pages show must be held; the rest is wanted, and a face that lacks it is no fault.
  const shown: Need = new Map();
  const wanted: Need = new Map();
  const marks: Marks = new Map();
  if (!whole) {
    if (!existsSync(join(DIST, 'index.html'))) { say(`${relative(ROOT, DIST) || DIST} holds no built site. Run \`museum build\` first. Before the first build, \`museum fonts:subset --whole\` cuts the faces without pages.`); return 1; }
    const langs = langsOf(declared);
    const sheets = sheetsOf(DIST);
    const styles = readStyles(sheets);
    const add = (t: Text) => { addTo(shown, t.need); addTo(marks, t.marks); };
    const css = new Set<string>();
    for (const { html } of builtPages(DIST)) { const t = needOfPage(html, langs, styles); add(t); for (const x of t.css) css.add(x); }
    for (const { text } of insertedText(ROOT, DIST, langs)) { addStyled(text, { content: '', capitals: styles.capitals }, langs); add(text); }
    const own = readStyles(sheets, [...css]);
    const more: Text = { need: shown, marks, runs: new Map(), faults: [], css };
    if (own.content !== styles.content || own.capitals !== styles.capitals) addStyled(more, own, langs);
    addTo(wanted, shown);
    for (const t of Object.values(strings)) { addText(wanted, t, 'latn'); addMarks(marks, t); }
    addTo(wanted, new Map([['latn', new Set(wholeCut({ name: 'ascii', ranges: [[0x20, 0x7e]] }))]]));
    for (const { rec } of records()) for (const t of [rec.label, ...(rec.names ?? []).map((n) => n.t)]) { addMarks(marks, t ?? ''); for (const ch of t ?? '') {
      const script = scriptOfCode(ch.codePointAt(0)!)?.id;
      if (script) addTo(wanted, new Map([[script, new Set([ch.codePointAt(0)!])]]));
    } }
    // A page that waits for its second reader is in no build, and its letters must be there on the day on which it is read.
    for (const text of waitingWords().values()) { addText(wanted, text, 'latn'); addMarks(marks, text); }
    // The joiners shape the letters around them.
    for (const [script, set] of wanted) if (script !== 'latn') { for (let c = 0x200c; c <= 0x200f; c++) set.add(c); for (const c of [...set]) for (const part of partsOfSign(c)) set.add(part); }
  }

  const plan = faces!.map((face) => {
    const scripts = scriptsOf(face.family, roles!, faces!, declared);
    const names = face.subsets ?? [...(scripts.includes('latn') ? LATIN_CUTS.map((c) => c.name) : []), ...scripts.filter((s) => s !== 'latn')];
    const cuts = whole ? new Map(names.map((n) => [n, wholeCut(cutNamed(n)!)])) : sortIntoCuts(scripts.flatMap((s) => [...wanted.get(s) ?? []]), scripts, marks);
    const name = served.get(face.family)!;
    return { face, scripts, ...name, source: sourceMark(face, readFileSync(join(fonts, 'src', face.file)), scripts, name.served), cuts: [...cuts].map(([name, codes]) => ({ name, script: cutNamed(name)!.script ?? null, codes })) };
  });

  for (const [family, name] of served) if (name.served !== family) say(`${family}: its licence reserves ${name.reserved.map((r) => `"${r}"`).join(' and ')}, so the cut files are called "${name.served}". Name that in the styles; the design document and the colophon go on naming ${family}.`);

  const own = join(ROOT, '.venv', 'bin', 'python');
  const python = process.env.MUSEUM_PYTHON || (existsSync(own) ? own : 'python3');
  const run = spawnSync(python, [join(ENGINE, 'tools', 'fonts', 'subset-text.py')], { cwd: ROOT, env: { ...process.env, MUSEUM_ROOT: ROOT }, input: JSON.stringify({ faces: plan, fallbacks: standIns(faces!, design.type?.headingWeight).map((f) => ({ ...f, served: served.get(f.family)!.served })) }), encoding: 'utf8', maxBuffer: 1 << 26 });
  if (run.error) { say(`${python} does not run: ${run.error.message}. ${INSTALL}`); return 1; }
  if (run.stdout) say(run.stdout.trimEnd());
  if (run.stderr) say(run.stderr.trimEnd());
  if (run.status === 3) { say(INSTALL); return 1; }
  if (run.status !== 0) return 1;

  const rows = fontFiles();
  const held = heldBy(rows);
  const gone: string[] = [];
  // Match check:built fonts for scripts explicitly left to the reader's device.
  const device = new Set(declared.filter((s) => s.device === true).map((s) => s.id));
  for (const [script, set] of shown) {
    if (device.has(script)) continue;
    const families = [...new Set(rows.filter((r) => r.scripts?.includes(script)).map((r) => r.family))];
    const missing = [...set].filter((c) => !families.some((f) => held.get(f)!.has(c))).sort((a, b) => a - b);
    if (missing.length) gone.push(`${script}: ${missing.map(nameOf).join(', ')} ${families.length ? `in no face of the script (${families.join(', ')})` : 'and no face sets this script'}`);
  }
    const italic = heldBy(rows, true);
  for (const family of new Set(rows.map((r) => r.family))) {
    const lost = [...held.get(family)!].filter((c) => !italic.get(family)!.has(c) && [...shown.values()].some((set) => set.has(c))).sort((a, b) => a - b);
    if (lost.length) say(`${family}: the italic does not hold ${lost.slice(0, 12).map(nameOf).join(', ')}${lost.length > 12 ? ` and ${lost.length - 12} more` : ''}. The check \`fonts\` fails where a page shows one of them in italics.`);
  }
  if (gone.length) { say(`The files are written. The pages show characters that they do not hold, so the check \`fonts\` will fail:\n${gone.join('\n')}`); return 1; }
  say('Written: site/fonts/text/, site/fonts/fonts.json and site/styles/fonts.css. Build again, then run `museum check:built fonts`.');
  return 0;
}
