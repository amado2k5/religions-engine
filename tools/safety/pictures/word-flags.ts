// The flags that the words of a record ask for, and the records that should carry a protective flag and do not. A part of the rule of the pictures
// (rule.ts): the check `depiction` reports what stands here, and the build withholds by it. The words are not the flag's own data: a tool that drops a
// statement drops the flag with it, and a look with the same eyes would miss the same things.
import { isHumanRemains, prophetWords } from '../../ingest/lib/flags.ts';
import type { Marks } from '../../ingest/lib/no-depiction.ts';
import type { Rec } from '../../ingest/lib/types.ts';
import { indexNames, loadNames, type NameIndex } from '../never-shown/names.ts';
import { onlyMuhammad, withoutOpened } from '../figures.ts';
import { normalise } from '../normalise.ts';
import { closedRecords, showsClosed, type Closed } from './closed.ts';
import { isNaash, ofTheDead, withoutNotHuman } from './short-words.ts';

export type Seen = Pick<Rec, 'id' | 'kind' | 'label' | 'desc' | 'names' | 'facts' | 'flags' | 'rel' | 'img' | 'ext' | 'x'> & Partial<Pick<Rec, 'tie' | 'src' | 'start' | 'end' | 'file' | 'play'>>;
/** The facts and the values of `x` that hold the words of a holder: tags, subject terms, classes. */
const TERMS = /^(?:tags?|keywords?|subjects?|subject terms?|categor(?:y|ies)|class(?:ification)?|genre|theme|themes|iconography|depicts|type|object name)$/i;
/** Every text of a record that a person wrote about it, each with the field it stands in. */
export function wordsOf(rec: Pick<Rec, 'label' | 'desc' | 'names' | 'facts' | 'x'>): { field: string; text: string }[] {
  const out = [{ field: 'title', text: rec.label ?? '' }, { field: 'description', text: rec.desc ?? '' }];
  for (const n of rec.names ?? []) out.push({ field: 'other title', text: n.t });
  for (const f of rec.facts ?? []) if (TERMS.test(f.k)) out.push({ field: f.k, text: String(f.v) });
  for (const [k, v] of Object.entries(rec.x ?? {})) if (TERMS.test(k)) for (const t of Array.isArray(v) ? v : [v]) if (typeof t === 'string') out.push({ field: k, text: t });
  return out.filter((w) => w.text.trim());
}

const HOLY = "(?:the )?(?:(?:holy )?prophets?|muhammad the prophet|mahomet|jesus|christ|(?:virgin|saint|st\\.?) mary|virgin and child|madonna|moses|abraham|noah|jonah|lot and his daughters|adam and eve|king solomon|king david|john the baptist|elijah|ezekiel|the companions? of the prophet)";
/** A building, a street or a feast that bears a holy name is no picture of its bearer. */
const NAMED_AFTER = new RegExp(`\\b(?:mosque|church|cathedral|chapel|monastery|convent|tomb|shrine|mausoleum|school|hospital|street|gate|birthday|order|college) (?:of|dedicated to) ${HOLY}(?:'s)?|\\bprophet's (?:mosque|birthday|chamber|mantle|sayings?|city)\\b|\\b(?:before|after) christ\\b`, 'gi');
/** Plain words that ask for a decision. They are not the words of the ingest rules (flags.ts): a second look has eyes of its own. */
export const CANDIDATES: readonly { flag: 'human-remains' | 'prophet-depiction'; words: RegExp }[] = [
  { flag: 'human-remains', words: /\b(?:mumm(?:y|ies|ified)|skulls?|skeletons?|skeletal|corpses?|cadavers?|crani(?:um|a)|embalmed|severed heads?|(?:shrunken|trophy) heads?|dead bod(?:y|ies)|human (?:remains?|bones?|hair|skin|teeth|tooth|tissue)|momie|squelette|mumie|skelett|relics? of (?:a |the )?saints?)\b/iu },
  { flag: 'prophet-depiction', words: new RegExp(`\\b${HOLY}\\b|\\b(?:mi'?raj|buraq|nativity|crucifixion|crucifix|last supper|annunciation|sacrifice of isaac|joseph and (?:zulaykha|zuleika|potiphar))\\b|النبي|المعراج|البراق|المسيح|العذراء`, 'iu') },
];
/**
 * The endings that a word for human remains may have, by language, in the normal form of tools/safety/normalise.ts. The list is closed: an open ending
 * caught "Naas suresi" (the last surah) and "نعشق" (we love). Turkish: the plural, the possessives, the cases, "is". Indonesian: the short possessives and particles. Persian:
 * the plural, the indefinite and the joining ye, the short possessives; written together or apart.
 */
const ENDINGS: Readonly<Record<string, string>> = {
  tr: '(?:l[ae]r)?(?:[iu]m[iu]z|[iu]n[iu]z|s[iu]|[iu]m|[iu]n|[iu])?n?(?:[iu]n|y?[iu]|y?[ae]|[dt][ae]n?|yl[ae]|l[ae])?(?:ki|[dt][iu]r)?',
  id: '(?:nya|ku|mu)?(?:lah|kah)?',
  fa: '(?:يي|ئي|ء)?(?:ان)?(?: ?ها)?(?:يي|ي)?(?: ?(?:اي|اش|ش|م|ت|شان|مان|تان))?',
};
/** What may stand before a word in Arabic: "and", "in", "to", "like", the article. */
const ARABIC_BEFORE = '(?:[وف]?[بلك]?(?:ال)?|لل)';
/**
 * The words for human remains in the other languages of schema/modern-dead.json: Turkish, Indonesian, Persian and Urdu (English, French and German stand
 * above, Arabic below). Each is a whole word in the normal form; `*` stands for one of the `ENDINGS` of its language, and for nothing else. A short word
 * stands inside harmless ones ("تلاش", search, holds "لاش", corpse; "شرفات", balconies, holds "رفات", remains), so it counts only by itself; and a word that
 * means something else too counts with a second word beside it: "kerangka" and "ڈھانچہ" are also the frame of a roof or of a building, and "ميت" is the first
 * word of the names of many villages ("ميت غمر", "ميت رهينة"): there `ofTheDead` (short-words.ts) asks what stands beside it.
 */
export const REMAINS_WORDS: Readonly<Record<string, readonly string[]>> = {
  tr: ['mumya*', 'mumyala*', 'mumyalama*', 'mumyalanma*', 'mumyalanmış*', 'mumyalanan*', 'mumyalaşmış*', 'mumyalaştırma*', 'mumyalaştırılmış*', 'mumyalaştırılan*', 'iskelet*', 'kafatas*', 'kuru kafa*', 'ceset*', 'cesed*', 'naaşı*', 'naaşlar*', 'kadavra*', 'kesik baş*', 'ölü beden*', 'insan kemik*', 'insan kemiğ*', 'insan kalıntı*', 'insan saç*', 'insan diş*', 'insan deri*'],
  id: ['mumi*', 'mumi mumi', 'mumifikasi', 'tengkorak*', 'kerangka manusia', 'kerangka orang', 'rangka manusia', 'tulang manusia', 'tulang belulang*', 'jenazah*', 'mayat*', 'mayat mayat', 'jasad*', 'sisa manusia', 'sisa sisa manusia', 'sisa jasad*', 'rambut manusia', 'gigi manusia', 'kulit manusia', 'kepala terpenggal', 'kepala kayau*', 'kepala kayauan'],
  fa: ['مومیا*', 'اسکلت*', 'جمجمه*', 'کاسه سر', 'جسد*', 'جسده', 'جسدا', 'جسدين', 'جسدان', 'جسدهم', 'اجساد*', 'اجسادهم', 'نعش*', 'نعشه', 'نعشها', 'نعشين', 'لاشه', 'لاشه ها*', 'لاشه‌ها*', 'جنازه*', 'سر بریده', 'سرهای بریده', 'استخوان انسان*', 'استخوانهای انسان*', 'استخوان های انسان*', 'بقایای انسان*', 'بقایای جسد*', 'موی انسان*', 'دندان انسان*', 'پوست انسان*'],
  ur: ['ممی', 'ممیاں', 'ممیوں', 'کھوپڑی', 'کھوپڑیاں', 'کھوپڑیوں', 'لاش', 'لاشیں', 'لاشوں', 'میتیں', 'میتوں', 'انسانی ڈھانچہ', 'انسانی ڈھانچے', 'انسانی ڈھانچوں', 'انسانی ڈھانچا', 'انسانی ہڈی', 'انسانی ہڈیاں', 'انسانی ہڈیوں', 'انسانی باقیات', 'انسانی بال', 'انسانی دانت', 'انسانی دانتوں', 'انسانی کھال', 'انسانی اعضا', 'انسانی اعضاء', 'حنوط شدہ لاش', 'حنوط شدہ لاشیں', 'حنوط شدہ لاشوں', 'حنوط شدہ جسم', 'حنوط شدہ جسموں', 'حنوط شدہ انسان', 'حنوط شدہ انسانی', 'حنوط شدہ انسانوں'],
};
/** The same words in Arabic. They are whole words too, with what Arabic writes before a word; "شرفات" holds "رفات" and is a row of balconies. */
const REMAINS_ARABIC: readonly string[] = ['مومياء', 'مومياوات', 'مومياواته', 'مومياواتها', 'مومياءات', 'مومياؤه', 'مومياؤها', 'هيكل عظمي', 'هيكل العظمي', 'جمجمة', 'جمجمته', 'جمجمتها', 'رفات', 'رفاته', 'رفاتها', 'رفاتهم', 'رفاتهما', 'رفاتي'];
/**
 * Harmless phrases that hold such a word: a hearse, microbes, rubble stone, a frame of steel, the Great Bear, the Dead Sea, the body of a building, and the
 * prayer for the dead, which is a text, or the name of a hall beside a mosque. They are taken out first; a second word beside them still counts.
 */
const REMAINS_HARMLESS = ['kereta jenazah', 'mobil jenazah', 'jasad renik', 'سنگ لاشه', 'لاشه سنگ', 'لاشه سنگی', 'اسکلت فلزی', 'اسکلت بتنی', 'اسکلت بتن', 'اسکلت چوبی', 'اسکلت ساختمان', 'اسکلت بنا', 'اسکلت پل', 'بنات نعش', 'بنات النعش', 'بحر میت', 'بحر المیت', 'bukit tengkorak',
  'جسد البناء', 'جسد المبنى', 'جسد الجسر', 'جسد السد', 'جسد بنا', 'جسد ساختمان', 'نماز جنازه', 'نماز جنازہ', 'صلاة الجنازة', 'صلاة جنازة', 'salat jenazah', 'shalat jenazah', 'sholat jenazah', 'solat jenazah', 'sembahyang jenazah'];
const foldWord = (w: string, ending = ''): string => { const f = (t: string) => normalise(t, { join: true }).text; return w.endsWith('*') ? `${f(w.slice(0, -1))}${ending}` : f(w); };
const wholeWords = (list: readonly string[]) => `(?<![\\p{L}\\p{N}])(?:${list.join('|')})(?![\\p{L}\\p{N}])`;
const REMAINS_RE = new RegExp(wholeWords([
  ...Object.entries(REMAINS_WORDS).flatMap(([lang, list]) => list.map((w) => foldWord(w, ENDINGS[lang]))), `${ARABIC_BEFORE}(?:${REMAINS_ARABIC.map((w) => foldWord(w)).join('|')})`,
]), 'u');
const HARMLESS_RE = new RegExp(wholeWords(REMAINS_HARMLESS.map((w) => foldWord(w))), 'gu');
/** The first word for human remains of these languages in a text, or nothing. Both readings of an apostrophe and of a zero-width character count. Pure. */
export function remainsWord(source: string): string | undefined {
  if (isNaash(source)) return 'naaş';
  const text = withoutNotHuman(source);
  const readings = [normalise(text, { join: true }), normalise(text)].map((n) => n.text.replace(HARMLESS_RE, ' '));
  for (const t of readings) { const m = REMAINS_RE.exec(t); if (m) return m[0].trim(); }
  return readings.map(ofTheDead).find(Boolean);
}
/** How a word that means something else in a record is cleared: the line to write, as `museum check reviewed` reads it. Pure. */
export const howToClear = (id: string, flag: string): string => `Where the word means something else here, two readers clear it with this line under "clear" of schema/media-review/<source>.json, "why" in 30 characters or more: { "id": ${JSON.stringify(id)}, "flag": ${JSON.stringify(flag)}, "why": "…", "reader": "…", "date": "…", "saw": "…", "second": { "reader": "…", "date": "…" } }`;
/** What the second list finds in a record: the flag, the field and the words. One hit for each flag. */
export function candidates(rec: Pick<Rec, 'label' | 'desc' | 'names' | 'facts' | 'x'>): { flag: string; field: string; said: string }[] {
  const texts = wordsOf(rec).map((w) => ({ ...w, text: w.text.replace(/[\u2018\u2019`]/g, "'").replace(NAMED_AFTER, ' ') }));
  return CANDIDATES.flatMap(({ flag, words }) => {
    for (const { field, text } of texts) { const said = words.exec(flag === 'prophet-depiction' ? withoutOpened(text) : text)?.[0] ?? (flag === 'human-remains' ? remainsWord(text) : undefined); if (said) return [{ flag, field, said }]; }
    return [];
  });
}

/**
 * Every record that should carry a protective flag and does not, with the flag. `cleared` holds the pairs "id flag" that a reader has decided; `closed`
 * the records that are never shown (closed.ts), by the flag or by the marks: a record whose flag was lost still protects its pictures, and the record
 * is of any class, not a person only.
 */
export function missingFlags(recs: readonly Seen[], marks: Pick<Marks, 'wikidata' | 'records' | 'entities'> & Partial<Pick<Marks, 'im'>>, cleared: ReadonlySet<string> = new Set(), closed?: ReadonlyMap<string, Closed>): { id: string; flag: string; message: string }[] {
  const out: { id: string; flag: string; message: string }[] = [];
  const byId = new Map(recs.map((r) => [r.id, r]));
  const said = new Set<string>();
  const say = (r: Seen, flag: string, why: string) => {
    if (r.flags?.includes(flag) || cleared.has(`${r.id} ${flag}`) || said.has(`${r.id} ${flag}`)) return;
    said.add(`${r.id} ${flag}`);
    out.push({ id: r.id, flag, message: `${r.id} should carry the flag ${flag}: ${why}` });
  };
  /** Never shown by the flag or by the marks, whatever the class. */
  const never = closed ?? closedRecords(recs, { marks, names: (names ??= indexNames(loadNames())) }, new Set([...cleared].filter((c) => c.endsWith(' no-depiction')).map((c) => c.slice(0, -' no-depiction'.length))));
  /** What shows such a record in its turn: the picture of a painting of a Companion is a picture of the Companion. */
  const shows = showsClosed(recs, never);
  const itShows = (id: string): string | undefined => (never.has(id) ? undefined : shows.get(id)?.never?.says);
  const remains = new Set<string>();
  for (const r of recs) {
    if (r.id.startsWith('person/')) {
      const tag = wordsOf(r).find((w) => TERMS.test(w.field) && (onlyMuhammad() ? /^(?:prophets? of islam|companions?|sahaba|ahl al-bayt)$/i : /^(?:prophets?|companions?|sahaba|ahl al-bayt|biblical figures?)$/i).test(w.text.trim()));
      const owed = never.get(r.id)?.owes;
      const why = owed?.replace(/^no-depiction: /, '') ?? (cleared.has(`${r.id} no-depiction`) ? undefined : tag && `its ${tag.field} is "${tag.text}"`);
      if (why) say(r, 'no-depiction', why);
      continue;
    }
    const media = r.id.startsWith('media/');
    if (!media && !r.id.startsWith('object/')) continue;
    const text = { title: r.label, desc: r.desc, name: r.kind === 'human-remains' ? 'human remains' : undefined };
    const words = [text, ...(r.names ?? []).map((n) => ({ title: n.t }))];
    if (words.some(isHumanRemains)) { remains.add(r.id); say(r, 'human-remains', `its words say that it is, or shows, the remains of a person ("${r.label}")`); }
    const prophet = words.map(prophetWords).find(Boolean);
    if (prophet) say(r, 'prophet-depiction', `its words name a depiction that the museum does not show ("${prophet.trim()}")`);
    for (const c of candidates(r)) if (c.flag === 'human-remains' && !cleared.has(`${r.id} ${c.flag}`)) remains.add(r.id);
    for (const c of candidates(r)) say(r, c.flag, `the word "${c.said}" stands in its ${c.field}. ${howToClear(r.id, c.flag)}`);
    if (media && !r.flags?.includes('modern-dead')) for (const e of r.rel ?? []) if (e[0] === 'depicts' && never.has(e[1])) say(r, 'prophet-depiction', `it is a picture of ${e[1]}, ${never.get(e[1])!.says}`);
    // The edges of the picture itself, and what the records behind them show.
    const way = media && !r.flags?.includes('modern-dead') ? shows.get(r.id)?.never : undefined;
    if (way) say(r, 'prophet-depiction', `it is a picture of ${way.to}`);
  }
  // A picture takes after its record: what the record is, its picture shows.
  const picturesOf = new Map<string, string[]>();
  for (const m of recs) if (m.id.startsWith('media/')) for (const e of m.rel ?? []) if (e[0] === 'depicts') picturesOf.set(e[1], [...(picturesOf.get(e[1]) ?? []), m.id]);
  for (const r of recs) {
    if (r.id.startsWith('media/')) continue;
    const pictures = new Set([...(r.img ?? []), ...(picturesOf.get(r.id) ?? [])]);
    // The picture that a record which is never shown names as its own is one of it, as much as the picture that depicts it.
    if (never.has(r.id)) for (const id of pictures) { const m = byId.get(id); if (m && !m.flags?.includes('modern-dead')) say(m, 'prophet-depiction', `it is a picture of ${r.id}, ${never.get(r.id)!.says}`); }
    // So is the picture of a record that shows such a record: of the painting, of the film. A story shows nothing by itself (closed.ts).
    const showing = itShows(r.id);
    if (showing) for (const id of pictures) { const m = byId.get(id); if (m && !m.flags?.includes('modern-dead')) say(m, 'prophet-depiction', `it is a picture of ${showing}`); }
    if (!r.id.startsWith('object/')) continue;
    if (r.kind !== 'human-remains' && !remains.has(r.id) && !r.flags?.includes('human-remains')) continue;
    for (const id of pictures) { const m = byId.get(id); if (m) say(m, 'human-remains', `it is a picture of ${r.id}, the remains of a person`); }
  }
  return out;
}
let names: NameIndex | undefined;
