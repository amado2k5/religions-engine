// The stylesheet, the scripts, the fonts and the static files. Their names are stable: a name with a fingerprint would
// rewrite every page that holds it at each change (Morocco D14). The engine holds no file name and no typeface of its
// own: the museum's module (site/museum.ts) names them.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Museum } from '../kit/museum.ts';
import { ENGINE, ROOT } from '../../tools/lib/paths.ts';
import { hasApi } from './api-address.ts';
import { esc } from './html.ts';
import type { Out } from './out.ts';

/** One file of a typeface: a row of site/fonts/fonts.json (tools/fonts/subset-text.py). `file` is its place below site/fonts/, `range` the code points that it holds, `scripts` the scripts that its family sets (`latn` for Latin), `source` the mark of what it was cut from. */
export type FontFile = { family: string; weight: string; style: string; subset: string; file: string; script?: string; range?: string; scripts?: string[]; source?: string;
  /** The face that the file was cut from, when its licence reserves the name and the file is served under another; its licence below /assets/fonts/, and its copyright lines. */
  cutFrom?: string; licence?: string; copyright?: string };

/** The typeface files of the museum; none when it uses the typefaces of the device. */
export function fontFiles(root: string = ROOT): FontFile[] {
  const file = join(root, 'site', 'fonts', 'fonts.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as FontFile[] : [];
}

/**
 * The files that every page asks for in its head, one for each family that the museum names in `firstFonts`: they
 * arrive with the stylesheet, so the words stand in their final form from the first paint and do not jump.
 */
export function firstFontFiles(families: readonly string[], fonts: readonly FontFile[] = fontFiles()): string[] {
  return families.map((family) => {
    const font = fonts.find((f) => f.family === family && f.style === 'normal' && f.subset === 'latin' && f.weight.startsWith('400'));
    const now = fonts.find((f) => f.cutFrom === family)?.family;
    if (!font && now) throw new Error(`the licence of ${family} reserves its name, so its files are served as "${now}": name that in firstFonts of site/museum.ts and in the styles`);
    if (!font) throw new Error(`site/fonts/fonts.json has no Latin file of ${family} (weight 400, style normal), which site/museum.ts names in firstFonts${fonts.length ? '' : '. The museum has no cut typeface yet: `museum fonts:subset --whole` cuts them without a build; after the first build `museum fonts:subset` cuts them to what the pages show'}`);
    return `/assets/fonts/${font.file}`;
  });
}
/** The served name of a licence file: always a text file, so that a browser shows it (`text/inter/LICENSE` is served as `text/inter/LICENSE.txt`). */
const licenceServed = (file: string): string => (file.endsWith('.txt') ? file : `${file}.txt`);
/** The faces that the museum serves, for its colophon: the name in the styles, the face it was cut from, the copyright lines and the address of the licence. The check `fonts` asks that a page names each `cutFrom`. */
export function typefaceCredits(fonts: readonly FontFile[] = fontFiles()): { family: string; cutFrom: string; copyright: string; licence?: string }[] {
  return [...new Map(fonts.map((f) => [f.family, { family: f.family, cutFrom: f.cutFrom ?? f.family, copyright: f.copyright ?? '', ...(f.licence ? { licence: `/assets/fonts/${licenceServed(f.licence)}` } : {}) }])).values()];
}
/** The preload lines of those files. `crossorigin` is needed even for our own files. */
export const preloads = (files: readonly string[]): string =>
  files.map((f) => `<link rel="preload" href="${esc(f)}" as="font" type="font/woff2" crossorigin>`).join('\n');

/** Removes comments and needless space from CSS. Strings are kept as they are. It renames and reorders nothing. */
export function squeezeCss(css: string): string {
  const strings: string[] = [];
  const held = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, (m) => { strings.push(m); return `\u0000${strings.length - 1}\u0000`; });
  const small = held.replace(/\s+/g, ' ').replace(/\s*([{};,>])\s*/g, '$1').replace(/;\}/g, '}').replace(/\}/g, '}\n').trim();
  return small.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => strings[Number(i)]) + '\n';
}

function walk(dir: string, base = ''): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const f of readdirSync(dir).sort()) {
    if (f.startsWith('.')) continue;
    const full = join(dir, f);
    if (statSync(full).isDirectory()) out.push(...walk(full, `${base}${f}/`));
    else out.push(`${base}${f}`);
  }
  return out;
}

/** A file of a package of the engine (its place below node_modules), as the museum serves it. The source maps are not served, so the line of a script that names one is taken out. */
export function vendorFile(from: string): Buffer {
  const body = readFileSync(join(ENGINE, 'node_modules', from));
  return from.endsWith('.js') ? Buffer.from(body.toString('utf8').replace(/\n\/\/# sourceMappingURL=\S+\s*$/, '\n')) : body;
}

/** The lists and the distances of /about/api/, whose content the engine writes. Many museums take the marks from their lists; there the points of a list would run together on a phone. */
export const API_PAGE_CSS = '.api-part{margin-block:.75rem 2rem}.api-part>*+*{margin-block-start:.75rem}.api-part ul{list-style:disc;padding-inline-start:1.25rem}.api-part li{padding-block:0;margin-block:0 .5rem}';

/** Writes the stylesheet, the scripts, the typefaces and the static files of the museum. */
export function buildAssets(museum: Pick<Museum, 'styles' | 'engineScripts' | 'sharedScripts' | 'vendor' | 'site'>, out: Out): void {
  const site = museum.site ?? join(ROOT, 'site');
  const dir = join(site, 'styles');
  const have = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.css') && !f.startsWith('.')) : [];
  const { sheet, own = [] } = museum.styles;
  const unknown = have.filter((f) => !sheet.includes(f) && !own.includes(f));
  if (unknown.length) throw new Error(`Style files that site/museum.ts does not name in styles.sheet or styles.own: ${unknown.join(', ')}`);
  const missing = [...sheet, ...own].filter((f) => !have.includes(f));
  if (missing.length) throw new Error(`site/museum.ts names style files that are not in site/styles/: ${missing.join(', ')}`);
  // A tool that writes a style file names its fonts from the source folder (../fonts/); the site serves them
  // under /assets/fonts/.
  const served = (css: string) => css.replaceAll('url(../fonts/', 'url(/assets/fonts/');
  const read = (f: string) => readFileSync(join(dir, f), 'utf8');
  for (const f of own) out.write(`assets/${f}`, squeezeCss(served(read(f))));
  out.write('assets/site.css', (hasApi() ? API_PAGE_CSS : '') + squeezeCss(served(sheet.map((f) => read(f) + '\n').join(''))));
  // The client scripts of the engine that the museum serves, then its own. Two files of one name stop the build.
  for (const f of museum.engineScripts) out.write(`assets/${f}`, readFileSync(join(ENGINE, 'site', 'scripts', f)));
  if (museum.sharedScripts) for (const f of readdirSync(museum.sharedScripts)) if (f.endsWith('.js') && !f.startsWith('.')) out.write(`assets/${f}`, readFileSync(join(museum.sharedScripts, f)));
  for (const f of walk(join(site, 'scripts'))) if (f.endsWith('.js')) out.write(`assets/${f}`, readFileSync(join(site, 'scripts', f)));
  // Files of other makers, as their packages give them.
  for (const [to, from] of museum.vendor ?? []) {
    let body = readFileSync(join(ENGINE, 'node_modules', from));
    // The source maps are not served, so the lines that name them are taken out.
    if (to.endsWith('.js')) body = Buffer.from(body.toString('utf8').replace(/\n\/\/# sourceMappingURL=\S+\s*$/, '\n'));
    out.write(to, body);
  }
  // The full typefaces in src/ are what the files are cut from: no page asks for them.
  for (const f of walk(join(site, 'fonts'))) if (f.endsWith('.woff2') && !f.startsWith('src/')) out.write(`assets/fonts/${f}`, readFileSync(join(site, 'fonts', f)));
  // Each licence travels with the files that stand under it: `typefaceCredits` links it, and the licences of the typefaces ask for it.
  for (const f of new Set(fontFiles(join(site, '..')).flatMap((x) => x.licence ?? []))) {
    const from = join(site, 'fonts', f);
    if (!existsSync(from)) throw new Error(`site/fonts/fonts.json names the licence ${f}, which is not in site/fonts/: run \`museum fonts:subset\``);
    out.write(`assets/fonts/${licenceServed(f)}`, readFileSync(from));
  }
  for (const f of walk(join(site, 'static'))) out.write(f, readFileSync(join(site, 'static', f)));
}
