// The search page: it looks a name up in the small files that the build wrote. Nothing but the names of those files is
// asked of a server. Three answers are possible, and each has its words: results, no result, and an index that did not come.
import { answer, askedIn, idKeys, idUrl, scopeOf, scriptOf, searchAddress, statusOf, within } from './search-keys.js';
import { passageUrl, snippet, textLookup } from './search-text.js';

const box = document.getElementById('results');
const input = document.getElementById('q');
const status = document.getElementById('find-status');
const root = document.documentElement;
const S = JSON.parse(box.dataset.strings);
let scope = scopeOf(askedIn(location.hash));
const files = new Map();
let index;
let textIndex;
let run = 0;

const say = (text, ...args) => text.replace(/\{(\d)\}/g, (_, i) => String(args[Number(i)]));
const el = (tag, attrs = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== false) node.setAttribute(k, v);
  node.append(...kids);
  return node;
};
const getJson = (url) => {
  if (!files.has(url)) files.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  return files.get(url);
};

async function find(q) {
  index ??= await getJson('/search/index.json');
  if (!index) { files.clear(); return { q, hits: [], loose: [], failed: true }; }
  const names = await answer(q, index, getJson, await getJson('/search/guides.json'));
  const byId = [];
  for (const key of idKeys(q)) for (const [url, label, hint] of (await getJson(idUrl(key)))?.[key] ?? []) byId.push({ url, label, name: label, hint });
  const have = new Set(byId.map((x) => x.url));
  return within({ q, ...names, ...(byId.length ? { short: false } : {}), hits: [...byId, ...names.hits.filter((x) => !have.has(x.url))], loose: names.loose ?? [] }, scope);
}
async function findTexts(q) {
  textIndex ??= await getJson('/search/text/index.json');
  if (!textIndex?.n) return [];
  const got = await textLookup(q, textIndex, getJson);
  return Promise.all(got.hits.slice(0, 6).map(async (n) => ({ passage: (await getJson(passageUrl(n, textIndex.per)))?.p[n % textIndex.per], terms: got.terms })));
}

function item(hit) {
  const li = el('li', {}, el('a', { href: hit.url }, hit.label));
  if (hit.name !== hit.label && !hit.label.startsWith(hit.name)) { const { lang, dir } = scriptOf(hit.name); li.append(' ', el(dir ? 'bdi' : 'span', { lang, dir }, hit.name)); }
  li.append(el('span', { class: 'meta' }, hit.hint));
  return li;
}
const listOf = (hits) => el('ul', { class: 'rows' }, ...hits.slice(0, 50).map(item));

function paint(found, texts) {
  const { q, hits, loose, guide } = found;
  box.replaceChildren();
  const words = q.trim() ? statusOf({ ...found, texts: texts && { hits: texts }, done: texts !== null }, S, scope) : '';
  if (status.textContent !== words) status.textContent = words;
  if (!q.trim()) return;
  if (found.failed) { box.append(el('p', {}, S.failed)); return; }
  if (found.short) { box.append(el('p', {}, S.short)); return; }
  if (guide) box.append(el('h2', {}, guide[0]), el('ul', { class: 'rows' }, ...guide[1].map(([url, label]) => el('li', {}, el('a', { href: url }, label)))));
  if (hits.length) {
    box.append(el('h2', {}, say(hits.length === 1 ? S.one : S.many, hits.length, found.as ?? q)));
    if (found.as) box.append(el('p', {}, found.unit ? say(S.inUnit, q, found.as, found.unit) : say(S.untitled, q, found.as)));
    box.append(listOf(hits));
  }
  if (loose.length) box.append(el('h2', {}, hits.length ? S.similar : say(S.similarOnly, q)), el('p', {}, S.similarHelp), listOf(loose));
  if (texts?.length) {
    box.append(el('h2', {}, S.texts), el('ul', { class: 'rows' }, ...texts.filter((x) => x.passage).map(({ passage: [url, title, kind, heading, text], terms }) =>
      el('li', {}, el('a', { href: url }, heading ? `${title}: ${heading}` : title), el('span', { class: 'meta' }, kind), el('p', {}, ...snippet(text, terms).map(([piece, hit]) => (hit ? el('mark', {}, piece) : piece)))))));
  }
  if (texts !== null && !hits.length && !loose.length && !texts.length && !guide) box.append(el('h2', {}, say(S.none, q)), el('p', {}, S.noneHelp));
}

async function search(q) {
  const mine = ++run;
  if (q.trim()) root.setAttribute('data-asked', '');
  const found = q.trim() ? await find(q) : { q, hits: [], loose: [] };
  // A slower answer to an older query is dropped.
  if (mine !== run) return;
  paint(found, null);
  const texts = q.trim() && !scope && !found.short && !found.failed ? await findTexts(q).catch(() => []) : [];
  if (mine !== run) return;
  paint(found, texts);
  root.toggleAttribute('data-empty', !found.hits.length && !found.loose.length && !texts.length);
  root.setAttribute('data-answered', '');
}

let timer;
input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => search(input.value), 180); });
input.form.addEventListener('submit', (event) => {
  event.preventDefault();
  clearTimeout(timer);
  // The address can be kept and sent on. The words stand behind the "#", which a browser sends to no server.
  if (input.value.trim()) history.replaceState(null, '', searchAddress(input.value, scope));
  search(input.value);
});
const asked = () => {
  const params = askedIn(location.hash);
  const q = params.get('q');
  // Another "#" leads to a place on the page ("#main").
  if (q === null) return;
  scope = scopeOf(params);
  clearTimeout(timer);
  input.value = q;
  search(q);
};
addEventListener('hashchange', asked);
asked();
