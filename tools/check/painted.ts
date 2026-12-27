// check:painted. The colours that site/design.json states are the colours that the built pages paint.
//
// `fingerprint` compares the museums by the ground, the second ground and the link of their designs, and `contrast` measures the surfaces.
// Neither says that a page uses them. This check reads the built style sheets, in both themes:
// - every colour of `tokens` is a custom property of the root with the same name (capitals, "-" and "_" do not count: `onAccent` is
//   --on-accent) and the same value, wherever it is stated;
// - the page (`html` or `body`) has the ground as its background, a link (`a`) has the colour of the link, and at least one rule paints the
//   second ground. A design whose page lies on its second ground says so (`"page": "ground2"`, a tablet on a table): then `html` or `body`
//   has the second ground, and at least one rule paints the ground.
// A value is followed through `var()`. Limits: the check does not lay out a page. A rule for one part of a page may paint that part in another
// colour of the design; `contrast` holds every colour of the sheets to a surface.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { country } from '../lib/config.mjs';
import { coloursIn, declarations, type Declared, type Theme } from './contrast.ts';
import type { DesignFile } from './fingerprint.ts';
import { DIST, ROOT, type Check } from './lib.ts';

const plain = (name: string) => name.toLowerCase().replace(/^--/, '').replace(/[-_]/g, '');
const ROOTS = new Set(['', 'body', 'html', ':root']);
const LINK = /^(?:body |html )?(?:a|a:link|:link|a:any-link|:any-link|a\[href\]|:where\(a\)|:is\(a\))$/;

/** What the sheets paint otherwise than the design says. `css` is all the sheets that a page loads, in their order. */
export function paintedFaults(css: string, design: Pick<DesignFile, 'themes' | 'page'>): string[] {
  const all = declarations(css);
  const out: string[] = [];
  for (const theme of ['light', 'dark'] as const) {
    const { tokens, ground, link } = design.themes[theme];
    const [page, other] = design.page === 'ground2' ? [tokens.ground2!, { what: 'the ground', colour: ground }] : [ground, { what: 'the second ground', colour: tokens.ground2! }];
    /** The declarations that hold in this theme. Those that name the theme replace the others: one for the device and one for the switch, and both count. */
    const holding = (list: readonly Declared[]) => { const mine = list.filter((d) => d.themes.includes(theme)); const own = mine.filter((d) => d.themes.length === 1); return own.length ? own : mine; };
    const vars = new Map<string, string[]>();
    for (const [prop, list] of Map.groupBy(all.filter((d) => d.prop.startsWith('--') && ROOTS.has(d.key)), (d) => d.prop)) { const values = [...new Set(holding(list).map((d) => d.value))]; if (values.length) vars.set(prop, values); }
    /** Every value of a declaration with its custom properties filled in. */
    const filled = (value: string, depth = 0): string[] => {
      const m = /var\(\s*(--[\w-]+)\s*(?:,((?:[^()]|\([^()]*\))*))?\)/.exec(value);
      if (!m || depth > 8) return [value];
      return (vars.get(m[1]!.toLowerCase()) ?? [m[2] ?? '']).flatMap((v) => filled(value.slice(0, m.index) + v.trim() + value.slice(m.index + m[0].length), depth + 1));
    };
    const coloursOf = (d: Declared) => filled(d.value).map((v) => coloursIn(d.prop, v).join(' ') || v.trim());
    const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

    for (const [name, colour] of Object.entries(tokens)) {
      const props = [...vars.keys()].filter((p) => plain(p) === plain(name));
      if (!props.length) { out.push(`${theme}: the design names the colour "${name}" (${colour}), and the built styles have no custom property of that name on the root`); continue; }
      for (const p of props) for (const v of new Set(vars.get(p)!.flatMap((x) => filled(x)))) if (!same(v.trim(), colour)) out.push(`${theme}: "${name}" is ${colour} in the design, and ${p} is ${v.trim()} in the built styles`);
    }
    const painted = (what: string, list: Declared[], want: string) => {
      if (!list.some((d) => d.themes.includes(theme))) { out.push(`${theme}: no rule of the built styles paints ${what}; it must be ${want}`); return; }
      for (const [key, rules] of Map.groupBy(list, (d) => d.key)) for (const c of new Set(holding(rules).flatMap(coloursOf))) if (!same(c, want)) out.push(`${theme}: ${what} is painted ${c} by the rule "${key || ':root'}", and the design says ${want}`);
    };
    const back = (d: Declared) => d.prop === 'background' || d.prop === 'background-color';
    painted('the page', all.filter((d) => back(d) && ROOTS.has(d.key)), page);
    painted('a link', all.filter((d) => d.prop === 'color' && LINK.test(d.key)), link);
    if (!all.filter((d) => back(d) && d.themes.includes(theme)).some((d) => coloursOf(d).some((c) => c.split(' ').some((x) => same(x, other.colour))))) out.push(`${theme}: no rule of the built styles paints ${other.what} ${other.colour}`);
  }
  return out;
}

export const paintedCheck: Check = {
  name: 'painted',
  about: 'the grounds, the link and every colour of the design are the custom properties and the paint of the built styles, in both themes',
  run() {
    paintedCheck.note = undefined;
    if (country().slug === 'testland') { paintedCheck.note = 'skipped: the test museum has no design of its own'; return []; }
    const [file, dir] = [join(ROOT, 'site', 'design.json'), join(DIST, 'assets')];
    if (!existsSync(join(dir, 'site.css'))) return [{ file: 'dist/assets/site.css', message: 'the site is not built; run `npm run build` first' }];
    if (!existsSync(file)) return [{ file: 'site/design.json', message: 'the museum does not state its design' }];
    const design = JSON.parse(readFileSync(file, 'utf8')) as DesignFile;
    if (!(['light', 'dark'] satisfies Theme[]).every((t) => design.themes?.[t]?.tokens?.ground2)) return [{ file: 'site/design.json', message: 'the design states no colours by name ("themes.light.tokens", "themes.dark.tokens")' }];
    const sheets = ['site.css', ...readdirSync(dir).filter((f) => f.endsWith('.css') && f !== 'site.css').sort()];
    return paintedFaults(sheets.map((f) => readFileSync(join(dir, f), 'utf8')).join('\n'), design).map((message) => ({ file: 'dist/assets/', message }));
  },
};
