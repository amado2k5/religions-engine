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
let lineIndex;
let words;
/** True when the visitor asked for the words of the sacred texts ("&words=1" of the address). Else they are read when the names give fewer than this. */
let wanted = askedIn(location.hash).get('words') === '1';
const FEW = 5;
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

/** The lines of the sacred texts with these words, by a script that comes only when it is needed: null when the museum has no such texts. */
async function findLines(q, most) {
  if (lineIndex && !lineIndex.n) return null;
  words ??= await import('./search-lines.js');
  const found = await words.readLines(q, lineIndex, getJson, most);
  // A file that did not come is asked for again at the next question.
  if (found.failed) files.clear();
  return found;
}

function item(hit) {
  const li = el('li', {}, el('a', { href: hit.url }, hit.label));
  if (hit.name !== hit.label && !hit.label.startsWith(hit.name)) { const { lang, dir } = scriptOf(hit.name); li.append(' ', el(dir ? 'bdi' : 'span', { lang, dir }, hit.name)); }
  li.append(el('span', { class: 'meta' }, hit.hint));
  return li;
}
const listOf = (hits) => el('ul', { class: 'rows' }, ...hits.slice(0, 50).map(item));

function paint(found, texts, lines, most) {
  const { q, hits, loose, guide } = found;
  box.replaceChildren();
  const line = q.trim() ? statusOf({ ...found, texts: texts && { hits: texts }, done: texts !== null, lines: lines?.all, unread: lines?.failed }, S, scope) : '';
  if (status.textContent !== line) status.textContent = line;
  if (!q.trim()) return;
  if (found.failed) { box.append(el('p', {}, S.failed)); return; }
  const inLines = lines ? words.linesPart({ q, found: lines, most, wanted, S, say, el, again: search }) : [];
  // One letter is no name, and in the Chinese letters it can be a word.
  if (found.short) { box.append(...(lines?.all ? inLines : [el('p', {}, S.short)])); return; }
  // What the visitor asked for stands first.
  if (wanted) box.append(...inLines);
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
  if (lines) { if (!wanted) box.append(...inLines); }
  else if (texts !== null && hits.length >= FEW && !scope && lineIndex?.n) {
    const ask = el('button', { type: 'button' }, say(S.linesAsk, q));
    ask.addEventListener('click', () => { wanted = true; history.replaceState(null, '', `${searchAddress(q, scope)}&words=1`); search(q); });
    box.append(el('p', {}, ask));
  }
  if (texts !== null && !hits.length && !loose.length && !texts.length && !lines?.all && !lines?.failed && !guide) box.append(el('h2', {}, say(S.none, q)), el('p', {}, S.noneHelp));
}

async function search(q, most = 12) {
  const mine = ++run;
  if (q.trim()) root.setAttribute('data-asked', '');
  const found = q.trim() ? await find(q) : { q, hits: [], loose: [] };
  // A slower answer to an older query is dropped.
  if (mine !== run) return;
  paint(found, null);
  const texts = q.trim() && !scope && !found.short && !found.failed ? await findTexts(q).catch(() => []) : [];
  if (mine !== run) return;
  // The index of the lines is one small file; it says whether the museum has such texts at all. The words are read only when they are asked for.
  if (q.trim() && !found.failed) lineIndex ??= await getJson('/search/lines/index.json');
  const lines = q.trim() && !scope && !found.failed && (wanted || found.hits.length < FEW) ? await findLines(q, most).catch(() => null) : null;
  if (mine !== run) return;
  paint(found, texts, lines, most);
  root.toggleAttribute('data-empty', !found.hits.length && !found.loose.length && !texts.length && !lines?.all);
  root.setAttribute('data-answered', '');
}

let timer;
input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => search(input.value), 180); });
input.form.addEventListener('submit', (event) => {
  event.preventDefault();
  clearTimeout(timer);
  // The address can be kept and sent on. The words stand behind the "#", which a browser sends to no server.
  if (input.value.trim()) history.replaceState(null, '', searchAddress(input.value, scope) + (wanted ? '&words=1' : ''));
  search(input.value);
});
const asked = () => {
  const params = askedIn(location.hash);
  const q = params.get('q');
  // Another "#" leads to a place on the page ("#main").
  if (q === null) return;
  scope = scopeOf(params);
  wanted = params.get('words') === '1';
  clearTimeout(timer);
  input.value = q;
  search(q);
};
addEventListener('hashchange', asked);
asked();
