// Contrast of the colours of a museum (WCAG 2.2, 1.4.3 and 1.4.11), in both themes. A museum states its surfaces in
// site/design.json: each has one ground, the colours of the words that stand on it (4.5:1) and the colours of the borders of
// controls, the signs and the focus ring on it (3:1). A theme may have several: a light band and a dark one on one page.
// A colour in a style sheet that no surface of its theme names is a fault, so no page shows a colour that was not measured.
// Both themes are plain sets of colours, so that the theme switch works in a browser without light-dark(). The check
// reads the set of the light theme and the two sets of the dark theme (by the device, by the switch), refuses two sets of the dark theme that
// differ, and refuses light-dark() in every style sheet of the site.
// What a page really shows is measured by axe in the browser check (browser.ts), in both themes.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { loadMuseum } from '../../site/build.ts';
import { config } from '../lib/config.mjs';
import { ROOT, type Check, type Problem } from './lib.ts';

type Rgb = [number, number, number];

export function hex(s: string): Rgb {
  const m = /^#([0-9a-f]{6})$/i.exec(s.trim());
  if (!m) throw new Error(`not a six-digit colour: ${s}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** OKLCH to linear sRGB, clipped to the sRGB range. */
export function oklch(l: number, c: number, hDeg: number): Rgb {
  const h = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin: Rgb = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return lin.map((x) => Math.min(1, Math.max(0, x))) as Rgb;
}

const lum = (lin: Rgb) => 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
export function ratio(a: number, b: number): number {
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}
const lumHex = (s: string) => lum(hex(s).map(toLinear) as Rgb);

/** The lines keep their numbers. */
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''));
/** The colours of one rule: each `--name: #rrggbb`. A token with another kind of value is not a colour of the set. */
function colours(body: string | undefined): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of (body ?? '').matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*(?:;|$)/gi)) out.set(m[1], m[2].toLowerCase());
  return out;
}
/**
 * The three sets of colours of the token file: the light theme in the first rule `:root`; the dark theme for the visitor who has
 * chosen nothing, inside the media rule `prefers-color-scheme: dark`; the dark theme for the visitor who chose it with the
 * switch, under `[data-theme="dark"]`. A set that the file does not hold is undefined.
 */
function themeSets(css: string): { light?: Map<string, string>; device?: Map<string, string>; choice?: Map<string, string> } {
  const plain = withoutComments(css);
  const light = /(?:^|\})\s*:root\s*\{([^}]*)\}/.exec(plain)?.[1];
  const device = /@media[^{]*\(prefers-color-scheme:\s*dark\)[^{]*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/.exec(plain)?.[1];
  const choice = /:root\[data-theme="dark"\]\s*\{([^}]*)\}/.exec(plain)?.[1];
  return { light: light === undefined ? undefined : colours(light), device: device === undefined ? undefined : colours(device), choice: choice === undefined ? undefined : colours(choice) };
}

/** Reads the colour of each token in both themes: `{ bg: { light: '#f7f3ea', dark: '#0f1420' } }`. the dark theme is the set of the switch. */
export function readTokens(css: string): Record<string, { light: string; dark: string }> {
  const { light, choice } = themeSets(css);
  const out: Record<string, { light: string; dark: string }> = {};
  for (const [name, value] of light ?? []) { const dark = choice?.get(name); if (dark) out[name] = { light: value, dark }; }
  return out;
}

/**
 * What is wrong with the form of the two themes: a set that is missing, a colour that one theme has and the other
 * has not, two sets of the dark theme that differ, and a colour that needs light-dark(). With one of these faults a visitor
 * would get a page of two themes at once, or a theme switch that changes its label and nothing else.
 */
export function themeProblems(css: string, names: { light: string; dark: string } = { light: 'light', dark: 'dark' }): string[] {
  const p: string[] = [];
  const { light, device, choice } = themeSets(css);
  if (/light-dark\(/i.test(withoutComments(css))) p.push('a value is written with light-dark(): a browser without that function loses the value, in both themes');
  if (!light) p.push('no first rule `:root { … }` with the colours of ' + names.light);
  if (!device) p.push('no rule `:root:not([data-theme="light"])` inside `@media … (prefers-color-scheme: dark)` with the colours of ' + names.dark + ' for the visitor who has chosen nothing');
  if (!choice) p.push('no rule `:root[data-theme="dark"]` with the colours of ' + names.dark + ' for the visitor who chose it');
  if (!light || !device || !choice) return p;
  for (const name of light.keys()) if (!choice.has(name)) p.push(`--${name} has a colour in ${names.light} and none in ${names.dark}`);
  for (const name of choice.keys()) if (!light.has(name)) p.push(`--${name} has a colour in ${names.dark} and none in ${names.light}`);
  for (const name of new Set([...device.keys(), ...choice.keys()])) {
    if (device.get(name) !== choice.get(name)) p.push(`--${name} is ${device.get(name) ?? 'missing'} in ${names.dark} by the device and ${choice.get(name) ?? 'missing'} in ${names.dark} by the switch; the two sets must be the same`);
  }
  return p;
}

/** One ground with everything that stands on it. A ground on which no words stand (a line, a picture mat) has an empty `text`. */
export type Surface = { name: string; ground: string; text: string[]; ui: string[] };
export type Theme = 'light' | 'dark';
/** The part of site/design.json that this check reads. */
export type Design = { themes?: Partial<Record<Theme, { surfaces?: Surface[]; /** Colours of lines without a meaning. */ decor?: string[] }>> };
const THEMES: readonly Theme[] = ['light', 'dark'];
const COLOUR = /^#[0-9a-f]{6}$/i;

/** What is wrong with the surfaces: a theme without one, a value that is no colour, and every pair that does not reach its ratio. */
export function surfaceProblems(design: Design): string[] {
  const out: string[] = [];
  for (const theme of THEMES) {
    const list = design.themes?.[theme]?.surfaces;
    if (!Array.isArray(list) || !list.length) { out.push(`the theme "${theme}" has no surface: themes.${theme}.surfaces must hold at least one`); continue; }
    const names = new Set<string>();
    let words = 0;
    for (const [i, s] of list.entries()) {
      const at = `${theme}, the surface ${s?.name ? `"${s.name}"` : i + 1}`;
      if (!s || typeof s !== 'object' || typeof s.name !== 'string' || !s.name.trim() || !Array.isArray(s.text) || !Array.isArray(s.ui)) { out.push(`${at}: a surface is { "name", "ground", "text": […], "ui": […] }`); continue; }
      for (const k of Object.keys(s)) if (!['name', 'ground', 'text', 'ui'].includes(k)) out.push(`${at}: "${k}" is no key of a surface`);
      if (names.has(s.name)) out.push(`${at}: the name is used twice`);
      names.add(s.name);
      const wrong = [s.ground, ...s.text, ...s.ui].filter((c) => typeof c !== 'string' || !COLOUR.test(c));
      if (wrong.length) { out.push(`${at}: ${wrong.map((c) => JSON.stringify(c)).join(', ')} is not a six-digit colour`); continue; }
      words += s.text.length;
      const ground = lumHex(s.ground);
      for (const [job, colours, min] of [['text', s.text, 4.5], ['ui', s.ui, 3]] as const) for (const c of colours) {
        const got = ratio(lumHex(c), ground);
        if (got < min) out.push(`${at}: the ${job} colour ${c} on ${s.ground} is ${got.toFixed(2)}:1; it needs ${min}:1`);
      }
    }
    if (!words) out.push(`the theme "${theme}" names no colour of text on any surface`);
  }
  return out;
}

const NAMES = new Set(('aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan '
  + 'darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet '
  + 'deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush '
  + 'lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen '
  + 'magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab '
  + 'orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver '
  + 'skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen').split(' '));
/** The properties whose words can be the name of a colour. */
const PAINTS = /^(?:--.*|.*color|background.*|border.*|outline.*|(?:box|text)-shadow|fill|stroke|column-rule.*|text-decoration.*|text-emphasis.*|filter|backdrop-filter|-webkit-text-(?:fill|stroke).*)$/;
const two = (n: number) => Math.round(n).toString(16).padStart(2, '0');

/** The colours of one value, each as `#rrggbb`, or as it is written where it cannot be measured (a colour that is computed or partly transparent). A wholly transparent colour is none. */
export function coloursIn(prop: string, value: string): string[] {
  // The shape of a mask is no colour that anybody sees.
  if (/^(?:-webkit-)?mask/.test(prop)) return [];
  const out: string[] = [];
  let rest = value.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, ' ').replace(/url\([^)]*\)/gi, ' ');
  rest = rest.replace(/(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/gi, (whole) => {
    const m = /^rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/i.exec(whole);
    const alpha = m?.[4] === undefined ? 1 : parseFloat(m[4]) / (m[4].endsWith('%') ? 100 : 1);
    if (m && alpha === 0) return ' ';
    out.push(m && alpha === 1 && [m[1], m[2], m[3]].every((n) => Number(n) < 256) ? `#${two(Number(m[1]))}${two(Number(m[2]))}${two(Number(m[3]))}` : whole.replace(/\s+/g, ' '));
    return ' ';
  });
  for (const [whole] of rest.matchAll(/#[0-9a-f]{3,8}(?![\w-])/gi)) {
    const digits = whole.length <= 5 ? [...whole.slice(1)].map((c) => c + c).join('') : whole.slice(1);
    const alpha = digits.slice(6).toLowerCase();
    if (alpha === '00') continue;
    out.push(alpha === '' || alpha === 'ff' ? `#${digits.slice(0, 6).toLowerCase()}` : whole);
  }
  if (PAINTS.test(prop)) for (const [word] of rest.matchAll(/(?<![\w#-])[a-z]+(?![\w(-])/gi)) if (NAMES.has(word.toLowerCase())) out.push(word.toLowerCase());
  return out;
}

export type Declared = { prop: string; value: string; line: number; themes: Theme[]; key: string };
/** The themes in which a selector holds, and the selector without the words of the theme. */
function themesOfSelector(selector: string): { themes: Theme[]; key: string } {
  const bare = selector.replace(/:not\(\s*\[data-theme[^\]]*\]\s*\)/g, '');
  const said = /\[data-theme=["']?(light|dark)["']?\]/.exec(bare)?.[1] as Theme | undefined;
  return { themes: said ? [said] : [...THEMES], key: bare.replace(/\[data-theme[^\]]*\]/g, '').replace(/^\s*(?::root|html)(?![\w-])\s*/, '').replace(/\s+/g, ' ').trim() };
}
/** Every declaration of a style sheet with the themes in which it holds. What stands under `print` or `forced-colors` is left out: there the device chooses the colours. */
export function declarations(css: string): Declared[] {
  const plain = withoutComments(css).replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (m) => (/^.(?:light|dark).$/.test(m) ? m : m.replace(/[{};]/g, ' ')))
    .replace(/url\([^)"']*\)/gi, (m) => m.replace(/[{};]/g, ' '));
  const out: Declared[] = [];
  const stack: string[] = [];
  let from = 0;
  const lineAt = (i: number) => plain.slice(0, i).split('\n').length;
  const declare = (text: string, at: number) => {
    const m = /^\s*([\w-]+)\s*:\s*([\s\S]+)$/.exec(text);
    if (!m || stack.some((x) => /^@media/i.test(x) && /\bprint\b|forced-colors:\s*active/i.test(x))) return;
    let within: Theme[] = [...THEMES];
    for (const x of stack) { const scheme = /^@media/i.test(x) ? /prefers-color-scheme:\s*(light|dark)/i.exec(x)?.[1]?.toLowerCase() : undefined; if (scheme) within = within.filter((t) => t === scheme); }
    const line = lineAt(at + text.length - text.trimStart().length);
    const selectors = stack.filter((x) => !x.startsWith('@'));
    for (const one of (selectors.at(-1) ?? '').split(',')) {
      const { themes, key } = themesOfSelector([...selectors.slice(0, -1), one].join(' '));
      out.push({ prop: m[1]!.toLowerCase(), value: m[2]!.trim(), line, themes: within.filter((t) => themes.includes(t)), key });
    }
  };
  for (let i = 0; i < plain.length; i++) {
    const c = plain[i];
    if (c === '{') { stack.push(plain.slice(from, i).trim()); from = i + 1; }
    else if (c === ';') { declare(plain.slice(from, i), from); from = i + 1; }
    else if (c === '}') { declare(plain.slice(from, i), from); stack.pop(); from = i + 1; }
  }
  return out;
}

/** The colours of the style sheets that no surface of their theme names. A value that the other theme replaces, for the same selector and property, counts in its own theme only. */
export function undeclaredColours(sheets: readonly { file: string; css: string }[], design: Design): Problem[] {
  const known = new Map(THEMES.map((t) => [t, new Set((design.themes?.[t]?.surfaces ?? []).flatMap((s) => [s?.ground, ...(s?.text ?? []), ...(s?.ui ?? [])]).map((c) => String(c).toLowerCase()))]));
  // A hairline that says nothing carries no contrast (WCAG 1.4.11 asks for it only where a line has a meaning). `decor` of a theme names such colours; they may
  // draw a border or a rule and never a letter or a sign.
  const decor = new Map(THEMES.map((t) => [t, new Set((design.themes?.[t]?.decor ?? []).map((c) => String(c).toLowerCase()))]));
  const all = sheets.flatMap(({ file, css }) => declarations(css).map((d) => ({ ...d, file })));
  const replaced = new Set(all.filter((d) => d.themes.length === 1).map((d) => `${d.themes[0]}|${d.key}|${d.prop}`));
  const seen = new Set<string>();
  const out: Problem[] = [];
  const thin = new Set(all.filter((d) => d.prop.startsWith('--') && THEMES.some((t) => decor.get(t)!.has(d.value.toLowerCase()))).map((d) => d.prop));
  for (const d of all) {
    for (const token of thin) if (/^(?:color|fill|background.*|outline.*)$/.test(d.prop) && new RegExp(`var\\(\\s*${token}\\b`).test(d.value)) out.push({ file: d.file, line: d.line, message: `${token} is a decorative line without contrast ("decor" of site/design.json): ${d.prop} may not use it` });
    const colours = coloursIn(d.prop, d.value);
    if (!colours.length) continue;
    const themes = d.themes.length === 1 ? d.themes : d.themes.filter((t) => !replaced.has(`${t}|${d.key}|${d.prop}`));
    for (const colour of colours) for (const theme of themes) {
      const id = `${d.file}:${d.line}|${theme}|${colour}|${d.prop}`;
      if (known.get(theme)!.has(colour) || (decor.get(theme)!.has(colour) && /^(?:--|border|column-rule|stroke)/.test(d.prop)) || seen.has(id)) continue;
      seen.add(id);
      const why = COLOUR.test(colour) ? '' : NAMES.has(colour) ? ' (write it as a six-digit colour and name it there)' : ' (a computed or partly transparent colour cannot be measured: write the colour that the visitor sees)';
      out.push({ file: d.file, line: d.line, message: `${theme}: the colour ${colour} of ${d.prop} is in no surface of site/design.json${why}` });
    }
  }
  return out;
}

export const contrastCheck: Check = {
  name: 'contrast',
  about: 'every colour of the style sheets is on a surface of site/design.json, every surface meets WCAG 2.2 AA in both themes, and both themes are plain sets that need no light-dark()',
  run: async () => {
    const museum = await loadMuseum();
    const styles = join(museum.site ?? join(ROOT, 'site'), 'styles');
    const at = (f: string) => `${relative(ROOT, styles)}/${f}`;
    const sheets = readdirSync(styles).filter((x) => x.endsWith('.css') && !x.startsWith('.')).sort().map((f) => ({ f, css: readFileSync(join(styles, f), 'utf8') }));
    // The sheet with the tokens is the one that states colours in its first rule `:root`.
    const main = sheets.find((x) => x.f === 'tokens.css') ?? sheets.find((x) => themeSets(x.css).light?.size);
    if (!main) return [{ file: at(''), message: 'no style sheet has a rule `:root { --name: #rrggbb; … }` with the colours of the light theme' }];
    const { dark, light } = config().themes;
    const problems: Problem[] = themeProblems(main.css, { light, dark }).map((message) => ({ file: at(main.f), message }));
    // No other style sheet may bring the function back: its rule would be lost where the tokens are not.
    for (const { f, css } of sheets) {
      if (f !== main.f && /light-dark\(/i.test(withoutComments(css))) problems.push({ file: at(f), message: 'a value is written with light-dark(): a browser without that function loses the value, in both themes' });
    }
    const file = join(ROOT, 'site', 'design.json');
    if (!existsSync(file)) return [...problems, { file: 'site/design.json', message: 'the museum does not state its surfaces: { "themes": { "light": { "surfaces": [{ "name", "ground", "text", "ui" }] }, "dark": … } }' }];
    const design = JSON.parse(readFileSync(file, 'utf8')) as Design;
    problems.push(...surfaceProblems(design).map((message) => ({ file: 'site/design.json', message })));
    return [...problems, ...undeclaredColours(sheets.map(({ f, css }) => ({ file: at(f), css })), design)];
  },
};
