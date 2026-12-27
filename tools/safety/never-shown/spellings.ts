// Other spellings of the names of the engine's list (schema/never-shown-names.json). The list is made from islam.museum and writes its Latin names in one
// academic form ("Zubayr ibn al-Awwam", "Abu Dharr al-Ghifari"). Turkish, Indonesian and Malay, the Latin forms of Urdu and Persian, and older English,
// French and German books write the same names in other ways, and Urdu and Persian join two words that Arabic writes apart ("ابوذر", "عبدالرحمن").
//
// `SPELLINGS` gives a word of the list the other forms of that word. A text is read a second time with every such form put back, and compared with the
// list, whose own names go through the same step. So nothing is said here about persons: a form leads to a word, and the list says who bears it. Which net
// a hit belongs to follows from the name, as it does for the forms of the list itself:
//   - a whole name of two words or more ("Halid bin Velid", "Ebu Hureyre") is read by the narrow net, and closes a person record that bears it;
//   - a first name alone ("Zubair", "Sümeyye", "Abu Ubaida"), which anybody may bear, is read by the wide net: the picture waits for a look.
// A form is written as `nameKey` (names.ts) writes a word: small letters, no accents, no article. A form that is an ordinary word stays out ("saat" is a
// clock in Turkish, "melik" a king). The table of tests/picture-third-review.test.ts holds the cases.
import { listedAs, nameKey, namesIn, ruledOut, wordsOfName, type Listed, type NameIndex } from './names.ts';

export const SPELLINGS: Readonly<Record<string, readonly string[]>> = {
  abu: ['ebu', 'abou', 'aboe'], abi: ['ebi'], umm: ['ummu', 'oum', 'oumm'], abd: ['abdul', 'abdel', 'abdur'],
  'abd rahman': ['abdurrahman', 'abdulrahman', 'abdurahman', 'abderrahman', 'abdorrahman'], 'abd muttalib': ['abdulmuttalib', 'abdulmuthalib', 'abdulmuttalip'],
  abdullah: ['abdulloh', 'abdoullah', 'abdollah'], ubaydullah: ['ubaidillah', 'ubaidullah', 'ubeydullah', 'obaidullah', 'ubaydillah'],
  // The first Companions, the household and the commanders.
  khalid: ['halid', 'khaled', 'chalid', 'halit'], walid: ['velid', 'waleed', 'oualid', 'velit'], zubayr: ['zubair', 'zubeyr', 'zubeyir', 'zubeir', 'zobair', 'zobeir', 'zoubair', 'zoubeir'], awwam: ['avvam', 'awam', 'avam'],
  talha: ['thalhah', 'talhah', 'thalha'], sad: ['saad'], waqqas: ['vakkas', 'waqqash', 'waqas', 'vaqqas', 'wakkas'], zayd: ['zeyd', 'zaid', 'zeid'], said: ['saeed'],
  ubayda: ['ubaida', 'ubaidah', 'ubaydah', 'ubeyde', 'ubeydah', 'ubeida', 'obaidah', 'obeida', 'obayda'], jarrah: ['cerrah', 'jarah', 'djarrah'], awf: ['avf', 'aouf'],
  uthman: ['usman', 'osman', 'utsman', 'othman', 'ousmane', 'outhman'], affan: ['afan'], umar: ['omar', 'omer', 'oumar'], khattab: ['khatthab', 'khatab', 'chattab'], bakr: ['bakar', 'bekir', 'bekr'], siddiq: ['shiddiq', 'siddik', 'siddiqi', 'siddiqui', 'seddiq'],
  talib: ['thalib', 'talip', 'taleb'], jafar: ['cafer', 'jaafar', 'djafar', 'jaffar', 'dschafar'], tayyar: ['thayyar', 'teyyar'], hamza: ['hamzah', 'hamze'], husayn: ['husain', 'hussein', 'huseyin', 'hossein', 'hussain'],
  bilal: ['bilaal', 'belal'], habashi: ['habesi', 'habsyi', 'habshi', 'habasyi', 'habeshi'], rabah: ['rebah', 'rabbah'], salman: ['selman', 'salmaan'], farisi: ['farsi', 'faresi'], ammar: ['ammaar'], yasir: ['yaser', 'yasser'],
  dharr: ['zerr', 'zer', 'zar', 'dzar', 'dzarr', 'zarr', 'dhar'], 'abu dharr': ['abuzar', 'abudzar', 'ebuzer', 'abouzar'], ghifari: ['gifari', 'ghaffari', 'giffari', 'ghiffari', 'gaffari'],
  hurayra: ['hureyre', 'hurairah', 'huraira', 'hurayrah', 'houreira', 'hurera'], darda: ['derda', 'dardaa'], ayyub: ['eyyub', 'ayub', 'ayoub', 'eyup'], ansari: ['ensari', 'anshari', 'ansary'],
  muadh: ['muaz', 'muadz', 'moaz', 'mouadh', 'muath'], jabal: ['cebel', 'djabal', 'jebel'], hudhayfa: ['huzeyfe', 'hudzaifah', 'hudzaifa', 'huzaifa', 'huzaifah', 'hudhaifah', 'hudhayfah', 'houdhayfa'], yaman: ['yeman'],
  musab: ['mushab', 'mosab', 'mousab'], umayr: ['umair', 'umeyr', 'omair', 'oumayr', 'omeyr'], ubayy: ['ubay', 'ubey', 'ubeyy', 'ubai', 'obay', 'oubay'], kab: ['kaab'], masud: ['mesud', 'masood', 'masoud', 'massoud', 'mesut'],
  abbas: ['abbaas'], usama: ['usamah', 'osama', 'usame', 'oussama', 'ousama'], anas: ['enes'], khabbab: ['habbab', 'khabab'], aratt: ['eret', 'arat', 'arats'], suhayb: ['suhaib', 'suheyb', 'shuhaib', 'sohaib', 'souhayb'], miqdad: ['mikdad', 'mikdat', 'meqdad'],
  amr: ['amru', 'amrou'], muawiya: ['muaviye', 'muawiyah', 'muaviya', 'mouawiya', 'moawiya'], sufyan: ['sufian', 'soufyan', 'sofyan'], thabit: ['sabit', 'tsabit'], mazun: ['mazhun', 'mazoun'], rawaha: ['rawahah', 'revaha', 'ravaha'],
  haritha: ['haritsah', 'harise', 'harithah', 'harisa'], harith: ['haris', 'harits'], ubada: ['ubadah', 'ubade', 'obada'], samit: ['shamit'], jabir: ['cabir', 'jaber', 'djabir'], shurahbil: ['syurahbil', 'surahbil', 'serhabil'], hasana: ['hasanah', 'hasene'],
  // The women.
  khadija: ['khadijah', 'hatice', 'khadeeja', 'chadidscha', 'khadidja'], khuwaylid: ['khuwailid', 'huveylid', 'khuwaild'], aisha: ['aishah', 'aisyah', 'ayesha', 'ayse'], fatima: ['fatma', 'fatemeh', 'fathimah'], hafsa: ['hafsah', 'hafshah', 'hafza'],
  sumayya: ['sumayyah', 'sumeyye', 'sumaya', 'sumaiyah', 'sumaiya', 'sumayah', 'soumaya', 'somayeh'], khayyat: ['khayat', 'hayyat'], safiyya: ['safiye', 'safiyye', 'safiyyah', 'shafiyyah', 'shafiyah', 'safiya', 'safiyah', 'safia'],
  juwayriya: ['juwairiyah', 'juwairiya', 'juwayriyah', 'cuveyriye'], maymuna: ['maimunah', 'maimuna', 'maymunah', 'meymune'], sawda: ['sawdah', 'saudah', 'sauda', 'sevde'], salama: ['salamah', 'seleme'], habiba: ['habibah', 'habibe'],
  ruqayya: ['ruqayyah', 'rukiye', 'ruqayah', 'ruqaiyah', 'rukayyah', 'rukayya', 'roqayyeh'], kulthum: ['kultsum', 'gulsum', 'kulsum', 'kulsoom', 'kulthoum', 'kulsoum'], zaynab: ['zainab', 'zeynep', 'zeyneb', 'zeinab', 'zaenab', 'zineb'],
  asma: ['esma', 'asmaa'], amina: ['aminah', 'emine'], jahsh: ['cahs', 'jahsy', 'jahs'], ayman: ['aiman', 'eymen', 'aymen'],
  // Arabic script: Persian, Urdu and hurried Arabic join what the list writes apart.
  'ابو ذر': ['ابوذر'], 'ابو هريره': ['ابوهريره'], 'ابو عبيده': ['ابوعبيده'], 'ابو درداء': ['ابودرداء', 'ابوالدرداء'], 'ابو ايوب': ['ابوايوب'], 'ابو سفيان': ['ابوسفيان'], 'ابو طالب': ['ابوطالب', 'ابيطالب'], 'ابو موسي': ['ابوموسي'],
  'عبيد الله': ['عبيدالله'], 'عبد رحمن': ['عبدالرحمان'],
};
/** Two words that name one man of the list and nobody else, though the list writes a third word behind them: the narrow net reads them. */
export const SHORT_NAMES: readonly string[] = ['abu dharr', 'ابو ذر'];

/** Forms that the list itself writes in two ways: one form for the comparison. */
const ONE_FORM: Readonly<Record<string, string>> = { abi: 'abu', aba: 'abu', abdullah: 'abd allah', abdallah: 'abd allah', ubaydullah: 'ubayd allah', 'ابي': 'ابو', 'ابا': 'ابو',
  auf: 'awf', hattab: 'khattab', hudhaifa: 'hudhayfa', aicha: 'aisha', fatimah: 'fatima', 'ابوبكر': 'ابو بكر', 'عبدالله': 'عبد الله', 'عبدالرحمن': 'عبد رحمن', 'عبدالمطلب': 'عبد مطلب' };
const oneForm = (word: string): string => ONE_FORM[word] ?? word;
const BACK = new Map(Object.entries(SPELLINGS).flatMap(([word, forms]) => forms.map((f) => [f, word.split(' ').map(oneForm).join(' ')] as const)));
/** The article before a letter of the sun ("ash-Shiddiq", "ar-Rahman"), and the "i" that Turkish and Persian set between a name and its epithet ("Selman-ı Farisi"). */
const joins = (w: string, next: string | undefined): boolean => next !== undefined && (w === 'i' || (/^[aeu](?:[dlnrstz]|[dst]h|sy)$/.test(w) && next.startsWith(w.slice(1, 2))));

/** One word of a text with its place there; a form that stands for two words gives both, with one place. */
type Word = { w: string; from: number; to: number };
/** The words of a name or a text, with every other spelling put back into the form of the list. Pure. */
export function respelled(text: string): Word[] {
  const words = wordsOfName(text);
  return words.filter((x, i) => !joins(x.w, words[i + 1]?.w)).flatMap((x) => (BACK.get(x.w) ?? oneForm(x.w)).split(' ').map((w) => ({ ...x, w })));
}
const keyOf = (name: string): string => respelled(name).map((x) => x.w).join(' ');

type Respelled = { byName: Map<string, Listed[]>; longest: number };
const made = new WeakMap<NameIndex, Respelled>();
/** The names of the list in the form in which `respelled` writes a text. */
function respelledIndex(index: NameIndex): Respelled {
  let out = made.get(index);
  if (out) return out;
  out = { byName: new Map(), longest: 0 };
  for (const [name, who] of index.byName) {
    const key = keyOf(name);
    out.byName.set(key, [...new Set([...(out.byName.get(key) ?? []), ...who])]);
    out.longest = Math.max(out.longest, key.split(' ').length);
  }
  made.set(index, out);
  return out;
}

/** A whole name of the list of two words or more, in another spelling, inside a text; or nothing. `alone` says whether it is whole or a part of a longer name. */
export function respelledIn(text: string, index: NameIndex, alone: (from: number, to: number) => boolean = () => true): string | undefined {
  const { byName, longest } = respelledIndex(index);
  const words = respelled(text);
  for (let i = 0; i < words.length; i++) for (let n = Math.min(longest, words.length - i); n >= 2; n--) {
    const part = words.slice(i, i + n);
    const key = part.map((x) => x.w).join(' ');
    // One word of the text that stands for two is a first name ("Abdurrahman"), unless it is a kunya that is written together ("ابوہریرہ").
    if (!(SHORT_NAMES.includes(key) || (byName.has(key) && (/^(?:abu|ابو) /.test(key) || new Set(part.map((x) => x.from)).size > 1)))) continue;
    if (alone(part[0]!.from, part.at(-1)!.to)) return key;
  }
  return undefined;
}

const givenOf = new WeakMap<Set<string>, Set<string>>();
/** A first name of the list in another spelling, inside a text; or nothing. `named` says whether a word stands there as a name, with its capital. */
export function respelledGiven(text: string, given: Set<string>, named: (from: number) => boolean): string | undefined {
  let keys = givenOf.get(given);
  if (!keys) givenOf.set(given, keys = new Set([...given].map(keyOf)));
  const words = respelled(text);
  for (let i = 0; i < words.length; i++) for (let n = Math.min(3, words.length - i); n >= 1; n--) {
    const part = words.slice(i, i + n);
    if (keys.has(part.map((x) => x.w).join(' ')) && (new Set(part.map((x) => x.from)).size > 1 || named(part[0]!.from))) return part.map((x) => x.w).join(' ');
  }
  return undefined;
}

type Person = Parameters<typeof listedAs>[0];
/** Why a person record is a person of the list by a whole name in another spelling, or nothing. A first name alone proves nothing, and the years may rule it out. */
export function respelledAs(r: Person, index: NameIndex): string | undefined {
  const { byName } = respelledIndex(index);
  for (const name of [r.label ?? '', ...(r.names ?? []).flatMap((n) => [n.t, n.tr ?? ''])]) for (const one of name ? namesIn(name) : []) {
    const key = nameKey(one);
    const plain = keyOf(key);
    if (key.split(' ').length < 2) continue;
    const hit = byName.get(plain)?.find((p) => !ruledOut(r, p));
    if (hit) return `the name "${one}" is another spelling of a name of ${hit.im}`;
  }
  return undefined;
}
