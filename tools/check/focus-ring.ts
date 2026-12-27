// The part `focus-ring` of check:browser. The ring that shows a keyboard user where they are is never covered by a
// neighbour. At the first museum the button beside the search field lay over one side of the ring (Egypt, pull request 43).
//
// The engine does not know what a ring looks like in a design: an outline, a shadow, round or square, in any colour. So
// the check compares four pictures of the same small part of the screen:
//
//   alone       the control has the focus / has not, and everything that is not the control, its content or an element
//               around it is hidden: what differs is the ring, wherever it is painted
//   in company  the control has the focus / has not, on the page as it is
//
// A pixel that belongs to the ring alone, that the focus does not change in company and that has another colour than the
// ring there is covered. The order of
// `elementsFromPoint` cannot tell this: a ring takes no part in it, and it is not painted at the place of its control.
import type { Page } from 'playwright';
import sharp from 'sharp';

/** How far around a control a ring is looked for, in CSS pixels. */
const REACH = 8;
/** A difference of colour (the sum of three channels) that an eye sees, and one that is none. */
const SEEN = 60;
const SAME = 20;
/** So many covered pixels are a fault; fewer are the soft edge of a curve. */
const FEW = 4;

type Box = { x: number; y: number; width: number; height: number };
type Picture = { data: Buffer; width: number; height: number };
const pictureOf = async (page: Page, clip: Box): Promise<Picture> => {
  const { data, info } = await sharp(await page.screenshot({ clip, animations: 'disabled', caret: 'hide', scale: 'css' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};
const apart = (a: Picture, b: Picture, i: number): number => Math.abs(a.data[i]! - b.data[i]!) + Math.abs(a.data[i + 1]! - b.data[i + 1]!) + Math.abs(a.data[i + 2]! - b.data[i + 2]!);

/** The covered pixels of a ring on each side of the control (`inner`, inside the picture), and the pixels of the whole ring. */
export function coveredSides(alone: { on: Picture; off: Picture }, company: { on: Picture; off: Picture }, inner: Box): { ring: number; covered: Record<'top' | 'right' | 'bottom' | 'left', number> } {
  const covered = { top: 0, right: 0, bottom: 0, left: 0 };
  let ring = 0;
  const { width, height } = alone.on;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 3;
    if (apart(alone.on, alone.off, i) < SEEN) continue;
    ring++;
    // The focus changes the pixel in company too, or the pixel has the colour of the ring already (a ring over a word of its own colour).
    if (apart(company.on, company.off, i) >= SAME || apart(company.on, alone.on, i) < SEEN) continue;
    const away = { top: inner.y - y, bottom: y - (inner.y + inner.height - 1), left: inner.x - x, right: x - (inner.x + inner.width - 1) };
    const side = (Object.keys(away) as (keyof typeof away)[]).reduce((a, b) => (away[b] > away[a] ? b : a));
    covered[side]++;
  }
  return { ring, covered };
}

/** Marks the controls to test: all of the page header and of every form, and each control that touches another element with a surface or a control. */
const MARK = `(() => {
  const CONTROL = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility === 'visible' && !e.disabled && r.right > 0 && r.left < innerWidth && !e.closest('details:not([open]) > :not(summary)'); };
  const all = [...document.querySelectorAll(CONTROL)].filter(seen);
  const rects = new Map(all.map((e) => [e, e.getBoundingClientRect()]));
  const name = (e) => e.localName + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\\s+/).join('.') : '');
  const surface = (e) => { const s = getComputedStyle(e); return s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || parseFloat(s.borderTopWidth) + parseFloat(s.borderLeftWidth) > 0 || /^(?:img|video|canvas|svg)$/.test(e.localName); };
  const near = (a, b) => a.left - ${REACH} < b.right && b.left < a.right + ${REACH} && a.top - ${REACH} < b.bottom && b.top < a.bottom + ${REACH};
  const out = [];
  all.forEach((e, i) => {
    const r = rects.get(e);
    const must = Boolean(e.closest('header, form, [role="search"]'));
    let beside = '';
    for (const o of all) if (o !== e && !o.contains(e) && !e.contains(o) && near(r, rects.get(o))) { beside = name(o); break; }
    if (!beside) for (let p = e; p && p !== document.body && !beside; p = p.parentElement) for (const o of p.parentElement?.children ?? []) if (o !== p && surface(o) && near(r, o.getBoundingClientRect())) { beside = name(o); break; }
    if (!must && !beside) return;
    e.setAttribute('data-ring-check', String(i));
    const key = must ? e.outerHTML.replace(/ data-ring-check="\\d+"/, '').replace(/ aria-current="[^"]*"/, '') + '|' + Math.round(r.width) + '|' + beside : name(e.parentElement) + '>' + name(e) + '|' + beside;
    out.push({ n: String(i), key, says: '<' + name(e) + '> "' + (e.textContent.trim() || e.getAttribute('aria-label') || e.getAttribute('name') || '').slice(0, 40) + '"', beside });
  });
  return out;
})()`;
const HIDE = `[data-ring-alone] :not([data-ring-keep], [data-ring-keep] *) { visibility: hidden !important; }
*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }`;

/**
 * The controls of the page whose focus ring is covered, or that show no ring at all. `done` holds the controls that an
 * earlier page has shown already at this size: the header is the same on every page.
 */
export async function focusRingFaults(page: Page, done: Set<string> = new Set()): Promise<string[]> {
  const out: string[] = [];
  const style = await page.addStyleTag({ content: HIDE });
  // The focus counts as one of the keyboard (:focus-visible) after a key was pressed.
  await page.keyboard.press('Tab');
  const list = await page.evaluate(MARK) as { n: string; key: string; says: string; beside: string }[];
  for (const c of list) {
    if (done.has(c.key)) continue;
    done.add(c.key);
    const at = `document.querySelector('[data-ring-check="${c.n}"]')`;
    const box = await page.evaluate(`(() => { const e = ${at}; e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }); e.focus({ preventScroll: true }); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, focus: e.matches(':focus-visible'), w: innerWidth, h: innerHeight }; })()`) as Box & { focus: boolean; w: number; h: number };
    if (!box.focus) { out.push(`${c.says} does not take the focus of the keyboard`); continue; }
    const x = Math.max(0, Math.floor(box.x) - REACH);
    const y = Math.max(0, Math.floor(box.y) - REACH);
    const clip = { x, y, width: Math.min(box.w, Math.ceil(box.x + box.width) + REACH) - x, height: Math.min(box.h, Math.ceil(box.y + box.height) + REACH) - y };
    if (clip.width <= 0 || clip.height <= 0) { out.push(`${c.says} is not on the screen when it has the focus`); continue; }
    const focus = (on: boolean) => page.evaluate(`${at}.${on ? 'focus({ preventScroll: true })' : 'blur()'}`);
    const on = await pictureOf(page, clip);
    await focus(false);
    const off = await pictureOf(page, clip);
    await page.evaluate(`(() => { const e = ${at}; for (let p = e; p; p = p.parentElement) if (p === e) p.setAttribute('data-ring-keep', ''); document.documentElement.setAttribute('data-ring-alone', ''); for (let p = e.parentElement; p; p = p.parentElement) p.style.setProperty('visibility', 'visible', 'important'); })()`);
    const offAlone = await pictureOf(page, clip);
    await focus(true);
    const onAlone = await pictureOf(page, clip);
    await page.evaluate(`(() => { const e = ${at}; e.removeAttribute('data-ring-keep'); document.documentElement.removeAttribute('data-ring-alone'); for (let p = e.parentElement; p; p = p.parentElement) { p.style.removeProperty('visibility'); if (!p.getAttribute('style')) p.removeAttribute('style'); } })()`);
    const { ring, covered } = coveredSides({ on: onAlone, off: offAlone }, { on, off }, { x: box.x - x, y: box.y - y, width: box.width, height: box.height });
    if (ring < FEW) { out.push(`${c.says} shows nothing when it has the focus of the keyboard`); continue; }
    const sides = Object.entries(covered).filter(([, n]) => n >= FEW).map(([s]) => s);
    if (sides.length) out.push(`the focus ring of ${c.says} is covered at the ${sides.join(' and the ')}${c.beside ? ` (it touches <${c.beside}>)` : ''}: lay the control with the focus on top of its neighbours`);
  }
  await page.evaluate(`(() => { for (const e of document.querySelectorAll('[data-ring-check]')) e.removeAttribute('data-ring-check'); document.activeElement?.blur?.(); scrollTo(0, 0); })()`);
  await style.evaluate((e) => (e as unknown as { remove(): void }).remove());
  return out;
}
