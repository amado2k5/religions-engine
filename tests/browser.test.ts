// The browser check on small pages of its own: each fault is put on a page, and the check must find it; the same page
// without the fault must pass. Without an installed browser these tests are skipped, and they say so.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium, type Browser } from 'playwright';
import { lookAtStates, NO_SCRIPT_WIDTHS, SIZES, STATE_SIZES, stateOf } from '../tools/check/browser.ts';
import type { Scripted } from '../tools/check/check-pages.ts';
import { coveredSides, focusRingFaults } from '../tools/check/focus-ring.ts';
import { openingFaults, OPEN_SIZES } from '../tools/check/what-opens.ts';

const skip = existsSync(chromium.executablePath()) ? false : 'no browser: PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install chromium';
let browser: Browser;
before(async () => { if (!skip) browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

const ringsOf = async (html: string): Promise<string[]> => {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  await page.setContent(html);
  const faults = await focusRingFaults(page);
  await page.close();
  return faults;
};
const focusPage = (name: string) => readFileSync(join(import.meta.dirname, 'fixtures', 'focus', `${name}.html`), 'utf8');

test('focus-ring: a neighbour that covers one side of the ring is found, with the side', { skip }, async () => {
  const faults = await ringsOf(focusPage('covered'));
  assert.equal(faults.length, 1, faults.join('\n'));
  assert.match(faults[0]!, /<input> .*covered at the right .*touches <button>/);
});
test('focus-ring: the same page passes when the control with the focus lies on top', { skip }, async () => {
  assert.deepEqual(await ringsOf(focusPage('clear')), []);
});
test('focus-ring: a ring made of a shadow is measured like an outline', { skip }, async () => {
  const shadow = (html: string) => html.replace(/outline: 3px[^}]*/, 'outline: none; box-shadow: 0 0 0 3px #0b4f9e; ');
  assert.equal((await ringsOf(shadow(focusPage('covered')))).length, 1);
  assert.deepEqual(await ringsOf(shadow(focusPage('clear'))), []);
});
test('focus-ring: a pixel of the ring over a word of the same colour is not covered; a neighbour of another colour covers it', () => {
  const row = (...rgb: number[]) => ({ data: Buffer.from(rgb.flatMap((v) => [v, v, v])), width: rgb.length, height: 1 });
  const box = { x: 0, y: 0, width: 1, height: 1 };
  const alone = { on: row(255, 0, 0, 0, 0), off: row(255, 255, 255, 255, 255) };
  assert.equal(coveredSides(alone, { on: row(255, 0, 0, 0, 0), off: row(255, 0, 0, 0, 0) }, box).covered.right, 0);
  assert.deepEqual(coveredSides(alone, { on: row(255, 200, 200, 200, 0), off: row(255, 200, 200, 200, 255) }, box), { ring: 4, covered: { top: 0, right: 3, bottom: 0, left: 0 } });
});
test('focus-ring: a control that shows nothing with the focus is found', { skip }, async () => {
  const faults = await ringsOf(focusPage('clear').replace(/outline: 3px[^}]*/, 'outline: none; '));
  assert.ok(faults.length === 2 && faults.every((f) => /shows nothing/.test(f)), faults.join('\n'));
});

const scripted: Scripted = { fills: 'out', page: '/find/?q=a', service: 'graph', ready: '[data-done]', region: '#out', reply: { answer: ['one'], empty: [] } };
/** A page that asks a service. `away` is what its script does without the service; `room` keeps the room for the answer. */
const scriptPage = (away: string, room: boolean) => `<!doctype html><html lang="en"><head><title>t</title><link rel="icon" href="data:,"></head><body><h1>Find</h1>
<div id="out"${room ? ' style="min-height:400px"' : ''}></div><p>${'Words that stand below the answer. '.repeat(20)}</p><script type="module">
const out = document.getElementById('out');
const r = await fetch('/api/graph/x').catch(() => null);
if (!r?.ok) { ${away} } else { const list = await r.json(); out.innerHTML = list.length ? '<p style="height:380px;margin:0">' + list.join() + '</p>' : '<p>Nothing was found.</p>'; }
document.documentElement.setAttribute('data-done', '');
</script></body></html>`;
const statesOf = async (html: string) => {
  const server = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html); });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as { port: number };
  try { return await lookAtStates(browser, `http://127.0.0.1:${port}`, scripted, true, 1500); } finally { server.closeAllConnections(); server.close(); }
};
test('scripted pages: a page that speaks in all three states and keeps its room passes', { skip }, async () => {
  assert.deepEqual(await statesOf(scriptPage("out.innerHTML = '<p>The service does not answer now.</p>';", true)), []);
});
test('scripted pages: a page that says nothing when the service is away is found, in that state alone', { skip }, async () => {
  const found = await statesOf(scriptPage('', true));
  assert.ok(found.length > 0 && found.every((f) => /is away/.test(f.where) && /says nothing/.test(f.message)), JSON.stringify(found));
});
test('scripted pages: a page whose script stops when the service is away is found', { skip }, async () => {
  const found = await statesOf(scriptPage("throw new Error('no service');", true));
  assert.ok(found.some((f) => /is away/.test(f.where) && /stops with an error: no service/.test(f.message)), JSON.stringify(found));
  assert.ok(found.some((f) => /did not finish/.test(f.message)));
});
test('scripted pages: a page that jumps when the answer comes is found', { skip }, async () => {
  const found = await statesOf(scriptPage("out.innerHTML = '<p>The service does not answer now.</p>';", false));
  assert.ok(found.some((f) => /answers, /.test(f.where) && /the page moves/.test(f.message)), JSON.stringify(found));
});

/** Opens what the page can open. The page has an address, because the check loads it again when a control does not close. */
const opensOf = async (html: string) => {
  const page = await browser.newPage();
  await page.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto('http://museum.test/');
  const found = await openingFaults(page);
  await page.close();
  return { opened: found.opened, faults: found.faults.map((f) => `${f.size} ${f.message}`) };
};
const outside = readFileSync(join(import.meta.dirname, 'fixtures', 'opens', 'outside.html'), 'utf8');
/** A page with one control and what it opens. `script` runs at a click, with the control `b` and the panel `p`. */
const opens = (panel: string, script = "p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden));", button = '<button aria-expanded="false">Open</button>') => `<!doctype html><html lang="en"><head><title>t</title></head><body><main><h1>Page</h1>${button}${panel}</main><script>
const b = document.querySelector('[aria-expanded]'), p = document.querySelector('#p'); b?.addEventListener('click', () => { ${script} });</script></body></html>`;

test('opens: a note that opens outside the window of a laptop is found, with its control and the size', { skip }, async () => {
  const { opened, faults } = await opensOf(outside);
  assert.equal(opened, 9, 'the word and two <details>, at three sizes');
  assert.equal(faults.length, 2, faults.join('\n'));
  assert.match(faults[0]!, /^1440×900 \(laptop\) <a\.marked> "word": what it opens stands outside the window: <aside\.open-note\.beside> .* reaches from 1464px to 1784px, and the window is 1440px wide$/);
  assert.match(faults[1]!, /^1440×900 .*<a\.marked> "word": when it is open, the page is 1784px wide in a 1440px window/);
});
test('opens: the same page passes when the note is counted from the edge of the leaf', { skip }, async () => {
  const right = outside.replace('.open-note.beside { position: absolute;', '.open-note.beside { position: absolute; grid-area: auto;');
  assert.notEqual(right, outside);
  assert.deepEqual(await opensOf(right), { opened: 9, faults: [] });
});
test('opens: a panel that nobody can see is found: outside a page that cuts its edge, under another part, or nowhere', { skip }, async () => {
  const each = async (html: string, message: RegExp) => { const { faults } = await opensOf(html); assert.equal(faults.filter((f) => message.test(f)).length, OPEN_SIZES.length, faults.join('\n') || 'nothing was found'); };
  await each(opens('<style>body{overflow-x:hidden}</style><div id="p" hidden style="position:absolute;left:100vw;width:200px">Words</div>'), /stands outside the window/);
  await each(opens('<div id="p" hidden style="position:absolute;left:0;top:200px;width:200px">Words</div><div style="position:absolute;inset:100px 0 0;background:#fff">Another part</div>'), /cannot be seen.*under something else/);
  await each(opens('<div style="height:0;overflow:hidden"><div id="p" hidden>Words</div></div>'), /cannot be seen.*cut away/);
  await each(opens('<div id="p" hidden style="height:0;overflow:hidden">Words</div>'), /it says that it is open, and nothing is seen/);
  await each(opens('<div id="p" hidden>Words</div>', ''), /nothing opens/);
});
test('opens: a script that stops when the control is used is found', { skip }, async () => {
  const { faults } = await opensOf(opens('<div id="p" hidden>Words</div>', "p.hidden = false; b.setAttribute('aria-expanded', 'true'); throw new Error('no such note');"));
  assert.deepEqual(faults, OPEN_SIZES.map(([label, w, h]) => `${w}×${h} (${label}) <button> "Open": the script stops with an error: no such note`));
});
test('opens: a control that leads to another page is found', { skip }, async () => {
  const { faults } = await opensOf(opens('<div id="p" hidden>Words</div>', "location.assign('/other/')"));
  assert.ok(faults.length === OPEN_SIZES.length && faults.every((f) => /it leads to \/other\//.test(f)), faults.join('\n'));
});
test('opens: no false alarm', { skip }, async () => {
  const right = async (html: string, opened: number) => assert.deepEqual(await opensOf(html), { opened, faults: [] });
  const three = OPEN_SIZES.length;
  // A field with suggestions opens nothing before a visitor types.
  await right(opens('', '', '<input role="combobox" aria-expanded="false" aria-label="Name">'), 0);
  await right(opens('<div id="p" hidden>Words</div>', undefined, '<button aria-expanded="false" disabled>Open</button>'), 0);
  // A strip that scrolls sideways by design, words for a screen reader alone beside the panel, a panel that comes late or with a movement.
  await right(opens('<div style="overflow-x:auto"><div id="p" hidden style="width:3000px">Words</div></div>'), three);
  await right(opens('<div id="p" hidden>Words <span style="position:absolute;left:-9999px">said</span></div>'), three);
  await right(opens('<div id="p" hidden>Words</div>', "setTimeout(() => { p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); }, 150)"), three);
  await right(opens('<style>@keyframes come{from{transform:translateX(100vw)}}#p{animation:come 300ms}</style><div id="p" hidden>Words</div>'), three);
  // The words that were at the foot of the page move to their control.
  await right(opens('<div id="foot"><p id="p">Words</p></div>', "const on = b.getAttribute('aria-expanded') === 'true'; if (on) document.querySelector('#foot').append(p); else b.after(p); b.setAttribute('aria-expanded', String(!on));"), three);
  // A window that only its own button closes: the page is loaded again for the next control.
  await right(opens('<dialog id="p">Words <button>Close</button></dialog><details><summary>More</summary><p>Words</p></details>', "p.showModal(); b.setAttribute('aria-expanded', 'true');"), 2 * three);
});
test('opens: a few of each kind are opened, and not every one', { skip }, async () => {
  const list = Array.from({ length: 40 }, (_, i) => `<details><summary>${i}</summary><p>Words</p></details>`).join('');
  assert.deepEqual(await opensOf(opens(`<nav>${list}</nav>${list}`, '', '')), { opened: 2 * 2 * OPEN_SIZES.length, faults: [] });
});

test('each state is made by an address or by an interception', () => {
  assert.deepEqual(stateOf(scripted, 'answer'), { url: '/find/?q=a', reply: { body: ['one'] } });
  assert.deepEqual(stateOf(scripted, 'empty'), { url: '/find/?q=a', reply: { body: [] } });
  assert.deepEqual(stateOf(scripted, 'away'), { url: '/find/?q=a', reply: null });
  assert.deepEqual(stateOf({ ...scripted, reply: undefined, empty: '/find/?q=zz' }, 'empty'), { url: '/find/?q=zz', reply: undefined });
});
test('the sizes hold the low wide phones and go from a small phone to a projector', () => {
  const sizes = SIZES.map(([, w, h]) => `${w}x${h}`);
  assert.ok(sizes.length >= 14);
  for (const s of ['320x568', '740x360', '844x390', '3840x2160']) assert.ok(sizes.includes(s), s);
});
test('the three states and the pass without a script are looked at on the low wide phones too', () => {
  assert.deepEqual(STATE_SIZES.map((x) => x.join('x')), ['390x844', '740x360', '844x390', '1440x900']);
  assert.deepEqual(SIZES.filter(([, w]) => NO_SCRIPT_WIDTHS.includes(w)).map(([, w, h]) => `${w}x${h}`), ['320x568', '360x740', '740x360', '844x390', '768x1024', '1280x720', '1920x1080']);
});
