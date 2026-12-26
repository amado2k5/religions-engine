// "Which of these do you want to see?" One behaviour for the versions of a text, the columns of a table and the
// kinds of sentence (teaching, finding, view). The page marks what belongs to a choice:
//   <fieldset data-ui="choose" data-group="versions" data-min="1" hidden> <input type="checkbox" value="sblgnt" checked> …
//   <… data-in="versions:sblgnt">   (shown while that box is ticked)
// Without scripts everything is shown and the fieldset stays hidden. The choice is kept in the address fragment.
export function init(set) {
  const group = set.dataset.group, min = Number(set.dataset.min || 0), max = Number(set.dataset.max || 99);
  const boxes = [...set.querySelectorAll('input[type=checkbox], input[type=radio]')];
  const live = set.querySelector('[data-live]') || Object.assign(set.appendChild(document.createElement('p')), { className: 'live' });
  live.setAttribute('aria-live', 'polite');
  const read = () => new URLSearchParams(location.hash.slice(1)).get(group);
  const fromHash = read();
  if (fromHash !== null) { const on = new Set(fromHash.split(',')); for (const b of boxes) b.checked = on.has(b.value); }
  function apply(changed) {
    let on = boxes.filter((b) => b.checked);
    if (on.length < min && changed) { changed.checked = true; on = boxes.filter((b) => b.checked); }
    if (on.length > max && changed) { const drop = on.find((b) => b !== changed); if (drop) drop.checked = false; on = boxes.filter((b) => b.checked); }
    const ids = new Set(on.map((b) => b.value));
    for (const el of document.querySelectorAll(`[data-in^="${group}:"]`)) el.hidden = !ids.has(el.dataset.in.slice(group.length + 1));
    const host = set.closest('[data-chosen-host]') || document.body;
    host.dataset[`chosen${group[0].toUpperCase()}${group.slice(1)}`] = String(on.length);
    host.style.setProperty(`--chosen-${group}`, String(on.length));
    if (changed) {
      const p = new URLSearchParams(location.hash.slice(1)); p.set(group, [...ids].join(','));
      history.replaceState(null, '', '#' + p.toString().replace(/%2C/g, ','));
      live.textContent = (set.dataset.say || '{n} shown').replace('{n}', String(on.length));
    }
  }
  set.addEventListener('change', (e) => apply(e.target));
  set.hidden = false;
  apply(null);
}
