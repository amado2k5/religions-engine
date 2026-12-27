// Search by names, with and without diacritics, in several spellings and scripts. Three states, each with words
// and a way on: an answer, nothing found, the service away. The index is one static file; nothing leaves the device.
//   <form data-ui="search" data-index="/search-index.json" action="/search/"> <input name="q"> … </form>
//   <div data-search-out aria-live="polite"></div>   (on the search page; elsewhere the form leads there)
export function fold(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05c7\u064b-\u065f\u0670\u0951-\u0954\u1cd0-\u1cff]/g, '')
    .replace(/[\u02bc\u02bb\u02be\u02bf'’‘`\-‐‑–.]/g, '').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ø/g, 'o').replace(/đ/g, 'd').replace(/ł/g, 'l')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}
// How many letters apart two words are, up to a limit. Used only when nothing was found.
function apart(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
  return row[b.length];
}
const near = (index, f) => { const max = f.length > 7 ? 2 : f.length > 3 ? 1 : 0; if (!max) return [];
  return index.map((r) => [Math.min(...r.n.flatMap((n) => [n, ...n.split(' ')]).map((n) => apart(f, n, max))), r]).filter(([d]) => d <= max).sort((a, b) => a[0] - b[0]).slice(0, 5).map(([, r]) => r); };
export function init(form) {
  const out = document.querySelector('[data-search-out]'); const input = form.querySelector('input[name=q]');
  if (!out) { // not the search page: go there, with the words in the fragment (no query string in any address)
    form.addEventListener('submit', (e) => { e.preventDefault(); location.href = form.getAttribute('action') + '#q=' + encodeURIComponent(input.value.trim()); });
    return;
  }
  const say = JSON.parse(out.dataset.words || '{}'); let index = null, state = 'idle';
  const el = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const list = (rs) => el('ol', { className: 'search-hits' }, rs.map((h) => el('li', {}, [el('a', { href: h.u, textContent: h.t }), ' ', el('span', { className: 'search-kind', textContent: h.k }), h.d ? el('p', { textContent: h.d }) : ''])));
  function paint(q, hits) {
    out.dataset.state = state; out.replaceChildren();
    if (state === 'away') { out.append(el('p', { className: 'search-msg', textContent: say.away || 'The search is away. The lists by name still work.' })); return; }
    if (state === 'loading') { out.append(el('p', { className: 'search-msg', textContent: say.loading || 'Searching…' })); return; }
    if (!q) { out.append(el('p', { className: 'search-msg', textContent: say.idle || 'Type a name.' })); return; }
    if (!hits.length) { out.append(el('p', { className: 'search-msg', textContent: (say.none || 'Nothing found for “{q}”.').replace('{q}', q) }), el('p', { className: 'search-hint', textContent: say.hint || '' }));
      const close = index ? near(index, fold(q)) : []; if (close.length) out.append(el('p', { className: 'search-msg', textContent: say.near || 'Close to it:' }), list(close)); return; }
    out.append(el('p', { className: 'search-msg', textContent: (hits.length === 1 ? say.one || '1 found' : say.many || '{n} found').replace('{n}', String(hits.length)) }));
    out.append(list(hits.slice(0, 50)));
  }
  function run() {
    const q = input.value.trim(), f = fold(q);
    history.replaceState(null, '', q ? '#q=' + encodeURIComponent(q) : location.pathname);
    if (!index || !f) return paint(q, []);
    const hits = index.map((r) => { let best = 9; for (const n of r.n) { if (n === f) best = Math.min(best, 0); else if (n.startsWith(f)) best = Math.min(best, 1); else if (n.includes(f)) best = Math.min(best, 2); } return [best, r]; })
      .filter(([b]) => b < 9).sort((a, b) => a[0] - b[0] || a[1].t.localeCompare(b[1].t)).map(([, r]) => r);
    paint(q, hits);
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  input.addEventListener('input', () => { if (index) run(); });
  const q0 = new URLSearchParams(location.hash.slice(1)).get('q'); if (q0) input.value = q0;
  // The search field in the header leads here too: on this page only the end of the address changes.
  addEventListener('hashchange', () => { const q = new URLSearchParams(location.hash.slice(1)).get('q') || ''; if (q !== input.value.trim()) { input.value = q; if (index) run(); } });
  state = 'loading'; paint(input.value, []);
  fetch(form.dataset.index).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then((j) => { index = j; state = 'ready'; run(); }, () => { state = 'away'; paint('', []); });
}
