// The typefaces: the reader of character maps, the text that a page asks of its faces, the check `fonts`, the weight of the files, and the
// command that cuts them. The fonts are made here (tests/lib/tiny-font.ts).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { findFontFaults, fontBudget, type FontInput } from '../tools/check/fonts.ts';
import { readCmap, readNames } from '../tools/fonts/cmap.ts';
import { copyrightOf, holdsReserved, reservedNames } from '../tools/fonts/licence.ts';
import { buildAssets, firstFontFiles, typefaceCredits } from '../site/lib/assets.ts';
import { readSources, scriptsOf, servedNames, sourceMark, standIns, type SourceFace } from '../tools/fonts/faces.ts';
import { CUTS, sortIntoCuts } from '../tools/fonts/ranges.ts';
import { rightmost } from '../tools/fonts/selectors.ts';
import { readStyles, scriptOfLang, textOf } from '../tools/fonts/text.ts';
import { tinyTtf, tinyWoff2 } from './lib/tiny-font.ts';

const ENGINE = join(import.meta.dirname, '..');
const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const range = (text: string) => [...new Set([...text].map((c) => c.codePointAt(0)!))].sort((a, b) => a - b).map((c) => `U+${c.toString(16).toUpperCase()}`).join(', ');
const ROLES = { reading: 'Tiny Serif', interface: 'Tiny Sans', arabic: ['Tiny Arabic'] };
const SCRIPTS = [{ id: 'arab', lang: 'ar' }];
const CSS = 'body{font:400 1rem/1.5 "Tiny Serif",serif}nav{font-family:var(--ui)}:root{--ui:Tiny Sans,"Tiny Serif",sans-serif}:lang(ar){font-family:"Tiny Arabic","Tiny Serif",serif}';
const page = (body: string) => `<!doctype html><html lang="en" dir="ltr"><head><title>𒀀</title></head><body>${body}</body></html>`;

type Case = { body?: string; css?: string; held?: Record<string, string>; scripts?: FontInput['config']['scripts']; budgets?: unknown; slug?: string; licence?: string; design?: object; change?: (root: string) => void };
/** A museum with three tiny faces and one page, and what the check says of it. */
function look(t: TestContext, { body = '<p>Tale</p>', css = CSS, held = {}, scripts = SCRIPTS, budgets = { fonts: 100_000 }, slug = 'christianity', licence = 'A licence of a test.\n', design = {}, change }: Case) {
  const root = mkdtempSync(join(tmpdir(), 'fonts-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (f: string, data: string | Buffer) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), data); };
  const text: Record<string, string> = { 'Tiny Serif': `${ASCII}ṣʿ`, 'Tiny Sans': ASCII, 'Tiny Arabic': ' ابت', ...held };
  const faces: SourceFace[] = Object.keys(text).map((family) => ({ family, file: `${family}.ttf`, weight: '400', licence: 'OFL.txt', ...(family === 'Tiny Hebrew' ? { subsets: ['hebr'] } : {}) }));
  const rows = faces.map((face) => {
    const src = Buffer.from(face.family);
    const file = `text/${face.family.replace(' ', '-')}.woff2`;
    put(`site/fonts/src/${face.file}`, src);
    put(`dist/assets/fonts/${file}`, tinyWoff2(text[face.family]!));
    const of = scriptsOf(face.family, ROLES, faces, scripts);
    return { family: face.family, weight: '400', style: 'normal', subset: 'latin', file, range: range(text[face.family]!), scripts: of, source: sourceMark(face, src, of) };
  });
  put('site/design.json', JSON.stringify({ name: 'The Test', faces: ROLES, ...design }));
  put('site/fonts/src/OFL.txt', licence);
  put('site/fonts/sources.json', JSON.stringify({ faces }));
  put('site/fonts/fonts.json', JSON.stringify(rows));
  put('dist/index.html', page(body));
  put('dist/assets/site.css', `${rows.map((r) => `@font-face{font-family:"${r.family}";src:url("/assets/fonts/${r.file}") format("woff2");unicode-range:${r.range}}`).join('\n')}\n${css}`);
  change?.(root);
  const got = findFontFaults({ root, dist: join(root, 'dist'), config: { country: { slug, name: '', wikidata: '' }, scripts, budgets } });
  return { fonts: got.fonts.map((p) => `${p.file}: ${p.message}`), weight: got.weight.map((p) => `${p.file}: ${p.message}`), note: got.note };
}

test('cmap: the characters of a TrueType and a WOFF2 file, in both forms of the table', () => {
  const codes = (b: Buffer) => [...readCmap(b)].map((c) => String.fromCodePoint(c)).join('');
  assert.equal(codes(tinyTtf('ab𒀀')), 'ab𒀀');
  assert.equal(codes(tinyWoff2('aبz𒀀')), 'azب𒀀');
  assert.equal(codes(tinyWoff2('aبz', 4)), 'azب');
  assert.throws(() => readCmap(Buffer.from('no font at all')), /no TrueType, OpenType or WOFF2 font/);
});

test('cuts: every character goes into one cut, the face’s own scripts first', () => {
  const cuts = sortIntoCuts([...'aṣ→⟨ب\u200cꜣ'].map((c) => c.codePointAt(0)!), ['arab']);
  assert.deepEqual([...cuts].map(([name, codes]) => [name, String.fromCodePoint(...codes)]), [['latin', 'a→'], ['latin-ext', 'ṣ'], ['latin-more', 'ꜣ'], ['signs', '⟨'], ['arab', 'ب\u200c']]);
  const latin = CUTS.filter((c) => !c.script).flatMap((c) => c.ranges.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)));
  assert.equal(new Set(latin).size, latin.length, 'no character is in two cuts of the Latin script');
});

test('text: the words of the body and four attributes count, each character under the script that sets it', () => {
  const of = (body: string) => { const { need, faults } = textOf(page(body), new Map([['ar', 'arab']])); return { faults, ...Object.fromEntries([...need].map(([s, c]) => [s, [...c].sort((a, b) => a - b).map((x) => String.fromCodePoint(x)).join('')])) }; };
  assert.deepEqual(of('<p title="b">a&amp;&#x1E63;</p><img alt="c"><i aria-label="d"></i><script>x</script><!-- y --><a href="/z">e</a>'), { faults: [], latn: '&abcdeṣ' });
  // A space and a digit go with the letters around them, or with the language of the element.
  assert.deepEqual(of('<bdi lang="ar">ب 1</bdi><bdi lang="ar">٣2،</bdi>'), { faults: [], arab: ' 12،ب٣' });
  assert.deepEqual(of('<bdi lang="ar">ب</bdi> 7'), { faults: [], arab: 'ب', latn: ' 7' });
  // Joiners and marks of direction are not drawn.
  assert.deepEqual(of('a\u200c\u2067\n'), { faults: [], latn: 'a' });
  assert.match(of('a&foo;').faults.join(), /the entity &foo; is not read/);
  assert.equal(scriptOfLang('ota-Arab', new Map()), 'arab');
  assert.equal(scriptOfLang('ar-Latn', new Map([['ar', 'arab']])), 'latn');
});

test('styles: font stacks are read from both properties and through custom properties', () => {
  const s = readStyles(['.a{font:italic 700 clamp(1rem, 2vw, 2rem) / 1.2 Charis SIL, "A, B", serif}.b{font-family:var(--x, Zed), serif}.c{font:inherit}', '@media print{:root{--y:Why,serif}.d{font-family:var(--y)}}.e::before{content:"\\2192";text-transform:uppercase}']);
  assert.deepEqual(s.stacks.map((x) => x.families), [['Charis SIL', 'A, B', 'serif'], ['Zed', 'serif'], ['Why', 'serif']]);
  assert.equal(s.content, '→');
  assert.equal(s.capitals, true);
});

test('fonts: a page whose characters are all covered passes', (t) => {
  const got = look(t, { body: '<nav>Home</nav><p>Qaṣr ʿAmra <bdi lang="ar" dir="rtl">باب</bdi></p>' });
  assert.deepEqual(got.fonts, []);
  assert.deepEqual(got.weight, []);
  assert.match(got.note!, /3 files/);
});

test('fonts: a letter outside the face fails with the page, the letter, its number and the face', (t) => {
  assert.match(look(t, { body: '<p>Ḥama</p>' }).fonts.join('\n'), /^dist\/index\.html: "Ḥ" \(U\+1E24\) would fall to a typeface of the device: Tiny Serif and Tiny Sans set the Latin script here/);
  assert.match(look(t, { body: '<img alt="ۋ">' }).fonts.join('\n'), /"ۋ" \(U\+06CB\).*Tiny Arabic sets the Arabic script here/);
  // An Arabic letter that only the Latin face holds is not covered: that face does not set the script.
  assert.match(look(t, { body: '<bdi lang="ar">پ</bdi>', held: { 'Tiny Serif': `${ASCII}پ` } }).fonts.join('\n'), /U\+067E/);
  // Capitals that a style makes, and a sign that a style prints.
  assert.match(look(t, { body: '<p>ṣ</p>', css: `${CSS}h1{text-transform:uppercase}` }).fonts.join('\n'), /U\+1E62/);
  assert.match(look(t, { css: `${CSS}li::before{content:"\\2713"}` }).fonts.join('\n'), /U\+2713/);
});

test('fonts: a rule whose faces do not hold what the script needs is found, although another face has it', (t) => {
  const got = look(t, { body: '<p>ʿAmra</p>', css: CSS.replace('Tiny Sans,"Tiny Serif",sans-serif', 'Tiny Sans,sans-serif') }).fonts;
  assert.equal(got.length, 1);
  assert.match(got[0]!, /the rule "nav" \(Tiny Sans, sans-serif\) names no face that holds "ʿ" \(U\+02BF\) of the Latin script, first shown on dist\/index\.html: name Tiny Serif after Tiny Sans/);
  assert.match(look(t, { css: `${CSS}code{font-family:monospace}` }).fonts.join(), /"code" sets its text in monospace, and none of these is a face of the museum/);
  assert.match(look(t, { css: CSS.replace(/:lang.*/, '') }).fonts.join(), /no rule of the styles names Tiny Arabic/);
});

test('fonts: the first family of every rule is a face of the museum', (t) => {
  for (const [css, said] of [
    [CSS.replace('"Tiny Serif",serif}nav', 'Georgia,"Tiny Serif",serif}nav'), /the rule "body" names Georgia before Tiny Serif: the first family sets the text/],
    [CSS.replace('--ui:Tiny Sans', '--ui:system-ui,Tiny Sans'), /the rule "nav" names system-ui before Tiny Sans/],
    [CSS.replace('"Tiny Arabic","Tiny Serif"', '"Geeza Pro","Tiny Arabic"'), /the rule ":lang\(ar\)" names Geeza Pro before Tiny Arabic/],
    [CSS.replace('body{font:400 1rem/1.5 "Tiny Serif",serif}', 'body{font:400 1rem/1.5 "Tiny Arabic","Tiny Serif"}'), /the rule "body" .* sets the page, and its first family does not set the Latin script/],
  ] as const) assert.match(look(t, { css }).fonts.join('\n'), said);
  // Behind the faces of the museum they may stand.
  assert.deepEqual(look(t, { css: CSS.replace('"Tiny Serif",serif}nav', '"Tiny Serif","Tiny Serif Fallback",Georgia,serif}nav') }).fonts, []);
});

test('fonts: text is judged by the stack that reaches it, not by a rule that sets something else', (t) => {
  // Arabic without its language stands in the Latin face of the page.
  assert.match(look(t, { body: '<p>باب</p>' }).fonts.join('\n'), /the text in "en" is set by the rule "body" \(Tiny Serif, serif\), which names no face that holds "ا" \(U\+0627\), "ب" \(U\+0628\), first shown on dist\/index\.html: name Tiny Arabic there/);
  // The language is there, and only an unrelated rule names the Arabic face.
  const unrelated = look(t, { body: '<bdi lang="ar" dir="rtl">باب</bdi>', css: CSS.replace(':lang(ar)', '.poem') }).fonts.join('\n');
  assert.match(unrelated, /no rule of the styles gives the Arabic script a typeface by its language: `:lang\(ar\) /);
  assert.match(unrelated, /the text in "ar" is set by the rule "body"/);
  // The selectors that do reach it.
  for (const by of ['[lang="ar"]', 'bdi[lang|=ar]', ':is(:lang(ar),:lang(fa))', 'bdi', '[dir=rtl]', 'html [lang^="ar"]']) assert.deepEqual(look(t, { body: '<p>a <bdi lang="ar" dir="rtl">ب <b>ا</b></bdi></p>', css: CSS.replace(':lang(ar)', by) }).fonts, [], by);
  for (const by of ['.x [lang=ar]', ':lang(ar)::before', '@media print{:lang(ar)', 'p:lang(ar)']) assert.match(look(t, { body: '<bdi lang="ar" dir="rtl">ب</bdi>', css: CSS.replace(/:lang\(ar\)(.*)$/, (_m, rest) => `${by}${rest}${by.startsWith('@') ? '}' : ''}`) }).fonts.join('\n'), /the Arabic script a typeface by its language/, by);
  // A narrower rule for the language is read too, and so is a rule for the language that names the wrong face first.
  assert.match(look(t, { body: '<bdi lang="ar">ب</bdi>', css: `${CSS}.card [lang=ar]{font-family:"Tiny Serif"}` }).fonts.join('\n'), /is set by the rule "\.card \[lang=ar\]"/);
  assert.match(look(t, { css: CSS.replace('"Tiny Arabic","Tiny Serif"', '"Tiny Serif","Tiny Arabic"') }).fonts.join('\n'), /sets the Arabic script, and Tiny Serif is no face for it: name Tiny Arabic first/);
  // A language inside a language: the nearest one that a rule names.
  assert.match(look(t, { body: '<bdi lang="ar">ب <i lang="en">ṣ</i></bdi>', css: CSS.replace('"Tiny Arabic","Tiny Serif"', '"Tiny Arabic"') }).fonts.join('\n'), /the italics in "en" is set by the rule ":lang\(ar\)" .*U\+1E63/);
  // The page itself needs a stack, and a rule for a part of it must hold the Latin letters.
  assert.match(look(t, { css: CSS.replace('body{', 'main{') }).fonts.join('\n'), /no rule of the styles gives the page a typeface/);
  assert.match(look(t, { css: `${CSS}h1{font-family:"Tiny Arabic",serif}` }).fonts.join('\n'), /the rule "h1" \(Tiny Arabic, serif\) names no face that holds .* of the Latin script/);
  assert.match(look(t, { css: `${CSS}*{font-family:"Tiny Serif"}` }).fonts.join('\n'), /the rule "\*" gives every element a typeface/);
});

test('fonts: text that stands outside the words of the body is read', (t) => {
  const lost = (o: Case) => look(t, o).fonts.join('\n');
  for (const body of ['<input type="submit" value="Ḥ">', '<button value="Ḥ">a</button>', '<select><option label="Ḥ">a</option></select>', '<optgroup label="Ḥ"></optgroup>', '<img alt=Ḥ src=x>', '<img alt=\'Ḥ\'>']) assert.match(lost({ body }), /"Ḥ" \(U\+1E24\) would fall/, body);
  assert.deepEqual(look(t, { body: '<input type="hidden" value="Ḥ"><p data-x="Ḥ">a</p>' }).fonts, []);
  assert.match(lost({ body: '<p data-x="Ḥ">a</p>', css: `${CSS}p::after{content:" " attr(data-x)}` }), /U\+1E24\) would fall/);
  assert.match(lost({ css: `${CSS}q{quotes:"⟪" "⟫"}` }), /U\+27EA/);
  assert.match(lost({ body: '<style>p::before{content:"Ḥ"}</style>' }), /U\+1E24\) would fall/);
  // Typefaces in the page itself, and those of the system.
  assert.match(lost({ body: '<p style="font-family:Arial">a</p>' }), /the rule "p\[style\]" sets its text in Arial, and none of these is a face of the museum/);
  assert.match(lost({ body: '<bdi lang="ar" style="font-family:Tiny Serif">ب</bdi>' }), /is set by the rule "bdi\[lang\|=ar\]" \(Tiny Serif\)/);
  assert.match(lost({ body: '<style>h2{font:700 1rem Verdana}</style>' }), /"h2" sets its text in Verdana/);
  for (const word of ['caption', 'menu', 'status-bar', '-apple-system-body']) assert.match(lost({ css: `${CSS}label{font:${word}}` }), new RegExp(`"label" sets its text in ${word}`));
  assert.deepEqual(look(t, { css: `${CSS}label{font:inherit}` }).fonts, []);
  // Every style sheet of the museum, whatever its name.
  for (const name of ['page2.css', 'Print.css', 'more/x.css']) assert.match(lost({ change: (root) => { mkdirSync(join(root, 'dist/assets/more'), { recursive: true }); writeFileSync(join(root, 'dist/assets', name), 'code{font-family:monospace}'); } }), /"code" sets its text in monospace/, name);
});

test('fonts: the text that a script puts into a page is read from its files', (t) => {
  const put = (file: string, value: unknown) => (root: string) => { const at = join(root, 'dist', file); mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, JSON.stringify(value)); };
  const row = { v: 1, r: [['/place/x/', 'Ḥama', 'Town · ب', 1]] };
  assert.match(look(t, { change: put('search/sk/hm.json', row) }).fonts.join('\n'), /^dist\/search\/sk\/hm\.json: "Ḥ" \(U\+1E24\) would fall/);
  assert.match(look(t, { change: put('search/text/p/0.json', { p: [['/x/', 'a', 'b', '', 'ۋ']] }) }).fonts.join('\n'), /^dist\/search\/text\/p\/0\.json: "ۋ"/);
  // The rules of the search are shown to nobody, and an address is no text.
  assert.deepEqual(look(t, { change: put('search/index.json', { rules: ['Ḥ'] }) }).fonts, []);
  assert.deepEqual(look(t, { change: put('search/sk/a.json', ['/Ḥ/']) }).fonts, []);
  // A page that asks only for names does not show the passages.
  assert.deepEqual(look(t, { change: (root) => { put('search/text/p/0.json', ['ۋ'])(root); writeFileSync(join(root, 'site/check-pages.json'), JSON.stringify({ families: {}, scripted: [{ fills: 'x', service: 'graph' }] })); } }).fonts, []);
});

/** Gives a tiny face more files: [family, style, subset, characters]. */
const files = (root: string, more: [string, string, string, string][], drop?: string) => {
  const at = join(root, 'site/fonts/fonts.json');
  let rows = JSON.parse(readFileSync(at, 'utf8')) as { family: string; style: string; subset: string; file: string; range: string }[];
  if (drop) rows = rows.filter((r) => r.family !== drop);
  let css = readFileSync(join(root, 'dist/assets/site.css'), 'utf8');
  const first = JSON.parse(readFileSync(at, 'utf8')) as typeof rows;
  if (drop) { rmSync(join(root, 'dist/assets/fonts', first.find((r) => r.family === drop)!.file)); css = css.replace(new RegExp(`@font-face\\{font-family:"${drop}".*\\n`), ''); }
  for (const [family, style, subset, text] of more) {
    const file = `text/${family}-${style}-${subset}.woff2`.replaceAll(' ', '-');
    writeFileSync(join(root, 'dist/assets/fonts', file), tinyWoff2(text));
    rows.push({ ...first.find((r) => r.family === family)!, style, subset, file, range: range(text) });
    css = `@font-face{font-family:"${family}";src:url("/assets/fonts/${file}");unicode-range:${range(text)}}\n${css}`;
  }
  writeFileSync(at, JSON.stringify(rows));
  writeFileSync(join(root, 'dist/assets/site.css'), css);
};

test('fonts: italics are checked on their own', (t) => {
  const change = (root: string) => files(root, [['Tiny Serif', 'italic', 'latin', ASCII]]);
  const said = /the italics in "en" is set by the rule "body" \(Tiny Serif, serif\), and the italic files of Tiny Serif do not hold "ṣ" \(U\+1E63\)/;
  assert.match(look(t, { body: '<p>a <i>Qaṣr</i></p>', change }).fonts.join('\n'), said);
  assert.deepEqual(look(t, { body: '<p>Qaṣr <i>a</i></p>', change }).fonts, []);
  // A family without an italic file is slanted by the browser.
  assert.deepEqual(look(t, { body: '<p><em>Qaṣr</em></p>' }).fonts, []);
  // A rule that slants, on an element and on what stands in it; and one that sets an <em> upright.
  assert.match(look(t, { body: '<p class="note x">a <b>ṣ</b></p>', change, css: `${CSS}main .note{font-style:italic}` }).fonts.join('\n'), said);
  assert.match(look(t, { body: '<h2>ṣ</h2>', change, css: `${CSS}h2{font:italic 1rem "Tiny Serif"}` }).fonts.join('\n'), said);
  assert.deepEqual(look(t, { body: '<p><em>Qaṣr</em></p>', change, css: `${CSS}em{font-style:normal}` }).fonts, []);
});

test('fonts: a letter and its mark must stand in one file', (t) => {
  const body = '<p>h\u0331</p>';
  const cutApart = (root: string) => files(root, [['Tiny Serif', 'normal', 'latin', ASCII], ['Tiny Serif', 'normal', 'latin-ext', 'ṣʿ\u0331']], 'Tiny Serif');
  const css = CSS.replace('Tiny Sans,"Tiny Serif"', '"Tiny Serif",Tiny Sans');
  assert.match(look(t, { body, css, change: cutApart }).fonts.join('\n'), /the text in "en": no file of Tiny Serif holds a letter together with the mark on it: "h" \(U\+0068\) with U\+0331, first shown on dist\/index\.html; run `museum fonts:subset`/);
  const together = (root: string) => files(root, [['Tiny Serif', 'normal', 'latin', `${ASCII}\u0331`], ['Tiny Serif', 'normal', 'latin-ext', 'ṣʿ']], 'Tiny Serif');
  assert.deepEqual(look(t, { body, css, change: together }).fonts, []);
});

test('cuts: a combining mark goes into every file that holds a letter which it follows', () => {
  const codes = (x: string) => [...x].map((c) => c.codePointAt(0)!);
  const cuts = (text: string, marks: [string, string][], scripts: string[] = []) => [...sortIntoCuts(codes(text), scripts, new Map(marks.map(([m, bases]) => [m.codePointAt(0)!, new Set(codes(bases))])))].map(([name, c]) => [name, String.fromCodePoint(...c)]);
  assert.deepEqual(cuts('hṣ\u0331', [['\u0331', 'h']]), [['latin', 'h\u0331'], ['latin-ext', 'ṣ']]);
  assert.deepEqual(cuts('hṣꜣ\u0331', [['\u0331', 'hṣꜣ']]), [['latin', 'h\u0331'], ['latin-ext', '\u0331ṣ'], ['latin-more', '\u0331ꜣ']]);
  assert.deepEqual(cuts('ب\u0301', [['\u0301', 'ب']], ['arab']), [['arab', '\u0301ب']]);
  // A mark alone stays where it belongs.
  assert.deepEqual(cuts('h\u0331', []), [['latin', 'h'], ['latin-ext', '\u0331']]);
  // The pages say which letter a mark follows; a second mark belongs to the same letter, and a capital has the same marks.
  const { marks } = textOf(page('<p>h\u0331a\u0304\u0301</p>'), new Map());
  assert.deepEqual([...marks].map(([m, b]) => [m, String.fromCodePoint(...b)]), [[0x331, 'h'], [0x304, 'a'], [0x301, 'a']]);
});

test('selectors: the last part of a selector says whom it means', () => {
  const [a, b] = rightmost('.x > bdi[lang|="ar"], :root :where(em, .y)') as [ReturnType<typeof rightmost>[number], ReturnType<typeof rightmost>[number]];
  assert.deepEqual([a.tag, a.prefix, a.more, a.languages[0]?.value], ['bdi', true, false, 'ar']);
  assert.deepEqual([b.tag, b.prefix, b.more], ['em', false, false]);
  assert.deepEqual(rightmost('.x:is(em)').map((c) => [c.tag, c.classes]), [['em', ['x']]]);
  assert.equal(rightmost('a:hover')[0]!.more, true);
});

test('a declared script with a ready source still needs a cut when it is shown', (t) => {
  const scripts = [...SCRIPTS, { id: 'hebr', lang: 'he' }];
  const design = { faces: { ...ROLES, scripts: [{ face: 'Tiny Hebrew', used: 'when a record needs it' }] } };
  const change = (root: string) => {
    const file = join(root, 'site/fonts/sources.json');
    const sources = JSON.parse(readFileSync(file, 'utf8'));
    sources.faces.push({ family: 'Tiny Hebrew', file: 'Tiny Hebrew.ttf', weight: '400', licence: 'OFL.txt', subsets: ['hebr'] });
    writeFileSync(file, JSON.stringify(sources));
    writeFileSync(join(root, 'site/fonts/src/Tiny Hebrew.ttf'), 'Tiny Hebrew');
  };
  assert.deepEqual(look(t, { scripts, design, change }).fonts, []);
  const shown = look(t, { scripts, design, change, body: '<bdi lang="he">א</bdi>' }).fonts.join('\n');
  assert.match(shown, /no face of the manifest sets the Hebrew script/);
});

test('fonts: a declared script without a face fails, with text and without', (t) => {
  const scripts = [...SCRIPTS, { id: 'hebr', lang: 'he' }];
  const got = look(t, { scripts, body: '<bdi lang="he">א</bdi>' }).fonts.join('\n');
  assert.match(got, /declares the script "hebr" \(Hebrew\), and no face sets it/);
  assert.match(got, /"א" \(U\+05D0\).*no face of the manifest sets the Hebrew script/);
  assert.deepEqual(look(t, { scripts, body: '<bdi lang="he">א</bdi>', held: { 'Tiny Hebrew': 'א' }, css: `${CSS}:lang(he){font-family:Tiny Hebrew}` }).fonts, []);
});

test('fonts: private-use and unassigned characters fail, in the test museum too', (t) => {
  assert.match(look(t, { body: '<p>\ue000</p>' }).fonts.join('\n'), /U\+E000 is a private-use character/);
  const bare: Case = { slug: 'testland', change: (root) => { rmSync(join(root, 'site/fonts'), { recursive: true }); rmSync(join(root, 'dist/assets/fonts'), { recursive: true }); } };
  assert.deepEqual(look(t, bare).fonts, []);
  assert.match(look(t, { ...bare, body: '<p>\u0378</p>' }).fonts.join('\n'), /U\+0378 is no assigned character/);
  // No other museum may do without typefaces.
  assert.match(look(t, { ...bare, slug: 'christianity' }).fonts.join('\n'), /has no typefaces of its own/);
});

test('fonts: a stale manifest is found, whatever changed', (t) => {
  const said = (change: (root: string) => void) => look(t, { change }).fonts.join('\n');
  const edit = (f: string, from: string | RegExp, to: string) => (root: string) => { const at = join(root, f); const old = readFileSync(at, 'utf8'); const now = old.replace(from, to); assert.notEqual(now, old); writeFileSync(at, now); };
  assert.match(said((r) => writeFileSync(join(r, 'dist/assets/fonts/text/Tiny-Serif.woff2'), tinyWoff2('abc'))), /stale: text\/Tiny-Serif\.woff2 holds other characters than the manifest states/);
  assert.match(said((r) => rmSync(join(r, 'dist/assets/fonts/text/Tiny-Sans.woff2'))), /names text\/Tiny-Sans\.woff2, which is not in the build/);
  assert.match(said((r) => writeFileSync(join(r, 'dist/assets/fonts/text/extra.woff2'), tinyWoff2('a'))), /serves text\/extra\.woff2, which the manifest does not name: delete site\/fonts\/text\/extra\.woff2/);
  assert.match(said((r) => writeFileSync(join(r, 'site/fonts/src/Tiny Serif.ttf'), 'a new version')), /stale: Tiny Serif .* has no file that was cut from this source/);
  assert.match(said((r) => rmSync(join(r, 'site/fonts/src/OFL.txt'))), /Tiny Serif \(Tiny Serif\.ttf\): its licence is not in site\/fonts\/src\//);
  assert.match(said((r) => rmSync(join(r, 'site/fonts/src/Tiny Sans.ttf'))), /Tiny Sans \(Tiny Sans\.ttf\): the file is not in site\/fonts\/src\//);
  assert.match(said(edit('dist/assets/site.css', /^/, '@font-face{font-family:"Tiny Serif";src:local("Georgia")}')), /gives the name Tiny Serif to something that the manifest does not name \(a typeface of the device\)/);
  assert.match(said(edit('site/design.json', '"interface":"Tiny Sans"', '"interface":"Tiny Serif"')), /stale: Tiny Sans/);
  assert.match(said(edit('site/design.json', 'Tiny Serif', 'New Serif')), /names New Serif, and the manifest has no file of it/);
  assert.match(said(edit('dist/assets/site.css', /unicode-range:U\+20, /, 'unicode-range:')), /unicode-range of text\/Tiny-Serif\.woff2 in the built styles differs/);
});

test('weight: the typefaces that a page can load count against budgets.fonts', (t) => {
  assert.equal(fontBudget({ fonts: 5 }), 5);
  for (const wrong of [undefined, { scripts: 5 }, { fonts: 0 }]) assert.match(String(fontBudget(wrong)), /states no budget/);
  assert.match(look(t, { budgets: { scripts: 5 } }).weight.join(), /museum\.json: the museum serves typefaces and states no budget/);
  const latin = tinyWoff2(`${ASCII}ṣʿ`).length + tinyWoff2(ASCII).length;
  assert.deepEqual(look(t, { budgets: { fonts: latin } }).weight, []);
  assert.match(look(t, { budgets: { fonts: latin - 1 } }).weight.join(), new RegExp(`dist/index\\.html: the page can load ${latin} bytes of typefaces .*budget of the museum is ${latin - 1}$`));
  // The Arabic file counts on a page that shows Arabic, or that asks for it in its head.
  assert.equal(look(t, { budgets: { fonts: latin }, body: '<bdi lang="ar">ب</bdi><p>a</p>' }).weight.length, 1);
  assert.equal(look(t, { budgets: { fonts: latin }, body: '<link rel="preload" href="/assets/fonts/text/Tiny-Arabic.woff2"><p>a</p>' }).weight.length, 1);
});

/** A museum that can be cut: sources, a build of two pages, and the records of nobody. */
function museum(t: TestContext): { root: string; run: (words: string[], env?: Record<string, string>) => { status: number | null; out: string } } {
  const root = mkdtempSync(join(tmpdir(), 'subset-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (f: string, data: string | Buffer) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), data); };
  cpSync(join(ENGINE, 'fixture', 'schema'), join(root, 'schema'), { recursive: true });
  put('museum.json', JSON.stringify({ ...JSON.parse(readFileSync(join(ENGINE, 'fixture', 'museum.json'), 'utf8')), scripts: SCRIPTS, budgets: { scripts: 1, fonts: 100_000 } }));
  put('site/design.json', JSON.stringify({ faces: ROLES }));
  put('site/fonts/sources.json', JSON.stringify({ faces: [['Tiny Serif', 'serif.ttf'], ['Tiny Sans', 'sans.ttf'], ['Tiny Arabic', 'arabic.ttf']].map(([family, file]) => ({ family, file, weight: '400', licence: 'OFL.txt' })) }));
  put('site/fonts/src/OFL.txt', 'A licence of a test.\n');
  put('site/fonts/src/serif.ttf', tinyTtf(`${ASCII}\u0331ṣʿḤŽ“”‘’…–—·`, 'Tiny Serif'));
  put('site/fonts/src/sans.ttf', tinyTtf(`${ASCII}…`, 'Tiny Sans'));
  put('site/fonts/src/arabic.ttf', tinyTtf(' ابتثج\u200c', 'Tiny Arabic'));
  mkdirSync(join(root, 'site/styles'));
  put('dist/index.html', page('<p>Qaṣr <bdi lang="ar">باب ا</bdi></p>'));
  put('dist/a/index.html', page('<p>ʿAmra</p>'));
  put('dist/assets/site.css', CSS);
  return { root, run: (words, env = {}) => { const r = spawnSync(process.execPath, [join(ENGINE, 'bin/museum.ts'), ...words], { env: { ...process.env, MUSEUM_ROOT: root, ...env }, encoding: 'utf8' }); return { status: r.status, out: r.stdout + r.stderr }; } };
}

// ---------------------------------------------------------------------------------------------------------------
// Reserved font names. The licence is made up, in the form of the real ones.

const RESERVING = (line: string) => `Copyright (c) 2001 The Makers of Nothing (https://type.example)\n${line}\n\nThis Font Software is licensed under the SIL Open Font License, Version 1.1.\n\n-----\nSIL OPEN FONT LICENSE Version 1.1 - 26 February 2007\n-----\n\nPREAMBLE\n"Reserved Font Name" refers to any names specified as such.\n3) No Modified Version may use the Reserved Font\nName(s) unless permission is granted.\n`;

test('licence: the reserved names are read in every form, and a statement that cannot be read stops', () => {
  for (const [line, names] of [
    ['with Reserved Font Name "Tiny".', ['Tiny']], ['with\nReserved Font Names "Tiny" and "Small Works".', ['Tiny', 'Small Works']], ["with the Reserved Font Names 'A', 'B' and 'C'.", ['A', 'B', 'C']],
    ['with Reserved Font Name EURO10.', ['EURO10']], ['with Reserved Font Name “Tiny”. Tiny is a mark.', ['Tiny']], ['with Reserved Font Name Tiny Serif, a mark of nobody', ['Tiny Serif']],
    ['with no Reserved Font Name.', []], ['', []],
  ] as const) assert.deepEqual(reservedNames(RESERVING(line)), { names }, line);
  // Two makers, each with a statement of their own.
  assert.deepEqual(reservedNames(`Copyright A\nwith the Reserved Font Name "Old".\n\n${RESERVING("with Reserved Font Names 'New' and 'X'.")}`).names, ['Old', 'New', 'X']);
  assert.match(reservedNames(RESERVING('with Reserved Font Name (see below)')).unread!, /^Reserved Font Name \(see below\)/);
  // A row of bare names is read whole; a statement with words left over, and one that says "RFN", is not read, and the caller stops.
  assert.deepEqual(reservedNames(RESERVING('with Reserved Font Names: Zubar, Kef and Lom')), { names: ['Zubar', 'Kef', 'Lom'] });
  for (const line of ['with Reserved Font Names "Zubar" "Kef"', 'with Reserved Font Names "Zubar"\n"Kef"', 'with Reserved Font Name Zubar, Kef', 'with RFN "Zubar"', 'with Reserved Font Name "Zubar" (and Kef)'.replace(' (and Kef)', ' also Kef')]) assert.ok(reservedNames(RESERVING(line)).unread, line);
  assert.equal(copyrightOf(RESERVING('with Reserved Font Name "Tiny".')), 'Copyright (c) 2001 The Makers of Nothing (https://type.example) with Reserved Font Name "Tiny".');
  // Word by word, also in the form without spaces.
  for (const name of ['Tiny Serif', 'BigTinySerif-Regular', 'TINY', 'Big tiny']) assert.equal(holdsReserved(name, ['No', 'Tiny']), 'Tiny', name);
  for (const name of ['Destiny Serif', 'Tinycraft', 'Test Text']) assert.equal(holdsReserved(name, ['Tiny']), undefined, name);
});

test('fonts: a reserved name is refused in a cut file, in the manifest and in the styles', (t) => {
  const licence = RESERVING('with Reserved Font Name "Serif".');
  const old = look(t, { licence }).fonts.join('\n');
  assert.match(old, /the manifest calls text\/Tiny-Serif\.woff2 "Tiny Serif": the licence of Tiny Serif reserves "Serif", and a cut file is a changed file; run `museum fonts:subset`, which calls it "Test Text"/);
  assert.match(old, /the rule "body" names Tiny Serif: .*Its files are served as "Test Text": name that/);
  assert.match(old, /an @font-face rule of the built styles is called Tiny Serif/);
  assert.match(old, /the manifest is stale: Tiny Serif \(Tiny Serif\.ttf\) has no file/);
  assert.doesNotMatch(old, /Tiny Sans: |Tiny Arabic: /);

  // What the command makes of it: another name in the manifest and in the styles, and the old one on a page.
  const design = { name: 'The Test', faces: ROLES };
  const cutAgain = (inner = 'Test Text', id = 1) => (root: string) => {
    const fonts = join(root, 'site/fonts');
    const faces = readSources(fonts)!;
    const { names, faults } = servedNames(design, faces, fonts, SCRIPTS);
    assert.deepEqual(faults, []);
    const at = join(fonts, 'fonts.json');
    const rows = JSON.parse(readFileSync(at, 'utf8')) as { family: string; file: string; source: string; scripts: string[]; cutFrom?: string }[];
    for (const r of rows) { const face = faces.find((f) => f.family === r.family)!; const { served } = names.get(face.family)!; r.source = sourceMark(face, readFileSync(join(fonts, 'src', face.file)), r.scripts, served); if (served !== r.family) { r.cutFrom = r.family; r.family = served; } }
    writeFileSync(at, JSON.stringify(rows));
    const css = join(root, 'dist/assets/site.css');
    writeFileSync(css, readFileSync(css, 'utf8').replaceAll('"Tiny Serif"', '"Test Text"'));
    writeFileSync(join(root, 'dist/assets/fonts/text/Tiny-Serif.woff2'), tinyWoff2(`${ASCII}ṣʿ`, 12, inner, id));
  };
  const body = '<p>The letters are cut from Tiny Serif.</p>';
  assert.deepEqual(look(t, { licence, body, change: cutAgain() }).fonts, []);
  assert.match(look(t, { licence, body, change: cutAgain('TinySerif-Regular', 6) }).fonts.join('\n'), /Tiny-Serif\.woff2 calls itself "TinySerif-Regular": the licence of Tiny Serif reserves "Serif"/);
  // The copyright line inside the file may and must name it.
  assert.deepEqual(look(t, { licence, body, change: cutAgain('Copyright, with Reserved Font Name "Serif"', 0) }).fonts, []);
  assert.match(look(t, { licence, change: cutAgain() }).fonts.join('\n'), /no page says that "Test Text" was cut from Tiny Serif: the colophon names the face/);
  // A name that nobody can read, and a museum without a name of its own.
  assert.match(look(t, { licence: RESERVING('with Reserved Font Name (see below)') }).fonts.join('\n'), /the licence of Tiny Serif speaks of a reserved font name, and the engine cannot read which/);
  assert.match(look(t, { licence, design: { name: '' } }).fonts.join('\n'), /site\/design\.json states no "name"/);
  assert.match(look(t, { licence, design: { name: 'Serif House' } }).fonts.join('\n'), /reserves a name that also stands in "Serif House Text"/);
});

test('fonts: the served name comes from the role, and two faces never share one', (t) => {
  const fonts = mkdtempSync(join(tmpdir(), 'served-'));
  t.after(() => rmSync(fonts, { recursive: true, force: true }));
  mkdirSync(join(fonts, 'src'));
  writeFileSync(join(fonts, 'src/OFL.txt'), RESERVING('with Reserved Font Name "Tiny".'));
  const faces = ['Tiny Serif', 'Tiny Sans', 'Tiny Arabic', 'Tiny Kufi', 'Tiny Hebrew', 'Free Serif'].map((family) => ({ family, file: 'x', weight: '400', licence: 'OFL.txt', ...(family === 'Tiny Hebrew' ? { subsets: ['hebr'] } : {}) }));
  const { names, faults } = servedNames({ name: 'The Two Stones', faces: { ...ROLES, arabic: ['Tiny Arabic', 'Tiny Kufi'] } }, faces, fonts, SCRIPTS);
  assert.deepEqual(faults, []);
  assert.deepEqual([...names].map(([k, v]) => [k, v.served]), [['Tiny Serif', 'Two Stones Text'], ['Tiny Sans', 'Two Stones Interface'], ['Tiny Arabic', 'Two Stones Arabic'], ['Tiny Kufi', 'Two Stones Arabic 2'], ['Tiny Hebrew', 'Two Stones Hebrew'], ['Free Serif', 'Free Serif']]);
  assert.match(names.get('Tiny Serif')!.copyright, /^Copyright \(c\) 2001 The Makers of Nothing/);
  // The first files of a page are asked for under the served name.
  const row = { family: 'Two Stones Text', cutFrom: 'Tiny Serif', weight: '400', style: 'normal', subset: 'latin', file: 'text/a.woff2', licence: 'text/OFL.txt', copyright: 'Copyright X' };
  assert.deepEqual(firstFontFiles(['Two Stones Text'], [row]), ['/assets/fonts/text/a.woff2']);
  // A museum that was never cut and never built: the message names the command that needs no build.
  assert.throws(() => firstFontFiles(['Two Stones Text'], []), /no cut typeface yet: `museum fonts:subset --whole`/);
  assert.throws(() => firstFontFiles(['Tiny Serif'], [row]), /reserves its name, so its files are served as "Two Stones Text"/);
  assert.deepEqual(typefaceCredits([row, { ...row, subset: 'latin-ext' }]), [{ family: 'Two Stones Text', cutFrom: 'Tiny Serif', copyright: 'Copyright X', licence: '/assets/fonts/text/OFL.txt' }]);
});

test('fonts: the build serves each licence that the colophon links, as a text file', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'licences-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const site = join(root, 'site');
  mkdirSync(join(site, 'fonts/text/b'), { recursive: true });
  const row = (family: string, file: string, licence?: string) => ({ family, weight: '400', style: 'normal', subset: 'latin', file, copyright: 'Copyright X', ...(licence ? { licence } : {}) });
  const rows = [row('A', 'text/a.woff2', 'text/OFL-a.txt'), row('A', 'text/a2.woff2', 'text/OFL-a.txt'), row('B', 'text/b/b.woff2', 'text/b/LICENSE'), row('C', 'text/c.woff2')];
  writeFileSync(join(site, 'fonts/fonts.json'), JSON.stringify(rows));
  for (const r of rows) writeFileSync(join(site, 'fonts', r.file), 'face');
  writeFileSync(join(site, 'fonts/text/OFL-a.txt'), 'licence of A');
  const build = () => { const wrote = new Map<string, string>(); buildAssets({ styles: { sheet: [] }, engineScripts: [], site } as unknown as Parameters<typeof buildAssets>[0], { write: (f: string, b: string | Buffer) => { wrote.set(f, String(b)); } } as unknown as Parameters<typeof buildAssets>[1]); return wrote; };
  assert.throws(build, /names the licence text\/b\/LICENSE, which is not in site\/fonts\//);
  writeFileSync(join(site, 'fonts/text/b/LICENSE'), 'licence of B');
  const wrote = build();
  assert.deepEqual([wrote.get('assets/fonts/text/OFL-a.txt'), wrote.get('assets/fonts/text/b/LICENSE.txt')], ['licence of A', 'licence of B']);
  for (const c of typefaceCredits(rows)) if (c.licence) assert.ok(wrote.has(c.licence.slice(1)), `${c.licence} is linked and not served`);
});

test('fonts: a face marked "used when a record needs it" may lie ready; without the mark it may not', (t) => {
  // The face has a file and no rule names it; and it has no file at all, because no page shows its script.
  const unnamed = { css: CSS, held: { 'Tiny Hebrew': 'א' } };
  const uncut = (root: string) => { const f = join(root, 'site/fonts/fonts.json'); writeFileSync(f, JSON.stringify((JSON.parse(readFileSync(f, 'utf8')) as { family: string }[]).filter((r) => r.family !== 'Tiny Hebrew'))); rmSync(join(root, 'dist/assets/fonts/text/Tiny-Hebrew.woff2')); const c = join(root, 'dist/assets/site.css'); writeFileSync(c, readFileSync(c, 'utf8').replace(/@font-face\{font-family:"Tiny Hebrew".*\n/, '')); };
  const row = (used?: string) => ({ design: { faces: { ...ROLES, scripts: [{ face: 'Tiny Hebrew', role: 'Hebrew names', ...(used ? { used } : {}) }] } } });
  assert.match(look(t, { ...unnamed, ...row() }).fonts.join('\n'), /no rule of the styles names Tiny Hebrew, so nothing is set in it/);
  assert.match(look(t, { ...unnamed, ...row(), change: uncut }).fonts.join('\n'), /Tiny Hebrew \(Tiny Hebrew\.ttf\) has no file that was cut from this source/);
  for (const change of [undefined, uncut]) assert.deepEqual(look(t, { ...unnamed, ...row('when a record needs it'), ...(change ? { change } : {}) }).fonts, []);
  assert.deepEqual(look(t, { ...unnamed, design: { faces: { ...ROLES, sign: { face: 'Tiny Hebrew', used: 'when a record needs it' } } } }).fonts, []);
  // The mark excuses no letter: a page that shows the script needs the face.
  assert.match(look(t, { ...unnamed, ...row('when a record needs it'), change: uncut, body: '<bdi lang="he">א</bdi>' }).fonts.join('\n'), /"א" \(U\+05D0\)/);
});

test('stand-ins: one for each weight and style that the design has, each measured on its own', () => {
  const pair: [string, string] = ['Georgia', '/f/Georgia.ttf'];
  const there = new Set(['/f/Georgia.ttf', '/f/Georgia Bold.ttf', '/f/Georgia Italic.ttf']);
  const of = (faces: SourceFace[], heading?: number) => standIns(faces, heading, (p) => there.has(p)).map((x) => [x.weight, x.style, x.local, x.file, x.axes?.wght]);
  const face = (weight: string, file: string, more = {}) => ({ family: 'A', file, weight, ...more });
  assert.deepEqual(of([face('400', 'a', { fallback: pair }), face('700', 'b'), face('400', 'c', { style: 'italic' }), { family: 'B', file: 'd', weight: '400' }]), [[400, 'normal', 'Georgia', 'a', undefined], [700, 'normal', 'Georgia Bold', 'b', undefined], [400, 'italic', 'Georgia Italic', 'c', undefined]]);
  // A variable font: the weights of the design inside its range.
  assert.deepEqual(of([face('300 800', 'v', { fallback: pair })], 600), [[400, 'normal', 'Georgia', 'v', 400], [600, 'normal', 'Georgia Bold', 'v', 600]]);
  assert.deepEqual(of([face('300 500', 'v', { fallback: pair })], 600), [[400, 'normal', 'Georgia', 'v', 400]]);
  // The device has no slanted bold: no row, and the browser makes one from the plain stand-in. A pair of the row itself is taken as it stands.
  assert.deepEqual(of([face('400', 'a', { fallback: pair }), face('700', 'b', { style: 'italic' })]), [[400, 'normal', 'Georgia', 'a', undefined]]);
  assert.deepEqual(of([face('700', 'b', { fallback: ['Times New Roman Bold', '/f/T.ttf'] })]), [[700, 'normal', 'Times New Roman Bold', 'b', undefined]]);
});

test('fonts:subset: without the Python packages or a build it stops with the way to go on', (t) => {
  const { root, run } = museum(t);
  // Python without its site packages, whatever this machine has.
  const bare = join(root, 'python');
  writeFileSync(bare, '#!/bin/sh\nexec python3 -S -E "$@"\n');
  chmodSync(bare, 0o755);
  for (const [python, said] of [[bare, /needs the Python package fonttools \S+; here it is missing/], [join(root, 'nowhere'), /does not run/]] as const) {
    const got = run(['fonts:subset'], { MUSEUM_PYTHON: python });
    assert.equal(got.status, 1, got.out);
    assert.match(got.out, said);
    assert.match(got.out, /uv pip install .*requirements\.txt/);
  }
  rmSync(join(root, 'dist'), { recursive: true });
  assert.match(run(['fonts:subset']).out, /Run `museum build` first.*--whole/);
  rmSync(join(root, 'site/fonts/src/sans.ttf'));
  assert.match(run(['fonts:subset']).out, /Tiny Sans \(sans\.ttf\): the file is not in site\/fonts\/src/);
});

const python = process.env.MUSEUM_PYTHON || 'python3';
const wants = readFileSync(join(ENGINE, 'tools/fonts/requirements.txt'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));
const ready = spawnSync(python, ['-c', `from importlib.metadata import version\nfor p in ${JSON.stringify(wants)}:\n    n, v = p.split("==")\n    assert version(n) == v`]).status === 0;
test('fonts:subset: the same pages give the same files, and the check passes on them', { skip: ready ? false : `${wants.join(' and ')} are not installed for ${python}` }, (t) => {
  const { root, run } = museum(t);
  const cut = () => { const got = run(['fonts:subset'], { MUSEUM_PYTHON: python }); assert.equal(got.status, 0, got.out); return Object.fromEntries((readdirSync(join(root, 'site/fonts/text')) as string[]).sort().map((f) => [f, readFileSync(join(root, 'site/fonts/text', f)).toString('base64')])); };
  const first = cut();
  const [manifest, css] = ['site/fonts/fonts.json', 'site/styles/fonts.css'].map((f) => readFileSync(join(root, f), 'utf8')) as [string, string];
  assert.deepEqual(cut(), first);
  assert.equal(readFileSync(join(root, 'site/fonts/fonts.json'), 'utf8'), manifest);
  assert.equal(readFileSync(join(root, 'site/styles/fonts.css'), 'utf8'), css);
  const rows = JSON.parse(manifest) as { family: string; subset: string; file: string; scripts: string[] }[];
  const letters = (family: string, subset: string) => [...readCmap(readFileSync(join(root, 'site/fonts', rows.find((r) => r.family === family && r.subset === subset)!.file)))].map((c) => String.fromCodePoint(c)).join('');
  // The letters that no page shows are gone, and ASCII is whole.
  assert.equal(letters('Tiny Serif', 'latin-ext'), 'ʿṣ');
  assert.ok(letters('Tiny Serif', 'latin').startsWith(ASCII));
  // Chromium refuses a file that holds the space alone: none is written, no rule names one, and the file of the script holds the space.
  assert.equal(letters('Tiny Arabic', 'arab'), ' اب\u200c');
  assert.equal(rows.some((r) => r.family === 'Tiny Arabic' && r.subset === 'latin'), false);
  assert.equal([...css.matchAll(/@font-face\s*\{[^}]*\}/g)].length, rows.length);
  for (const r of rows) assert.ok([...readCmap(readFileSync(join(root, 'site/fonts', r.file)))].some((c) => !/^[\p{Z}\p{C}]$/u.test(String.fromCodePoint(c))), r.file);
  // The next build serves the files and the rules, and the check passes.
  cpSync(join(root, 'site/fonts/text'), join(root, 'dist/assets/fonts/text'), { recursive: true });
  writeFileSync(join(root, 'dist/assets/site.css'), css + CSS);
  const good = run(['check:built', 'fonts']);
  assert.equal(good.status, 0, good.out);
  // A new letter on a page: the check fails until the faces are cut again.
  writeFileSync(join(root, 'dist/a/index.html'), page('<p>Ḥama</p>'));
  assert.match(run(['check:built', 'fonts']).out, /dist\/a\/index\.html: "Ḥ" \(U\+1E24\)/);
  cut();
  assert.match(readFileSync(join(root, 'site/fonts/fonts.json'), 'utf8'), /U\+1E24/);
  // A letter and its mark come out in one file, and a browser finds them there by the ranges of the style sheet.
  writeFileSync(join(root, 'dist/a/index.html'), page('<p>h\u0331</p>'));
  assert.match(run(['check:built', 'fonts']).out, /U\+0331/);
  cut();
  const cutNow = JSON.parse(readFileSync(join(root, 'site/fonts/fonts.json'), 'utf8')) as { family: string; subset: string; file: string; range: string }[];
  const latinFile = cutNow.find((r) => r.family === 'Tiny Serif' && r.subset === 'latin')!;
  assert.ok([0x68, 0x331].every((c) => readCmap(readFileSync(join(root, 'site/fonts', latinFile.file))).has(c)));
  assert.match(latinFile.range, /U\+0331/);
  rmSync(join(root, 'dist/assets/fonts/text'), { recursive: true });
  cpSync(join(root, 'site/fonts/text'), join(root, 'dist/assets/fonts/text'), { recursive: true });
  writeFileSync(join(root, 'dist/assets/site.css'), readFileSync(join(root, 'site/styles/fonts.css'), 'utf8') + CSS);
  const joined = run(['check:built', 'fonts']);
  assert.equal(joined.status, 0, joined.out);
  // A letter that no source holds is named by the command.
  writeFileSync(join(root, 'dist/a/index.html'), page('<p>ẞ</p>'));
  const gone = run(['fonts:subset'], { MUSEUM_PYTHON: python });
  assert.equal(gone.status, 1);
  assert.match(gone.out, /latn: "ẞ" \(U\+1E9E\) in no face of the script/);
  // Without a build, the whole ranges are cut.
  rmSync(join(root, 'dist'), { recursive: true });
  const whole = run(['fonts:subset', '--whole'], { MUSEUM_PYTHON: python });
  assert.equal(whole.status, 0, whole.out);
  assert.match(readFileSync(join(root, 'site/fonts/fonts.json'), 'utf8'), /U\+062A/);
});

test('fonts:subset: the letters of a page that waits for its second reader are cut, though no built page shows them', { skip: ready ? false : `${wants.join(' and ')} are not installed for ${python}` }, (t) => {
  const { root, run } = museum(t);
  const cut = () => { const got = run(['fonts:subset'], { MUSEUM_PYTHON: python }); assert.equal(got.status, 0, got.out); return readFileSync(join(root, 'site/fonts/fonts.json'), 'utf8'); };
  const Z = /U\+017D/;
  assert.doesNotMatch(cut(), Z);
  // A frame of the test museum names this event, and no line says that anybody read it.
  mkdirSync(join(root, 'data/event'), { recursive: true });
  writeFileSync(join(root, 'data/event/test-00.jsonl'), `${JSON.stringify({ id: 'event/test-expulsion', kind: 'event', label: 'Test Expulsion', src: [{ id: 'source/test-book' }], prov: { by: 'test', v: 1 } })}\n`);
  assert.doesNotMatch(cut(), Z);
  mkdirSync(join(root, 'content/en/event'), { recursive: true });
  writeFileSync(join(root, 'content/en/event/test-expulsion.md'), 'A word with \u017d.\n');
  assert.match(cut(), Z);
});

test('fonts:subset: reserved names, mirrored signs, a licence in a folder and the stand-ins', { skip: ready ? false : `${wants.join(' and ')} are not installed for ${python}` }, (t) => {
  const { root, run } = museum(t);
  const put = (f: string, data: string | Buffer) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), data); };
  put('site/design.json', JSON.stringify({ name: 'The Test', type: { headingWeight: 700 }, faces: ROLES }));
  put('site/fonts/src/serif/LICENSE', RESERVING('with Reserved Font Name "Serif".'));
  put('site/fonts/src/serif.ttf', tinyTtf(`${ASCII}‹›«»ṣ`, 'Tiny Serif'));
  put('site/fonts/src/serif-bold.ttf', tinyTtf(`${ASCII}‹›«»ṣ`, 'Tiny Serif'));
  for (const f of ['Stand In.ttf', 'Stand In Bold.ttf']) put(`device/${f}`, tinyTtf(ASCII, 'Stand In'));
  const at = join(root, 'site/fonts/sources.json');
  const { faces } = JSON.parse(readFileSync(at, 'utf8')) as { faces: SourceFace[] };
  const [serif, ...others] = faces as [SourceFace, ...SourceFace[]];
  writeFileSync(at, JSON.stringify({ faces: [{ ...serif, licence: 'serif/LICENSE', fallback: ['Stand In', join(root, 'device/Stand In.ttf')] }, { ...serif, licence: 'serif/LICENSE', file: 'serif-bold.ttf', weight: '700' }, ...others] }));
  // The page shows one half of the pair alone; the file holds both, and the manifest says so.
  put('dist/index.html', page('<p>Qaṣr › Tiny Serif</p>'));
  put('dist/a/index.html', page('<p><bdi lang="ar">باب</bdi></p>'));
  const got = run(['fonts:subset'], { MUSEUM_PYTHON: python });
  assert.equal(got.status, 0, got.out);
  assert.match(got.out, /Tiny Serif: its licence reserves "Serif", so the cut files are called "Test Text"/);
  const rows = JSON.parse(readFileSync(join(root, 'site/fonts/fonts.json'), 'utf8')) as { family: string; cutFrom?: string; weight: string; subset: string; file: string; range: string; copyright: string; licence: string }[];
  const latin = rows.find((r) => r.family === 'Test Text' && r.subset === 'latin' && r.weight === '400')!;
  assert.equal(latin.cutFrom, 'Tiny Serif');
  assert.match(latin.range, /U\+2039-203A/);
  assert.match(latin.copyright, /^Copyright \(c\) 2001/);
  assert.match(latin.file, /^text\/test-text-regular-latin-/);
  assert.deepEqual(readNames(readFileSync(join(root, 'site/fonts', latin.file))).sort(), ['Test Text', 'Test Text Regular', 'TestText-Regular']);
  assert.ok(existsSync(join(root, 'site/fonts', latin.licence)) && latin.licence === 'text/serif/LICENSE');
  const css = readFileSync(join(root, 'site/styles/fonts.css'), 'utf8');
  assert.doesNotMatch(css, /Tiny Serif/);
  assert.match(css, /font-family: "Test Text Fallback"; font-style: normal; font-weight: 400; src: local\("Stand In"\)/);
  assert.match(css, /font-family: "Test Text Fallback"; font-style: normal; font-weight: 700; src: local\("Stand In Bold"\)/);
  cpSync(join(root, 'site/fonts/text'), join(root, 'dist/assets/fonts/text'), { recursive: true });
  writeFileSync(join(root, 'dist/assets/site.css'), css + CSS.replaceAll('Tiny Serif', 'Test Text'));
  const good = run(['check:built', 'fonts']);
  assert.equal(good.status, 0, good.out);
});

test('fonts:subset: a table of places that cannot be written again is kept whole', { skip: ready ? false : `${wants.join(' and ')} are not installed for ${python}` }, (t) => {
  const { root } = museum(t);
  const r = spawnSync(python, [join(ENGINE, 'tests/lib/subset_overflow.py'), ENGINE, join(root, 'site/fonts/src/sans.ttf')], { env: { ...process.env, MUSEUM_ROOT: root, PYTHONDONTWRITEBYTECODE: '1' }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /cannot be written again; it is kept whole[\s\S]*whole/);
});
