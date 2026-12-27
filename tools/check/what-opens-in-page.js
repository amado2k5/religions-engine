// Runs inside the page, for tools/check/what-opens.ts. One function with three steps:
//   ('find', { few })    the closed controls that a visitor sees, a few of each kind: the name of each
//   ('open', i)          opens control i, waits until something is there, and returns what is wrong with it
//   ('close', i)         closes it again; false when it did not close by a second click or by Escape
(async (step, arg) => {
  const state = (window.__opens ??= { controls: [] });
  const name = (el) => {
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '';
    const text = (el.localName === 'details' ? el.querySelector('summary') : el).textContent ?? '';
    return `<${el.localName}${cls}> "${text.trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
  };
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    // One pixel, cut: words for a screen reader alone.
    return r.width > 1 && r.height > 1 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  const handle = (el) => (el.localName === 'details' ? el.querySelector(':scope > summary') : el);
  const isOpen = (el) => (el.localName === 'details' ? el.open : el.getAttribute('aria-expanded') === 'true');
  const pause = (ms) => new Promise((done) => setTimeout(done, ms));
  /** Waits until `ready` says yes, for `ms` at most. */
  const until = async (ready, ms) => { for (const end = performance.now() + ms; !ready() && performance.now() < end;) await pause(20); };

  if (step === 'find') {
    // A field with suggestions says aria-expanded="false" too, and opens nothing before a visitor types.
    const FIELD = 'input, textarea, select, [role="combobox"], [role="searchbox"], [role="textbox"], [contenteditable]';
    const all = [...document.querySelectorAll('details:not([open]), [aria-expanded="false"]')].filter((el) => {
      const h = handle(el);
      return h && shown(h) && !el.matches(FIELD) && !h.matches(':disabled, [aria-disabled="true"]') && !(el.localName === 'summary' && el.parentElement?.localName === 'details');
    });
    // Controls of one kind have the same element, the same role and classes, and stand in the same part of the page.
    const kinds = Map.groupBy(all, (el) => [el.localName, el.getAttribute('role') ?? '', [...el.classList].sort().join('.'), el.closest('header, nav, footer, main')?.localName ?? ''].join('|'));
    const right = (el) => handle(el).getBoundingClientRect().right;
    // The first, the one that is nearest to the right edge, and the last: a panel leaves the window at an edge or at an end.
    state.controls = [...kinds.values()].flatMap((list) => [...new Set([list[0], list.reduce((a, b) => (right(b) > right(a) ? b : a)), list.at(-1)])].slice(0, arg.few));
    return state.controls.map(name);
  }

  const el = state.controls[arg];
  const h = handle(el);
  if (step === 'close') {
    // A script may have put the page together anew: then the control is no more, and the page must be loaded again.
    if (!h?.isConnected) return false;
    if (isOpen(el)) { h.click(); await until(() => !isOpen(el), 200); }
    if (isOpen(el)) { (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await until(() => !isOpen(el), 200); }
    return !isOpen(el);
  }

  // Open it. What is seen now and was not seen before, or stands in another place of the page, is what it opened.
  if (!h.isConnected || !shown(h) || isOpen(el)) return [];
  const before = new Map();
  for (const x of document.body.querySelectorAll('*')) if (shown(x)) before.set(x, x.parentElement);
  const opened = () => {
    const now = [...document.body.querySelectorAll('*')].filter((x) => !h.contains(x) && !x.contains(h) && (!before.has(x) || before.get(x) !== x.parentElement) && shown(x));
    if (now.length) return now;
    // A <details> may hold words alone, without an element around them.
    return el.localName === 'details' && el.open && [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) ? [el] : [];
  };
  h.scrollIntoView({ block: 'center', behavior: 'instant' });
  h.focus({ preventScroll: true });
  h.click();
  let parts = [];
  await until(() => (parts = opened()).length > 0, 1500);
  // A movement ends first; one that never ends is not waited for.
  await Promise.race([Promise.allSettled(document.getAnimations().map((a) => a.finished)), pause(600)]);
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  parts = opened();
  if (!parts.length) return [isOpen(el) ? 'it says that it is open, and nothing is seen' : 'nothing opens'];

  const out = [];
  const px = (n) => `${Math.round(n)}px`;
  /** The nearest element around `x` that scrolls or cuts what is in it. The page itself is none. */
  const cutBy = (x) => { for (let p = x.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return p; };
  const off = parts.find((x) => { const r = x.getBoundingClientRect(); return (r.left < -1 || r.right > innerWidth + 1) && r.right > -5000 && !cutBy(x); });
  if (off) { const r = off.getBoundingClientRect(); out.push(`what it opens stands outside the window: ${name(off)} reaches from ${px(r.left)} to ${px(r.right)}, and the window is ${px(innerWidth)} wide`); }
  // The outermost parts: at least one of them must be seen by a visitor who scrolls to it. A part inside a strip that scrolls is left out.
  const outer = parts.filter((x) => !parts.includes(x.parentElement));
  /** The share of the part on the screen that belongs to it and is not cut away or under something else. */
  const seen = (x) => {
    x.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    const r = x.getBoundingClientRect();
    const [l, t, w, b] = [Math.max(r.left, 0), Math.max(r.top, 0), Math.min(r.right, innerWidth), Math.min(r.bottom, innerHeight)];
    if (w <= l || b <= t) return 0;
    let hits = 0;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const at = document.elementFromPoint(l + (w - l) * (i + .5) / 5, t + (b - t) * (j + .5) / 5);
      // What stands inside a part belongs to it.
      if (at && x.contains(at)) hits++;
    }
    return hits / 25;
  };
  const place = [scrollX, scrollY];
  const measured = outer.filter((x) => getComputedStyle(x).pointerEvents !== 'none');
  if (!off && measured.length && measured.every((x) => seen(x) === 0)) out.push(`what it opens cannot be seen, because it is cut away or lies under something else: ${name(measured[0])}`);
  scrollTo({ left: place[0], top: place[1], behavior: 'instant' });
  return out;
})
