// A care note stands before what a visitor may not wish to meet (human remains, a relic, victims, a divine name in a
// picture, a holy figure). The visitor chooses. Built on <details>, so the choice works without scripts; with
// scripts the picture is not even fetched before the choice, and the choice can be kept for this visit.
//   <details data-ui="care" data-care="human-remains"> <summary>…</summary>
//     <a data-care-picture href="/pictures/x.jpg" data-alt="…" data-w="800" data-h="600">Open the picture</a>
//     <label hidden><input type="checkbox" data-care-keep> …</label> </details>
export function init(d) {
  const flag = d.dataset.care, key = `care:${flag}`;
  const show = () => {
    for (const a of d.querySelectorAll('a[data-care-picture]')) {
      const img = new Image(); img.alt = a.dataset.alt || ''; img.width = Number(a.dataset.w) || 0; img.height = Number(a.dataset.h) || 0; img.decoding = 'async'; img.src = a.href; a.replaceWith(img);
    }
  };
  d.addEventListener('toggle', () => { if (d.open) show(); });
  const keep = d.querySelector('[data-care-keep]');
  if (keep) {
    keep.closest('label').hidden = false;
    try { if (sessionStorage.getItem(key) === '1') { keep.checked = true; d.open = true; } } catch { /* private mode */ }
    keep.addEventListener('change', () => { try { keep.checked ? sessionStorage.setItem(key, '1') : sessionStorage.removeItem(key); } catch { /* private mode */ } });
  }
  if (d.open) show();
}
