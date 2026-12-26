// Loads only the parts that a page uses. Every part improves HTML that already reads without scripts.
const seen = new Map();
for (const el of document.querySelectorAll('[data-ui]')) {
  for (const name of el.dataset.ui.split(' ')) {
    if (!/^[a-z-]+$/.test(name)) continue;
    if (!seen.has(name)) seen.set(name, import(`./${name}.js`));
    seen.get(name).then((m) => m.init(el)).catch(() => { el.dataset.uiFailed = name; });
  }
}
