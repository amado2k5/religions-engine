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
