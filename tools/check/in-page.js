// Runs inside the page, for tools/check/browser.ts. It returns the layout problems of the page as it is now:
// sideways overflow, text that is too small, targets that are too small, and a list in the navigation that does not fit
// on the screen when it is open.
(() => {
    const out = [];
    const doc = document.documentElement;
    const name = (el) => {
      const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '';
      return `<${el.tagName.toLowerCase()}${cls}> "${(el.textContent ?? '').trim().slice(0, 40)}"`;
    };
    if (doc.scrollWidth > window.innerWidth + 1) {
      // Name the first element that reaches past the right edge and is not inside a strip that scrolls by design.
      let culprit = '';
      for (const el of document.body.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.right > window.innerWidth + 1 && r.width > 0) {
          let scroller = false;
          for (let p = el.parentElement; p; p = p.parentElement) {
            const o = getComputedStyle(p).overflowX;
            if (o === 'auto' || o === 'scroll' || o === 'hidden') { scroller = true; break; }
          }
          if (!scroller) { culprit = name(el); break; }
        }
      }
      out.push(`the page is ${doc.scrollWidth}px wide in a ${window.innerWidth}px window${culprit ? `; first element past the edge: ${culprit}` : ''}`);
    }
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      // What a closed <details> holds is not on the screen, whatever size the browser reports for it.
      if (el.closest('details:not([open]) > :not(summary)')) return false;
      const s = getComputedStyle(el);
      return s.visibility !== 'hidden' && s.display !== 'none';
    };
    const clipped = (el) => { const r = el.getBoundingClientRect(); return r.width <= 1 && r.height <= 1; };
    // Text below 12 CSS px.
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const small = new Set();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.textContent?.trim() || !visible(el) || clipped(el) || el.closest('sup, script')) continue;
      if (parseFloat(getComputedStyle(el).fontSize) < 12) small.add(el);
    }
    for (const el of [...small].slice(0, 3)) out.push(`text smaller than 12px: ${name(el)}`);
    // Targets: controls in the navigation parts must be at least 24 by 24 CSS px (WCAG 2.2, 2.5.8).
    const CONTROLS = 'header a, header button, header input, header select, nav a, nav button, form button, form input, form select, summary';
    let bad = 0;
    const targets = (scope, selector) => {
      for (const el of scope.querySelectorAll(selector)) {
        if (!visible(el)) continue;
        const r = el.getBoundingClientRect();
        if ((r.width < 24 || r.height < 24) && bad++ < 3) out.push(`a target of ${Math.round(r.width)}×${Math.round(r.height)}px, below 24×24: ${name(el)}`);
      }
    };
    targets(document, CONTROLS);
    // A list that opens in the header or in a navigation (<details>). Each one is opened, measured and closed again: no part
    // of it is outside the screen, and its links are targets like the others.
    const px = (n) => Math.round(n * 10) / 10;
    for (const d of document.querySelectorAll('header details, nav details')) {
      const panel = [...d.children].find((x) => x.localName !== 'summary');
      if (!panel || !visible(d)) continue;
      const was = d.open;
      d.open = true;
      const r = panel.getBoundingClientRect();
      const what = `the open list of "${(d.querySelector('summary')?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
      if (r.width === 0 || r.height === 0) out.push(`${what} has no size`);
      else if (r.left < -.5 || r.right > window.innerWidth + .5) out.push(`${what} is partly off the screen: it reaches from ${px(r.left)} to ${px(r.right)}, and the screen ends at ${window.innerWidth}`);
      else targets(panel, 'a');
      d.open = was;
    }
    return out;
})()
