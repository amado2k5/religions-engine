// The checks of the built site that hold a museum to its head, its addresses, its scripts and its method page. The rules are tried on
// small cases first. Then Testland is built, and each fault is put into the build: the check must find it, and must be silent before.
import './lib/own-work.ts';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { LOST_ROWS } from '../tools/ingest/lib/reports.ts';
import { lockFaults, lockFormFaults, lockText, ownAddresses } from '../tools/check/addresses.ts';
import { scriptBudget, scriptsOf, sharedHeader } from '../tools/check/built.ts';
import { fillsFaults, fillsOf, pageListFaults, saysWhoBuilt, type CheckPages, type Scripted } from '../tools/check/check-pages.ts';
import { cardFault, headKinds, headProblems, jpegSize, kitOrder } from '../tools/check/head.ts';
import { classAddressFaults } from '../tools/check/museum.ts';
import { head } from '../site/kit/head.ts';

const LOOK = { firstFonts: [], themeColour: { dark: '#111111', light: '#eeeeee' } };
const pageOf = (inner: string, root = '<html lang="en" dir="ltr">') => `<!doctype html>\n${root}\n<head>\n${inner}\n</head><body></body></html>`;

test('head: every form of the head of the kit passes, and any other order does not', () => {
  const order = kitOrder(LOOK);
  const of = (html: string) => headProblems(html, order);
  const kit = head(LOOK, { url: '/x/', title: 'X', jsonLd: { a: '<meta name="x">' }, styles: ['/assets/a.css'], early: ['/assets/theme.js'] }).s;
  assert.deepEqual(of(pageOf(kit)), []);
  assert.deepEqual(of(pageOf(head(LOOK, { url: '/404.html', title: 'X', index: false }).s)), []);
  assert.match(of(pageOf(kit.replace('<meta charset="utf-8">\n', ''))).join(), /at element 1: meta viewport, where the kit has meta charset/);
  assert.match(of(pageOf(`${kit}\n<meta name="generator" content="x">`)).join(), /meta generator, where the kit has nothing/);
  const lines = kit.split('\n');
  const icon = lines.findIndex((l) => l.includes('rel="icon"'));
  [lines[icon], lines[icon + 1]] = [lines[icon + 1]!, lines[icon]!];
  assert.match(of(pageOf(lines.join('\n'))).join(), /link apple-touch-icon, where the kit has link icon/);
  // Another value is the museum's own business.
  assert.deepEqual(of(pageOf(kit.replace('#111111', '#222222'))), []);
  assert.match(of(pageOf(kit.replace(/<meta name="theme-color"[^>]*dark[^>]*>\n/, ''))).join('\n'), /no theme-color for the dark colour scheme/);
  assert.match(of(pageOf(kit, '<html dir="ltr">')).join(), /has no lang/);
  assert.match(of(pageOf(kit, '<html lang="en">')).join(), /has no dir/);
  assert.deepEqual(headKinds('<script>let a = "<link rel=x>"</script><!-- <base> -->'), ['script inline']);
});

test('head: a preview card is a JPEG of 1200 × 630, by its bytes', async () => {
  const of = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: '#888888' } });
  assert.deepEqual(jpegSize(await of(1200, 630).jpeg({ progressive: true }).toBuffer()), { width: 1200, height: 630 });
  assert.equal(cardFault(await of(1200, 630).jpeg().toBuffer()), undefined);
  assert.match(cardFault(await of(1200, 628).jpeg().toBuffer())!, /is 1200 × 628 pixels/);
  assert.match(cardFault(await of(1200, 630).png().toBuffer())!, /is no JPEG/);
  assert.match(cardFault(new Uint8Array())!, /is no JPEG/);
});

test('weight: every script that a page loads counts, with the ones that it imports', () => {
  const files: Record<string, string> = { '/assets/a.js': "import { x } from './lib/b.js';\nimport './c.js';\nconst later = () => import('./big.js');", '/assets/lib/b.js': "export * from '../c.js';", '/assets/c.js': '// import "./no.js"', '/assets/early.js': '' };
  const of = (html: string) => scriptsOf(html, (p) => files[p]);
  assert.deepEqual(of('<script src="/assets/early.js"></script><script type="module" src="/assets/a.js?v"></script><script type="application/ld+json">{}</script>').paths, ['/assets/a.js', '/assets/c.js', '/assets/early.js', '/assets/lib/b.js']);
  assert.deepEqual(of('<script src="https://x.example/a.js"></script><script src="/assets/gone.js"></script>'), { paths: ['/assets/gone.js'], foreign: ['https://x.example/a.js'], missing: ['/assets/gone.js'] });
  assert.equal(scriptBudget({ scripts: 100 }), 100);
  for (const wrong of [undefined, {}, { scripts: 0 }, { scripts: '9' }]) assert.match(String(scriptBudget(wrong)), /states no budget/);
});

test('shell: a header may mark its own page and the page above it, and nothing else may differ', () => {
  const header = (more: string) => `<body><header class="site-head"><a href="/">Home</a><a href="/chapters/"${more}>Chapters</a></header><main></main>`;
  const plain = sharedHeader(header(''));
  assert.ok(plain?.includes('Chapters'));
  for (const same of [' aria-current="page"', ' aria-current="true"']) assert.equal(sharedHeader(header(same)), plain, same);
  for (const other of [' aria-current="step"', ' aria-current="false"', ' aria-current', ' class="now"', ' aria-current="true" class="now"']) assert.notEqual(sharedHeader(header(other)), plain, other);
  assert.equal(sharedHeader('<main></main>'), undefined);
});

test('method: the page says in one sentence that AI agents or models built or wrote the museum', () => {
  const of = (text: string) => saysWhoBuilt(`<main><p>${text}</p></main><footer>This museum was built by AI agents.</footer>`);
  for (const yes of ['AI agents built this museum.', 'This museum was <em>written</em> by AI models.', 'The museum was built by agents that run on AI.', 'AI agents, not people, wrote the texts of the museum.']) assert.ok(of(yes), yes);
  for (const no of ['Programs collect the records of the museum.', 'AI agents exist. People built the museum.', 'The museum shows models built of clay.', 'No AI agents built this museum.', 'AI agents did not build this museum.', 'This museum was not built by AI agents.', '']) assert.ok(!of(no), no);
});

const entry: Scripted = { fills: 'search', page: '/search/#q=a', service: 'search', ready: 'x', region: 'y', empty: '/search/#q=b' };
test('fills: every part that a script fills has an entry with three states', () => {
  assert.deepEqual(fillsOf('<div id="r" data-fills="search"></div><p data-fills="near"></p><p data-fills="near"></p>'), ['search', 'near']);
  const urls = new Set(['/', '/search/', '/place/x/']);
  const at = (url: string) => ({ '/search/': ['search'], '/place/x/': ['near'] })[url] ?? [];
  const of = (found: [string, string][], scripted: Scripted[], families: CheckPages['families'] = { search: '/search/' }) => fillsFaults(new Map(found), { families, scripted }, urls, at).join('\n');
  assert.equal(of([['search', '/search/']], [entry]), '');
  assert.match(of([['search', '/search/'], ['near', '/place/x/']], [entry]), /^\/place\/x\/ has a part that a script fills, data-fills="near", and "scripted" has no entry/);
  assert.match(of([['search', '/search/']], [{ ...entry, empty: undefined }]), /state without an answer/);
  assert.match(of([['search', '/search/']], [{ ...entry, service: 'oracle' }]), /is no service/);
  assert.match(of([['search', '/search/']], [entry, { ...entry, fills: 'gone' }]), /no page of the build has data-fills="gone"/);
  assert.match(of([['search', '/search/']], [{ ...entry, page: '/place/x/' }]), /this page has no part/);
  assert.match(of([['', '/']], []), /no name/);
  // A search page whose part carries no attribute would go untested.
  assert.match(of([], [], { search: '/place/' }), /^$/);
  assert.match(fillsFaults(new Map(), { families: { search: '/search/' } }, urls, () => []).join(), /fills the search page/);
});
test('the list of pages names every family that the build made, and each address is a page', () => {
  const list: CheckPages = { families: { home: '/', search: '/search/' }, scripted: [entry] };
  const urls = new Set(['/', '/search/', '/time/']);
  assert.deepEqual(pageListFaults(list, ['home', 'search'], urls), []);
  assert.match(pageListFaults(list, ['home', 'search', 'timeline'], urls).join(), /family "timeline"/);
  assert.match(pageListFaults({ ...list, families: { ...list.families, story: '/story/x/' } }, ['home'], urls).join(), /\/story\/x\/ .* no page/);
  assert.match(pageListFaults({ ...list, scripted: [{ ...entry, empty: undefined }] }, [], urls).join(), /state without an answer/);
});

test('addresses.lock: a locked address is a page or a redirect, and every page of the museum is locked', () => {
  const pages = new Set(['/', '/time/']);
  assert.deepEqual(lockFaults(['/', '/old/', '/time/'], ['/', '/time/'], pages, { '/old/': '/time/' }), []);
  assert.match(lockFaults(['/', '/old/', '/time/'], ['/', '/time/'], pages, {}).join(), /^the address \/old\/ is not in the build and has no row in the redirect table/);
  assert.deepEqual(lockFaults(['/', '/old/', '/time/'], ['/', '/time/'], pages, {}, new Set(['/old/'])), [], 'an address that waits for a second reader is not lost');
  assert.match(lockFaults(['/'], ['/', '/time/'], pages, {}).join(), /^the page \/time\/ is not in the file/);
  assert.deepEqual(lockFormFaults(lockText(['/time/', '/', '/'])), []);
  for (const [text, said] of [[undefined, /has no list/], ['\n', /has no list/], ['/time/\n/\n', /not sorted/], ['/\n/\n', /twice/], ['/time\n', /is no address/], ['https://x.example/\n', /is no address/]] as const) assert.match(lockFormFaults(text).join(), said);
});
test('addresses.lock: the pages of records and the later pages of a list are not locked; a numbered page of the museum is', () => {
  const pages = ['/', '/list/', '/list/2/', '/list/3/', '/series/kings/', '/series/kings/2/', '/place/x/', '/year/2/'];
  const { addresses, later } = ownAddresses(pages, (u) => u === '/place/x/', (u) => u.startsWith('/list/'));
  assert.deepEqual(addresses, ['/', '/list/', '/series/kings/', '/series/kings/2/', '/year/2/']);
  assert.equal(later, 2);
});

test('class-paths: a record answers at the address of its class, with a page or with a redirect to a page', () => {
  const pages = new Set(['/place/a/', '/island/java/']);
  assert.deepEqual(classAddressFaults(['place/a', 'area/java'], pages, { '/area/java/': '/island/java/' }), []);
  assert.match(classAddressFaults(['area/java'], pages, {}).join(), /neither a page at \/area\/java\/ nor a redirect/);
  assert.match(classAddressFaults(['area/java'], pages, { '/area/java/': '/island/bali/' }).join(), /redirects to \/island\/bali\/, which is no page/);
});

test('each fault that is put into the build of Testland is found by its check, and the build itself passes', async (t) => {
  const engine = join(import.meta.dirname, '..');
  const dist = mkdtempSync(join(tmpdir(), 'testland-'));
  t.after(() => rmSync(dist, { recursive: true, force: true }));
  const env = { ...process.env, MUSEUM_ROOT: join(engine, 'fixture') };
  const museum = join(engine, 'bin', 'museum.ts');
  execFileSync(process.execPath, [museum, 'build', '--out', dist], { env, stdio: 'pipe' });
  const names = ['head', 'weight', 'shell', 'fills', 'method', 'addresses', 'class-paths', 'claims', 'images'];
  const run = () => spawnSync(process.execPath, [museum, 'check:built', '--dist', dist, ...names], { env, encoding: 'utf8' });
  const change = (file: string, f: (s: string) => string) => { const at = join(dist, file); const old = readFileSync(at, 'utf8'); const now = f(old); assert.notEqual(now, old, file); writeFileSync(at, now); };
  // A page below a page of the header says so on its link: that is no other header.
  const marked = (value: string) => (s: string) => s.replace(/(<header class="site-head">[\s\S]*?<nav[\s\S]*?<a href="[^"]*")/, `$1 aria-current="${value}"`);
  change('place/test-town-alpha/index.html', marked('true'));
  const good = run();
  assert.equal(good.status, 0, good.stdout + good.stderr);
  change('place/test-town-beta/index.html', marked('step'));

  change('stories/index.html', (s) => s.replace('<meta charset="utf-8">\n', '').replace(' dir="ltr"', ''));
  change('object/test-remains/index.html', (s) => s.replaceAll('/share.jpg', '/media/cards/place/test-town-alpha.jpg'));
  // No figure of the kit: a museum lays out its own, and the address of the file tells whose picture it is.
  change('person/test-figure-never-shown/index.html', (s) => s.replace('</h1>', '</h1><div class="plate"><picture><source srcset="/plates/figure.avif 2x"><img src="/media/test/1-400.avif" alt="A town" width="4" height="3"></picture></div>'));
  change('all/index.html', (s) => s.replaceAll('/share.jpg', '/media/cards/place/nobody.jpg'));
  writeFileSync(join(dist, 'share.jpg'), await sharp({ create: { width: 600, height: 315, channels: 3, background: '#888888' } }).jpeg().toBuffer());
  change('assets/search-keys.js', (s) => `${s}\n// ${'x'.repeat(50_000)}`);
  change('areas/index.html', (s) => s.replace('<h1>', '<div data-fills="map"></div><h1>'));
  change('about/method/index.html', (s) => s.replace('AI agents built this museum', 'People built this museum'));
  change('all/place/t/index.html', (s) => s.replace(/<span data-claim="[^"]*">(\d+)<\/span>/, '$1'));
  change('index.html', (s) => s.replace('</h1>', '</h1><p>We hold <b>4</b>0 places.</p>'));
  rmSync(join(dist, 'time'), { recursive: true });
  rmSync(join(dist, 'topic', 'test-craft'), { recursive: true });
  mkdirSync(dirname(join(dist, 'extra/index.html')), { recursive: true });
  writeFileSync(join(dist, 'extra/index.html'), readFileSync(join(dist, 'chapters/index.html')));
  const bad = run();
  assert.equal(bad.status, 1);
  for (const said of [
    /place\/test-town-beta\/index\.html: the header differs from the header of/,
    /stories\/index\.html: the head differs from the head of the kit .* element 1/, /stories\/index\.html: <html> has no dir/,
    /object\/test-remains\/index\.html: the record is under a caution/, /test-figure-never-shown\/index\.html: an image in <main> is a picture of which no record says whose it is.*\/plates\/figure\.avif/, /dist\/: 1 row\(s\) name what the museum does not hold/,
    /the preview card \/share\.jpg is 600 × 315 pixels/, /search\/index\.html: the page loads \d+ bytes of scripts \(.*search-keys\.js.*\); the budget of the museum is 50000/,
    /\/areas\/ has a part that a script fills, data-fills="map"/, /about\/method\/index\.html: the page does not say who made the museum/,
    /all\/place\/t\/index\.html: "\d+ records" is a figure/, /dist\/index\.html: "40 places" is a figure/,
    /site\/addresses\.lock: 1 row\(s\) name what the museum does not hold/, /the page \/extra\/ is not in the file/, /topic\/test-craft has neither a page/,
  ]) assert.match(bad.stdout, said);
  // A card is named after its record, so the card of a record that is not there is counted too.
  assert.doesNotMatch(bad.stdout, /nobody/);
  assert.match(readFileSync(LOST_ROWS, 'utf8'), /all\/index\.html: the preview card \/media\/cards\/place\/nobody\.jpg is not in the media index/);
  assert.match(readFileSync(LOST_ROWS, 'utf8'), /the address \/time\/ is not in the build/, 'the address itself stands outside the repository');
});
