// WHOM A MUSEUM NEVER SHOWS. The engine was made for museums that show no prophet of Islam, so also no Jesus, no Moses and no Abraham. The museums of
// the religions show Christ, Mary, the prophets of the Bible, saints, deities and teachers; Muhammad, his household and his Companions they never show
// (decision S57). `pictures.never_shown` of museum.json says which rule holds:
//
//   "prophets"                  every prophet of Islam, his household and the Companions. The rule where a museum says nothing.
//   "muhammad-and-companions"   Muhammad, his household and his Companions.
//
// The nets stay as they are. In the narrow rule two things change, and both are here:
//   - `openedNames` takes the figures of schema/shown-figures.json out of the engine's list of names;
//   - `withoutOpened` takes the names, the scenes and the titles of the Bible out of a text before a net reads it. What is left is read as before. So a
//     doubt stays a doubt: "Head of a prophet" names nobody and is held, "The prophet Isaiah" is not.
// Where a picture is an icon, a miniature or a fresco and no word says whom it shows, the wide rule holds it always. The narrow rule holds it where its words
// lead into the Islamic world (`islamicWorld`), because there such a figure may be one of the three.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { config, ENGINE } from '../lib/config.mjs';

export type NeverShown = 'prophets' | 'muhammad-and-companions';
let held: NeverShown | undefined;
/** The rule of this museum. A museum whose settings cannot be read has the wide one. */
export function neverShownRule(): NeverShown {
  if (held) return held;
  let said: unknown;
  try { said = (config() as { pictures?: { never_shown?: unknown } }).pictures?.never_shown; } catch { said = undefined; }
  return (held = said === 'muhammad-and-companions' ? said : 'prophets');
}
export const onlyMuhammad = (): boolean => neverShownRule() === 'muhammad-and-companions';
/** For tests: sets the rule before anything has read the lists of the engine. */
export const setNeverShownRule = (rule: NeverShown): void => { held = rule; };

/** The rows of the engine's list that the rule of this museum closes. Pure but for the file. */
export function openedNames<T extends { im: string }>(list: readonly T[]): T[] {
  if (!onlyMuhammad()) return [...list];
  const shown = new Set((JSON.parse(readFileSync(join(ENGINE, 'schema', 'shown-figures.json'), 'utf8')) as { shown: string[] }).shown);
  return list.filter((p) => !shown.has(p.im));
}

const latin = (s: string) => `(?<![\\p{L}\\p{N}])(?:${s})(?![\\p{L}\\p{N}])`;
const arabic = (s: string) => `(?<!\\p{Script=Arabic})(?:[وف]?[بلك]?)(?:${s})(?!\\p{Script=Arabic})`;
/** Names by which a net of the engine knows a prophet, and that a museum of the Bible may show. Nobody whom only the Quran names. */
const NAMES = 'adam|adem|adamo|eva?|eve|hawwa|havva|abel|cain|seth|enoch|henoch|noah|noe|nuh|abraham|abram|ibrahim|sarah?|hagar|hajar|lot|ishmael|ismael|ismail|isaac|ishaq|rebecca|rebekah|jacob|yaqub|rachel|leah|joseph|yusuf|job|jethro|moses|moise|mose|mozes|moshe|musa|aaron|harun|miriam|joshua|'
  + 'ezekiel|ezechiel|david|daud|dawud|solomon|salomon|salomo|sulayman|sheba|elijah|elias|elie|ilyas|elisha|elisee|jonah|jonas|yunus|zechariah|zachar(?:iah|ias|y)|zacharie|zakari?yy?ah?|elizabeth|john|jean|johannes|juan|giovanni|yahya|yuhanna|'
  + 'jesus|jesu|iesus|yesus|gesu|christ|christus|cristo|christo|khristos|isa|messiah|emmanuel|mary|marie|maria|mariam|maryam|meryem|mariya|'
  + 'isaiah|isaias|esaias|jeremiah|jeremias|baruch|daniel|hosea|joel|amos|obadiah|micah|nahum|habakkuk|zephaniah|haggai|malachi|samuel|nathan|anna|deborah|huldah|simeon|balaam';
const TITLES = 'the|a|an|holy|blessed|saints?|sts?\\.?|sainte?|san|santa|santo|king|queen|prophets?|prophetess|prophete|propheten?|profeta?|nabi|nebi|hazrat|hazreti|hz\\.?|sidna|sayyidina|patriarchs?|apostles?|evangelists?|virgin|baby|infant|child|our lady';
const BEHIND = '(?:,? (?:the )?(?:prophet(?:ess)?|prophete|patriarch|baptist|evangelist|apostle|virgin|egyptian|magdalene?|son of (?:mary|maryam|amram|imran|jacob|isaac|abraham|david|zebedee)|(?:ibn|bint) (?:maryam|imran|yaqub|ishaq|ibrahim|dawud|zakariyya)))*';
const SCENES = [
  'prophets? (?:of israel|of the (?:old testament|bible|hebrew bible|lord)|and (?:the )?(?:apostles?|kings?|patriarchs?|evangelists?|saints?|sibyls?|angels?|martyrs?))|(?:apostles?|kings?|patriarchs?|evangelists?|saints?|sibyls?|angels?|martyrs?|priests?)(?:,)? and (?:the )?prophets?|prophets? or (?:an? )?(?:apostle|saint|evangelist|patriarch|king)|(?:apostle|saint|evangelist|patriarch|king) or (?:an? )?prophet',
  '(?:old testament|biblical|hebrew|jewish|israelite|major|minor|twelve|four) prophets?|biblical (?:figures?|characters?)|books? of the prophets|prophets? books?|former prophets|latter prophets',
  'apostles?|evangelists?|evangelistes?|apotres?|patriar(?:chs?|ches|k|kh)|disciples?|companions? of (?:saint|st\\.?|christ|jesus|the buddha|buddha|krishna|rama|francis)',
  'deesis|deisis|anastasis|harrowing of hell|pantocrator|pantokrator|almasih|al masih|nativity|nativite|natal yesus|annunciation|annonciation|crucifixion\\p{L}*|crucifix(?:es)?|crucified|penyaliban|corpus|calvary|golgotha|ecce homo|man of sorrows|salvator mundi|veronica',
  'baptism|bapteme|transfiguration|last supper|derniere cene|sainte cene|perjamuan terakhir|epiphany|adoration|magi|resurrection|pieta|entry into jerusalem|flight into egypt|presentation in the temple|lamentation|entombment|deposition|visitation|good shepherd|lamb of god|sacred heart',
  'ascension(?: of (?:the )?(?:christ|jesus|lord|our lord|virgin|mary|elijah|isaiah|saviou?r))?(?! (?:of|du|de)(?! (?:the )?(?:christ|jesus|lord|virgin|mary)))',
  'madonna|theotokos|panagia|hodegetria|eleousa|virgin and (?:the )?child|holy virgin|blessed virgin|virgin(?: mary)?|(?:la |sainte )?vierge|mother (?:and child|of (?:god|jesus|christ))|mere de dieu|meryem ana|bunda maria|holy family|sainte famille|dormition|assumption|our lady of fatima|immaculate conception|coronation',
  '(?:sacrifice|binding|offering) of (?:isaac|abraham)|akedah?|burning bush|buisson ardent|lions?\'? ?(?:s )?den|fosse aux lions|noah ?(?:\'?s )?ark|arche de noe|jonah and the (?:whale|fish)|crossing of the red sea|tree of jesse|judgment of solomon|star of david|seal of solomon|psalms? of david',
  // "Man" is also the name of a Companion, Ma'n; as a word of English it names nobody. His whole name stays on the list.
  'man|the baptist|potiphar|massacre of the innocents|rest on the flight|raising of lazarus|descent from the cross|brazen serpent|circumcision of (?:christ|jesus)|tablets of the law|ten commandments|golden calf|holy trinity|god the father|saviou?r|redeemer|messiah|son of god|son of man|lord jesus|king of kings',
];
const NAMES_ARABIC = 'ادم|حواء|نوح|ابراهيم|لوط|اسماعيل|اسحاق|اسحق|يعقوب|يوسف|ايوب|موسي|موسى|هارون|داود|داوود|سليمان|الياس|يونس|زكريا|زكرياء|يحيي|يحيى|عيسي|عيسى|يسوع|مريم|المسيح|مسيح|العذراء|عذراء';
const SCENES_ARABIC = '(?:ال)?صلب|صلب المسيح|(?:ال)?بشارة|والدة الاله|العائلة المقدسة|(?:ال)?عشاء الاخير|سفينة نوح';
const OPENED = [
  new RegExp(latin(SCENES.join('|')), 'giu'),
  new RegExp(latin(`(?:(?:${TITLES}) )*(?:${NAMES})(?:'s)?${BEHIND}`), 'giu'),
  new RegExp(arabic(`${SCENES_ARABIC}|(?:(?:النبي|سيدنا|القديس|القديسة|السيدة|حضرت) )*(?:${NAMES_ARABIC})(?: عليه السلام)?`), 'gu'),
];
/** The sign that stands for what was taken out: no letter, so no name on either side grows longer or shorter by it. */
const GAP = ' · ';

/** A text without the figures that a museum of the Bible may show, in the narrow rule; in the wide rule the text itself. Pure. */
export function withoutOpened(text: string): string {
  if (!onlyMuhammad()) return text;
  // Accents and vowel marks are put aside, as the nets do.
  let t = text.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[\u2018\u2019`]/g, "'");
  for (const re of OPENED) t = t.replace(re, GAP);
  return t;
}

/** Words that lead into the Islamic world, in English, French, German and Dutch, and any Arabic letter. */
const WORLD = new RegExp(`${latin([
  'islam\\p{L}*|muslims?|moslems?|musulman\\p{L}*|mohammedan|mahometan|persian?s?|persan\\p{L}*|persisch\\p{L}*|perzisch\\p{L}*|iran(?:ian)?|ottomans?|osmanisch\\p{L}*|turk(?:ey|ish|s)?|turkiye|mughals?|moghuls?|moguls?|safavids?|timurids?|ilkhanids?|mongols?|qajar|mamluks?|fatimids?|abbasids?|umayyads?|a[iy]yubids?|sel[cj]uks?|artuqids?|jalayirids?|uzbeks?|deccani?|bukhara|shiraz|tabriz|isfahan|herat|qazvin|baghdad|mosul|kashan',
  'sultans?|sultanate|shahs?|caliphs?|imams?|shi ?\'?(?:a|i|ah|ite)s?|sunnis?|sufis?|dervish(?:es)?|qur\'?\'?ans?|korans?|corans?|sura[ht]?s?|hadiths?|mecca|makkah?|medina|madinah?|ka\'?ba|kaaba|hajj|hijr[ai]h?|a\\.?h\\.?|mosques?|minarets?|shahnam[ae]h?|siyer|qisas|falnam[ae]h?|hamzanam[ae]h?|jami|al-tawarikh|rashid al-din|nizami|sa\'?di|firdawsi|arabs?|arabic|arabian',
].join('|'))}|\\p{Script=Arabic}`, 'iu');
/** The word that says that a picture may come from the Islamic world, or nothing. Pure. */
export function islamicWorld(texts: readonly string[]): string | undefined {
  for (const said of texts) { const text = withoutOpened(said); const m = WORLD.exec(text.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[ʿʾ‘’`]/g, "'")); if (m) return m[0]; }
  return undefined;
}
