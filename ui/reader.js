// The text reader. The page already holds every version as text; this part adds:
//  - the same passage lit in every version that is aligned by reference (never across versions marked as parallels);
//  - "go to a reference", and the reference in the address fragment, so that a verse can be linked;
//  - "copy the reference", which always carries the edition, the translator and the licence.
// Contract: <section data-ui="reader"> … <article data-version="id" data-align="ref|none" data-cite="edition · translator · licence">
//             <p data-seg="1:1"><span data-ref>1:1</span> text</p> … </article>
export function init(root) {
  const versions = [...root.querySelectorAll('[data-version]')];
  const aligned = versions.filter((v) => v.dataset.align !== 'none');
  // Versions may be blocks that hold their passages, or columns of one table: then the passages are cells of the rows.
  const loose = (sel) => [...root.querySelectorAll(sel)].filter((el) => !el.closest('[data-align="none"]'));
  const segs = (ref) => { const sel = `[data-seg="${CSS.escape(ref)}"]`; const inside = aligned.flatMap((v) => [...v.querySelectorAll(sel)]); return inside.length ? inside : loose(sel); };
  const live = root.querySelector('[data-live]');
  let current = null;
  function light(ref, { scroll = false, say = false } = {}) {
    for (const el of root.querySelectorAll('[data-seg][data-on]')) el.removeAttribute('data-on');
    const hit = segs(ref);
    if (!hit.length) return false;
    for (const el of hit) el.setAttribute('data-on', '');
    current = ref;
    if (scroll) hit.find((el) => !el.closest('[hidden]'))?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (say && live) live.textContent = (root.dataset.sayAt || 'At {ref}').replace('{ref}', ref);
    return true;
  }
  root.addEventListener('pointerover', (e) => { const s = e.target.closest?.('[data-seg]'); if (s && s.closest('[data-align]')?.dataset.align !== 'none') light(s.dataset.seg); });
  root.addEventListener('click', (e) => {
    const s = e.target.closest('[data-ref]')?.closest('[data-seg]');
    // The number is a link to its own line; the address keeps the choice of versions beside it.
    if (s && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); light(s.dataset.seg, { say: true }); const p = new URLSearchParams(location.hash.slice(1)); p.set('at', s.dataset.seg); history.replaceState(null, '', '#' + p.toString().replace(/%3A/g, ':')); }
    const copy = e.target.closest('[data-copy-cite]');
    if (copy) {
      const v = copy.closest('[data-version]'); const text = `${root.dataset.title || document.title}${current ? ' ' + current : ''}. ${v.dataset.cite}. ${location.href.split('#')[0]}${current ? '#at=' + current : ''}`;
      const done = () => { if (live) live.textContent = root.dataset.sayCopied || 'Reference copied'; };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => prompt(root.dataset.sayCopy || 'Copy this reference', text)); else prompt(root.dataset.sayCopy || 'Copy this reference', text);
    }
  });
  const form = root.querySelector('[data-goto]');
  if (form) {
    form.hidden = false;
    const inV = aligned.flatMap((v) => [...v.querySelectorAll('[data-seg]')]);
    const refs = [...new Set((inV.length ? inV : loose('[data-seg]')).map((s) => s.dataset.seg))];
    const step = (d) => { const i = refs.indexOf(current); const next = refs[Math.max(0, Math.min(refs.length - 1, (i < 0 ? (d > 0 ? -1 : refs.length) : i) + d))]; if (next) light(next, { scroll: true, say: true }); };
    form.addEventListener('submit', (e) => {
      e.preventDefault(); const q = form.querySelector('input').value.trim();
      const ref = refs.find((r) => r === q) || refs.find((r) => r.endsWith(q)) || refs.find((r) => r.includes(q));
      if (!ref || !light(ref, { scroll: true, say: true })) { if (live) live.textContent = (root.dataset.sayNone || 'No passage {q} here').replace('{q}', q); }
    });
    form.querySelector('[data-prev]')?.addEventListener('click', () => step(-1));
    form.querySelector('[data-next]')?.addEventListener('click', () => step(1));
  }
  const at = new URLSearchParams(location.hash.slice(1)).get('at');
  if (at) light(at, { scroll: true });
}
