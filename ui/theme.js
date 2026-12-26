// Light, dark, or as the device says. The choice is kept on the device; the head script applies it before paint.
export function init(btn) {
  const root = document.documentElement, order = ['auto', 'light', 'dark'];
  const words = JSON.parse(btn.dataset.words || '{"auto":"Theme: as the device","light":"Theme: light","dark":"Theme: dark"}');
  const show = () => { const t = root.dataset.theme || 'auto'; btn.textContent = words[t]; btn.setAttribute('aria-pressed', String(t !== 'auto')); };
  btn.hidden = false;
  btn.addEventListener('click', () => {
    const next = order[(order.indexOf(root.dataset.theme || 'auto') + 1) % 3];
    if (next === 'auto') delete root.dataset.theme; else root.dataset.theme = next;
    try { next === 'auto' ? localStorage.removeItem('theme') : localStorage.setItem('theme', next); } catch { /* private mode */ }
    show();
  });
  show();
}
