// The two nets that read the words of a picture for a figure of a prophet or of a Companion. Words cannot see a picture: a net only says which pictures
// a reader must look at before anybody else sees them. Both nets are here, and nowhere else; the rule (rule.ts) asks them, and so do the gate and the checks.
//
// THE NARROW NET (`narrowNet`). A hit means: this picture is never shown. It stays withheld, the check `depiction` fails, and the gate does not write it,
// until the record carries the flag `prophet-depiction` or two readers who are not its importer say "no-figure" in content/reviews/media.json. It reads
//   - the words of tools/check/depiction-words.ts in the title, the other titles, the description, every fact, every value of `x` and the file name:
//     the names of the prophets and of the household in a scene, the wordings for a prophet, a Companion and the household in seven languages, the
//     honorific forms that name the Prophet without his name (Turkish, Indonesian and Malay, Urdu, Persian, Arabic), the types of picture that show
//     such a figure whatever they are called, and the named scenes of the sira that are painted ("The Farewell Sermon", "Splitting of the Moon");
//   - the names of the engine's list (schema/never-shown-names.json) of two words or more, where they are whole;
//   - "<a Companion of the engine's list, by the given name> at, in or before <a place or a battle>" (`companionAt`): "Khalid at Yarmuk";
//   - the same names in the other spellings of Turkish, Indonesian, Urdu, Persian and older books ("Halid bin Velid", "Ebu Zer": never-shown/spellings.ts);
//   - the names of what the picture illustrates, where that record's name speaks of what a picture shows (an object, a work, an event, a topic, a group),
//     and of everything that an object or a work behind the picture shows in its turn, at every step of the chain (closed.ts);
//   - the kind of the picture: an icon, a miniature, a wall painting, a mosaic, a devotional print, a wayang figure needs a look whatever its title says.
//
// THE WIDE NET (`wideNet`). A hit means: this picture waits. It is withheld on every path, and no check fails, until one reader who is not its importer
// answers "no-figure" for it, with the hash of the file, in content/reviews/media.json (or "refuse", which asks for the flag). It catches a picture of a
// work of art (`artWord`: a painting, a miniature, a drawing, a print, an illustration of a manuscript, a relief, a sculpture, a still of a film; not a
// photograph of a building or of a landscape), and a picture of an unknown kind (`image`) whose years are all before 1900: such a picture is a work of art
// or shows one, and needs no word that says so. It catches those whose title, description, categories or file name hold
//   - the name of any prophet of the engine's list (PROPHETS of depiction-words.ts), in any of its forms and scripts, also where it is a part of a longer name;
//   - any name of any person of the engine's list of the Companions and the household, a single word too, and the given name of each ("Khalid", "Bilal");
//   - such a name in another spelling ("Zubair", "Sümeyye"), and the names of all that the objects and works behind the picture show;
//   - the names that are a first name of anybody too, and so stand in no narrow net: al-Mustafa, al-Khidr, Luth (`ALSO_NAMES`).
// Common given names make this net catch much that is harmless. That is accepted: waiting costs a look, a miss costs the rule. No list of a museum makes
// the net smaller: it reads the engine's lists only, and the only way out is a look at the picture.
//
// The table of tests/picture-nets.test.ts holds the cases of the fresh reader of 26 December 2026 and the harmless titles that the narrow net must let pass.
import { BUILDING, FIGURATIVE_KINDS, figurativeWord, holyWords, KHIDR, PROPHETS, standsAlone, withoutBuildings, type Known, type Reading } from '../../check/depiction-words.ts';
import type { Rec } from '../../ingest/lib/types.ts';
import { islamicWorld, onlyMuhammad, withoutOpened } from '../figures.ts';
import { normalise } from '../normalise.ts';
import { listedIn, nameKey, wordsOfName, type NameIndex } from '../never-shown/names.ts';
import { respelledGiven, respelledIn } from '../never-shown/spellings.ts';
import { MODERN_FROM, unknownKind, yearsOf } from './years.ts';

export type Worded = Pick<Rec, 'id' | 'kind' | 'label'> & Partial<Pick<Rec, 'desc' | 'names' | 'facts' | 'x' | 'tie' | 'src' | 'rel' | 'start' | 'end'>>;

/** Every text in a value of `x`. */
const deep = (v: unknown): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(deep) : v && typeof v === 'object' ? Object.values(v).flatMap(deep) : []);
/** The values of `x` that tools write for themselves and that say nothing of what a picture shows. */
const TOOL_KEYS = new Set(['set', 'base', 'original', 'sha256', 'reviewed', 'licence_url', 's', 'frame']);
/** Every text that describes a record: names, the line, all facts, all of `x`, and the file name at Wikimedia Commons. */
export function textsOf(r: Worded): { field: string; text: string; name: boolean }[] {
  return [
    { field: 'name', text: r.label ?? '', name: true }, ...(r.names ?? []).map((n) => ({ field: 'name', text: n.t ?? '', name: true })),
    { field: 'description', text: r.desc ?? '', name: false }, { field: 'line', text: r.tie ?? '', name: false },
    ...(r.facts ?? []).map((f) => ({ field: f.k, text: String(f.v ?? ''), name: false })),
    ...Object.entries(r.x ?? {}).flatMap(([k, v]) => deep(v).map((text) => ({ field: k, text, name: false }))),
    ...(r.src ?? []).filter((s) => s.loc?.startsWith('File:')).map((s) => ({ field: 'file name', text: s.loc!.slice(5).replace(/\.[A-Za-z0-9]+$/, ''), name: false })),
  ].filter((t) => t.text.trim());
}

/** The given names of the persons of the engine's list: what stands before the first "ibn" or "bint" of each name, where that is one word or two. */
const givenOf = new WeakMap<NameIndex, Set<string>>();
export function givenNames(index: NameIndex): Set<string> {
  let out = givenOf.get(index);
  if (out) return out;
  out = new Set();
  for (const name of index.byName.keys()) {
    const words = name.split(' ');
    const at = words.findIndex((w) => w === 'ibn' || w === 'bint');
    const given = at > 0 ? words.slice(0, at) : words;
    // "abu" and "umm" alone are no name; a kunya of two words is one.
    if (given.length <= 2 && !(given.length === 1 && /^(?:abu|abi|umm|ibn|bint|abd|ابو|ابي|ام|عبد)$/.test(given[0]!)) && given[0]!.length > 1) out.add(given.join(' '));
  }
  givenOf.set(index, out);
  return out;
}

const SCENE_WORD = '(?:at|in|before|outside|near|entering|enters|besieging|besieges|leaving|leaves|crossing|crosses|on the (?:day|field|plain) of|at the (?:battle|siege|gates?|walls?|well|wells) of|di|pada|dalam|menuju|devant|avant|dans|a la bataille d[eu]|au siege d[eu]|vor|bei)';
/** A name, then a word of a scene, then a place with its capital: "Khalid at Yarmuk", "Bilal in Damascus". */
const AT_LATIN = new RegExp(`(?<![\\p{L}\\p{N}])(\\p{L}+(?: \\p{L}+)?) ${SCENE_WORD} (?:the |al |el |la |le )?\\p{Lu}`, 'gu');
/** Turkish: the place carries the ending. "Halid Yermük'te", "Ali Hayber kapısında". */
const AT_TURKISH = /(?<![\p{L}\p{N}])(\p{Lu}\p{L}+) \p{Lu}\p{L}+(?: \p{L}+)? ?(?:[dt][ae]|[ıiuü]?n[dt][ae])(?![\p{L}])/gu;
/** Arabic script (Arabic, Persian, Urdu): a name, then a word of a scene. */
const AT_ARABIC = /(?<!\p{L})(\p{Script=Arabic}+(?: \p{Script=Arabic}+)?) (?:في|عند|امام|قبل|علي ابواب|يدخل|يفتح|يحاصر|يقاتل|يخطب|در|بر دروازه|مين|پر|كے)(?!\p{L})/gu;

/** A building or a street that bears the name of a person shows nobody: "Mosque of Khalid in Homs" is no scene. */
const NAMED_AFTER = new RegExp(`(?<![\\p{L}])(?:${BUILDING}|streets?|roads?|avenue|square|bridge|house|palace|fort|castle|well|market|quarter|library|hospital|university|cemetery|graves?|rue|jalan|sokagi|caddesi) (?:of|de|du|d|des) (?:the |al |el )?$`, 'u');

/**
 * "<a Companion of the engine's list> at, in or before <a place or a battle>": the name as the list gives it, or the given name of a person of the list,
 * standing by itself and followed by a word of a scene and a place. Returns the words, or nothing. For the words of a picture. Pure.
 */
export function companionAt(text: string, index: NameIndex): string | undefined {
  const given = givenNames(index);
  const known = (name: string): boolean => { const k = nameKey(name); return k !== '' && (given.has(k) || index.byName.has(k)); };
  const n = normalise(text, { join: true });
  const alone = standsAlone(text);
  const first = (words: string): string[] => { const w = words.split(' '); return w.length === 2 ? [words, w[1]!] : [words]; };
  for (const re of [AT_LATIN, AT_TURKISH]) for (const m of n.cased.matchAll(re)) {
    // "Sa'd ibn Mu'adh at …" is read by the whole names of the list; here the one or two words in front of the scene are the name.
    for (const name of first(m[1]!)) {
      const from = m.index + m[1]!.length - name.length;
      if (/^\p{Lu}/u.test(name) && known(name) && alone(from, from + name.length) && !NAMED_AFTER.test(n.text.slice(0, from))) return m[0].trim();
    }
  }
  for (const m of n.text.matchAll(AT_ARABIC)) for (const name of first(m[1]!)) if (known(name)) return m[0].trim();
  return undefined;
}

/** The classes whose names speak of what the picture shows. A mosque or a street bears a name and shows nobody. */
export const SPEAKS = /^(?:object|work|event|topic|group)\//;

/** A record that an object or a work behind a picture shows, at any step of the chain, and the id of the record that shows it (closed.ts, `chainOf`). */
export type Behind = { r: Worded; by: string };

/**
 * The narrow net: why a picture is one of a prophet, a Companion or the household by its words, by the names of what it illustrates or by its kind; or
 * nothing. `of` holds the records that the picture depicts or that name it, `chain` what those show in their turn. Pure.
 */
export function narrowNet(m: Worded, of: readonly Worded[], index: NameIndex, chain: readonly Behind[] = []): string | undefined {
  const texts = textsOf(m);
  const drawn = [m, ...of.filter((x) => SPEAKS.test(x.id))].find((x) => FIGURATIVE_KINDS.has(x.kind))?.kind ?? texts.map((t) => figurativeWord(t.text)).find(Boolean);
  const known: Known = { building: !drawn };
  const find = (list: ReturnType<typeof textsOf>): string | undefined => {
    for (const { field, text } of list) {
      const said = holyWords(text, 'picture', known) ?? (COMPANION_FIELD.test(field) && /^\s*companions?\s*$/i.test(text) ? text.trim() : undefined);
      if (said) return `"${said}" stands in its ${field}`;
      const rest = known.building ? withoutBuildings(text) : text;
      const listed = listedIn(rest, index, standsAlone(rest));
      if (listed) return `"${listed}" stands in its ${field}, a name of ${index.byName.get(listed)![0]!.im}`;
      const other = respelledIn(rest, index, standsAlone(rest));
      if (other) return `"${other}" stands in its ${field} in another spelling, a name of the engine's list`;
      const at = companionAt(rest, index);
      if (at) return `"${at}" stands in its ${field}: a Companion of the engine's list in a scene`;
    }
    return undefined;
  };
  let why = find(texts);
  for (const x of why ? [] : of) {
    // The narrow rule lets an icon without a name pass, so there every word of the object is read, not its names alone.
    const all = onlyMuhammad() && /^(?:object|work)\//.test(x.id);
    const hit = SPEAKS.test(x.id) || drawn ? find(textsOf(x).filter((t) => t.name || all)) : undefined;
    if (hit) { why = `${hit}, the name of ${x.id}, which it illustrates`; break; }
  }
  // An event, an object, a topic that a painting or a film shows is what its picture shows. The names of a person and of a place are left to the wide net:
  // "Ibrahim" may be a sultan, and "Mosque of Ali" is a building.
  for (const { r, by } of why ? [] : chain) {
    const hit = SPEAKS.test(r.id) || drawn ? find(textsOf(r).filter((t) => t.name)) : undefined;
    if (hit) { why = `${hit}, the name of ${r.id}, which ${by} shows`; break; }
  }
  // In the narrow rule a picture of a figurative kind is held where its words lead into the Islamic world, and is open elsewhere (tools/safety/figures.ts).
  const world = drawn && onlyMuhammad() ? islamicWorld([...texts, ...of.flatMap((x) => textsOf(x))].map((t) => t.text)) : undefined;
  if (!why && drawn && onlyMuhammad()) return world ? `it is or shows a picture of a figurative kind ("${drawn}") from the Islamic world ("${world}"), and no title says for certain whom such a picture shows` : undefined;
  return why ?? (drawn ? `it is or shows a picture of a figurative kind ("${drawn}"), and no title says for certain whom such a picture shows` : undefined);
}
export const COMPANION_FIELD = /^(?:occupation|office|title|role|tags?|class)$/i;
export type { Reading };

/**
 * The kinds of a media record that are a work of art themselves, and the kinds of an object or a work whose picture is one of a work of art: what is painted,
 * drawn, printed, carved or struck with a figure (a coin and a seal bear heads; a carpet and a tile bear scenes).
 */
const ART_MEDIA = new Set(['drawing', 'plate', 'film']);
const ART_KINDS = /^(?:painting|drawing|print|manuscript|codex|scroll|album|book|relief|stela|statue|figurine|icon|mosaic|poster|postcard|plate|film|television-series|mask|coin|medal|banknote|stamp|seal|tile|carpet|textile)$/;
const ART_WORDS = new RegExp([
  '(?<![\\p{L}])(?:paint(?:ing|ings|ed)|miniatures?|drawings?|drawn|sketch(?:es)?|prints?|engravings?|engraved|lithographs?|etchings?|woodcuts?|illustrat(?:ion|ions|ed)|illuminat(?:ion|ions|ed)|manuscripts?|folios?|album leaf|leaf from|page from|reliefs?|bas reliefs?|steles?|stelae?|sculptures?|sculpted|statues?|statuettes?|busts?|figurines?|icons?|frescoe?s?|murals?|mosaics?|posters?|film stills?|stills? (?:from|of)|movie stills?|portraits?|canvas|watercolou?rs?|gouache|tempera|oil on|ink on|chromolithographs?|caricatures?|cartoons?)(?![\\p{L}])',
  '(?<![\\p{L}])(?:peintures?|tableaux?|dessins?|gravures?|estampes?|enluminures?|manuscrits?|bas reliefs?|statues?|bustes?|fresques?|mosaiques?|affiches?|photogrammes?|aquarelles?)(?![\\p{L}])',
  '(?<![\\p{L}])(?:minyatur\\w*|tablo\\w*|gravur\\w*|cizim\\w*|heykel\\w*|kabartma\\w*|yazma\\w*|fresk\\w*|mozaik\\w*|afis\\w*|portre\\w*|karikatur\\w*|suluboya\\w*|yagliboya\\w*)(?![\\p{L}])',
  '(?<![\\p{L}])(?:lukisan|miniatur|gambar|sketsa|ukiran|cetakan|ilustrasi|naskah|manuskrip|relief|patung|arca|mosaik|poster|potret|wayang|karikatur)(?![\\p{L}])',
  '(?<!\\p{L})(?:[وف]?[بلك]?(?:ال)?)(?:لوحة|لوحات|رسم|رسوم|رسمة|منمنمة|منمنمات|نقش|نقوش|تمثال|تماثيل|منحوتة|منحوتات|مخطوطة|مخطوطات|مخطوط|جدارية|فسيفساء|ايقونة|ملصق|نگاره|نگارگري|نقاشي|مينياتور|مجسمه|نقش برجسته|تنديس|نسخه خطي|تابلو|پوستر|مصوري|خاكه|مجسمہ|قلمي نسخہ)(?!\\p{L})',
].join('|').replace(/[\u0600-\u06ff]+/g, (w) => normalise(w, { join: true }).text), 'u');

/**
 * The word or the kind that makes a picture one of a work of art, or nothing. A photograph of a building or of a landscape says no such word, and its
 * record is no drawing, plate or film. `of` holds what the picture depicts or what names it. Pure.
 */
export function artWord(m: Worded, of: readonly Worded[] = []): string | undefined {
  if (ART_MEDIA.has(m.kind)) return m.kind;
  const kind = of.find((x) => /^(?:object|work)\//.test(x.id) && (ART_KINDS.test(x.kind) || FIGURATIVE_KINDS.has(x.kind)))?.kind;
  if (kind) return kind;
  if (FIGURATIVE_KINDS.has(m.kind)) return m.kind;
  for (const { text } of textsOf(m).filter((t) => !TOOL_KEYS.has(t.field))) for (const n of [normalise(text, { join: true }), normalise(text)]) {
    const hit = ART_WORDS.exec(n.text) ?? (figurativeWord(text) ? [figurativeWord(text)!] : null);
    if (hit) return hit[0].trim();
  }
  return undefined;
}

const fold = (s: string) => normalise(s, { join: true }).text;
const HOUSEHOLD_ANY = 'ali|umar|omar|omer|uthman|othman|osman|usman|ebu ?bekir|abu ?bakr?|abubakar|hasan|hassan|husa[iy]n|huss?[ae]in|huseyin|fatim[ae]h?|fatma|khadij[ae]h?|hatice|a[iy]i?sh?ah?|aisya[ht]?|ayesha|ayse|bilal|hamzah?|hafs[ae]h?|zaynab|zainab|zeynep|maryam|mariam|meryem|miriam|mary|marie|maria|asiyah?|hawwa|havva|hagar|hajar|hacer|sarah';
const HOUSEHOLD_ANY_ARABIC = 'علي|عمر|عثمان|أبو ?بكر|أبي بكر|الحسن|حسن|الحسين|حسين|فاطمة|خديجة|عائشة|بلال|حمزة|حفصة|زينب|مريم|آسية|حواء|هاجر|سارة';
/**
 * Names of the Prophet and of figures of the Qur'an that anybody may bear, or that mean something else too ("luth" is a lute, "سوق الخضر" a market of
 * vegetables): here they wait for a look. With a title of honour, and Khidr in Latin letters as the whole of a title, they are read by depiction-words.ts;
 * "الخضر" alone is also a market and a village.
 */
const ALSO_NAMES = `mustafa|mostafa|mustapha|moustapha|moustafa|musthafa|chosen one|luth|(?:al )?(?:${KHIDR.latin})`;
const ALSO_NAMES_ARABIC = `مصطفى|مصطفی|${KHIDR.arab}`;
/** Every form of the name of a prophet of the engine's list and of the household, wherever it stands in a text: no rule of "alone" or of "a common name". */
const ANY_NAME = new RegExp([
  `(?<!\\p{Script=Latin})(?:${PROPHETS.map((p) => p.latin).join('|')}|lot|lut|job|${ALSO_NAMES}|${HOUSEHOLD_ANY})(?!\\p{Script=Latin})`,
  `(?<!\\p{Script=Arabic})(?:[وف]?[بلك]?(?:ال)?)(?:${[...PROPHETS.map((p) => p.arab), HOUSEHOLD_ANY_ARABIC, ALSO_NAMES_ARABIC].join('|').replace(/[\u0600-\u06ff]+/g, fold)})(?!\\p{Script=Arabic})`,
].join('|'), 'u');
const ANY_NAMES = new RegExp(ANY_NAME.source, 'gu');

/**
 * The first name of a prophet, or of a person of the engine's list, in a text; or nothing. A single word counts. In Latin script a single word is a
 * name where it begins with a capital letter ("Man" may be a name, "a man" is none), or where the text tells nothing by its capitals (a file name in
 * small letters, a heading in capitals); a name of two words and more, and a name in another script, counts as it stands. Pure.
 */
export function anyListedName(text: string, index: NameIndex): string | undefined {
  const letters = text.match(/\p{Script=Latin}/gu) ?? [];
  const caseless = !letters.some((c) => c !== c.toLowerCase()) || !letters.some((c) => c !== c.toUpperCase());
  const named = (cased: string, at: number) => caseless || !/\p{Script=Latin}/u.test(cased[at] ?? '') || cased[at] !== cased[at]!.toLowerCase();
  const left = withoutOpened(text);
  for (const n of [normalise(left, { join: true }), normalise(left)]) for (const m of n.text.matchAll(ANY_NAMES)) {
    const at = m.index + (m[0].length - m[0].trimStart().length);
    if (named(n.cased, at)) return m[0].trim();
  }
  const given = givenNames(index);
  const whole = normalise(text, { join: true });
  const words = wordsOfName(text);
  for (let i = 0; i < words.length; i++) for (let k = Math.min(index.longest, words.length - i); k >= 1; k--) {
    const key = words.slice(i, i + k).map((x) => x.w).join(' ');
    // A given name alone counts where it is no name of the Bible that this museum may show: "Maria" is also Maria al-Qibtiyya.
    if ((index.byName.has(key) || (k <= 2 && given.has(key))) && (k > 1 || withoutOpened(key).trim() === key) && (k > 1 || named(whole.cased, words[i]!.from))) return key;
  }
  const rest = normalise(left, { join: true });
  return respelledIn(text, index) ?? respelledGiven(left, given, (from) => named(rest.cased, from));
}

/**
 * True for a picture of an unknown kind (`image`, or none) whose stated years are all before 1900. It is a work of art, or a photograph of one: before
 * photography nothing else could be a picture, and the title of a leaf seldom says "a painting". Pure.
 */
export function olderThanPhotographs(m: Worded): boolean {
  const { latest } = yearsOf(m);
  return unknownKind(m.kind) && latest !== undefined && latest < MODERN_FROM;
}

/**
 * The wide net: why a picture waits for a look, or nothing. It is a picture of a work of art by a word, by its kind or by its years, and its words
 * hold the name of a prophet or of a person of the engine's list. The names of what an object or a work behind it shows (`chain`) need no such word: an
 * object that shows something is a picture. Pure.
 */
export function wideNet(m: Worded, of: readonly Worded[], index: NameIndex, chain: readonly Behind[] = []): string | undefined {
  const art = artWord(m, of);
  if (art || olderThanPhotographs(m)) {
    const what = art ? `it is a picture of a work of art ("${art}")` : `it is a picture of before ${MODERN_FROM} whose kind says nothing, so a work of art or a picture of one`;
    for (const { field, text } of textsOf(m).filter((t) => !TOOL_KEYS.has(t.field))) {
      const name = anyListedName(text, index);
      if (name) return `${what}, and "${name}" stands in its ${field}, a name of a prophet or of a person of the engine's list`;
    }
  }
  for (const { r, by } of chain) for (const { text } of textsOf(r).filter((t) => t.name)) {
    const name = anyListedName(text, index);
    if (name) return `"${name}" stands in its name, the name of ${r.id}, which ${by} shows, a name of a prophet or of a person of the engine's list`;
  }
  return undefined;
}
