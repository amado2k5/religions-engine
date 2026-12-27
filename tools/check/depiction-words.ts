// The words that say "a prophet, a Companion or a member of the Prophet's household", for the second look of the check
// `depiction`. They are not the marks of the ingest tools and do not come from schema/no-depiction.json: a look with the same
// eyes would miss the same things. They find too much on purpose; a person decides each hit by name, with a reason.
//
// The list of the prophets that the Qur'an names is written here, because no file of the engine had it: their names only, in
// their Arabic forms and in the forms of the Bible and of the languages of the museums. No text of the Qur'an is here.
//
// Texts are compared in the normal form of tools/safety/normalise.ts: no accents, no vowel marks, one form of each letter.
import { withoutOpened } from '../safety/figures.ts';
import { normalise, type Normal } from '../safety/normalise.ts';

const fold = (s: string) => normalise(s, { join: true }).text;
const foldArabic = (s: string) => s.replace(/[\u0600-\u06ff]+/g, fold);
const latin = (s: string) => `(?<!\\p{Script=Latin})(?:${s})(?!\\p{Script=Latin})`;
const arabic = (s: string) => `(?<!\\p{Script=Arabic})(?:[وف]?[بلك]?)(?:${foldArabic(s)})(?!\\p{Script=Arabic})`;

/** The prophets that the Qur'an names: Latin forms, then Arabic script. A form that is an English word stands under `cased`. */
export const PROPHETS: readonly { latin: string; arab: string; cased?: string }[] = [
  { latin: 'adam|adem', arab: 'آدم' },
  { latin: 'idris|enoch|henoch|hanokh', arab: 'إدريس' },
  { latin: 'nuh|nooh|noah|noe', arab: 'نوح' },
  { latin: 'hud', arab: 'هود' },
  { latin: 'salih|saleh', arab: 'صالح' },
  { latin: 'ibrahim|ebrahim|abraham', arab: 'إبراهيم' },
  { latin: 'loth', cased: 'Lot(?! (?:\\d|no|of))|Lut', arab: 'لوط' },
  { latin: 'ismail|ismaeel|ismael|ishmael', arab: 'إسماعيل' },
  { latin: 'ishaq|ishak|isaac', arab: 'إسحاق|إسحق' },
  { latin: 'yaqub|yaqoub|yaqoob|yakub|yakup|jacob', arab: 'يعقوب' },
  { latin: 'yusuf|yusof|yousef|youssef|joseph', arab: 'يوسف' },
  { latin: 'ayyub|ayub|ayoub|eyyub|eyup', cased: 'Job', arab: 'أيوب' },
  { latin: 'shuayb|shuaib|syuaib|suayb|chouaib|jethro', arab: 'شعيب' },
  { latin: 'musa|moussa|moses|moise', arab: 'موسى' },
  { latin: 'harun|haroun|haroon|aaron', arab: 'هارون' },
  { latin: '(?:dhu ?a?l|zu ?l|zul) ?kifl[i]?|ezekiel', arab: 'ذو الكفل|ذا الكفل|ذوالکفل' },
  { latin: 'dawud|dawood|daoud|daud|davud|davut|david', arab: 'داود|داوود' },
  { latin: 'sulayman|sulaiman|suleiman|suleyman|soliman|solomon|salomon', arab: 'سليمان' },
  { latin: 'ilyas|elijah|elias|elie', arab: 'إلياس' },
  { latin: 'al ?yasa|elyesa|ilyasa|elisha|elisee', arab: 'اليسع' },
  { latin: 'yunus|younes|younous|jonah|jonas', arab: 'يونس' },
  { latin: 'zakari?y+ah?|zakaria|zekeriya|zechariah|zachariah?|zacharie', arab: 'زكريا|زكرياء' },
  { latin: 'yahya|yahia|john the baptist|jean baptiste', arab: 'يحيى' },
  { latin: 'isa|issa|jesus|yesus|gesu|iesus', arab: 'عيسى|يسوع' },
  { latin: 'muhamm[ae]d|moham+[ae]d|mahomet', arab: 'محمد' },
];
/** Al-Khidr, whom the exegetes name in the story of Moses. Hızır, Hıdır and Khidr are first names too, so he does not stand in the list above. */
export const KHIDR = { latin: 'khidh?r|khidh?ir|khizi?r|khezr|khed[ie]?r|hizir|hidir|chidr', arab: 'الخضر|خضر' };
const LAST = PROPHETS.length - 1;
const names = (list: typeof PROPHETS) => ({
  latin: list.map((p) => p.latin).join('|'),
  cased: list.flatMap((p) => p.cased ?? []).join('|'),
  arab: list.map((p) => p.arab).join('|'),
});
const ALL = names(PROPHETS);

/** A dynasty behind "first caliph" that ruled after the age of the Companions. */
const LATER_DYNASTY = '(?:,| of| of the| des?| der| dari)? (?:umayyad|abbasid|fatimid|almohad|ottoman|ahmadiyya|cordob|sokoto|omeyyade|abbasside|fatimide|dynasty|bani|bin abdul)';
/** Wordings, in English, French, Turkish, Indonesian, Arabic, Urdu and Persian. */
const OF_THE_PROPHET = 'wife|wives|widow|daughters?|sons?|grandsons?|granddaughters?|grandchild(?:ren)?|uncle|aunt|cousin|family|household|descendants?';
const WORDING = new RegExp([
  latin([
    'prophets?|prophetess(?:es)?|(?:messenger|apostle)s? of (?:god|allah)|companions? of (?:the )?(?:holy )?(?:messenger|muhamm[ae]d|moham+[ae]d)',
    `(?:${OF_THE_PROPHET}) of (?:muhamm[ae]d|moham+[ae]d)(?= *(?:$|[^\\p{L} ]|(?:and|the|who|from|in|by|to|at) ))`,
    'sahaba[ht]?s?|sahabi(?:yya|yyat|yah|at)?|mothers? of (?:the )?believers|(?:ahl|ehl|al|people) ?(?:al|ul|el|i|e|of the)? ?(?:bayt|bait|beyt|beit)|ehlibeyt',
    'prophet(?:e|es|esse|esses)|compagnons? du prophete|(?:envoye|messager|apotre) (?:de dieu|d allah)|meres? des croyants|gens de la maison',
    'peygamber\\w*|resulullah\\w*|sahab[ei]\\w*|(?:muminlerin|inananlarin) anne\\w*|ummu ?l ?mu ?minin',
    '(?<!(?:ghulam|gulam|abd al|abd an|abd un|abd el|abdul|abdel|abdun|abdunn|nur|noor|nour) )nabi|nabiyullah|rasulullah|rasul allah|para rasul|sahabat|ummul muk?minin|ibu(?:nda)? (?:orang(?: orang)? (?:yang )?beriman|kaum mu ?kminin)|istri nabi|putri nabi|cucu nabi',
  ].join('|')),
  latin([
    'promised paradise|glad tidings of paradise|scribes? of the revelation|(?:ahl|ashab) (?:al |as |us |e )?suff?ah?|people of the (?:suffah?|bench)|ashab (?:al |un |an )?(?:nabi|rasul)|(?:al |as )?ashab',
    '(?:rashidun|rashidin|rashid|rasyidin|rightly guided) caliphs?|khulafa ?(?:al |ur |ar |e |i )?ra?shi?d(?:un|in|een)|khulafaur ?rasyidin|hulefa ?i ?rasidin|rasid halife\\w*|khalifah rasyidin|califes? (?:rachidoune?s?|bien guides?)',
    `(?:first|second|third|fourth|premier|deuxieme|second|troisieme|quatrieme) (?:caliph|calife|khalifa)(?!${LATER_DYNASTY})|(?:birinci|ikinci|ucuncu|dorduncu) halife(?!${LATER_DYNASTY})|khalifah (?:pertama|kedua|ketiga|keempat)(?!${LATER_DYNASTY})`,
    'asere ?i ?mubessere|cennetle mujdelenen\\w*|vahiy katib\\w*|ashab ?i ?(?:kiram|suffe)|dijamin (?:masuk )?surga|penulis wahyu|(?:kaum )?(?:anshar|muhajirin)|scribes? de la revelation|gens de la (?:suffa|banquette)',
    '(?:paighambar|paygambar|payambar|payghambar|peyghambar|peighambar|peygamber)\\w*|virgin mary|mother of (?:jesus|christ)|disciples? of (?:jesus|christ)|disciples? (?:de )?(?:jesus|du christ)',
  ].join('|')),
  arabic('(?<!(?:عبد|غلام) )(?:ال|لل)?نبي|النبوية|(?:ال)?أنبياء|رسول الله|رسولِ خدا|(?:ال|لل)?صحابي(?:ة|ات)?|(?:ال|لل)?صحابة|أصحاب (?:النبي|الرسول)|أم(?:هات)? المؤمنين|(?:أهل|آل) ?(?:ال)?بيت|(?:ال)?پیغمبر(?:وں|ان)?|پیامبر(?:ان)?|صحابہ|صحابیہ|اہل ?بیت'),
  arabic(`(?<!(?:عبد|غلام) )(?:الرسول|رسول)|كات[بم] (?:ال)?وحي|کاتب وحی|(?:ال)?مبشر(?:ين|ون|ة)? بالجنة|عشر[ہة] مبشرہ|(?:أهل|أصحاب|اصحاب) الصفة|اصحاب صفہ|(?:ال)?خل(?:فاء|یفہ|یفه|فائے|فای|يفة) (?:ال)?(?:راشد(?:ين|ون|ة)?|راشدین)|(?:أول|ثاني|ثالث|رابع) الخلفاء(?! (?:ال)?(?:أمويين|عباسيين|فاطميين|موحدين|عثمانيين))|(?:پہلے|دوسرے|تیسرے|چوتھے) خلیفہ|خلیفه (?:اول|دوم|سوم|چهارم)|(?:ال)?حواري(?:ون|ين)?|السيدة (?:العذراء|مريم)`),
].join('|'), 'u');
/**
 * Words of the first generations that later people bear too: a nisba ("al-Ansari"), a people of the 20th century (Muhajir), an office of
 * a church. For a person they count where the years do not say that he lived after the year 800; never inside a name.
 */
const EARLY = new RegExp([
  latin('ansaris?|ansar|ensar|muhajir(?:un|in|s)?|muhacir|apostles?|evangelists?|evangeliste?s?|apotres?|havari(?:ler)?|(?<!(?:ghulam|gulam|abd al|abd ar|abd ur|abdul|abdur|abdel|abd el) )(?:rasul|rasool|resul)|patriar(?:ch|chs|che|ches|k|kh)'),
  arabic('(?:ال)?أنصاري(?:ة)?|(?:ال)?أنصار|(?:ال)?مهاجر(?:ين|ون|ة)?|(?:ال)?إنجيلي|انصاری|مہاجر(?:ین)?'),
].join('|'), 'gu');
/** An office of a church, and not one of the patriarchs of scripture: "Patriarch of Alexandria", "Coptic patriarch", "Patriarch Cyril". */
const CHURCH_BEFORE = /(?:coptic|orthodox|catholic|ecumenical|greek|latin|armenian|syriac|syrian|maronite|melkite|chaldean|assyrian|jacobite|nestorian|bulgarian|serbian|russian|ethiopian|copte|orthodoxe|grec|\d(?:st|nd|rd|th))\s$/;
const CHURCH_AFTER = /^,? (?:of|d|de|du|des) (?:the )?(?:alexandri|antioch|constantinople|jerusalem|moscow|the east|babylon|aquileia|venice|lisbon|cilicia|church|see|copt|maronite|melkite|chaldean|armenian)/;

/** "a Companion", with its capital; not a Companion of an order of knighthood. */
const COMPANION = /(?<!\p{L})Companions?(?!\p{L}| of (?:the )?(?:Most |Order|Bath|Honou?r|Distinguished|Indian|Star|Imperial))/u;

/** People of the first generation whose given names are common names today: the name alone, or with a title. Muhammad stands among the prophets. */
const HOUSEHOLD = {
  latin: 'ali|umar|omar|omer|uthman|othman|osman|usman|ebu ?bekir|abu ?bakr?|abubakar|hasan|hassan|husa[iy]n|huss?[ae]in|huseyin|fatim[ae]h?|fatma|khadij[ae]h?|hatice|a[iy]i?sh?ah?|aisya[ht]?|ayesha|ayse|bilal|hamzah?|hafs[ae]h?|zaynab|zainab|zeynep|maryam|mariam|meryem|miriam|mary|marie|maria|asiyah?|hawwa|havva|hagar|hajar|hacer|sarah|salman (?:al |el |i )?faris[iy]',
  arab: 'علي|عمر|عثمان|أبو ?بكر|أبي بكر|الحسن|حسن|الحسين|حسين|فاطمة|خديجة|عائشة|بلال|حمزة|حفصة|زينب|مريم|آسية|حواء|هاجر|سارة',
};
/** What may stand behind the given name of one of them, and nothing else, when it is the whole of the name. */
const HOUSEHOLD_CHAIN = '(?:,? \\(?(?:(?:al |as |el )?(?:siddiq|siddique|faruq|farooq|murtaza|murtada|mujtaba|zahra|kubra|habashi|sadiq)|(?:ibn|bin|b\\.|ibni) (?:abi|abu|ebi|ebu) (?:talib|talip)|(?:ibn|bin|b\\.) (?:al )?(?:khattab|hattab|affan|rabah|ali)|(?:bint|binti|b\\.) (?:khuwaylid|khuwailid|abi bakr|abu bakr|muhamm[ae]d|imran|jahsh|umar)|(?:the )?virgin|magdalene?|ana)\\)?)*';

const HONOUR = '(?:prophet|prophete|nabi|nebi|hazrat|hazreti|hadrat|hz|sayyidina|sayyiduna|sayy?idah?|seyyide|sitti|siti|sidna|saint|st|imam|patriarch|king)';
/** A title of honour in front of the name of a prophet, or the salutation behind it. */
const HONOURED = new RegExp(`${latin(`(?:hazrat|hazreti|hadrat|hz\\.?|nebi|nabi|sayyidina|sayyiduna|sayyidatuna|sidna|nabiyullah) (?:i )?(?:${ALL.latin}|luth?|lot|${KHIDR.latin}|${HOUSEHOLD.latin})`)}|${latin(`(?:${ALL.latin}|luth?|${KHIDR.latin}) (?:alayhi ?s ?salam|aleyhisselam|alaihis ?salam|a\\. ?s\\.|pbuh|\\(as\\)|\\(a\\. ?s\\.\\)|saw)`)}|${arabic(`(?:حضرت|سيدنا|سيدتنا|نبي الله) (?:${ALL.arab}|${KHIDR.arab}|${HOUSEHOLD.arab})`)}|${arabic(`(?:الإمام|السيدة) (?:علي|الحسن|الحسين|فاطمة|زينب|خديجة|عائشة|مريم)(?= *(?:$|[^\\p{L} ]))`)}|${arabic(`(?:${HOUSEHOLD.arab}) (?:(?:عليه|عليها) السلام|علیہ السلام|رضي الله|رضی اللہ)`)}|${arabic(`(?:${ALL.arab}|${KHIDR.arab}) (?:عليه|علیہ|صلى الله)`)}`, 'u');
/** The whole of a name is that of a prophet, with nothing beside it but what tells which one. "الخضر" alone is a market, a village or a man too: the wide net reads it. */
const WHOLE = new RegExp(`^(?:${HONOUR}\\.? )*(?:${ALL.latin}|lut|lot|job|(?:al )?(?:${KHIDR.latin}))(?:,? \\(?(?:in islam|(?:the |le |der )?(?:prophet|prophete|patriarch|baptist)|peygamber|(?:al |el )?khalil(?: ?ullah| allah)?|al masih|christ|(?:ibn|bin|b\\.|son of) (?:maryam|mary|imran|amram|ishaq|isaac|yaqub|jacob|ibrahim|abraham|dawud|david|zakariyya|zakariya|matta|amittai|abd ?allah|abdullah)|of nazareth|biblical figure)\\)?)*$`, 'u');
const BEFORE_ARABIC = '(?:النبي|نبي الله|حضرت|سيدنا|پیامبر|پیغمبر) ';
const BEHIND_ARABIC = ' (?:عليه السلام|علیہ السلام|الخليل|خليل الله|المسيح|(?:بن|ابن) (?:مريم|عمران|إسحاق|يعقوب|إبراهيم|داود|زكريا|متى|عبد ?الله))';
const WHOLE_ARABIC = new RegExp(`^(?:(?:${BEFORE_ARABIC})*(?:${ALL.arab})(?:${BEHIND_ARABIC})*|(?:${BEFORE_ARABIC})+(?:${KHIDR.arab})(?:${BEHIND_ARABIC})*|(?:${KHIDR.arab})(?:${BEHIND_ARABIC})+)$`.replace(/[\u0600-\u06ff]+/g, fold), 'u');

const WHOLE_HOUSEHOLD = new RegExp(`^(?:${HONOUR}\\.? )*(?:${HOUSEHOLD.latin})${HOUSEHOLD_CHAIN}$`, 'u');
const WHOLE_HOUSEHOLD_ARABIC = new RegExp(`^(?:(?:الإمام|السيدة|حضرت|سيدنا|القديسة) )*(?:${HOUSEHOLD.arab})$`.replace(/[\u0600-\u06ff]+/g, fold), 'u');

/** Capitalised words that stand beside a holy name in the title of a picture and are no part of a person's name. */
const SCENE = /^(?:(?:Enthron|Seat|Stand|Rid|Pray|Preach|Receiv|Ascen|Flee|Leav|Enter|Speak|Address|Meet|Lead|Bless|Destroy|Cleans|Visit|Surround|Split|Plac|Lift|Solv|Rebuild|Call|Advanc|Exhort|Heal|Cur|Rais|Feed)(?:s|es|ed|d|ing|ting|ning|ding|ion)?|With|And|In|On|At|The|A|An|As|Before|After|Among|Amid|From|To|By|Being|Is|Are|Has|His|Surah?|Angels?|Buraq|Birth|Death|Vision|Night|Page|Folio|Miniature|Painting|Portrait|Scene|Of|Le|La|Les|Et|Sur|Dan|Di|Ve|Christ|Islam)$/;
const PARTICLE = /^(?:ibn|bin|bint|b|al|el|ul|ud|ad|as|ash|an|bey|pasha|pasa|aga|agha|khan|han|efendi|effendi)$/i;

/** True when a name found at [from, to) stands by itself, and is not one part of the longer name of somebody else. */
function alone(cased: string, from: number, to: number): boolean {
  const before = /([\p{L}\p{N}.]+) $/u.exec(cased.slice(Math.max(0, from - 40), from))?.[1];
  const after = /^ ([\p{L}\p{N}.]+)/u.exec(cased.slice(to, to + 40))?.[1];
  const partOfName = (w: string | undefined) => w !== undefined && (PARTICLE.test(w) || (/^\p{Lu}/u.test(w) && !SCENE.test(w)));
  return !partOfName(before) && !partOfName(after);
}

const NAME = new RegExp(latin(ALL.latin), 'gu');
const NAME_CASED = new RegExp(latin(ALL.cased), 'gu');
const NAME_HOUSEHOLD = new RegExp(latin(HOUSEHOLD.latin), 'gu');
const NAME_ARABIC = new RegExp(arabic(ALL.arab), 'gu');
/** Names of the household and of the prophets in Arabic script, as a title of a picture uses them: two of them joined by "and", or one in front of the words of a scene. One such name alone is a common name. */
const ANY_ARABIC = `(?:${ALL.arab}|${HOUSEHOLD.arab})`;
const PICTURE_WORD = '(?:(?:لوحة|صورة|رسم|منمنمة|نگاره|نقاشي|تصوير|مينياتور|تابلو) (?:ل|من|از|عن)? ?)?';
const HOUSEHOLD_PAIR = new RegExp(arabic(`${ANY_ARABIC} و ?${ANY_ARABIC}`), 'u');
const HOUSEHOLD_SCENE = new RegExp(`^${PICTURE_WORD}${`(?:${HOUSEHOLD.arab})`} (?:في|عند|أمام|قبل|بعد|على|مع|يدخل|يخطب|يقاتل|يفتح|يحارب|يبارز|يستلم|يتسلم|در|بر|میں|پر|کے|کی)(?!\\p{L})`.replace(/[\u0600-\u06ff]+/g, fold), 'u');
const MUHAMMAD = new RegExp(`^(?:${PROPHETS[LAST]!.latin})$`, 'u');
const MUHAMMAD_ARABIC = new RegExp(`${fold(PROPHETS[LAST]!.arab)}$`, 'u');

/**
 * The types of picture that show such a figure whatever name they give: the scenes of the Bible and of the stories of the prophets, the
 * images of Mary, the illustrated books of these stories, the wayang of these cycles. Read in the words of a picture only.
 */
const TYPES = new RegExp([
  latin([
    'deesis|deisis|anastasis|harrowing of hell|pantocrator|pantokrator|christ|cristo|christus|khristos|almasih|al masih|nativity|nativite|natal yesus|annunciation|annonciation|crucifixion\\w*|crucifix(?:es)?|crucified|penyaliban',
    'baptism of (?:christ|jesus|the lord)|bapteme du christ|transfiguration|last supper|derniere cene|sainte cene|perjamuan terakhir|son aksam yemegi|epiphany|adoration of the (?:magi|shepherds)|resurrection|ascension of|pieta|entry into jerusalem',
    'madonna|theotokos|panagia|hodegetria|eleousa|virgin and (?:the )?child|virgin (?:and|with) (?:jesus|christ)|holy virgin|blessed virgin|the virgin(?! (?:islands?|forests?|soil|lands?|queen))|(?:la |sainte )?vierge|mother of god|mere de dieu|meryem ana|bunda maria|holy family|sainte famille|dormition',
    '(?:sacrifice|binding|offering) of (?:isaac|abraham|ismail|ishmael)|sacrifice d (?:abraham|isaac)|akedah?|burning bush|buisson ardent|lions? ?(?:s )?den|fosse aux lions|noah ?(?:s )?ark|arche de noe|nuh(?: un|un) gemisi|bahtera nuh|jonah and the (?:whale|fish)|crossing of the red sea',
    'mi ?raj(?:name\\w*|nama\\w*|iyya)?|mirac(?:name\\w*)?|isra mi ?raj|buraq|burak|al ?buraq|siyer ?i ?nebi|siyar ?i ?nabi|qisas ?(?:al |ul |u l )?anbiya|kisas ?(?:i |ul )?enbiya\\w*|stories of the prophets|histoires des prophetes',
    'hamza ?nama|hamzan[ae]me|hamzana?name|amir hamzah?|emir hamza|fal ?nam[ae]h?|wayang (?:kulit )?(?:wahyu|menak|golek menak)|serat menak',
  ].join('|')),
  arabic('(?:ال)?معراج|(?:ال)?براق|(?:ال)?مسيح|(?:ال)?عذراء|(?:ال)?صلب|صلب المسيح|(?:ال)?بشارة|والدة الإله|العائلة المقدسة|قصص الأنبياء|سير نبي|حمزة نامه|حمزہ نامہ|فال ?نامه|فالنامہ|(?:ال)?عشاء الأخير|سفينة نوح|کشتی نوح|کشتی نوح|حضرت مریم'),
].join('|'), 'u');

/**
 * The forms of honour by which a title names the Prophet Muhammad without his name, in Turkish, Indonesian and Malay, Urdu, Persian and Arabic, and
 * the Imams of his household as Persian and Urdu name them. Read in the words of a picture only: a line about a person uses them of somebody else.
 */
const UNNAMED = new RegExp([
  latin([
    'efendimiz\\w*|peygamber efendi\\w*|(?:resul|rasul) ?i ?ekrem\\w*|allah (?:in )?resulu\\w*|fahr ?i ?(?:kainat|alem)\\w*|server ?i ?(?:kainat|enbiya)\\w*|kainatin efendisi\\w*|hatem ?u ?l ?enbiya\\w*|iki cihan (?:gunesi|serveri)\\w*',
    '(?<!(?:sri|seri|paduka|duli|tuanku|sang) )baginda(?! (?:raja|sultan|ratu|maharaja|kaisar|permaisuri|yang di ?pertuan))|junjungan (?:kita|alam|besar|umat)|kanjeng (?:nabi|rasul)|penghulu (?:para )?(?:nabi|rasul)|penutup (?:para )?nabi|khatamun nabiyyin',
    'seal of the prophets|sceau des prophetes|sayyid al mursalin|khatam (?:al |an |un )?(?:nabiyy?in|anbiya)',
  ].join('|')),
  arabic([
    'آنحضرت|آنحضور|آں حضرت|آن حضرت|حضور (?:اكرم|پاک|پرنور|انور|اقدس|صلى)|سركار (?:دو ?عالم|مدينه|دو ?جهان|كائنات|رسالت)|سرور (?:كائنات|كونين|عالم|انبياء|دو ?عالم)|آقائے (?:دو جهان|نامدار|كائنات)',
    'صلى الله عليه|(?:نبي|رسول|پيغمبر|پيامبر) (?:اكرم|كريم|پاک|مكرم|اعظم|خاتم|اسلام|رحمت|گرامي)|خاتم (?:ال)?(?:نبيين|انبياء|مرسلين|پيامبران)|ختم (?:ال)?(?:مرسلين|رسل)|رحمة? ?(?:ال)?للعالمين|فخر (?:كائنات|موجودات|دو عالم)|حبيب (?:خدا|الله)|سيد (?:ال)?(?:مرسلين|انبياء|كونين)',
    '(?:امام|مولا|مولى|امير ?المؤمنين) (?:علي|حسن|حسين)|شير خدا|اسد الله الغالب',
  ].join('|')),
].join('|'), 'u');
/** "the Messenger", with its capital: a messenger of a king is written small. */
const MESSENGER = /(?<!\p{L})(?:[Tt]he|[Ll]e|[Oo]ur) (?:Holy |Noble |Blessed )?Messenger(?!\p{L})/u;

/**
 * The named scenes of the life of the Prophet and of the first generation that painters show: a title that names the scene shows its figures, whoever
 * it names. A photograph of the place of such an event is the usual harmless hit, and a reader says so. Read in the words of a picture only.
 */
const BATTLES = 'badr|uhud|ohod|the trench|the ditch|khandaq|khaybar|khaibar|hunayn|tabuk|mu ?tah?|the camel|siffin|yarmo?uk|qadisiyy?ah?|karbala|kerbala|nahrawan';
const SCENES = new RegExp([
  latin([
    'farewell (?:sermon|pilgrimage|hajj|address)|sermon d adieu|pelerinage d adieu|veda (?:hutbesi|hacci)\\w*|khutbah? (?:al )?wada\\w*|haji wada\\w*|hajjat al wada\\w*',
    '(?:splitting|cleaving|division|sundering) of the moon|moon splitting|shaqq al qamar|sakk ?i kamer\\w*|ayin (?:ikiye )?(?:yarilmasi|bolunmesi)|(?:terbelahnya|pembelahan) bulan',
    'night journey|voyage nocturne|isra (?:and |wa ?l? ?|ve |dan )?mi ?raj|perjalanan malam',
    '(?:cave|grotto) of (?:mount )?(?:hira|thawr|thaur)|(?:hira|thawr|thaur) cave|gua (?:hira|tsur|thur)|(?:hira|sevr) magara\\w*|ghar ?e? ?(?:hira|thawr|sawr)|grotte (?:de|du) (?:mont )?(?:hira|thawr)',
    '(?:pledge|oath|allegiance) (?:of|at|under) (?:al )?(?:aqabah?|ridwan|the tree)|bay ?at? (?:al |ur |ar )?(?:aqabah?|ridwan)|(?:akabe|ridvan) biat\\w*|baiat (?:aqabah|ridwan)',
    '(?:treaty|truce|peace|pact) of (?:al )?huda[iy]biyy?ah?|(?:al )?huda[iy]biyy?ah?|hudeybiye\\w*',
    '(?:conquest|opening|liberation|capture) of (?:mecca|makkah?)|(?:entry|entrance|entering|return) (?:in)?to (?:mecca|makkah?|medina|madinah?|yathrib)|fath(?:u)? (?:makkah?|mecca)|mekke ?(?:nin|ye)? ?(?:fethi|giris)\\w*|medine ?ye ?giris\\w*|penaklukan (?:kota )?mekk?ah|(?:prise|conquete) de la mecque',
    '(?:hijra|hijrah|hegira|hegire|migration|flight|emigration) to (?:medina|madinah?|yathrib|abyssinia)|hijrah ke (?:madinah|habasyah)|medine ?ye hicret\\w*',
    `(?:battle|day|ghazwa|ghazwat|expedition|campaign|raid|siege|gates?) (?:of|at) (?:${BATTLES})|bataille (?:de|d|du) (?:la )?(?:badr|uhud|ohod|tranchee|fosse|khaybar|hunayn|tabouk|chameau|siffin|yarmouk|kerbala|karbala)`,
    '(?:bedir|uhud|hendek|hayber|huneyn|tebuk|mute|cemel|siffin|yermuk|kadisiye|kerbela) (?:savas|gazve|muharebe|vaka|seferi)\\w*|perang (?:badar|uhud|khandaq|parit|khaibar|hunain|tabuk|mu ?tah|jamal|siffin|yarmuk|qadisiyah|karbala)',
    'ghadir (?:e )?khumm?|gadir ?i ?hum\\w*|ghadir khum|event of the (?:cloak|mantle)|(?:ahl|ashab) al kisa|mubahalah?|year of (?:sorrow|the elephant)|martyrdom of (?:imam )?(?:hus[ae]yn|hussein|husain|ali|hamzah?)',
  ].join('|')),
  arabic([
    'حجة الوداع|خطبة (?:حجة )?الوداع|انشقاق القمر|شق ?القمر|غار (?:حراء?|ثور)|ليلة الإسراء|الإسراء والمعراج|شب معراج|واقعه معراج|بيعة (?:العقبة|الرضوان|الشجرة)|بيعت (?:عقبه|رضوان)|صلح (?:ال)?حديبية|فتح مكة|عام الحزن|عام الفيل',
    'غزوة (?:بدر|أحد|الخندق|خندق|الأحزاب|خيبر|حنين|تبوك|مؤتة)|(?:جنگ|معركة|موقعة|واقعة|يوم) (?:بدر|أحد|الخندق|خندق|خيبر|حنين|تبوك|الجمل|جمل|صفين|اليرموك|يرموک|القادسية|قادسيه|كربلاء?|الطف|نهروان)|غدير خم|حديث الكساء|(?:ال)?مباهلة|الهجرة (?:النبوية|إلى (?:المدينة|الحبشة))|هجرت (?:به )?(?:مدينه|حبشه)',
  ].join('|')),
].join('|'), 'u');

/** The word that makes a title one of the Prophet without his name, or the name of a painted scene of the first generation; or nothing. For the words of a picture. Pure. */
export function sceneWords(source: string): string | undefined {
  for (const n of [normalise(source, { join: true }), normalise(source)]) {
    const m = UNNAMED.exec(n.text) ?? MESSENGER.exec(n.cased) ?? SCENES.exec(n.text);
    if (m) return m[0].trim();
  }
  return undefined;
}

/** The figurative kinds: a picture of one of these needs a review whatever its title says. */
const KINDS = new RegExp([
  latin([
    '(?<!dome )icons?(?! of modern)|ikons?|ikonalar|ikona|icones?|iconostasis|iconostase|miniatures?|minyatur\\w*|miniatur|frescoe?s?|fresques?|freskler?|fresk\\w*|fresko|murals?|wall ?paintings?|peintures? murales?|duvar resm\\w*|lukisan dinding',
    'mosaics?(?! (?:floor )?(?:with|of) (?:geometric|floral|vegetal|inscri))|mosaiques?|mozaik\\w*|mosaik',
    '(?:devotional|religious|popular|chromolithograph\\w*) (?:prints?|posters?|images?|pictures?)|images? (?:pieuses?|d epinal)|chromolithograph\\w*|wayang|shadow ?puppets?|qahveh ?khaneh|coffee ?house painting|altarpieces?|retable|triptychs?|diptychs?',
  ].join('|')),
  arabic('(?:ال)?أيقون(?:ة|ات)|(?:ال)?منمنم(?:ة|ات)|(?:ال)?فريسك(?:و|ات)|(?:رسم|رسوم|لوحة) جداري(?:ة|ات)?|(?:ال)?جداريات?|(?:ال)?فسيفساء|نگارگری|مینیاتور|تصویر مذہبی|شمائل'),
].join('|'), 'u');
/** The kinds of `schema/kinds.json` that are one of them. */
export const FIGURATIVE_KINDS: ReadonlySet<string> = new Set(['icon', 'miniature', 'fresco', 'wall-painting', 'mosaic', 'devotional-print', 'wayang', 'wayang-figure', 'shadow-puppet']);
/** The word that makes a picture one of the figurative kinds, or nothing. A mosaic of plain patterns says so in its own words. Pure. */
export function figurativeWord(source: string): string | undefined {
  for (const n of [normalise(source, { join: true }), normalise(source)]) {
    const m = KINDS.exec(n.text);
    if (m && !(/^mo[sz]a/.test(m[0]) && /\b(?:geometric|floral|vegetal) (?:pattern |floor |pavement )?mosaics?\b/.test(n.text))) return m[0].trim();
  }
  return undefined;
}

const HOLY_NAME = `(?:(?:the |al |hz\\.? |hazrat |hazreti |hazrati |nabi |nebi |prophet |sayyidina |sidna |saint |st\\.? |imam |our |lady |blessed |holy |virgin |le |la |sainte )*(?:${ALL.latin}|lot|lut|${HOUSEHOLD.latin}|prophet|nabi|companions?|apostles?|nativity|annunciation|transfiguration|resurrection|ascension|virgin|virgin mary|christ|theotokos|dormition|holy family)(?: (?:and|et|ve|dan) (?:${ALL.latin}|${HOUSEHOLD.latin}))?)(?! (?:ibn|bin|bint|b\\.) )`;
export const BUILDING = 'mosques?|shrines?|mausoleum|tombs?|church(?:es)?|cathedral|basilica|chapel|monastery|convent|madrasah?|school|maqam|makam|masjid|mosquee|eglise|mausolee|tombeau|couvent|ecole|camii?|turbe(?:si)?|kilise(?:si)?|gereja|minaret|dome|citadel|gate';
const BUILDING_ARABIC = 'مسجد|جامع|مقام|ضريح|قبر|كنيسة|دير|مزار|مدرسة|قبة';
/** A building that bears a holy name shows nobody: "Mosque of Ali", "Nabi Yunus Mosque", "Church of the Nativity". Only the name goes; every other word is read. */
const NAMED_BUILDING = new RegExp([
  latin(`(?:${BUILDING}) (?:(?:of|dedicated to|named after|de|du|d|des) )?${HOLY_NAME}`), latin(`${HOLY_NAME}(?: ?s)? (?:${BUILDING})`),
  arabic(`(?:${BUILDING_ARABIC}) (?:(?:ال)?نبي |سيدنا |السيدة |الإمام |حضرت )*(?:${ALL.arab}|${HOUSEHOLD.arab}|العذراء|المهد|البشارة)`),
].join('|'), 'gu');
const BEFORE_CHRIST = /(?<!\p{L})(?:before|after|avant|apres) (?:jesus )?christ(?!\p{L})/gu;

/** What may stand between a scholar and his subject, and nothing else: "author of a life of the Prophet". */
const SMALL = '(?:a|an|the|his|her|on|about|of|in|short|long|new|first|early|famous|popular|de|du|des|la|le|les|une?|d|sur) ';
const LINK = `(?:${SMALL})*`;
const TEXT = '(?:life|lives|biograph(?:y|ies|ie|ies)|vie|sira|sirah|seerah|sayings?|traditions?|hadiths?|history|histories|histoire|stories|story|tales?|poems?|poetry|books?|works?|treatises?|commentar(?:y|ies)|genealog(?:y|ies))';
const MORE = `(?:(?:${TEXT}|medicine|miracles|virtues|names|campaigns|birth|death|night journey|wives|family|companions?|household|descendants) |${SMALL})*`;
const HIM = '(?:prophets?|prophete|muhamm[ae]d|moham+[ae]d|messenger of (?:god|allah)|companions? of (?:the )?(?:prophet|muhamm[ae]d)|jesus|christ|companions|apostles?|sahaba|nabi|rasulullah)(?: muhamm[ae]d)?(?: ?s (?:life|sayings|biography|traditions|medicine|companions|wives|family))?';
/**
 * The grammar around the word: who writes on the Prophet is no prophet, and who bears his name or serves in his mosque is none either. Only the
 * words of these short lists may stand between, so "author of letters, companion of the Prophet" and "historian and Companion" are still
 * read. "Writer of the Prophet", "poet of the Prophet" and "student of the Prophet" are Companions: they are not here.
 */
const NOT_HIMSELF = new RegExp([
  latin(`(?:author|writer|compiler|collector|editor|translator|auteur|traducteur)s? (?:of|de|du|d|dune?) ${LINK}${TEXT} ${MORE}${HIM}`),
  latin(`(?:scholar|historian|biographer|commentator|specialist|historien|biographe|specialiste)s? (?:of|on|in|de|du|d|sur) ${MORE}${HIM}`),
  latin(`commentar(?:y|ies) on ${MORE}${HIM}`), latin(`(?:named|called) (?:after|for) (?:the )?(?:${HIM}|${ALL.latin}|${HOUSEHOLD.latin})`),
  latin(`(?:mosque|shrine|tomb|mausoleum|school) of (?:the )?${HIM}`), latin('prophet ?s (?:mosque|shrine|tomb)'),
  latin('(?:penulis|penyusun) (?:(?:buku|kitab|riwayat|sejarah|kisah|tentang|biografi|sirah) )+(?:nabi|rasulullah|para nabi)(?: muhammad)?'),
  arabic('(?:مؤلف|شارح|جامع) (?:(?:كتاب|كتب|في|عن|سيرة|السيرة|قصص|أحاديث|حديث|مدائح) )+(?:النبوية|النبي|الرسول|الأنبياء)(?: محمد)?'),
].join('|'), 'gu');

/** What kind of text it is: the name of a person, a text about a person, or a text about a picture. */
export type Reading = 'name' | 'text' | 'picture';
/**
 * What the record says besides the words. `later`: its years are after 800, so a name or a nisba of the first generations is another person's.
 * `office`: it also names the office of a ruler or an office of modern times, so that a prophet's name ("Suleiman") is his own name.
 * `building`: the picture is no icon, miniature or other figurative kind, so that a building may bear a holy name.
 */
export type Known = { later?: boolean; office?: boolean; building?: boolean };

/** Offices of rulers and of modern times. With years after 800 they make "Suleiman, Ottoman sultan" the name of a sultan. */
export const OFFICE = /(?<!\p{L})(?:sultan|padishah|shah|emir|amir|king|queen|khan|khedive|bey|beylerbey|pasha|vizier|vezir|governor|viceroy|emperor|caliph|prince|princess|regent|dey|sharif of mecca|ruler|minister|prime minister|president|ambassador|general|admiral|officer|mayor|politician|deputy|journalist|architect|engineer|photographer|film director|footballer|professor|lawyer|physician|bishop|pope|roi|padisah|sadrazam|raja|menteri|presiden|سلطان|ملك|أمير|وزير|رئيس|خديوي|باشا|والي|شاه)(?!\p{L})/iu;

const blank = (n: Normal, re: RegExp): Normal => {
  let { text, cased } = n;
  for (const m of n.text.matchAll(re)) {
    const gap = '\u0001'.repeat(m[0].length);
    text = text.slice(0, m.index) + gap + text.slice(m.index + gap.length);
    cased = cased.slice(0, m.index) + gap + cased.slice(m.index + gap.length);
  }
  return { ...n, text, cased };
};

/** True when a name of `normalise(text, { join: true })` at [from, to) is whole, and not a part of a longer name. For names of the list in the words of a picture. */
export function standsAlone(text: string): (from: number, to: number) => boolean {
  const { cased } = normalise(text, { join: true });
  return (from, to) => {
    if (/\p{Script=Arabic}/u.test(cased.slice(from, to))) return !/^ (?:بن|ابن|بنت|ال\p{L}+ي)(?!\p{L})/u.test(cased.slice(to));
    // An article in front of a name belongs to it.
    const start = /(?:^| )(?:al|el|Al|El) $/.exec(cased.slice(0, from));
    return alone(cased, start ? start.index + (start[0].startsWith(' ') ? 1 : 0) : from, to);
  };
}

/** The words of a picture without the buildings that bear a holy name. */
export function withoutBuildings(text: string): string {
  return blank(blank(normalise(text, { join: true }), BEFORE_CHRIST), NAMED_BUILDING).cased;
}

/**
 * The names of the house of the Rasulids of Yemen, whose forefather bore the given name Rasul, and of its first two sultans, the only ones who are written with him.
 * A closed list of whole names and no pattern: "ابن رسول" with any other word is a member of the household of the Prophet, and a longer text is read by a person.
 */
const RASULIDS: ReadonlySet<string> = new Set([
  'بنو رسول', 'بني رسول',
  ...['', 'المنصور ', 'الملك المنصور '].flatMap((title) => ['', 'نور الدين '].map((by) => `${title}${by}عمر بن علي بن رسول`)),
  ...['', 'المظفر ', 'الملك المظفر '].flatMap((title) => ['', 'شمس الدين '].map((by) => `${title}${by}يوسف بن عمر بن علي بن رسول`)),
].map(fold));

/**
 * The first words of a text that say "a prophet, a Companion or the household", or nothing.
 *
 * The names of the prophets are among the commonest given names there are, so a name alone is read by what the text is:
 * - `name`, the name of a person: when it is the whole name ("Yusuf", "Isa ibn Maryam"), not when it is a part ("Yusuf Agha");
 * - `text`, a line about a person: when the name stands by itself ("a son of Jacob"), or with a title of honour;
 * - `picture`, the words of a picture: always. Muhammad alone, and the names of the household, are read as in `text`: every
 *   second name has them. The types of picture (`TYPES`) count here only.
 */
export function holyWords(text: string, reading: Reading, known: Known = {}): string | undefined {
  // Whom this museum may show is taken out first (tools/safety/figures.ts); in the wide rule nothing is.
  const source = withoutOpened(text);
  return wordsLeft(source, reading, known);
}
function wordsLeft(source: string, reading: Reading, known: Known): string | undefined {
  const king = Boolean(known.later && known.office);
  // Both readings of an apostrophe: "Shu'ayb" is one word, "l'épouse" is two.
  for (const whole of [normalise(source, { join: true }), normalise(source)]) {
    let n = blank(whole, BEFORE_CHRIST);
    // The name of the forefather is taken out, and the rest is read like every other text.
    if (RASULIDS.has(whole.text.trim())) n = blank(n, /رسول$/g);
    if (reading === 'text') n = blank(n, NOT_HIMSELF);
    if (reading === 'picture' && known.building) n = blank(n, NAMED_BUILDING);
    const text = n.text.trim();
    const m = WORDING.exec(n.text) ?? COMPANION.exec(n.cased) ?? HONOURED.exec(n.text) ?? (reading === 'picture' ? TYPES.exec(n.text) ?? UNNAMED.exec(n.text) ?? MESSENGER.exec(n.cased) ?? SCENES.exec(n.text) : null);
    if (m) return m[0].trim();
    if (!king && (WHOLE.test(text) || WHOLE_ARABIC.test(text))) return text;
    if (!known.later && (WHOLE_HOUSEHOLD.test(text) || WHOLE_HOUSEHOLD_ARABIC.test(text))) return text;
    if (reading === 'name') continue;
    if (!known.later) for (const f of n.text.matchAll(EARLY)) {
      const [before, after] = [n.text.slice(0, f.index), n.text.slice(f.index + f[0].length)];
      if (/^patriar/.test(f[0]) && (CHURCH_BEFORE.test(before) || CHURCH_AFTER.test(after) || /^ \p{Lu}/u.test(n.cased.slice(f.index + f[0].length)))) continue;
      if (reading === 'text' || alone(n.cased, f.index, f.index + f[0].length)) return f[0].trim();
    }
    const found = [...[...n.text.matchAll(NAME)], ...[...n.cased.matchAll(NAME_CASED)]];
    if (!king) for (const f of found) {
      const common = MUHAMMAD.test(f[0]);
      if ((reading === 'picture' && !common) || alone(n.cased, f.index, f.index + f[0].length)) return f[0];
    }
    if (reading === 'picture') {
      for (const f of n.text.matchAll(NAME_HOUSEHOLD)) if (alone(n.cased, f.index, f.index + f[0].length)) return f[0];
      for (const f of n.text.matchAll(NAME_ARABIC)) if (!MUHAMMAD_ARABIC.test(f[0])) return f[0];
      const pair = HOUSEHOLD_PAIR.exec(n.text) ?? HOUSEHOLD_SCENE.exec(n.text);
      if (pair) return pair[0].trim();
    }
  }
  return undefined;
}
