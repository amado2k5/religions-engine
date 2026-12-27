// One day in several calendars. The page always says which calendar speaks and who computed the date.
//   <span data-ui="calendars" data-cals="hebrew,julian,coptic,ethiopic" data-date="2026-12-26"> fallback text </span>
// Without data-date the visitor's own day is used. Step 1: Intl (the browser's ICU library) and one published
// arithmetic rule (Julian). Nothing here is yet compared with printed tables; the page says so.
const INTL = { hebrew: 'hebrew', coptic: 'coptic', ethiopic: 'ethiopic', indian: 'indian', buddhist: 'buddhist', chinese: 'chinese', dangi: 'dangi', japanese: 'japanese', gregorian: 'gregory' };
const pad = (n) => String(n).padStart(2, '0');
/** Day number (Julian Day Number at noon) of a Gregorian date: Fliegel and Van Flandern's arithmetic. */
export function jdn(y, m, d) { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045; }
/** The Julian calendar date of a day number. */
export function julian(n) { const c = n + 32082, d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor((1461 * d) / 4), m = Math.floor((5 * e + 2) / 153); return { day: e - Math.floor((153 * m + 2) / 5) + 1, month: m + 3 - 12 * Math.floor(m / 10), year: d - 4800 + Math.floor(m / 10) }; }
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Returns { text, by } or null when this browser cannot say. */
export function inCalendar(date, cal, locale = 'en') {
  if (cal === 'julian') { const j = julian(jdn(date.getFullYear(), date.getMonth() + 1, date.getDate())); return { text: `${j.day} ${MONTHS[j.month - 1]} ${j.year}`, by: 'arithmetic' }; }
  const ca = INTL[cal]; if (!ca) return null;
  try {
    const f = new Intl.DateTimeFormat(`${locale}-u-ca-${ca}`, { day: 'numeric', month: 'long', year: 'numeric' });
    if (f.resolvedOptions().calendar !== ca) return null;
    return { text: f.format(date).replace(/\s*\([^)]*\)/g, ''), by: 'intl' }; // the cycle name in brackets is raw data
  } catch { return null; }
}
export function init(el) {
  const date = el.dataset.date ? new Date(el.dataset.date + 'T12:00:00') : new Date();
  const names = JSON.parse(el.dataset.names || '{}');
  const list = document.createElement(el.dataset.as || 'span'); list.className = 'cals';
  let any = false;
  for (const cal of (el.dataset.cals || '').split(',').filter(Boolean)) {
    const r = inCalendar(date, cal, el.dataset.locale || 'en');
    const item = document.createElement(el.dataset.as === 'dl' ? 'div' : 'span'); item.className = 'cal'; item.dataset.cal = cal;
    const dt = document.createElement(el.dataset.as === 'dl' ? 'dt' : 'span'); dt.className = 'cal-name'; dt.textContent = names[cal] ?? cal;
    const dd = document.createElement(el.dataset.as === 'dl' ? 'dd' : 'span'); dd.className = 'cal-date';
    if (r) { dd.textContent = r.text; dd.dataset.by = r.by; any = true; } else { dd.textContent = el.dataset.sayNone || 'this browser cannot compute it'; dd.dataset.by = 'none'; }
    item.append(dt, ' ', dd); list.append(item, ' ');
  }
  if (any) { el.replaceChildren(list); el.dataset.computed = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; }
}
