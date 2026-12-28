// Checks of the built site in dist/. One pass reads every file once; each check then reports its own part.
// Run `npm run build` first. Without dist/ every check here reports that one problem.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { loadMuseum } from '../../site/build.ts';
import { isFileName } from '../../site/lib/pictext.ts';
import { classAddress, pathOf } from '../../site/lib/address.ts';
import { loadStories } from '../../site/lib/story.ts';
import { ANY_SCRIPT } from '../../site/lib/scripts.ts';
import { config, hosting } from '../lib/config.mjs';
import { WORK } from '../lib/paths.ts';
import { schema } from '../lib/schema.ts';
import { readIndex } from '../media/lib/pack-index.ts';
import { packedRecords } from './api.ts';
import { LOCK, lockFaults, lockLines, missingOf, ownAddresses, readLock } from './addresses.ts';
import { CHECK_PAGES, fillsFaults, fillsOf, pathOfUrl, readCheckPages, saysWhoBuilt } from './check-pages.ts';
import { builtStore, CLAIMS_CHECK } from './claims.ts';
import { fontWeight } from './fonts.ts';
import { cardFault, cardsOf, headProblems, kitOrder } from './head.ts';
import { baseOf, underCaution } from '../media/lib/published.ts';
import { museumRule } from '../safety/pictures/read.ts';
import type { One, PictureRule } from '../safety/pictures/rule.ts';
import { ruleOf } from '../../site/lib/rule.ts';
import { namer, withheldOf } from '../media/lib/withheld.ts';
import { leaksIn } from './depiction-built.ts';
import { DIST, records, ROOT, type Check, type Problem } from './lib.ts';
import { classAddressFaults } from './museum.ts';
import { neverShownOf, neverShownProblems } from './never-shown.ts';
import { waitingPages } from './second-reader.ts';
import { waitingAddresses } from './waiting.ts';
import { scriptFaults } from './scripts.ts';

/** Budgets in bytes of one page and of one stylesheet. The budget of the scripts of one page is the museum's own: `budgets.scripts` of museum.json; that of its typefaces is `budgets.fonts` (fonts.ts). */
export const LIMITS = { page: 200_000, css: 60_000 };
/** Folders of the site that this build does not make: media and tiles are in R2, the graph service is a Worker. The files of the open API (/api/v1/) are built like every other. */
const NOT_BUILT = ['/media/', '/tiles/', '/api/graph/', '/v1/graph/'];

const PARTS = ['html', 'head', 'links', 'empty', 'images', 'weight', 'shell', 'sitemaps', 'manifest', 'fills', 'method', 'addresses', 'classPaths'] as const;
type Found = Record<(typeof PARTS)[number], Problem[]> & { notes: Partial<Record<(typeof PARTS)[number], string>> };
let cache: Promise<Found> | undefined;

function walk(dir: string, base: string, out: string[]): void {
  for (const f of readdirSync(dir)) {
    const full = join(dir, f);
    if (statSync(full).isDirectory()) walk(full, `${base}${f}/`, out);
    else out.push(`${base}${f}`);
  }
}

const count = (text: string, re: RegExp) => (text.match(re) ?? []).length;

/**
 * The HTML without the elements that name their language, each taken out whole. An element can hold elements of
 * the same name (a name plate puts a span for each form of a name inside the span that carries
 * `lang`), so the end of an element is the closing tag that matches its opening tag, not the first one.
 * An element with no closing tag is left as it is.
 */
export function withoutLangElements(html: string): string {
  const open = /<(bdi|span|cite|q|i|em|p|li|div|blockquote)\b[^>]*\slang="[^"]*"[^>]*>/g;
  let out = '';
  let at = 0;
  for (;;) {
    open.lastIndex = at;
    const m = open.exec(html);
    if (!m) break;
    out += html.slice(at, m.index);
    const tag = new RegExp(`<(/?)${m[1]}\\b[^>]*>`, 'g');
    tag.lastIndex = m.index + m[0].length;
    let depth = 1;
    let end = -1;
    for (let t = tag.exec(html); t; t = tag.exec(html)) {
      depth += t[1] ? -1 : 1;
      if (depth === 0) { end = t.index + t[0].length; break; }
    }
    // An element that is never closed covers nothing: its text stays, and the check reports it.
    if (end < 0) { out += m[0]; at = m.index + m[0].length; } else at = end;
  }
  return out + html.slice(at);
}

/** The pages that may ask search engines to wait: a tradition, a passage, a feast or a practice without a source from inside a tradition. */
const mayWait = (file: string): boolean => ['tradition', 'passage', 'feast', 'practice'].some((c) => file.startsWith(`${pathOf(c)}/`));

export function pageProblems(file: string, html: string, origin: string): string[] {
  const p: string[] = [];
  if (!html.startsWith('<!doctype html>')) p.push('the page does not start with <!doctype html>');
  if (!/<html lang="[a-z-]+"/.test(html)) p.push('<html> has no lang');
  const title = /<title>([^<]*)<\/title>/.exec(html);
  if (!title || !title[1].trim()) p.push('no <title>');
  if (count(html, /<title>/g) > 1) p.push('more than one <title>');
  const desc = /<meta name="description" content="([^"]*)">/.exec(html);
  if (!desc || !desc[1].trim()) p.push('no description');
  // What a chat shows when somebody sends this address: a JPEG, because many of those programs show no AVIF (Morocco D36).
  const card = /<meta property="og:image" content="([^"]*)">/.exec(html)?.[1];
  if (!card?.startsWith(`${origin}/`) || !/^\/(?:share|media\/cards\/[\w./-]+)\.jpg$/.test(card.slice(origin.length))) p.push(`no preview card: og:image is "${card ?? ''}"`);
  const h1 = count(html, /<h1[\s>]/g);
  if (h1 !== 1) p.push(`${h1} <h1> elements; a page has exactly one`);
  // Headings in order: a heading may be at most one level deeper than the heading before it.
  let last = 0;
  for (const m of html.matchAll(/<h([1-6])[\s>]/g)) {
    const level = Number(m[1]);
    if (level > last + 1) { p.push(`heading order: <h${level}> comes after <h${last || 'none'}>`); break; }
    last = level;
  }
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\salt="/.test(m[0])) { p.push(`an image has no alt attribute: ${m[0].slice(0, 80)}`); break; }
    if (!/\swidth="\d+"/.test(m[0]) || !/\sheight="\d+"/.test(m[0])) { p.push(`an image has no width and height: ${m[0].slice(0, 80)}`); break; }
  }
  // A caption and an alt text say what the picture shows. The raw name of a file says nothing.
  const plain = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&[#\w]+;/g, ' ').trim();
  for (const m of html.matchAll(/<span class="m-cap">([\s\S]*?)<\/span> <span class="m-credit">|<img\b[^>]*\salt="([^"]+)"/g)) {
    const words = plain(m[1] ?? m[2] ?? '');
    if (m[1] !== undefined && !words) { p.push('a caption with no words'); break; }
    if (words && isFileName(words)) { p.push(`the raw name of a file as a caption or an alt text: "${words.slice(0, 80)}"`); break; }
  }
  // Text that was escaped twice shows its entity to the visitor (`&quot;` on the page). The cause is in a template.
  const twice = /&amp;(?:quot|amp|lt|gt|#\d+|#x[0-9a-f]+);/i.exec(html);
  if (twice) p.push(`text that is escaped twice: "${html.slice(Math.max(0, twice.index - 30), twice.index + twice[0].length)}"`);
  // The content security policy allows no inline style and no inline script.
  if (/<style[\s>]/.test(html)) p.push('a <style> element (inline styles are not allowed)');
  if (/<[a-z][^>]*\sstyle="/.test(html)) p.push('a style attribute (inline styles are not allowed)');
  if (/<[a-z][^>]*\son[a-z]+="/.test(html)) p.push('an inline event handler');
  for (const m of html.matchAll(/<script\b([^>]*)>/g)) {
    if (!/\ssrc="/.test(m[1]) && !/type="application\/ld\+json"/.test(m[1])) { p.push('an inline script'); break; }
  }
  const ids = new Set<string>();
  for (const m of html.matchAll(/\sid="([^"]*)"/g)) {
    if (ids.has(m[1])) { p.push(`the id "${m[1]}" is used twice`); break; }
    ids.add(m[1]);
  }
  for (const m of html.matchAll(/\s(?:aria-labelledby|aria-describedby|for)="([^"]*)"/g)) {
    for (const id of m[1].split(/\s+/)) if (id && !ids.has(id)) { p.push(`a reference to the missing id "${id}"`); }
  }
  for (const m of html.matchAll(/\shref="#([^"]+)"/g)) {
    if (!ids.has(m[1])) { p.push(`a link to the missing anchor "#${m[1]}"`); break; }
  }
  if (/<a\b[^>]*>\s*<\/a>/.test(html)) p.push('a link with no text');
  const noindex = /<meta name="robots" content="noindex">/.test(html);
  const canonical = /<link rel="canonical" href="([^"]*)">/.exec(html);
  if (file === '404.html') {
    if (!noindex) p.push('the "not found" page must carry noindex');
  } else {
    // Which pages wait, and that no other does, is the check `inside` (faith.ts).
    if (noindex && !mayWait(file)) p.push('noindex on a page of the museum; every page is open to search engines');
    const want = `${origin}/${file.replace(/index\.html$/, '')}`;
    if (!canonical) p.push('no canonical link');
    else if (canonical[1] !== want) p.push(`the canonical link is ${canonical[1]}, expected ${want}`);
  }
  // Language of parts (WCAG 3.1.2): a word in another script stands inside an element that names its language,
  // so a screen reader changes its voice and the browser chooses the right typeface.
  const body = html.slice(html.indexOf('<body'));
  const text = withoutLangElements(body.replace(/<script\b[\s\S]*?<\/script>/g, '')).replace(/<[^>]*>/g, ' ');
  const stray = ANY_SCRIPT.exec(text);
  if (stray) p.push(`text in another script with no lang: "${text.slice(stray.index, stray.index + 30).trim()}"`);
  p.push(...scriptFaults(body));
  if (!/<main id="main"/.test(html)) p.push('no <main id="main">');
  if (!/<a class="skip" href="#main">/.test(html)) p.push('no "Skip to content" link');
  return p;
}

/**
 * What the rule of the pictures says about a picture that is not shown like the others, by the base of its files: `hidden` (a flag hides it for good),
 * `person` (the rule holds it back without a flag of its own: a record that is never shown, a net, a word of the modern dead, a refusal), `waits` (for
 * a look or a review mark, or the museum shows no human remains) and `veiled`. A record that never has a preview card stands here by the address of
 * the card (`card:person/<slug>`). The pages of the records that are never shown are in never-shown.ts.
 */
export type PictureRules = Map<string, 'hidden' | 'veiled' | 'waits' | 'person'>;

export function pictureRules(by: { rule: Pick<PictureRule, 'of' | 'noCard'>; recs: Iterable<One> } = museumRule()): PictureRules {
  const rules: PictureRules = new Map();
  for (const r of by.recs) {
    if (!r.id.startsWith('media/')) { if (underCaution(r) || by.rule.noCard(r.id)) rules.set(`card:${r.id}`, 'hidden'); continue; }
    const base = baseOf(r);
    if (!base) continue;
    // The rule of the pictures says how each one stands (tools/safety/pictures/rule.ts): the flag of the picture is one reason among several.
    const v = by.rule.of(r.id);
    if (v.state === 'never') rules.set(base, v.why === 'flag' ? 'hidden' : 'person');
    else if (v.state === 'waiting' || v.state === 'none') rules.set(base, 'waits');
    else if (v.state === 'veiled') rules.set(base, 'veiled');
  }
  return rules;
}

/**
 * The header of a page without the marks that may differ from page to page: `aria-current="page"` on the link to this very page, and `aria-current="true"` on
 * the link to the page above it (a chapter below "Chapters"). Every other value is a difference.
 */
export const sharedHeader = (html: string): string | undefined => /<header class="site-head">[\s\S]*?<\/header>/.exec(html)?.[0].replace(/ aria-current="(?:page|true)"/g, '');

const EMPTY_TAG = /<(\/?)(nav|ul|ol|dl|li|dt|dd|a)\b[^>]*>/g;
/**
 * The landmarks and lists of a page that hold nothing: a `<nav>` with no link, a `<ul>` or an `<ol>` with no `<li>`,
 * a `<dl>` with no `<dt>` or `<dd>`. A screen reader announces each of them ("navigation", "list, 0 items") and
 * then has nothing to read. A template that has nothing to list prints no list: it says so in a sentence, or it
 * prints nothing. Returns the opening tag of each empty element.
 */
export function emptyProblems(html: string): string[] {
  const out: string[] = [];
  const stack: { tag: string; has: boolean; open: string }[] = [];
  // An item belongs to the nearest list that is open; a link counts for every `<nav>` around it.
  const fill = (tags: string[], all = false) => {
    for (let i = stack.length - 1; i >= 0; i--) if (tags.includes(stack[i].tag)) { stack[i].has = true; if (!all) return; }
  };
  for (const m of html.replace(/<script\b[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, '').matchAll(EMPTY_TAG)) {
    const [whole, close, tag] = m;
    if (tag === 'li') { if (!close) fill(['ul', 'ol']); continue; }
    if (tag === 'dt' || tag === 'dd') { if (!close) fill(['dl']); continue; }
    if (tag === 'a') { if (!close && /\shref="/.test(whole)) fill(['nav'], true); continue; }
    if (!close) { stack.push({ tag, has: false, open: whole }); continue; }
    // The closing tag ends the nearest open element of its name.
    let at = stack.length - 1;
    while (at >= 0 && stack[at].tag !== tag) at--;
    if (at < 0) continue;
    const [top] = stack.splice(at, 1);
    if (!top.has) out.push(`${top.open} holds ${tag === 'nav' ? 'no link' : tag === 'dl' ? 'no term and no value' : 'no item'}: print no empty ${tag === 'nav' ? 'landmark' : 'list'}`);
  }
  return out;
}

/** The links of a page that lead to a place inside another page, or inside itself by its full address: the address and the place, each pair once. */
export function fragmentLinks(html: string): [path: string, fragment: string][] {
  const seen = new Set<string>();
  const out: [string, string][] = [];
  for (const m of html.matchAll(/\shref="(\/[^"#?]*)(?:\?[^"#]*)?#([^"]+)"/g)) {
    // A fragment that begins with ":~:" asks the browser to find words on the page, and "q=" asks the search page: they name no element.
    if (/^(?::~:|q=)/.test(m[2]) || seen.has(`${m[1]}#${m[2]}`)) continue;
    seen.add(`${m[1]}#${m[2]}`);
    let fragment = m[2].replace(/&amp;/g, '&');
    try { fragment = decodeURIComponent(fragment); } catch { /* The fragment stays as it is written, and no element has such an id. */ }
    out.push([m[1], fragment]);
  }
  return out;
}

/** The ids of a page: the places that a link can lead to. */
export function idsOf(html: string): Set<string> {
  const ids = new Set<string>();
  for (const m of html.matchAll(/\sid="([^"]*)"/g)) ids.add(m[1]);
  return ids;
}

/**
 * The links that lead to a place which its page does not have ("/land/#h-regions" when the Land hall has no list
 * of regions). `idsOfFile` gives the ids of a built file ("land/index.html"), or undefined when the build did not
 * make it: a missing page is reported by the check of the addresses, once.
 */
export function fragmentProblems(links: { file: string; path: string; fragment: string }[], redirects: Record<string, string>, idsOfFile: (file: string) => Set<string> | undefined): Problem[] {
  const problems: Problem[] = [];
  for (const { file, path, fragment } of links) {
    const fileOf = (address: string) => (address.endsWith('/') ? `${address.slice(1)}index.html` : address.slice(1));
    // An address that is a redirect leads to another page: the place must be on that page.
    const to = idsOfFile(fileOf(path)) === undefined && path in redirects ? redirects[path] : path;
    // A file that is no page has no places inside it, and the folders that this build does not make are not read.
    if (NOT_BUILT.some((x) => to.startsWith(x)) || !fileOf(to).endsWith('.html')) continue;
    const ids = idsOfFile(fileOf(to));
    if (ids && !ids.has(fragment)) problems.push({ file, message: `a link to ${path}#${fragment}, and the page ${to} has no element with the id "${fragment}": print the link only when its target is built` });
  }
  return problems;
}

/**
 * The pictures of a page that break a rule: a picture of a prophet or a Companion stands on no page, in no form;
 * a picture of human remains stands only inside its notice, which the visitor opens. Its blurred preview can stand anywhere.
 */
export function pictureProblems(html: string, rules: PictureRules): string[] {
  if (!rules.size || !html.includes('/media/')) return [];
  const p = new Set<string>();
  // A preview card goes into chats, where no notice stands before it.
  for (const m of html.matchAll(/\/media\/cards\/([\w./-]+?)\.jpg/g)) if (rules.has(`card:${m[1]}`)) p.add(`the preview card of ${m[1]} is on the page, and the record is never shown in a picture or shows human remains`);
  const open = html.replace(/<figure class="[^"]*\bm-veil\b[^"]*">[\s\S]*?<\/figure>/g, '');
  for (const [text, inNotice] of [[html, true], [open, false]] as const) {
    for (const m of text.matchAll(/\/media\/([\w./-]+?)-(\d+|veil)\.[a-z0-9]+/g)) {
      const rule = rules.get(m[1]);
      if (rule === 'waits') p.add(`the picture ${m[1]} stands on the page, and it waits for a look or for a review mark that it does not have (who looked, and when)`);
      if (rule === 'person') p.add(`the picture ${m[1]} is never shown by the rule of the pictures (a record that is never shown, a net, a word of the modern dead), and stands on the page without its flag and without a line in content/reviews/media.json`);
      if (rule === 'hidden') p.add(`the picture ${m[1]} is flagged prophet-depiction or modern-dead and stands on the page`);
      else if (rule === 'veiled' && !inNotice && m[2] !== 'veil') p.add(`the picture ${m[1]} shows human remains and stands outside its notice`);
    }
  }
  return [...p];
}

/** The scripts that a page loads: the ones in its markup, and those that they import with a fixed address (`import … from './x.js'`). An `import()` is loaded later, on demand, and does not count. */
export function scriptsOf(html: string, read: (path: string) => string | undefined): { paths: string[]; foreign: string[]; missing: string[] } {
  const paths = new Set<string>();
  const foreign: string[] = [];
  const missing: string[] = [];
  const visit = (path: string) => {
    if (paths.has(path)) return;
    paths.add(path);
    const code = read(path);
    if (code === undefined) { missing.push(path); return; }
    for (const m of code.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|[;}\n])\s*(?:import|export)\s*(?:[\w*$\s{},]+?\s*from\s*)?["']([^"']+)["']/g)) {
      if (/^(?:\.{0,2}\/)/.test(m[1]!)) visit(posix.resolve(posix.dirname(path), m[1]!)); else foreign.push(m[1]!);
    }
  };
  for (const m of html.matchAll(/<script\b[^>]*\ssrc="([^"]*)"/g)) { const src = pathOfUrl(m[1]!); if (/^\/(?!\/)/.test(src)) visit(src); else foreign.push(m[1]!); }
  return { paths: [...paths].sort(), foreign, missing };
}
/** The budget of the scripts of one page in bytes, as the museum states it, or what is wrong with it. */
export function scriptBudget(budgets: unknown): number | string {
  const n = (budgets as { scripts?: unknown } | undefined)?.scripts;
  return Number.isSafeInteger(n) && (n as number) > 0 ? n as number : 'the museum states no budget for the scripts of one page: "budgets": { "scripts": <bytes> }';
}

/** Reads the build once. Every check of this file reports its own part. */
function scan(): Promise<Found> { return cache ??= readBuild(); }
async function readBuild(): Promise<Found> {
  const found = { ...Object.fromEntries(PARTS.map((k) => [k, []])), notes: {} } as unknown as Found;
  if (!existsSync(join(DIST, 'index.html'))) {
    for (const k of PARTS) found[k].push({ file: 'dist/', message: 'the site is not built; run `npm run build` first' });
    return found;
  }
  const files: string[] = [];
  walk(DIST, '', files);
  files.sort();
  const have = new Set(files);
  const packedApi = packedRecords(files, (file) => readFileSync(join(DIST, file), 'utf8'));
  const { origin } = hosting().environments.production;
  const redirects = JSON.parse(readFileSync(join(DIST, '_meta', 'redirects.json'), 'utf8')).map as Record<string, string>;
  // The deploy tools write the manifest as the last step of a build (tools/deploy/manifest.mjs).
  const listed = join(DIST, '_meta', 'manifest.json');
  const manifest = existsSync(listed) ? JSON.parse(readFileSync(listed, 'utf8')).files as Record<string, { h: string; n: number }> : undefined;
  if (!manifest) found.manifest.push({ file: 'dist/_meta/manifest.json', message: 'the build has no manifest, so nothing can be published from it' });

  const exists = (path: string): boolean => {
    if (NOT_BUILT.some((x) => path.startsWith(x))) return true;
    const rel = path.slice(1);
    if (path.endsWith('/')) return have.has(`${rel}index.html`) || path in redirects;
    return have.has(rel) || packedApi.has(rel);
  };
  const locked = new Set(lockLines(readLock() ?? ''));
  const rules = pictureRules();
  // The pages of the records that no preview card shows: at the address of the class, or where its redirect leads.
  const cardless = new Set([...rules.keys()].filter((k) => k.startsWith('card:')).map((k) => classAddress(k.slice(5))).map((url) => (have.has(`${url.slice(1)}index.html`) ? url : redirects[url] ?? url)));
  const orderOf = kitOrder(await loadMuseum());
  // The records as the kit places them: a page can stand at an address of the museum's own (`standsFor`).
  const store = await builtStore();
  const neverShown = neverShownOf(store);
  // A picture of a person who is never shown stands on no page, whether or not the picture carries a flag of its own.
  const withheld = withheldOf(store.byId.values(), ruleOf(store));
  const named = namer(withheld, store.byId.values());
  // Each preview card is read once, and a fault of it is reported with the first page that names it. The cards of the records are in the bucket: the media index names them, and their bytes are read where the machine has them.
  const cards = new Set<string>();
  const packed = new Set(readIndex().lines.map((l) => l.k));
  let unread = 0;
  const faultOfCard = (path: string): string | undefined => {
    if (cards.has(path)) return undefined;
    cards.add(path);
    const file = [join(DIST, path), ...(path.startsWith('/media/') ? [join(WORK, path)] : [])].find((x) => existsSync(x));
    if (file) return cardFault(readFileSync(file));
    if (!path.startsWith('/media/')) return 'is not in the build';
    if (!packed.has(path.slice('/media/'.length))) return 'is not in the media index (derived/media)';
    unread++;
    return undefined;
  };
  const budget = scriptBudget(config().budgets);
  if (typeof budget === 'string') found.weight.push({ file: 'museum.json', message: budget });
  const code = new Map<string, string | undefined>();
  const codeOf = (path: string) => { if (!code.has(path)) code.set(path, have.has(path.slice(1)) ? readFileSync(join(DIST, path), 'utf8') : undefined); return code.get(path); };
  /** Pages that load the same scripts are reported once, by the first of them. */
  const loads = new Set<string>();
  const fills = new Map<string, string>();
  const pages: string[] = [];
  const unlisted = new Set<string>();
  // The links that lead to a place inside a page: the page that links, the page it leads to, and the place there.
  const fragments: { file: string; path: string; fragment: string }[] = [];
  // Two pages with one title are two tabs, two bookmarks and two answers of a search engine that nobody can tell apart.
  const titles = new Map<string, string>();
  let footer: string | undefined;
  let header: string | undefined;
  let footerFile = '';
  for (const f of files) {
    const full = join(DIST, f);
    const buf = readFileSync(full);
    // The manifest lists every file except the build's own notes under _meta/ (tools/deploy/manifest.mjs).
    if (manifest && !f.startsWith('_meta/')) {
      const m = manifest[f];
      if (!m) found.manifest.push({ file: `dist/${f}`, message: 'the file is not in the manifest' });
      else if (m.n !== buf.length || m.h !== createHash('sha256').update(buf).digest('hex')) {
        found.manifest.push({ file: `dist/${f}`, message: 'the size or the hash in the manifest does not match the file' });
      }
    }
    for (const message of leaksIn(f, buf, named)) found.images.push({ file: `dist/${f}`, message });
    if (!f.endsWith('.html')) continue;
    const html = buf.toString('utf8');
    const file = `dist/${f}`;
    if (f !== '404.html') { pages.push('/' + f.replace(/index\.html$/, '')); if (html.includes('<meta name="robots" content="noindex">')) unlisted.add(pages.at(-1)!); }
    for (const message of pageProblems(f, html, origin)) found.html.push({ file, message });
    for (const message of headProblems(html, orderOf)) found.head.push({ file, message });
    const address = `/${f.replace(/index\.html$/, '')}`;
    for (const card of cardsOf(html, origin)) {
      const fault = faultOfCard(card);
      if (fault) found.head.push({ file, message: `the preview card ${card} ${fault}` });
      if (cardless.has(address) && card.startsWith('/media/')) found.head.push({ file, message: `the record is under a caution (a flag, or an editorial frame), and its page names the picture card ${card}: it takes the card of the museum` });
    }
    for (const name of fillsOf(html)) if (!fills.has(name)) fills.set(name, address);
    const markup = [...html.matchAll(/<script\b[^>]*\ssrc="[^"]*"/g)].join();
    if (markup && !loads.has(markup)) {
      loads.add(markup);
      const { paths, foreign, missing } = scriptsOf(html, codeOf);
      const bytes = paths.reduce((n, x) => n + Buffer.byteLength(codeOf(x) ?? ''), 0);
      if (typeof budget === 'number' && bytes > budget) found.weight.push({ file, message: `the page loads ${bytes} bytes of scripts (${paths.join(', ')}); the budget of the museum is ${budget}` });
      for (const x of foreign) found.weight.push({ file, message: `the script ${x} is no file of the site, so nobody can measure it` });
      for (const x of missing) found.weight.push({ file, message: `the page loads the script ${x}, which the build did not make` });
    }
    // A piece of a text keeps the whole text in memory: the copy lets the page go, and 140,000 pages with it.
    const title = Buffer.from(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '').toString();
    const twin = titles.get(title);
    if (twin) found.html.push({ file, message: `the title "${title.slice(0, 120)}" is also the title of ${twin}` });
    else titles.set(title, file);
    for (const message of pictureProblems(html, rules)) found.images.push({ file, message });
    for (const message of neverShownProblems(html, address, neverShown, origin)) found.images.push({ file, message });
    for (const message of emptyProblems(html)) found.empty.push({ file, message });
    for (const [path, fragment] of fragmentLinks(html)) fragments.push({ file, path: String(path), fragment: String(fragment) });
    if (buf.length > LIMITS.page) found.weight.push({ file, message: `the page is ${buf.length} bytes; the limit is ${LIMITS.page}` });
    const seen = new Set<string>();
    for (const m of html.matchAll(/\s(?:href|src)="(\/[^"#?]*)[^"]*"/g)) {
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      // An address that the museum gave a record itself has no class in it: the list of its own addresses knows it.
      if (!exists(m[1])) found.links.push({ file, message: `a link to ${m[1]}, which the build did not make`, ...(locked.has(m[1]!) ? { lost: true } : {}) });
    }
    for (const m of html.matchAll(/\ssrcset="([^"]*)"/g)) {
      for (const part of m[1].split(',')) {
        const url = part.trim().split(/\s+/)[0];
        if (url.startsWith('/') && !exists(url)) found.links.push({ file, message: `a picture source ${url}, which the build did not make` });
      }
    }
    // The shared parts must be the same on every page, or one change would rewrite every page for no reason.
    const foot = /<footer class="site-foot">[\s\S]*?<\/footer>/.exec(html)?.[0];
    const head = sharedHeader(html);
    if (!foot || !head) { found.shell.push({ file, message: 'the page has no header or no footer' }); continue; }
    if (footer === undefined) { footer = foot; header = head; footerFile = file; }
    else if (foot !== footer) found.shell.push({ file, message: `the footer differs from the footer of ${footerFile}` });
    else if (head !== header) found.shell.push({ file, message: `the header differs from the header of ${footerFile}` });
  }
  // A link to a place inside a page ("/land/#h-regions") leads there only when the page has an element with that id.
  // The pages that such links lead to are few: each is read once more, and only its ids are kept.
  const idsOfPage = new Map<string, Set<string> | undefined>();
  found.links.push(...fragmentProblems(fragments, redirects, (target) => {
    if (!idsOfPage.has(target)) idsOfPage.set(target, have.has(target) ? idsOf(readFileSync(join(DIST, target), 'utf8')) : undefined);
    return idsOfPage.get(target);
  }));
  for (const f of Object.keys(manifest ?? {})) if (!have.has(f)) found.manifest.push({ file: `dist/${f}`, message: 'the manifest names a file that is not there' });
  for (const [from, to] of Object.entries(redirects)) {
    if (!exists(to)) found.links.push({ file: 'dist/_meta/redirects.json', message: `${from} redirects to ${to}, which the build did not make`, ...(locked.has(to) ? { lost: true } : {}) });
    if (have.has(`${from.slice(1)}index.html`)) found.links.push({ file: 'dist/_meta/redirects.json', message: `${from} is both a page and a redirect` });
  }

  // Styles and scripts.
  const sizeOf = (f: string) => (have.has(f) ? statSync(join(DIST, f)).size : 0);
  const css = sizeOf('assets/site.css');
  if (!css) found.weight.push({ file: 'dist/assets/site.css', message: 'the stylesheet is missing' });
  if (css > LIMITS.css) found.weight.push({ file: 'dist/assets/site.css', message: `the stylesheet is ${css} bytes; the limit is ${LIMITS.css}` });
  // A stylesheet that only some pages load (the stories, the atlas) has the same limit of its own.
  for (const f of have) {
    if (!/^assets\/[a-z-]+\.css$/.test(f) || f === 'assets/site.css') continue;
    if (sizeOf(f) > LIMITS.css) found.weight.push({ file: `dist/${f}`, message: `the stylesheet is ${sizeOf(f)} bytes; the limit is ${LIMITS.css}` });
  }

  // Sitemaps and robots.txt: every page is in exactly one sitemap, and nothing is closed to crawlers.
  const inMaps = new Map<string, number>();
  for (const f of files.filter((x) => x.startsWith('sitemaps/'))) {
    for (const m of readFileSync(join(DIST, f), 'utf8').matchAll(/<loc>([^<]*)<\/loc>/g)) {
      const path = m[1].startsWith(origin) ? m[1].slice(origin.length) : m[1];
      inMaps.set(path, (inMaps.get(path) ?? 0) + 1);
    }
  }
  const pageSet = new Set(pages);
  for (const pth of unlisted) if (inMaps.has(pth)) found.sitemaps.push({ file: 'dist/sitemaps/', message: `${pth} asks search engines to wait and is in a sitemap` });
  for (const pth of pages) if (!unlisted.has(pth) && inMaps.get(pth) !== 1) found.sitemaps.push({ file: 'dist/sitemaps/', message: `${pth} is in ${inMaps.get(pth) ?? 0} sitemaps; it must be in one` });
  for (const pth of inMaps.keys()) if (!pageSet.has(pth)) found.sitemaps.push({ file: 'dist/sitemaps/', message: `${pth} is in a sitemap but is not a page` });
  const index = have.has('sitemap.xml') ? readFileSync(join(DIST, 'sitemap.xml'), 'utf8') : '';
  for (const f of files.filter((x) => x.startsWith('sitemaps/'))) if (!index.includes(`${origin}/${f}`)) found.sitemaps.push({ file: 'dist/sitemap.xml', message: `${f} is not in the sitemap index` });
  const robots = have.has('robots.txt') ? readFileSync(join(DIST, 'robots.txt'), 'utf8') : '';
  if (!/^User-agent: \*$/m.test(robots) || !/^Allow: \/$/m.test(robots)) found.sitemaps.push({ file: 'dist/robots.txt', message: 'robots.txt must allow every crawler' });
  if (!/^Content-Signal: ai-train=yes, search=yes, ai-input=yes$/m.test(robots)) found.sitemaps.push({ file: 'dist/robots.txt', message: 'robots.txt must carry the Content-Signal line that lets AI in' });
  if (/^Disallow: \S/m.test(robots)) found.sitemaps.push({ file: 'dist/robots.txt', message: 'robots.txt closes a path to crawlers' });
  if (!robots.includes(`Sitemap: ${origin}/sitemap.xml`)) found.sitemaps.push({ file: 'dist/robots.txt', message: 'robots.txt does not name the sitemap' });
  if (!have.has('llms.txt')) found.sitemaps.push({ file: 'dist/llms.txt', message: 'llms.txt is missing' });
  if (unread) found.notes.head = `${unread} preview cards of records are in the media index and not on this machine, so their size was not read`;

  // The parts that a script fills, the page that says how the museum was made, and the addresses.
  const list = readCheckPages();
  const pageAt = (url: string) => (pageSet.has(url) ? readFileSync(join(DIST, url, 'index.html'), 'utf8') : undefined);
  if (!list) for (const k of ['fills', 'method'] as const) found[k].push({ file: CHECK_PAGES, message: 'the museum has no such file: it names one address of every page family, and the parts that a script fills' });
  else {
    for (const message of fillsFaults(fills, list, pageSet, (url) => fillsOf(pageAt(url) ?? ''))) found.fills.push({ file: CHECK_PAGES, message });
    const method = list.families?.method;
    const html = method === undefined ? undefined : pageAt(pathOfUrl(method));
    if (method === undefined) found.method.push({ file: CHECK_PAGES, message: '"families" names no page of the family "method": the page that says how the museum was made' });
    else if (html === undefined) found.method.push({ file: CHECK_PAGES, message: `the method page ${method} is no page of the build` });
    else if (!saysWhoBuilt(html)) found.method.push({ file: `dist${pathOfUrl(method)}index.html`, message: 'the page does not say who made the museum: one sentence must say that AI agents (or AI models) built or wrote the museum' });
  }
  const classes = schema('classes').classes as Record<string, { page?: boolean }>;
  const ids: string[] = [];
  const waiting = waitingPages();
  for (const { rec } of records()) if (classes[rec.id.slice(0, rec.id.indexOf('/'))]?.page !== false && !waiting.has(rec.id)) ids.push(rec.id);
  for (const s of loadStories()) if (!waiting.has(`story/${s.slug}`)) ids.push(`story/${s.slug}`);
  for (const message of classAddressFaults(ids, pageSet, redirects)) found.classPaths.push({ file: 'dist/_meta/redirects.json', message });
  const atClass = new Set(ids.map(classAddress));
  const own = ownAddresses(pages, (url) => atClass.has(url), (url) => /\srel="prev"/.test(pageAt(url) ?? ''));
  const waits = waitingAddresses(missingOf([...locked], pageSet, redirects));
  for (const message of lockFaults([...locked], own.addresses, pageSet, redirects, waits)) found.addresses.push({ file: LOCK, message, ...(message.startsWith('the address ') ? { lost: true } : {}) });
  found.notes.addresses = `${own.addresses.length} addresses${own.later ? `; ${own.later} later pages of lists are not locked` : ''}${waits.size ? `; without a page while theirs wait for a second reader: ${[...waits].join(', ')}` : ''}`;
  return found;
}

/** One part of the scan, with its note on the check. */
const part = (k: (typeof PARTS)[number]): Check['run'] => async function (this: Check) { const found = await scan(); this.note = found.notes[k]; return found[k]; };
export const htmlCheck: Check = { name: 'html', about: 'every built page is well formed: a title of its own, one h1, headings in order, alt text, no inline code', run: part('html') };
export const headCheck: Check = { name: 'head', about: 'the head of every page has the elements of the head of the kit in their order; <html> has lang and dir; every preview card is a JPEG of 1200 × 630', run: part('head') };
export const linksCheck: Check = { name: 'links', about: 'every link inside the site leads to a page that the build made, and to a place that the page has', run: part('links') };
export const emptyCheck: Check = { name: 'empty', about: 'no built page holds an empty landmark or list: a nav without a link, a list without an item', run: part('empty') };
export const imagesCheck: Check = { name: 'images', about: 'no picture of a prophet or a Companion is shown, and none of a person who is never shown, whatever the markup; human remains stand behind their notice; the open data, the search, the sitemap and llms.txt name no withheld picture', run: part('images') };
export const weightCheck: Check = { name: 'weight', about: 'pages, the stylesheets and all scripts and typefaces that a page loads are inside their budgets', async run() { return [...(await scan()).weight, ...fontWeight()]; } };
export const shellCheck: Check = { name: 'shell', about: 'the header and the footer are the same on every page', run: part('shell') };
export const sitemapsCheck: Check = { name: 'sitemaps', about: 'every page is in one sitemap and open to every crawler', run: part('sitemaps') };
export const manifestCheck: Check = { name: 'manifest', about: 'the manifest names every built file with its size and hash', run: part('manifest') };
export const fillsCheck: Check = { name: 'fills', about: 'every part of a page that a script fills (data-fills) has its three states in site/check-pages.json', run: part('fills') };
export const methodCheck: Check = { name: 'method', about: 'the page that says how the museum was made says that AI agents built it', run: part('method') };
export const lockCheck: Check = { name: 'addresses', about: `every address of ${LOCK} is a page or a redirect, and every page that is not of a record is in it`, run: part('addresses') };
export const classAddressCheck: Check = { name: 'class-paths', about: 'every record answers at /<class>/<slug>/, with its page or with a redirect to a page', run: part('classPaths') };
export const BUILT: Check[] = [htmlCheck, headCheck, linksCheck, emptyCheck, imagesCheck, weightCheck, shellCheck, sitemapsCheck, manifestCheck, fillsCheck, methodCheck, lockCheck, classAddressCheck, CLAIMS_CHECK];
