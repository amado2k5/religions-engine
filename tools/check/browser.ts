// Checks that need a real browser: accessibility (axe-core, WCAG 2.2 AA), and every layout at many screen sizes, from a
// small phone to a 4K projector, in both themes, with and without JavaScript. In Chromium it also measures how much each
// page moves while it comes over a slow network with late pictures. Every page that a script fills is looked at in three
// states: the service answers, it answers with nothing, and it is away. The ring of the keyboard focus is never covered by
// a neighbour (focus-ring.ts). What a visitor can open (a note, a menu, a <details>) is opened on a phone, a tablet and a
// laptop, a few of each kind on each page, and measured again (what-opens.ts).
//
//   museum build && museum check:browser [--quick] [--dist <folder>] [--only /place/x/,/search/] [--visitors 4]
//                                        [--engine chromium|webkit|firefox]
//
// --visitors is the number of pages that are open at the same time.
// --only looks at the named pages alone, after a repair. A merge needs the whole list.
// --engine: CI runs chromium; run the other two (webkit is the engine of Safari and of every browser on an iPhone) before a
// launch and after a change of the style sheets. Install a browser with
//   PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install chromium
// (without the variable the installer removes the browsers of other projects on the same machine).
//
// The museum names the pages in site/check-pages.json: one address of every page family that its build makes, and the
// parts that a script fills (check-pages.ts). A family that is missing from the file is a finding.
import { createServer, type Server } from 'node:http';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium, firefox, webkit, type Browser, type BrowserContext, type Page } from 'playwright';
import { pageListFaults, pathOfUrl, readCheckPages, SERVICES, type Scripted } from './check-pages.ts';
import { waitingAddresses } from './waiting.ts';
import { focusRingFaults } from './focus-ring.ts';
import { openingFaults } from './what-opens.ts';
import { DIST, ROOT } from './lib.ts';

export const SIZES: [string, number, number][] = [
  ['small phone', 320, 568], ['phone', 360, 740], ['phone', 390, 844], ['large phone', 430, 932],
  ['small phone on its side', 740, 360], ['phone on its side', 844, 390], ['tablet', 768, 1024], ['tablet on its side', 1024, 768],
  ['small laptop', 1280, 720], ['laptop', 1366, 768], ['laptop', 1440, 900], ['desktop or TV', 1920, 1080],
  ['large desktop', 2560, 1440], ['4K projector', 3840, 2160],
];

/** The sizes at which each state of a scripted page is looked at: a phone, the two low wide phones and a laptop. */
export const STATE_SIZES: readonly (readonly [number, number])[] = [[390, 844], [740, 360], [844, 390], [1440, 900]];
/** The widths of `SIZES` that are looked at without JavaScript: small phones, the two low wide phones, a tablet, a small laptop and a large screen. */
export const NO_SCRIPT_WIDTHS: readonly number[] = [320, 360, 740, 844, 768, 1280, 1920];

export type State = 'answer' | 'empty' | 'away';
export const STATES: State[] = ['answer', 'empty', 'away'];
/** The address and the interception of one state: `reply` stands in the place of the service, `null` closes it, `undefined` lets it answer. */
export function stateOf(s: Scripted, state: State): { url: string; reply: { body: unknown } | null | undefined } {
  if (state === 'away') return { url: s.page, reply: null };
  if (state === 'empty') return { url: s.empty ?? s.page, reply: s.reply?.empty === undefined ? undefined : { body: s.reply.empty } };
  return { url: s.page, reply: s.reply?.answer === undefined ? undefined : { body: s.reply.answer } };
}

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.jpg': 'image/jpeg', '.png': 'image/png' };

export type Site = { base: string; server: Server; /** How long a picture waits, in milliseconds. */ late: { pictures: number } };
/**
 * Serves a built site on a free local port. The pictures are not in it (they are in the bucket). Each page says how large
 * its pictures are, so the server remembers that and answers with an empty picture of the same shape: a page is measured
 * with its pictures in place.
 */
/** Every address of the build. The sitemap leaves out the pages that ask search engines to wait, and they are looked at too. */
const builtUrls = (dist: string): Set<string> => new Set(readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((f) => f === 'index.html' || f.endsWith('/index.html')).map((f) => `/${f.slice(0, -'index.html'.length)}`));

export async function serveSite(dist: string): Promise<Site> {
  const pictures = new Map<string, [string, string]>();
  const late = { pictures: 0 };
  const remember = (html: string): void => {
    for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
      const [w, h] = [/\bwidth="(\d+)"/.exec(tag)?.[1], /\bheight="(\d+)"/.exec(tag)?.[1]];
      if (w && h) for (const [url] of tag.matchAll(/\/media\/[^\s"]+/g)) if (!pictures.has(url)) pictures.set(url, [w, h]);
    }
  };
  const server = createServer((req, res) => {
    let path = '/';
    try { path = decodeURIComponent((req.url ?? '/').split('?')[0]!); } catch { /* A wrong address answers 404 below. */ }
    // No service stands behind this check: its address answers as the site Worker does when the service is away.
    if (path.startsWith('/api/')) { res.writeHead(503, { 'content-type': 'application/json' }); res.end('{"error":"the service is away"}'); return; }
    if (path.endsWith('/')) path += 'index.html';
    const file = join(dist, normalize(path));
    const size = pictures.get(path);
    if (size && !existsSync(file)) {
      // A real picture is large and comes after the words, so a page without room for it is found.
      setTimeout(() => {
        res.writeHead(200, { 'content-type': 'image/svg+xml' });
        res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="${size[0]}" height="${size[1]}"><rect width="100%" height="100%" fill="#777"/></svg>`);
      }, late.pictures);
      return;
    }
    if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
      res.end(existsSync(join(dist, '404.html')) ? readFileSync(join(dist, '404.html')) : 'not found');
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    const body = readFileSync(file);
    if (extname(file) === '.html') remember(body.toString('utf8'));
    res.end(body);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  return { base: `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`, server, late };
}

export type Finding = { page: string; where: string; message: string };
/** Layout problems of the page as it is now. The code that runs in the page is in in-page.js. */
const IN_PAGE = readFileSync(join(import.meta.dirname, 'in-page.js'), 'utf8');
const layoutProblems = (page: Page): Promise<string[]> => page.evaluate(IN_PAGE) as Promise<string[]>;

/** The most that a page may move while it loads: Chromium's layout shift (0 is still; 0.1 is the limit that web.dev calls good). */
export const STILL = 0.1;
/** The slow network: 150 ms for each request, and every picture half a second late. */
export const SLOW = { latency: 150, pictures: 500, down: 1_250_000, up: 500_000 };
const WATCH = `window.__moves = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__moves.push([e.value, e.sources.slice(0, 3).map((s) => {
  const el = s.node?.nodeType === 1 ? s.node : s.node?.parentElement; return (el ? el.localName + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : '') : '?') + ' from ' + Math.round(s.previousRect.y) + ' to ' + Math.round(s.currentRect.y); }).join(', ')]); }).observe({ type: 'layout-shift', buffered: true });`;

/** A page of a visitor with a slow network, that writes down every movement of the page. Chromium only. */
async function slowPage(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.addInitScript(WATCH);
  const wire = await context.newCDPSession(page);
  await wire.send('Network.enable');
  await wire.send('Network.emulateNetworkConditions', { offline: false, latency: SLOW.latency, downloadThroughput: SLOW.down, uploadThroughput: SLOW.up });
  return page;
}
/** How much the page has moved, in words, when it is more than the limit. */
async function movement(page: Page): Promise<string | undefined> {
  const moves = await page.evaluate('window.__moves ?? []') as [number, string][];
  const sum = moves.reduce((a, [v]) => a + v, 0);
  return sum > STILL ? `the page moves while it loads (${sum.toFixed(2)}, the limit is ${STILL}); most of all: ${moves.sort((a, b) => b[0] - a[0])[0]![1]}` : undefined;
}

/**
 * One page that a script fills, in its three states, at the sizes of `STATE_SIZES`. In each state the script must finish, the
 * part that it fills must hold words that can be seen, the page keeps its heading and its layout, no error is thrown, and
 * (in Chromium, over a slow network) nothing jumps.
 */
export async function lookAtStates(browser: Browser, base: string, s: Scripted, slow = browser.browserType().name() === 'chromium', wait = 20_000): Promise<Finding[]> {
  const findings: Finding[] = [];
  for (const state of STATES) {
    const { url, reply } = stateOf(s, state);
    for (const [w, hgt] of STATE_SIZES) {
      const context = await browser.newContext({ colorScheme: 'dark', viewport: { width: w, height: hgt }, serviceWorkers: 'block' });
      const add = (message: string) => findings.push({ page: url, where: `the service "${s.service}" ${{ answer: 'answers', empty: 'answers with nothing', away: 'is away' }[state]}, ${w}×${hgt}`, message });
      try {
        const page = slow ? await slowPage(context) : await context.newPage();
        page.on('pageerror', (e) => add(`the script stops with an error: ${e.message.split('\n')[0]}`));
        let asked = 0;
        await page.route((u) => SERVICES[s.service]!.test(u.pathname), (route) => {
          asked++;
          if (reply === undefined) return route.continue();
          return reply === null ? route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"away"}' }) : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply.body) });
        });
        await page.goto(base + url, { waitUntil: 'load' });
        const done = await page.waitForSelector(s.ready, { state: 'attached', timeout: wait }).then(() => true, () => false);
        if (!done) add(`the script did not finish in ${wait / 1000} s (no ${s.ready})`);
        await page.waitForTimeout(400);
        if (!asked) add(`the script asked the service "${s.service}" for nothing, so this state was not tested`);
        const region = await page.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(s.region)}); if (!e) return null; const r = e.getBoundingClientRect(); return r.width && r.height ? e.innerText.trim() : ''; })()`) as string | null;
        if (region === null) add(`the page has no part ${s.region}`);
        else if (!region) add(`the part ${s.region} says nothing: a visitor does not learn what happened`);
        if (!await page.locator('h1').first().isVisible().catch(() => false)) add('the heading of the page is gone');
        for (const message of await layoutProblems(page)) add(message);
        const moved = slow ? await movement(page) : undefined;
        if (moved) add(moved);
      } catch (e) { add(`the check could not finish: ${String(e).split('\n')[0]}`); }
      await context.close();
    }
  }
  return findings;
}

/** Runs the whole check. Returns the exit code: 0 no problem, 1 problems, 2 it could not start. */
export async function runBrowser(args: readonly string[] = [], print: (line: string) => void = console.log): Promise<number> {
  const known = ['--dist', '--only', '--visitors', '--engine'];
  const wrong = args.find((a, i) => a.startsWith('--') ? a !== '--quick' && !known.includes(a) : !known.includes(args[i - 1] ?? ''));
  if (wrong) { print(`Unknown argument ${wrong}. Known: --quick ${known.join(' ')}`); return 2; }
  const option = (name: string): string | undefined => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
  const dist = option('--dist') ? resolve(ROOT, option('--dist')!) : DIST;
  const only = option('--only')?.split(',').filter(Boolean);
  if (!existsSync(join(dist, 'index.html'))) { print('The site is not built; run `museum build` first.'); return 2; }
  const list = readCheckPages();
  if (!list) { print('The museum has no site/check-pages.json: name one address of every page family, and the pages that a script fills.'); return 2; }
  const families = Object.keys((JSON.parse(readFileSync(join(dist, '_meta', 'build.json'), 'utf8')) as { page_families: Record<string, number> }).page_families).filter((k) => k.startsWith('page:')).map((k) => k.slice(5));
  // An address whose page waits for a second reader is looked at when the page is there.
  const has = builtUrls(dist);
  const waits = waitingAddresses([...Object.values(list.families), ...(list.also ?? [])].map(pathOfUrl).filter((u) => !has.has(u)));
  if (waits.size) print(`Not looked at, because the page waits for a second reader: ${[...waits].join(', ')}`);
  list.families = Object.fromEntries(Object.entries(list.families).filter(([, u]) => !waits.has(pathOfUrl(u))));
  if (list.also) list.also = list.also.filter((u) => !waits.has(pathOfUrl(u)));
  const sendsOn = new Map(Object.entries(list.sends_on ?? {}).map(([u, re]) => [u, new RegExp(re)]));
  const engine = option('--engine') ?? 'chromium';
  const ENGINES = { chromium, firefox, webkit };
  if (!(engine in ENGINES)) { print(`--engine is one of ${Object.keys(ENGINES).join(', ')}, not "${engine}".`); return 2; }
  const findings: Finding[] = pageListFaults(list, families, builtUrls(dist)).map((message) => ({ page: 'site/check-pages.json', where: 'the list', message }));
  const scripted = (list.scripted ?? []).filter((s) => SERVICES[s.service] && (!only || only.includes(s.page) || only.includes(pathOfUrl(s.page))));
  const all = [...new Set([...Object.values(list.families), ...(list.also ?? []), ...sendsOn.keys(), '/404.html'])];
  const pages = only ?? (args.includes('--quick') ? all.slice(0, 6) : all);

  let browser: Browser;
  try { browser = await ENGINES[engine as keyof typeof ENGINES].launch(); } catch (e) {
    print(`${String(e).split('\n')[0]}\nInstall it with: PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install ${engine}`);
    return 2;
  }
  const { base, server, late } = await serveSite(dist);
  print(`${engine} ${browser.version()}: ${pages.length} pages × ${SIZES.length} sizes, ${scripted.length} scripted pages × ${STATES.length} states, at ${base}${only ? ' (only the named pages, not the whole check)' : ''}`);

  /** The controls whose focus ring was looked at already, by theme and size. */
  const rings = new Map<string, Set<string>>();
  /** How many controls were opened, on all pages and sizes. */
  let opened = 0;

  /** Looks at one page, at every size, and writes down what is wrong. */
  async function look(page: Page, url: string, js: boolean): Promise<void> {
    let name = url;
    const add = (where: string, message: string) => { findings.push({ page: name, where, message }); };
    // A new fragment on the same page is no new load: leave the page first.
    if (url.includes('#')) await page.goto('about:blank');
    const res = await page.goto(base + url, { waitUntil: 'load' });
    if (!res || (res.status() !== 200 && url !== '/404.html')) return add('load', `the page answered ${res?.status()}`);
    const arrive = sendsOn.get(url);
    if (js && arrive) {
      const arrived = await page.waitForURL((u) => arrive.test(u.pathname) && u.pathname !== url, { timeout: 15_000, waitUntil: 'load' }).then(() => true, () => false);
      const now = new URL(page.url()).pathname;
      if (!arrived) return add('script', `the script did not send the visitor on in 15 s (the address is ${now})`);
      // The page of arrival must be a page of the museum. It can be another one each time, so a finding names it.
      const there = await page.evaluate("fetch(location.pathname).then((r) => r.status)");
      if (there !== 200) return add('script', `the script sent the visitor to ${now}, which answers ${there}`);
      name = `${url} → ${now}`;
    }
    // Without JavaScript half of the sizes are enough: the layout is the same, less the controls of the scripts.
    const sizes = js ? SIZES : SIZES.filter(([, w]) => NO_SCRIPT_WIDTHS.includes(w));
    for (const [label, w, hgt] of sizes) {
      await page.setViewportSize({ width: w, height: hgt });
      for (const message of await layoutProblems(page)) add(`${w}×${hgt} (${label})${js ? '' : ', no JavaScript'}`, message);
      // On a low screen the header leaves room for the page: its heading begins in the upper half.
      const top = hgt < 480 ? await page.evaluate("document.querySelector('h1')?.getBoundingClientRect().top + scrollY") as number : 0;
      if (top > hgt / 2) add(`${w}×${hgt} (${label})`, `the heading of the page begins at ${Math.round(top)}px, below the middle of the screen`);
    }
    if (!js) return;
    // Accessibility, on a phone and on a laptop, in both themes.
    for (const scheme of ['dark', 'light'] as const) {
      // With reduced motion the colours change at once; without it axe can read a colour in the middle of the
      // 120 ms change from one theme to the other.
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.waitForTimeout(150);
      for (const [w, hgt] of [[390, 844], [1440, 900]]) {
        await page.setViewportSize({ width: w, height: hgt });
        const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        for (const v of result.violations) {
          add(`axe, ${scheme}, ${w}×${hgt}`, `${v.id}: ${v.help} (${v.nodes.length} element${v.nodes.length > 1 ? 's' : ''}; first: ${v.nodes[0]?.target.join(' ')})`);
        }
      }
    }
    // The focus ring, on a phone, on a phone on its side and on a laptop, in both themes.
    for (const scheme of ['dark', 'light'] as const) for (const [w, hgt] of [[390, 844], [844, 390], [1440, 900]] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.setViewportSize({ width: w, height: hgt });
      const size = `${scheme}, ${w}×${hgt}`;
      if (!rings.has(size)) rings.set(size, new Set());
      for (const message of await focusRingFaults(page, rings.get(size))) add(`focus-ring, ${size}`, message);
    }
    // What the page can open. It comes last, because it changes the page. With reduced motion nothing waits for a movement.
    const { faults, opened: n } = await openingFaults(page);
    opened += n;
    for (const { size, message } of faults) add(`opens, ${size}`, message);
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  }

  /** A page that comes over a slow network: nothing that the visitor sees jumps while it loads, nor while the visitor scrolls and the pictures arrive. */
  async function lookAtMovement(page: Page, url: string): Promise<void> {
    for (const [w, hgt] of [[390, 844], [844, 390], [1440, 900]] as const) {
      await page.setViewportSize({ width: w, height: hgt });
      await page.goto('about:blank');
      await page.goto(base + url, { waitUntil: 'load' });
      await page.waitForTimeout(700);
      await page.evaluate("(async () => { for (let i = 0; i < 5 && scrollY + innerHeight < document.documentElement.scrollHeight - 8; i++) { scrollBy({ top: innerHeight * .9, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 260)); } })()");
      await page.waitForTimeout(700);
      const moved = await movement(page);
      if (moved) findings.push({ page: url, where: `${w}×${hgt}, a slow network`, message: moved });
    }
  }

  // Several visitors at a time, each with a browser context of its own, take the next page from one list. A page that
  // cannot be looked at (it does not load, the browser loses it) is a finding and does not end the check.
  const visitors = Math.max(1, Number(option('--visitors') ?? 4) || 1);
  const crowd = async <T>(work: readonly T[], visit: (next: () => T | undefined) => Promise<void>) => {
    let at = 0;
    await Promise.all(Array.from({ length: Math.min(visitors, work.length) }, () => visit(() => work[at++])));
  };
  const lost = (page: string, where: string, e: unknown) => { findings.push({ page, where, message: `the check could not finish: ${String(e).split('\n')[0]}` }); };
  try {
    for (const js of [true, false]) await crowd(pages, async (next) => {
      const context = await browser.newContext({ javaScriptEnabled: js, colorScheme: 'dark' });
      let page = await context.newPage();
      for (let url = next(); url !== undefined; url = next()) {
        try { await look(page, url, js); } catch (e) {
          lost(url, js ? 'browser' : 'browser, no JavaScript', e);
          await page.close().catch(() => {});
          page = await context.newPage();
        }
      }
      await context.close();
    });
    late.pictures = SLOW.pictures;
    // The pages that send the visitor on are measured as pages of their own kind.
    if (engine === 'chromium') await crowd(pages.filter((u) => !sendsOn.has(u) && u !== '/404.html'), async (next) => {
      const context = await browser.newContext({ colorScheme: 'dark' });
      const page = await slowPage(context);
      for (let url = next(); url !== undefined; url = next()) await lookAtMovement(page, url).catch((e) => lost(url!, 'a slow network', e));
      await context.close();
    });
    await crowd(scripted, async (next) => { for (let s = next(); s; s = next()) findings.push(...await lookAtStates(browser, base, s)); });
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
  const place = (f: Finding) => pages.indexOf(f.page.split(' ')[0]!);
  findings.sort((x, y) => place(x) - place(y));
  // The same problem on many sizes is reported once, with the number of places.
  const grouped = new Map<string, { n: number; first: Finding }>();
  for (const f of findings) {
    const key = `${f.page}|${f.message.replace(/\d+px/g, 'px').replace(/\d+×\d+/g, '')}`;
    const g = grouped.get(key);
    if (g) g.n++; else grouped.set(key, { n: 1, first: f });
  }
  for (const { n, first } of grouped.values()) print(`FAIL  ${first.page}  [${first.where}${n > 1 ? ` and ${n - 1} more` : ''}]  ${first.message}`);
  print(`Opened and measured: ${opened} controls (the sizes are counted apart).`);
  print(findings.length ? `\n${grouped.size} problems (${findings.length} findings).` : '\nNo problem found.');
  return findings.length ? 1 : 0;
}
