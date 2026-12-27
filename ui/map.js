// The map. It is an addition to a list of places that already stands on the page: every place is a link in the
// list and a link in the drawing. This part adds zoom and movement (buttons, keys, drag), the tie between a
// place in the list and its mark, and "which places at this time" or "of this group".
//   <figure data-ui="map"> <svg viewBox="0 0 W H"> … <a data-place="id" data-from="-200" data-to="900" data-group="x">…</a> </svg>
//     <div data-map-tools hidden> <button data-zoom="in"> <button data-zoom="out"> <button data-zoom="reset"> </div>
//     <input type="range" data-map-time min max step value> (optional)   <ol> <li data-place="id">…</li> </ol> </figure>
export function init(fig) {
  const svg = fig.querySelector('svg'); if (!svg) return;
  const [bx, by, bw, bh] = svg.getAttribute('viewBox').split(/\s+/).map(Number);
  let v = { x: bx, y: by, w: bw, h: bh };
  const start = fig.dataset.view ? fig.dataset.view.split(',').map(Number) : null;
  if (start) v = { x: start[0], y: start[1], w: start[2], h: start[3] };
  const home = { ...v };
  const live = fig.querySelector('[data-live]');
  const set = () => { svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); svg.style.setProperty('--zoom', String(bw / v.w)); };
  const clamp = () => { v.w = Math.min(bw, Math.max(bw / 40, v.w)); v.h = v.w * (home.h / home.w); v.x = Math.min(bx + bw - v.w, Math.max(bx, v.x)); v.y = Math.min(by + bh - v.h, Math.max(by, v.y)); };
  const zoom = (f, cx = v.x + v.w / 2, cy = v.y + v.h / 2) => { const w = v.w * f; v.x = cx - (cx - v.x) * (w / v.w); v.y = cy - (cy - v.y) * (w / v.w); v.w = w; clamp(); set(); };
  const tools = fig.querySelector('[data-map-tools]');
  if (tools) {
    tools.hidden = false;
    tools.addEventListener('click', (e) => { const z = e.target.closest('[data-zoom]')?.dataset.zoom; if (z === 'in') zoom(0.6); if (z === 'out') zoom(1 / 0.6); if (z === 'reset') { v = { ...home }; set(); } });
  }
  svg.setAttribute('tabindex', '0');
  svg.addEventListener('keydown', (e) => {
    const s = v.w / 8, k = e.key;
    if (k === '+' || k === '=') zoom(0.6); else if (k === '-') zoom(1 / 0.6); else if (k === '0') { v = { ...home }; set(); }
    else if (k === 'ArrowLeft') { v.x -= s; } else if (k === 'ArrowRight') { v.x += s; } else if (k === 'ArrowUp') { v.y -= s; } else if (k === 'ArrowDown') { v.y += s; } else return;
    if (e.target === svg) e.preventDefault(); clamp(); set();
  });
  let drag = null;
  svg.addEventListener('pointerdown', (e) => { if (e.target.closest('a, [data-href]')) return; drag = { x: e.clientX, y: e.clientY, vx: v.x, vy: v.y }; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', (e) => { if (!drag) return; const k = v.w / svg.clientWidth; v.x = drag.vx - (e.clientX - drag.x) * k; v.y = drag.vy - (e.clientY - drag.y) * k; clamp(); set(); });
  svg.addEventListener('pointerup', () => { drag = null; });
  svg.addEventListener('pointercancel', () => { drag = null; });
  // a mark without a link of its own opens the page that the list links to
  svg.addEventListener('click', (e) => { const to = e.target.closest('[data-href]')?.dataset.href; if (to) location.assign(to); });
  // a place in the list and its mark light together
  const pair = (id, on) => { for (const el of fig.querySelectorAll(`[data-place="${CSS.escape(id)}"]`)) el.toggleAttribute('data-on', on); };
  for (const type of ['pointerover', 'focusin']) fig.addEventListener(type, (e) => { const p = e.target.closest?.('[data-place]'); if (p) pair(p.dataset.place, true); });
  for (const type of ['pointerout', 'focusout']) fig.addEventListener(type, (e) => { const p = e.target.closest?.('[data-place]'); if (p) pair(p.dataset.place, false); });
  // which places: by time and by group
  const time = fig.querySelector('[data-map-time]'), groups = [...fig.querySelectorAll('[data-map-group]')];
  function filter(say) {
    const t = time ? Number(time.value) : null, on = new Set(groups.filter((g) => g.checked).map((g) => g.value));
    let n = 0; const seen = new Set();
    for (const el of fig.querySelectorAll('[data-place]')) {
      const okT = t === null || !el.dataset.from || (Number(el.dataset.from) <= t && t <= Number(el.dataset.to ?? 99999));
      const okG = !groups.length || !el.dataset.group || el.dataset.group.split(' ').some((g) => on.has(g));
      el.hidden = !(okT && okG); if (el.tagName !== 'LI' && el.hidden) el.setAttribute('display', 'none'); else el.removeAttribute('display');
      if (okT && okG && !seen.has(el.dataset.place)) { seen.add(el.dataset.place); n++; }
    }
    const out = fig.querySelector('[data-map-time-out]'); if (out && time) out.textContent = (time.dataset.say || '{t}').replace('{t}', time.value);
    if (say && live) live.textContent = (fig.dataset.sayShown || '{n} places shown').replace('{n}', String(n));
  }
  time?.addEventListener('input', () => filter(true));
  for (const g of groups) g.addEventListener('change', () => filter(true));
  if (time || groups.length) { for (const el of fig.querySelectorAll('[data-map-filter]')) el.hidden = false; filter(false); }
  set();
}
