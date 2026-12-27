// The keys of the names index. The build and the search page both use this file, so a name is cut into keys in
// one way only. The engine folds only what is neutral for every language; the spellings that the names of one country
// share are the museum's (schema/search.json). They travel with the index (`rules` of /search/index.json), so the page
// always reads a query in the way in which the index was written.

/** A query or a key shorter than this finds nothing. */
export const MIN = 2;

// What is one letter in every language. Letters of Latin alphabets that Unicode does not take apart; the signs for ayn
// and hamza in Latin letters and the apostrophes, which are no gap in a word; the forms of alef, yeh and teh marbuta, and
// the tatweel, which only makes a word longer.
const NEUTRAL = {
  'ı': 'i', 'ø': 'o', 'ł': 'l', 'đ': 'd', 'ð': 'd', 'þ': 'th', 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ħ': 'h',
  'ʿ': '', 'ʾ': '', 'ʻ': '', 'ʼ': '', '\u2018': '', '\u2019': '', "'": '', '`': '', 'ˁ': '', 'ˀ': '',
  'ٱ': 'ا', 'ى': 'ي', 'ی': 'ي', 'ة': 'ه', 'ـ': '',
};
// A mark on a letter of these alphabets is an accent (in Coptic the stroke above a letter), and people leave it out. In Javanese, Balinese, Devanagari and
// their kin a mark is a vowel or closes a syllable: without it another name stands there.
const ACCENTED = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Coptic}]/u;
/** The vowel marks of Arabic, the hamza and the madda above and below a letter, and the signs of the Qur'an. */
const ARABIC_MARK = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06dc\u06df-\u06e4\u06e7\u06e8\u06ea-\u06ed\u08d3-\u08e1\u08e3-\u08ff]/;

/** The form of a text that is neutral for every language: lower case, no accents, no Arabic vowel marks, one space between words. */
export function neutral(text) {
  let out = '';
  let base = '';
  for (const ch of String(text).normalize('NFKD').toLowerCase()) {
    if (/\p{M}/u.test(ch)) {
      const accent = ACCENTED.test(base) || ARABIC_MARK.test(ch) || (!base && /[\u0300-\u036f]/.test(ch));
      if (!accent) out += ch;
      continue;
    }
    base = ch;
    const f = NEUTRAL[ch];
    if (f !== undefined) out += f;
    else if (/[\p{L}\p{N}]/u.test(ch)) out += ch;
    else { out += ' '; base = ''; }
  }
  return out.replace(/\s+/g, ' ').trim();
}

const literal = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * One function for a list of groups: it writes every member of a group in one way. Groups that share a member are one
 * group, so their order says nothing. The longest member is taken first, in one pass from left to right. `^` before a member
 * and `$` after it hold it to the start and to the end of a word. In a group with "" the members are left out; with
 * `keepFirst`, one at the start of a word stays, as the first member of its group.
 */
function folder(groups, keepFirst) {
  const classes = [];
  for (const g of groups) {
    const all = new Set(g);
    for (let i = classes.length - 1; i >= 0; i--) if (g.some((m) => m && classes[i].has(m))) for (const m of classes.splice(i, 1)[0]) all.add(m);
    classes.push(all);
  }
  const to = new Map();
  for (const c of classes) {
    // Plain Latin letters stand for a group before the letters of another script, then the shortest member.
    const plain = [...c].filter(Boolean).map((m) => ({ m, word: m.replace(/^\^|\$$/g, '') }))
      .sort((a, b) => Number(!/^[a-z]+$/.test(a.word)) - Number(!/^[a-z]+$/.test(b.word)) || a.word.length - b.word.length || (a.word < b.word ? -1 : 1));
    for (const { m, word } of plain) to.set(m, { word, form: plain[0].word, drop: c.has('') });
  }
  if (!to.size) return (s) => s;
  const rows = [...to].sort(([a, x], [b, y]) => y.word.length - x.word.length || b.length - a.length || (a < b ? -1 : 1));
  const re = new RegExp(rows.map(([m, x]) => `(${m.startsWith('^') ? '(?<!\\S)' : ''}${literal(x.word)}${m.endsWith('$') ? '(?!\\S)' : ''})`).join('|'), 'gu');
  return (s) => s.replace(re, (...found) => {
    const x = rows[found.slice(1, rows.length + 1).findIndex((g) => g !== undefined)][1];
    const at = found[rows.length + 1];
    return x.drop && !(keepFirst && (at === 0 || s[at - 1] === ' ')) ? '' : x.form;
  });
}

/** The words that a language puts around a name. `stop`: no key of the index. `titles` and `kinds`: they stand before a name and are often no part of it. `around`: between a name and the unit that holds it. `small` and `filler`: they do not name the subject of a query. */
export const WORDS = {
  en: {
    stop: 'the of and de la le von van',
    titles: 'king queen sultan caliph emir amir prince princess emperor empress president general marshal pasha pope patriarch bishop father saint st rabbi imam prophet lord lady sir dr doctor professor mr mrs miss',
    kinds: 'mosque church monastery cathedral synagogue shrine temple tomb citadel fortress palace museum city town village',
    around: 'in at near region',
    small: 'a an the of in on at and or to for from about with s',
    filler: 'is was were are be do did does how what who when where why which tell me show ancient history museum',
  },
  ar: {
    stop: 'al el ibn bin bint بن ابن بنت',
    titles: `sheikh shaikh shaykh sayyid sayyida sayyidna sayyidina sidi sultana vizier
 ملك ملكة سلطان سلطانة خليفة أمير أميرة إمبراطور رئيس لواء مشير باشا قائد بابا بطريرك قديس قديسة نبي سيدنا سيدتنا سيد سيدة سيدي مولاي لالة للا إمام شيخ
 وزير زعيم دكتور دكتورة أستاذ كاتب شاعر فنان فنانة مطرب مطربة`,
    kinds: 'madrasa medrese souk جامع مسجد كنيسة كاتدرائية دير معبد مقبرة ضريح مقام قلعة قصر زاوية مدرسة سوق متحف مدينة قرية',
    around: 'في',
    small: 'في من عن إلى',
    filler: 'ما ماذا كيف متى أين لماذا قديم قديمة تاريخ متحف',
  },
};
const LISTS = ['stop', 'titles', 'kinds', 'around', 'small', 'filler'];

const cuts = new Map();
// The rules in use. `useRules` sets them once for a build and once for a page.
let letters = (s) => s;
let sounds = null;
let drops = false;
let article = null;
let lists = Object.fromEntries(LISTS.map((k) => [k, new Set()]));
let paths = {};
let pages = [];
let marks = [];
let inUse = null;

/**
 * Takes the rules of a museum. `folds`: the spellings that its names share, as pairs or groups (["ş", "sh"], ["oe", "u"]).
 * A group in plain Latin letters joins similar spellings, which are asked when few names answer a query as it was typed;
 * an accent does not count in it, so ["ş", "sh"] is "s" with "sh". A group with a letter of another kind (["ک", "ك"]) makes
 * these letters one in every name and query. `article`: the article that is joined to a word, and the particles that can stand
 * before it. `words`: the names of rows of WORDS; `own`, more words for the lists ("title words of this country");
 * `paths`, the classes whose addresses do not begin with their id; `pages`, the beginnings of other addresses and the
 * kind under which they stand in the results; `scripts`, the letters, the language and the direction of each script. A rule
 * that is not in this form stops the build.
 */
export function useRules(rules) {
  if (!rules || rules === inUse) return;
  const joined = { letters: [], sounds: [] };
  for (const g of rules.folds ?? []) {
    if (!Array.isArray(g) || !g.length || g.some((m) => typeof m !== 'string')) throw new Error(`schema/search.json: a fold is a list of spellings that are one, such as ["ş", "sh"], and not ${JSON.stringify(g)}`);
    const own = g.map((m) => m && (m.startsWith('^') ? '^' : '') + neutral(m) + (m.endsWith('$') ? '$' : ''));
    if (own.some((m, i) => g[i] && (!m.replace(/^\^|\$$/g, '') || m.includes(' ')))) throw new Error(`schema/search.json: the fold ${JSON.stringify(g)} has a spelling that is no letter of a word`);
    (own.every((m) => /^\^?[a-z]*\$?$/.test(m)) ? joined.sounds : joined.letters).push(own);
  }
  letters = folder(joined.letters, false);
  sounds = joined.sounds.length ? folder(joined.sounds, true) : null;
  drops = joined.sounds.some((g) => g.includes('') && g.some((m) => m && !m.endsWith('$')));
  article = rules.article ? { alone: new RegExp(`^${literal(norm(rules.article.word))}(?=..)`, 'u'), after: new RegExp(`^[${literal(norm(rules.article.after ?? ''))}]?${literal(norm(rules.article.word))}(?=..)`, 'u') } : null;
  lists = Object.fromEntries(LISTS.map((k) => [k, new Set()]));
  for (const id of rules.words ?? []) if (!Object.hasOwn(WORDS, id)) throw new Error(`schema/search.json names the words "${id}"; the engine has: ${Object.keys(WORDS).join(', ')}`);
  for (const from of [...(rules.words ?? []).map((id) => WORDS[id]), rules.own ?? {}]) {
    for (const k of Object.keys(from)) {
      if (!LISTS.includes(k)) throw new Error(`schema/search.json has a list "${k}"; the lists are: ${LISTS.join(', ')}`);
      const text = Array.isArray(from[k]) ? from[k].join(' ') : from[k];
      for (const w of norm(text).split(' ')) if (w) lists[k].add(w);
    }
  }
  paths = rules.paths ?? {};
  pages = Object.entries(rules.pages ?? {});
  marks = (rules.scripts ?? []).map(([set, lang, dir]) => [new RegExp(`[${set}]`, 'u'), lang, dir]);
  cuts.clear();
  inUse = rules;
}

/** True for a word that is no key: a visitor does not look for a place by "the" or by an article. */
export const isStop = (word) => lists.stop.has(word);
/** A word without the article that is joined to it, where the museum states one. */
export const bare = (word) => (article ? word.replace(article.alone, '') : word);
/** The same for a word of a text, which can have a particle before the article ("and the", "in the"). */
export const bareInText = (word) => (article ? word.replace(article.after, '') : word);

/**
 * The plain form of a name or of a query: the neutral form, with the letters that the museum holds for one written as
 * one. "Ḥamāh" gives "hamah" and "أَبُو كَمَال" gives "ابو كمال".
 */
export const norm = (text) => letters(neutral(text));

// Where letters meet digits a word is cut: "E6043" is "e" and "6043", "7a" is "7" and "a". An ordinal stays whole.
const BORDER = /(?<=[\p{L}\p{M}])(?=[0-9])|(?<=[0-9])(?=\p{L})/u;
const ORDINAL = /^[0-9]+(?:st|nd|rd|th)$/;

/**
 * The words of a plain text. Visitors write the number of an object in more than one way: "6043" for "E6043",
 * "9.182.7" for "09.182.7a–c", "A466351" for "A466351-0". So a word is cut between letters and digits, and a
 * number loses the zeros at its start. A number that would be too short to look up without its zero ("04") keeps it.
 */
function words(text) {
  const out = [];
  for (const w of norm(text).split(' ')) {
    if (!w) continue;
    for (const part of ORDINAL.test(w) ? [w] : w.split(BORDER)) out.push(part.replace(/^0+(?=[0-9]+$)/, ''));
  }
  return out.length === 1 && out[0].length < MIN ? [norm(text)] : out;
}

/**
 * A name or a query, cut for matching.
 * `kept`: the words that count, without stop words and without the Arabic article; `k`: those words as one.
 * `sq`: the whole text as one word, without a stop word or an article at its start. "Kafr El Sheikh",
 * "Kafr el-Sheikh" and "Kafrelsheikh" give one `sq`; so do "كفر الشيخ" and "كفرالشيخ".
 * `tail`: a number without the letters before it, as one word: "E.433.1982" gives "4331982". Empty for other texts.
 * `stems`: a number without the letters of its parts at the end, with and without the letters before it: "E77A" gives
 * "e77" and "77", "09.182.7a–c" gives "91827".
 */
export function cut(text) {
  const raw = words(text);
  const all = raw.map(bare);
  let kept = all.filter((w) => !isStop(w));
  // A name that is only stop words ("The") keeps them.
  if (!kept.length) kept = all;
  let lead = 0;
  while (lead < raw.length - 1 && isStop(raw[lead])) lead++;
  let sq = bare(raw.slice(lead).join(''));
  // "بنت ع" without its first word is one letter, which nobody can look up.
  if ([...sq].length < MIN) sq = raw.join('');
  const tail = /^[a-z]{1,3}$/.test(raw[lead] ?? '') && /^[0-9]/.test(raw[lead + 1] ?? '') ? raw.slice(lead + 1).join('') : '';
  let end = raw.length;
  while (end > lead + 1 && /^[a-z]$/.test(raw[end - 1])) end--;
  const stems = [];
  if (end < raw.length && /^[0-9]/.test(raw[end - 1]) && (tail || /^[0-9]/.test(raw[lead]))) {
    stems.push(raw.slice(lead, end).join(''));
    if (tail) stems.push(raw.slice(lead + 1, end).join(''));
  }
  return { kept, sq, k: kept.join(''), tail, stems };
}

const long = (k) => [...k].length >= MIN;

/** The keys that a name is filed under: each word that counts, the whole name as one word, and the tail of a number. */
export function keysOf(name) {
  const c = cut(name);
  return [...new Set([...c.kept, c.sq, c.tail])].filter(long);
}

const LATIN = /^[a-z0-9]+$/;

/**
 * The skeleton of a word in Latin letters: what stays the same across the ways of writing one name, by the folds of the
 * museum. A museum without folds of Latin letters has no skeletons. A word in another script has none, and
 * neither has a number: "1224" is not another way to write "124".
 */
export function skeleton(word) {
  if (!sounds || !LATIN.test(word) || !/[a-z]/.test(word)) return '';
  return sounds(word).replace(/(.)\1+/g, '$1');
}

/**
 * A word of a text as it sounds, by the folds of the museum in Latin letters; another word stays as it is. `start`: only its first letters matter, so
 * nothing is left out at its end; where the museum leaves out vowels, the first letters are taken as they are written.
 */
export function soundOf(word, start = false) {
  if (!sounds || !LATIN.test(word) || !/[a-z]/.test(word) || (start && drops)) return word;
  return start ? sounds(`${word}\u0001`).replace('\u0001', '') : sounds(word);
}

/** The skeletons of a cut name that are long enough to look up. A name of short words only ("Mit Abu El Kom") has one: that of its words as one. */
function longSkeletons(c) {
  const out = c.kept.map(skeleton).filter((s) => s.length >= 3);
  // The number of an object has no other way to be written.
  if (out.length || c.kept.length < 2 || /[^a-z]/.test(c.k)) return out;
  return [skeleton(c.k)].filter((s) => s.length >= 3);
}

/** The skeleton keys of a name: one for each word with a skeleton of three letters or more, or one for the whole name. */
export function skeletonsOf(name) {
  return [...new Set(longSkeletons(cut(name)))];
}

/**
 * The file that holds a key. Files are named by the first letters of the key. A file that grew too large is
 * split by one more letter; `split` names the prefixes that are split. A key that ends at a split prefix is in
 * the file of that prefix, with the best-known names of the files below it.
 */
export function shardOf(key, split, start = 2) {
  const cp = [...key];
  let n = Math.min(start, cp.length);
  while (n < cp.length && split.has(cp.slice(0, n).join(''))) n++;
  return cp.slice(0, n).join('');
}

/** The file name of a prefix: Latin letters and digits as they are, any other letter as "u" and its code point. */
export function fileOf(prefix) {
  let out = '';
  for (const ch of prefix) out += /[a-z0-9]/.test(ch) ? ch : `u${ch.codePointAt(0).toString(16)}`;
  return out;
}

/**
 * How well a name answers a query; both are results of `cut`. 0: not at all. Each word of the query must begin a
 * word of the name.
 * 100: the same name. 95: the same number without the letters before it ("12" for "X12"). 94: the same number without the letters
 * of its parts ("E77" for "E77A"). 90: every word of the query is a whole word of the name, in the same order ("ibn tulun"
 * in "Ahmad ibn Tulun"). 80: the name begins with the query. 70: whole words in another order. 60: the words
 * begin words of the name, in the same order. 50: in another order.
 */
export function score(name, query) {
  if (!query.kept.length) return 0;
  if (name.sq === query.sq || name.k === query.k) return 100;
  if (name.tail && name.tail === query.sq) return 95;
  if (name.stems.includes(query.sq)) return 94;
  // A name with fewer letters than the query cannot hold all its words.
  if (name.k.length < query.k.length) return name.sq.startsWith(query.sq) ? 80 : 0;
  const inOrder = (same) => {
    let at = 0;
    let ordered = true;
    for (const q of query.kept) {
      const i = name.kept.findIndex((w, j) => j >= at && same(w, q));
      if (i >= 0) { at = i + 1; continue; }
      ordered = false;
      if (!name.kept.some((w) => same(w, q))) return 0;
    }
    return ordered ? 2 : 1;
  };
  const whole = inOrder((w, q) => w === q);
  if (whole === 2) return 90;
  if (name.sq.startsWith(query.sq) || name.k.startsWith(query.k)) return 80;
  if (whole === 1) return 70;
  const begins = inOrder((w, q) => w.startsWith(q));
  return begins === 2 ? 60 : begins === 1 ? 50 : 0;
}

/**
 * The same for skeletons: every word of the query has the skeleton of a word of the name. 30, 20 or 0.
 * A short word ("Meet", "Kom") says little, so one word of three letters or more must carry the query: "Meet Ghamr" is
 * another way to write "Mit Ghamr", and "Meet" alone is not looked up. Two names of short words only are compared as one word:
 * 30 with as many words, 20 with more or fewer.
 */
export function scoreLoose(name, query) {
  const have = name.kept.map(skeleton).filter(Boolean);
  const want = query.kept.map(skeleton);
  if (!want.length || want.includes('')) return 0;
  if (want.every((s) => s.length < 3)) return longSkeletons(query)[0] !== undefined && skeleton(name.k) === skeleton(query.k) ? (name.kept.length === query.kept.length ? 30 : 20) : 0;
  return want.every((s) => have.includes(s)) ? 30 : 0;
}

const cutOf = (name) => {
  let c = cuts.get(name);
  if (!c) { c = cut(name); cuts.set(name, c); }
  return c;
};

const nameAt = (file, n) => (typeof n === 'number' ? file.r[n][1] : n[1]);
const preps = new WeakMap();

/** The words of the names of a file, in order, each with the place of its name: made once for each file. */
function prep(file, wordsOf) {
  let p = preps.get(file);
  if (!p) {
    p = [];
    file.n.forEach((n, at) => { for (const w of wordsOf(cutOf(nameAt(file, n)))) p.push([w, at]); });
    p.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
    preps.set(file, p);
  }
  return p;
}

const strictWords = (c) => new Set(c.tail ? [...c.kept, c.sq, c.tail] : [...c.kept, c.sq]);
const looseWords = (c) => new Set(longSkeletons(c));

/**
 * The names of one index file that answer the query: the best name for each record. Only names with a word
 * that begins with `key` are rated (with `whole`, a word that is `key`). True when the file is cut short.
 */
function collect(file, key, whole, wordsOf, query, rate, into) {
  if (!file) return false;
  const p = prep(file, wordsOf);
  let lo = 0;
  let hi = p.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (p[mid][0] < key) lo = mid + 1; else hi = mid;
  }
  const done = new Set();
  for (let i = lo; i < p.length && (whole ? p[i][0] === key : p[i][0].startsWith(key)); i++) {
    const n = file.n[p[i][1]];
    if (done.has(n)) continue;
    done.add(n);
    const rec = file.r[typeof n === 'number' ? n : n[0]];
    const name = nameAt(file, n);
    const s = rate(cutOf(name), query);
    if (!s) continue;
    // Of two names of one record that answer equally well, the label is shown.
    const own = name === rec[1] ? 1 : 0;
    const have = into.get(rec[0]);
    if (!have || s > have.points || (s === have.points && own > have.own)) {
      into.set(rec[0], { url: rec[0], label: rec[1], hint: rec[2], imp: rec[3], name, points: s, own });
    }
  }
  return Boolean(file.more);
}

// A person, an event or a monument of the first rank is chosen by hand (schema/first-rank.json of the museum). When its name holds every word of the
// query as a whole word, it comes before a record that has exactly this name: who types the short name of a ruler looks for the ruler
// before a village of that name. A record of the first rank with exactly this name stays before both: the name of a city is the city,
// not a work that was named after it. The rank of all other records only decides between equal answers.
const CHOSEN = ['person', 'event', 'monument'];
const weight = (h) => h.points + (h.imp === 1 && (h.points === 100 || (h.points >= 90 && CHOSEN.includes(classOf(h.url)))) ? 25 : 0);

// The better answer first; of equal answers the better-known record, then the label before another name.
const order = (a, b) => weight(b) - weight(a) || a.imp - b.imp || b.own - a.own || a.label.length - b.label.length
  || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0) || (a.url < b.url ? -1 : 1);

/** The address of the index file of a key. */
export const idxUrl = (key, split) => `/search/idx/${fileOf(shardOf(key, split, 2))}.json`;
export const skUrl = (key, split) => `/search/sk/${fileOf(shardOf(key, split, 3))}.json`;

/** Fewer results than this, and the query is also looked up by its skeleton. */
export const LOOSE_BELOW = 8;

/** A query without the title at its start: "Sultan Ismail" gives "Ismail". Empty when it begins with no title or is one. */
export function untitled(q) {
  const m = /^\s*(?:(?:the|al|el)\s+)?(\S+)\s+(?:of\s+)?(\S.*?)\s*$/iu.exec(String(q));
  const word = m ? cut(m[1]).k : '';
  return (lists.titles.has(word) || lists.kinds.has(word)) && long(cut(m[2]).sq) ? m[2] : '';
}
/** The same for the title of a person only. */
const unnamed = (q) => (lists.kinds.has(cut(/^\s*(?:(?:the|al|el)\s+)?(\S*)/iu.exec(String(q))[1]).k) ? '' : untitled(q));

/**
 * A query with the name of a wide unit of government at its end: "Test Town, Test Province" gives the unit and "test
 * town". Many villages have one name, and people say which one they mean in this way. `units` is the list of the
 * index: the label of each, then its keys.
 */
export function inUnit(q, units) {
  const all = norm(q).split(' ').filter((w) => w && !lists.around.has(w));
  for (let n = Math.min(3, all.length - 1); n > 0; n--) {
    const { k } = cut(all.slice(-n).join(' '));
    const sk = skeleton(k);
    const rest = all.slice(0, -n).join(' ');
    const at = units?.find(([, ...keys]) => keys.includes(k) || (sk.length >= 3 && keys.some((x) => skeleton(x) === sk)));
    if (at && long(cut(rest).sq)) return { rest, label: at[0] };
  }
  return null;
}

/**
 * Looks a query up. `index` is /search/index.json; `load(url)` gives the JSON of an index file, or null.
 * Returns the records that have a name for the query (`hits`), records with a name that is written in a
 * similar way (`loose`; not looked for with `opts.loose` false), and `more` when a file held only its
 * best-known names. When no record has the name, and it begins with a title ("King …"), the rest is looked up,
 * and `as` says what was asked in its place. The same for a name with the unit that holds it ("Town, Province"): `unit` is its label.
 */
export async function lookup(q, index, load, opts = {}) {
  useRules(index.rules);
  const query = cutOf(q);
  if (!long(query.sq)) return { hits: [], loose: [], more: false, short: true };
  const split = new Set(index.split);
  const common = new Set(index.common);
  // Two files at most: the whole name as one word, and the word of the query that fewest names have.
  const ws = query.kept.filter(long).sort((a, b) => Number(common.has(a)) - Number(common.has(b)) || b.length - a.length);
  const keys = [...new Set([query.sq, ...ws.slice(0, 1)])];
  const got = await Promise.all(keys.map((k) => load(idxUrl(k, split))));
  const hits = new Map();
  let more = false;
  keys.forEach((k, i) => { more = collect(got[i], k, false, strictWords, query, score, hits) || more; });
  const rest = opts.titles === false ? '' : hits.size ? unnamed(q) : untitled(q);
  if (rest) {
    const found = await lookup(rest, index, load, opts);
    if (!hits.size && found.hits.length) return { ...found, as: found.as ?? rest };
    // A title and a name ("Sultan Ismail") can stand together in the titles of photographs. The person has the
    // name without the title, and comes first. A record whose own name begins with a title stays what it is.
    const top = found.hits[0];
    const people = [...hits.keys()].some((url) => classOf(url) === 'person');
    if (!people && top?.points === 100 && top.imp === 1 && classOf(top.url) === 'person') {
      const others = [...hits.values()].filter((h) => h.url !== top.url).sort(order);
      return { hits: [top, ...others], loose: [], more };
    }
  }
  // A name with its unit can be the title of one photograph. The town itself has the name without the unit: it comes first.
  const placed = [...hits.keys()].some((url) => ['place', 'monument'].includes(classOf(url)));
  const at = placed || opts.titles === false ? null : inUnit(q, index.units);
  if (at && hits.size) {
    const top = (await lookup(at.rest, index, load, { titles: false, loose: false })).hits.filter((h) => h.points === 100 && h.hint.includes(at.label));
    for (const h of top) hits.delete(h.url);
    if (top.length) return { hits: [...top, ...[...hits.values()].sort(order)], loose: [], more };
  } else if (at) {
    const found = await lookup(at.rest, index, load, opts);
    const here = (list) => list.filter((h) => h.hint.includes(at.label));
    const [there, near] = [here(found.hits), here(found.loose)];
    if (there.length || near.length) return { ...found, hits: there, loose: near, as: found.as ?? at.rest, unit: at.label };
  }
  const loose = new Map();
  if (hits.size < LOOSE_BELOW && opts.loose !== false) {
    const skCommon = new Set(index.skCommon);
    const sks = longSkeletons(query).sort((a, b) => Number(skCommon.has(a)) - Number(skCommon.has(b)) || b.length - a.length);
    if (sks.length) {
      collect(await load(skUrl(sks[0], new Set(index.sk))), sks[0], true, looseWords, query, scoreLoose, loose);
      for (const url of hits.keys()) loose.delete(url);
    }
  }
  return { hits: [...hits.values()].sort(order), loose: [...loose.values()].sort(order), more };
}

/** The lists of the world whose numbers the museum's records carry, as a visitor may write them. */
export const ID_LISTS = ['pleiades', 'geonames', 'viaf'];

/**
 * The keys of a query that is an identifier: "Q1523", "pleiades 736963", the web address of an entry, or a bare
 * number of five digits or more, which can belong to each of the lists. Any other query gives nothing.
 */
export function idKeys(query) {
  const q = query.trim().toLowerCase();
  const item = /^(?:https?:\/\/(?:www\.)?wikidata\.org\/(?:wiki|entity)\/)?(q[1-9]\d*)$/.exec(q);
  if (item) return [item[1]];
  const bare = /^\d{5,}$/.test(q);
  if (bare) return ID_LISTS.map((l) => `${l}/${q}`);
  const list = ID_LISTS.find((l) => q.includes(l));
  const number = list && /^(?:https?:\/\/)?[a-z.]*(?:\/places|\/viaf)?[\s:/]*(\d+)(?:\/[a-z0-9-]*)*(?:\.html)?$/.exec(q);
  return number ? [`${list}/${number[1]}`] : [];
}

/** The file of an identifier: one for each pair of last digits. */
export const idUrl = (key) => `/search/id/${key.replace(/\D/g, '').padStart(2, '0').slice(-2)}.json`;

/**
 * The key of a query in the list of guides ("Where to begin", site/lib/guides.ts): its plain words without the
 * words that do not name a subject, and an Arabic word without its article. A query of such words only ("ancient history") keeps them.
 */
export function guideKey(query) {
  const all = norm(query).split(' ').filter(Boolean).map(bare);
  const kept = all.filter((w) => !lists.small.has(w) && !lists.filler.has(w));
  return (kept.length ? kept : all.filter((w) => !lists.small.has(w))).join(' ');
}

/** What the file of the guides (/search/guides.json) says to a query: its guide, the pages in the order for this word, and the records of a famous name. */
function guided(q, file) {
  const own = (o, key) => (o && Object.hasOwn(o, key) ? o[key] : undefined);
  const at = own(file?.k, guideKey(q));
  const [n, lead] = Array.isArray(at) ? at : [at, 0];
  const g = n === undefined ? undefined : file.g[n];
  return { guide: g ? [g[0], lead ? [g[1][lead], ...g[1].filter((_, i) => i !== lead)] : g[1]] : null, first: own(file?.f, norm(q)) ?? [] };
}

/**
 * The whole answer of the names index to a query: the results of `lookup`, with the records of a famous name before them
 * (`first` of schema/search-guides.json), and the guide. A query with a title that says nothing to the guides is asked without it.
 */
export async function answer(q, index, load, file) {
  useRules(index.rules);
  const names = await lookup(q, index, load);
  const own = guided(q, file);
  const rest = names.as ?? untitled(q);
  const more = rest ? guided(rest, file) : own;
  const first = own.first.length ? own.first : names.as && !names.unit ? more.first : [];
  const have = new Set(first.map((f) => f[0]));
  const hits = [...first.map(([url, label, hint]) => ({ url, label, name: label, hint })), ...names.hits.filter((h) => !have.has(h.url))];
  return { ...names, hits, loose: first.length ? [] : names.loose, guide: own.guide ?? more.guide, ...(own.first.length ? { as: undefined } : {}) };
}

/** The class of a result, read from its address: "/place/x/" is a place, also where the museum has another word for the class in its addresses. */
export function classOf(url) {
  for (const [start, kind] of pages) if (url.startsWith(start)) return kind;
  const first = url.split('/')[1];
  return paths[first] ?? first;
}

/** The classes that a form can limit the search to: the form "Find your town" of the home page sends `in=place`. */
export const SCOPES = ['place'];

/**
 * What the address of the search page asks: `/search/#q=words`, with `&in=place` for places alone. It stands behind the "#",
 * because a browser sends that part to no server: the words of a visitor stay on the device. A query (`?q=`) is not read.
 * @param {string} hash the `location.hash` of the page
 */
export const askedIn = (hash) => new URLSearchParams(hash.replace(/^#/, ''));
/** The address that asks the search page for these words. */
export const searchAddress = (q, scope = '') => `/search/#${new URLSearchParams({ q, ...(scope ? { in: scope } : {}) })}`;

/** The class that the address limits the search to, or "" for the whole museum. `params` is what `askedIn` gives. */
export function scopeOf(params) {
  const asked = params.get('in') ?? '';
  return SCOPES.includes(asked) ? asked : '';
}

/**
 * An answer limited to one class: only its records stay, among the names and among the similar spellings. The guide
 * is a list of pages of every kind, so it goes. What the answer says about the query itself (too short, read
 * without its title, more letters needed) stays as it is.
 */
export function within(found, cls) {
  if (!cls) return found;
  const keep = (hits) => (hits ?? []).filter((h) => classOf(h.url) === cls);
  return { ...found, hits: keep(found.hits), loose: keep(found.loose), guide: null };
}

/**
 * The language mark of a name in a result, by its letters and the scripts of the museum (`scripts` of the rules). The
 * index does not keep the language of a name, and a name in Latin letters can be of any language: it is "und" (not
 * known), with no direction.
 */
export function scriptOf(name) {
  for (const [set, lang, dir] of marks) if (set.test(name)) return { lang, dir };
  return { lang: 'und', dir: undefined };
}

/**
 * The one short line that a screen reader hears when an answer is on the page: how many results, for what, and
 * that only one kind is shown. `S` holds the sentences of the page; `scope` is the class of `scopeOf`.
 */
export function statusOf(last, S, scope) {
  const q = (last.q ?? '').trim();
  if (!q) return '';
  const say = (text, ...args) => text.replace(/\{(\d)\}/g, (_, i) => String(args[Number(i)]));
  // The sentences for headings have no full stop: the line adds it before the words on the one kind.
  const only = scope ? `. ${S.scope}` : '';
  if (last.failed) return S.failed;
  if (last.short) return last.lines ? say(S.linesOnly, q) : S.short;
  const n = last.hits.length;
  if (n) return say(n === 1 ? S.one : S.many, n, last.as ?? q) + only;
  if (last.loose.length) return say(S.similarOnly, q) + (only || '.');
  if (last.texts?.hits.length) return say(S.textsOnly, q);
  if (last.lines) return say(S.linesOnly, q);
  if (last.guide) return last.guide[0];
  if (last.unread) return S.linesFailed;
  // The texts are looked up after the names: until they are here, the page does not say that it found nothing.
  if (!last.done) return '';
  return say(scope ? S.scopeNone : S.none, q) + only;
}

