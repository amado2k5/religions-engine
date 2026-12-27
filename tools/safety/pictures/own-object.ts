// The one exemption from the wait of a photograph of 1900 or later (point 3 of rule.ts): a holder's picture of its own object. The holder says in its own
// words what the object is, and only a word of a closed list opens the exemption. A word that is missing here costs a look; it never opens a picture.
//
// An object has the exemption when ALL of this holds:
//   1. its medium or its classification has a word of `MATERIALS`: what a pot, a coin, a carpet or a sword is made of, or such a thing itself. Silver,
//      platinum and glass are of a photograph as often as of a vessel (`TWOFOLD`): they count only where the kind, the classification or the object name says
//      which thing it is (`THINGS`), and from 1840 on they end the exemption where nothing says it: a daguerreotype is of silver and copper;
//   2. no word for a photograph (`PHOTOGRAPHIC_WORDS`) stands in its medium, classification, object name, technique, label, other names or description, nor
//      in the title of the picture, and its kind is no kind of a photograph;
//   3. unless it is dated before 1840: no word for paper, a print, a book or a newspaper (`PAPER`) stands in those facts, its kind is none of `PAPER_KINDS`,
//      and it is no part of an album.
// An object whose latest year is before 1840 is older than photography, so no photograph is the original of it: there a word of `PAPER` opens the
// exemption as a material does. A drawing of 1650 on paper needs no look. "Unknown" and an empty fact open it at no date.
//
// The languages are those of the holders of contracts/objects.md, English, Dutch and German, with French. Texts are compared in the normal form of
// tools/safety/normalise.ts. Pure functions.
import type { Rec } from '../../ingest/lib/types.ts';
import { normalise } from '../normalise.ts';

type Thing = Pick<Rec, 'id'> & Partial<Pick<Rec, 'kind' | 'label' | 'names' | 'desc' | 'facts' | 'rel' | 'start' | 'end'>>;

/**
 * The importer of the holders' objects (tools/ingest/objects.ts, contracts/objects.md): it opens one gate for each holder, so `prov.by` is
 * `ingest/objects-<source>`, and no other step writes a name of this form.
 */
export const OBJECTS_IMPORTER = /^ingest\/objects-[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Photography was made public in 1839: from this year on a thing may be a photograph. */
export const FIRST_PHOTOGRAPHS = 1840;
/**
 * The kinds of an object that are photographs themselves: a holder's picture of such an object shows what the photograph shows. schema/kinds.json has
 * `photograph` and `postcard` for the class `object`; `negative`, `slide`, `film` and `album` stand here for the day a museum's own schema/kinds.json adds them.
 */
export const PHOTOGRAPHIC_OBJECT_KINDS: readonly string[] = ['photograph', 'postcard', 'negative', 'slide', 'film', 'album'];
/** The kinds that hold or are printed pictures: from 1840 on, one of them may be or bear a photograph, whatever it is made of. */
export const PAPER_KINDS: readonly string[] = ['poster', 'book', 'print', 'document', 'banknote', 'stamp', 'newspaper', 'periodical', 'magazine', 'map', 'scrapbook', 'plate'];
/** The facts by which a holder says what an object is (contracts/objects.md, section 3). */
const SAYS_WHAT = /^(?:medium|classification)$/i;
/** The facts that may say that it is a photograph. */
const SAYS_MORE = /^(?:medium|classification|object name|technique|type)$/i;

const whole = (list: string) => `(?<![\\p{L}\\p{N}])(?:${list})(?![\\p{L}\\p{N}])`;
/**
 * The words by which a holder calls an object a photograph, a negative, a print from a negative, a postcard, a film, a tintype, a cabinet card, an album,
 * a print of a computer or a page of a magazine. The kind of an object does not say it: `objectKind()` reads the title first, and "Portrait of a man" of the
 * class "Photographs" is a `painting`. Dutch and German write such words together ("glasnegatief"), so a long word counts inside another one too.
 */
export const PHOTOGRAPHIC_WORDS = new RegExp([
  'photo|fotogra|negati[ve]|album|daguerr?eotyp|ambrotyp|tintyp|ferrotyp|calotyp|kalotyp|talbotyp|cyanotyp|platinotyp|collotyp|autochrom|woodburytyp|heliogra|stereogra|stereoscop|stereo ?(?:view|kaart|kart|card|foto)|salzpapier|zoutpapier|lichtdruck|lichtdruk|heliotyp',
  'post ?card|postkart|ansichts?kart|ansichts? ?kaart|briefkaart|cartes? postales?|cabinet ?(?:cards?|kaart|photo)|kabinett?(?:kart|foto|kaart)|cartes? (?:de visite|cabinet)|visitkart|visitekaart|lobby card',
  '(?<![\\p{L}])(?:silver|platinum|palladium|salt|salted paper|carbon|chromogenic|contact|pigment|c|dye transfer|bromide|collodion|van dyke|color|colour) prints?(?![\\p{L}])|[\\p{L}]*abzuge?(?![\\p{L}])',
  '(?:zilver|silber|platina?|zout|salz|kool|kohle|pigment|brom[\\p{L}]*) ?dru[ck]k?(?![\\p{L}])',
  'gelatin|collodi[ou]|kollodi|albumin|tirages? (?:argentiques?|d epoque|moderne)|epreuves? (?:argentiques?|albuminees?|sur papier (?:albumine|sale))|plaques? (?:de|sur) verre|halftone|half tone|snapshot|contactafdruk|kleinbild',
  '(?<![\\p{L}])(?:[\\p{L}]*fotos?|dias?|diaposit\\p{L}*|(?:lantern ?)?slides?|[\\p{L}]*transparenc(?:y|ies)|[\\p{L}]*films?|filmstre?i[fp]\\p{L}*|filmstill\\p{L}*|motion pictures?|pellicules?|cliches?)(?![\\p{L}])',
  // The words of the last review.
  'polaroid|kodachrom|ektachrom|kodak|aristotyp|opalotyp|rotogravur|fotoğraf|lichtbild|radiogra|rontgen|microfilm|microfich|giclee|inkjet|ink jet|laser ?(?:jet|print)|screen ?print|siebdruck|zeefdruk|serigra|offset|rasterdruck|facsimil|faksimil|reproduct|reproduk|printing out paper',
  whole('x ?rays?|xeroxe?s?|photocop\\p{L}*|(?:digital|c type|press|contact|exhibition|vintage|archival|type c) (?:prints?|images?|files?|sheets?)|digital\\p{L}*|videos?|dvds?|[\\p{L}]*aufnahmen?|opnamen?|positive glass|glass (?:positives?|plates?|slides?)|cased images?|glasplaten?|glasplatten?|contactvel\\p{L}*|kontaktbogen'),
  '(?<!\\p{L})(?:ال)?(?:صوره? (?:فوتوغرافيه|شمسيه)|فوتوغرافي\\p{L}*|عكس|عكسها|تصوير فوتوغرافي)(?!\\p{L})',
].join('|'), 'u');

/** Words that a thing which is never a photograph is made of or belongs to. Whole words, with the endings written out. */
const MATERIALS = new RegExp(whole([
  // English.
  'ceramics?|earthenwares?|stonewares?|stonepaste|fritwares?|terracottas?|terra cotta|porcelain|faience|pottery|clay|stucco|plaster|gypsum|stones?|limestone|sandstone|marble|granite|basalt|alabaster|steatite|soapstone|jade|nephrite|jasper|agate|carnelian|chalcedony|turquoise|lapis lazuli|rock crystal|quartz|emeralds?|rub(?:y|ies)|sapphires?|garnets?|coral|amber|pearls?|mother of pearl|shell|tortoiseshell',
  'metal|metalworks?|bronzes?|brass|copper|gold|iron|steel|tin|lead|pewter|zinc|billon|electrum|wood|woodworks?|teak|walnut|ebony|ivory|bone|horn|lacquer|leather|leatherworks?|textiles?|wool|woollen|silk|cotton|linen|flax|velvet|brocade|embroider(?:y|ies)|carpets?|rugs?|tapestr(?:y|ies)|kilims?|costumes?|cloth',
  'coins?|tiles?|bricks?|mosaics?|jewell?ery|jewelry|jewels?|arms|armou?r|weapons?|swords?|daggers?|helmets?|seals?|vessels?|glasswares?|glass vessels?|glass beads?|beads?|furniture|lamps?|sculptures?|basketry|enamels?|inlays?',
  // Dutch.
  'keramiek|aardewerk|steengoed|porselein|faience|klei|stucwerk|gips|steen|natuursteen|kalksteen|zandsteen|marmer|graniet|albast|jade|barnsteen|koraal|parelmoer|metaal|metaalwerk|brons|messing|geelkoper|koper|goud|ijzer|staal|lood|zink|hout|ivoor|been|hoorn|lak|leer|leder|textiel|wol|zijde|katoen|linnen|fluweel|borduurwerk|tapijten?|kleding|munten?|tegels?|bakstenen|baksteen|sieraad|sieraden|juwelen|wapens?|zwaard|dolk|zegels?|zilverwerk|glaswerk|aardewerken|houten|stenen|bronzen|gouden|ijzeren|koperen|meubels?',
  // German.
  'keramik(?:en)?|irdenware|steinzeug|steingut|fayencen?|porzellan|ton|lehm|stuck|gips|steine?|kalkstein|sandstein|marmor|granit|basalt|alabaster|speckstein|bernstein|korallen?|perlmutt|metall|metallarbeit(?:en)?|bronze|messing|kupfer|gold|eisen|stahl|zinn|blei|zink|holz|holzarbeit(?:en)?|elfenbein|knochen|bein|horn|lack|leder|textil(?:ien)?|wolle|seide|baumwolle|leinen|samt|stickerei(?:en)?|teppiche?|munzen?|fliesen?|kacheln?|ziegel|schmuck|waffen?|rustung|siegel|gefa(?:ss|sse|ß|ße)|glasgefa(?:ss|sse)|mobel|silberschmiedearbeit',
  // French.
  'ceramiques?|terre cuite|terre|gres|porcelaine|platre|pierres?|calcaire|marbre|albatre|ambre|corail|nacre|metal|metaux|bronze|laiton|cuivre|or|fer|acier|etain|plomb|bois|ivoire|os|corne|laque|cuir|laine|soie|coton|lin|velours|broderies?|tapis|monnaies?|carreaux|carreau|briques?|bijoux?|armes?|sceaux?|orfevrerie|verrerie|mobilier',
].join('|')), 'u');
const TWOFOLD = new RegExp(whole('silver|sterling silver|platinum|glass|zilver|glas|platina|silber|platin|argent|verre'), 'u');
/** Words and kinds for a thing of silver or of glass that is no photograph. */
const THINGS = new RegExp(whole('bowls?|dish(?:es)?|cups?|beakers?|bottles?|flasks?|jugs?|ewers?|jars?|vases?|goblets?|vessels?|glasswares?|glass vessels?|silverwares?|lamps?|beads?|bracelets?|rings?|necklaces?|earrings?|amulets?|pendants?|jewell?ery|jewelry|coins?|spoons?|box(?:es)?|trays?|candlesticks?|incense burners?|seals?|swords?|daggers?|metalworks?|kommen?|schaal|schalen|bekers?|fles|flessen|kannen?|vazen|vaas|kralen|sieraad|sieraden|munten?|dozen?|zegels?|lepels?|schalen?|schusseln?|becher|flaschen?|krug|kruge|vasen?|gefa(?:ss|sse)|perlen?|schmuck|munzen?|siegel|loffel|dosen?|bols?|coupes?|bouteilles?|aiguieres?|perles?|bijoux?|monnaies?|bagues?'), 'u');
const THING_KINDS: ReadonlySet<string> = new Set(['amulet', 'astrolabe', 'bead', 'box', 'ceramic', 'clothing', 'coin', 'cosmetic-vessel', 'firearm', 'glass', 'jewellery', 'lamp', 'metalwork', 'musical-instrument', 'ornament', 'ritual-object', 'saddle', 'seal', 'tool', 'vessel', 'weapon', 'weight']);

/**
 * Paper, prints, books and newspapers, and metal plates that are made for a photograph (a daguerreotype is a silvered copper plate, a tintype is
 * japanned iron). From 1840 on, and for a thing without a date, they end the exemption.
 */
const PAPER = 'papers?|paper\\p{L}*|parchment|vellum|papyrus|cardboard|card|pasteboard|ink|gouache|watercolou?rs?|manuscripts?|drawings?|calligraph(?:y|ies)|prints?|engravings?|etchings?|lithographs?|chromolithographs?|woodcuts?|wood ?blocks?|linocuts?|gravures?|newspapers?|magazines?|periodicals?|journals?|posters?|scrapbooks?|books?(?! (?:stands?|rests?|bindings?|covers?))|documents?|stamps?|banknotes?|maps?'
  + '|[\\p{L}]*papier\\p{L}*|perkament|karton|inkt|tekening(?:en)?|prent(?:en)?|gravures?|etsen|handschrift(?:en)?|kranten?|krant|tijdschrift(?:en)?|affiches?|boek(?:en)?|plakboek(?:en)?|houtsneden?|[\\p{L}]*drukk?(?:en)?|documenten|postzegels?|bankbiljet(?:ten)?|kaarten'
  + '|pergament|pappe|tinte|tusche|zeichnung(?:en)?|[\\p{L}]*stiche?|radierung(?:en)?|[\\p{L}]*schnitte?|[\\p{L}]*drucke?|handschrift(?:en)?|zeitung(?:en)?|zeitschrift(?:en)?|plakate?|buch|bucher|dokumente?|briefmarken?|banknoten?|karten?'
  + '|parchemin|velin|encre|dessins?|estampes?|manuscrits?|journaux|revues?|livres?|billets?|timbres?';
const PAPER_WORDS = new RegExp(whole(PAPER), 'u');
const PLATES = new RegExp(whole('silvered copper|silver plated copper|copper plates?|metal plates?|japanned (?:iron|metal|tin)|blackened (?:iron|metal)|enamell?ed iron|toned|[\\p{L}]+ toned|versilberte\\p{L}* kupfer\\p{L}*|kupferplatten?|verzilverd koper|koperplaten?|plaque de cuivre\\p{L}*'), 'u');
/** The names of an album, a scrapbook or a printed page in the title of an object. */
const PRINTED_THINGS = new RegExp(whole('scrapbooks?|newspapers?|magazines?|posters?|plakboek(?:en)?|kranten?|krant|affiches?|zeitung(?:en)?|zeitschrift(?:en)?|plakate?|journaux'), 'u');
const ALBUM = /album|scrapbook|plakboek/u;

const plain = (s: unknown): string => normalise(String(s ?? ''), { join: true }).text;
const says = (words: RegExp, texts: readonly unknown[]): boolean => texts.some((t) => words.test(plain(t)));
/** True when the latest year that an object states is before photography. An object without a year is not older. */
export function olderThanPhotography(o: Pick<Thing, 'start' | 'end'>): boolean {
  const y = o.end?.y ?? o.start?.y;
  return y !== undefined && y < FIRST_PHOTOGRAPHS;
}

/** True when an object is a part of an album, or of a part of one, or of a whole that the museum does not hold and so says nothing of. */
function partOfAlbum(o: Thing, get: (id: string) => Thing | undefined): boolean {
  const seen = new Set([o.id]);
  for (const queue = [o]; queue.length;) for (const [edge, to] of queue.shift()!.rel ?? []) {
    if (edge !== 'part_of' || !/^(?:object|work)\//.test(to) || seen.has(to)) continue;
    seen.add(to);
    const of = get(to);
    if (!of || of.kind === 'album' || says(ALBUM, [of.label, ...(of.names ?? []).map((n) => n.t), ...(of.facts ?? []).filter((f) => SAYS_MORE.test(f.k.trim())).map((f) => f.v)])) return true;
    queue.push(of);
  }
  return false;
}

/**
 * True when an object may be a photograph, or may hold one: nobody has said by a word of the closed lists that it is something else. `title` is the title
 * of the picture, `get` finds a record of the museum. The head of this file says when it is false. Pure.
 */
export function mayBeAPhotograph(o: Thing, title?: string, get: (id: string) => Thing | undefined = () => undefined): boolean {
  if (PHOTOGRAPHIC_OBJECT_KINDS.includes(o.kind ?? '')) return true;
  const values = (field: RegExp) => (o.facts ?? []).filter((f) => field.test(f.k.trim())).map((f) => f.v);
  const facts = values(SAYS_MORE);
  const older = olderThanPhotography(o);
  if (says(PHOTOGRAPHIC_WORDS, facts)) return true;
  // The leaf of an old album says "album" in its title, and no photograph is meant.
  const named = [o.label, o.desc, ...(o.names ?? []).map((n) => n.t), title].map((t) => (older ? plain(t).replace(/albums?/gu, ' ') : t));
  if (says(PHOTOGRAPHIC_WORDS, named)) return true;
  if (!older && (PAPER_KINDS.includes(o.kind ?? '') || says(PAPER_WORDS, facts) || says(PLATES, facts) || says(PRINTED_THINGS, [o.label, ...(o.names ?? []).map((n) => n.t)]) || partOfAlbum(o, get))) return true;
  const what = values(SAYS_WHAT);
  const thing = THING_KINDS.has(o.kind ?? '') || says(THINGS, facts);
  // Silver on copper is a daguerreotype, and glass in a case of leather an ambrotype: the other material beside them proves nothing.
  if (says(TWOFOLD, facts) && !thing && !older) return true;
  return !(says(MATERIALS, what) || (older && says(PAPER_WORDS, what)) || (thing && says(TWOFOLD, what)));
}
