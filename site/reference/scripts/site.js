// The switch of the theme, and the sharp picture behind a notice.
const root = document.documentElement;
const button = document.querySelector('[data-switch="theme"]');
if (button) {
  const dark = () => (root.dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
  const paint = () => { button.textContent = dark() ? button.dataset.light : button.dataset.dark; };
  button.addEventListener('click', () => {
    root.dataset.theme = dark() ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch { /* The choice then holds for this page. */ }
    paint();
  });
  paint();
  button.hidden = false;
}
for (const link of document.querySelectorAll('.m-veil-open a')) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    const { w, h, alt } = link.dataset;
    const img = Object.assign(new Image(Number(w), Number(h)), { src: link.href, alt });
    link.parentElement.replaceWith(img);
  });
}
