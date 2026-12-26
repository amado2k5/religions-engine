// Who comes from whom, who left whom, who received from whom. The page holds the relations as text:
//   <… data-ui="relations"> <… id="x" data-node data-from="a b" data-kind="…"> … <button data-trace hidden>…</button> </…>
// "Trace" lights everything a node received from and everything it passed to, and dims the rest. Nothing is drawn
// here: each museum draws its own picture (a table, a list, a thread). No node is given a rank.
export function init(root) {
  const nodes = new Map([...root.querySelectorAll('[data-node]')].map((n) => [n.id, n]));
  const from = (id) => (nodes.get(id)?.dataset.from || '').split(' ').filter(Boolean);
  const to = (id) => [...nodes.values()].filter((n) => (n.dataset.from || '').split(' ').includes(id)).map((n) => n.id);
  const walk = (id, next, acc = new Set()) => { for (const x of next(id)) if (!acc.has(x)) { acc.add(x); walk(x, next, acc); } return acc; };
  const live = root.querySelector('[data-live]');
  let traced = null;
  function trace(id) {
    if (traced === id) id = null;
    traced = id;
    const up = id ? walk(id, from) : new Set(), down = id ? walk(id, to) : new Set();
    for (const [nid, n] of nodes) {
      n.removeAttribute('data-on'); n.removeAttribute('data-dim'); n.removeAttribute('data-rel');
      if (!id) continue;
      if (nid === id) { n.setAttribute('data-on', ''); n.dataset.rel = 'self'; } else if (up.has(nid)) { n.setAttribute('data-on', ''); n.dataset.rel = 'before'; } else if (down.has(nid)) { n.setAttribute('data-on', ''); n.dataset.rel = 'after'; } else n.setAttribute('data-dim', '');
    }
    root.toggleAttribute('data-tracing', Boolean(id));
    for (const b of root.querySelectorAll('[data-trace]')) b.setAttribute('aria-pressed', String(b.closest('[data-node]')?.id === id));
    if (live) live.textContent = id ? (root.dataset.sayTrace || '{before} before, {after} after').replace('{before}', String(up.size)).replace('{after}', String(down.size)) : (root.dataset.sayAll || 'All shown');
  }
  for (const b of root.querySelectorAll('[data-trace]')) { b.hidden = false; b.setAttribute('aria-pressed', 'false'); }
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-trace]'); if (b) trace(b.closest('[data-node]').id); });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && traced) { trace(null); } });
}
