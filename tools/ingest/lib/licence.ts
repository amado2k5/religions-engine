// Reads what a holder says about the rights in a work, and maps it to a licence class of schema/licences.json.
//
// The order is the rule. First everything that restricts: no commercial use, no changes, all rights reserved, in copyright,
// fair use, "unknown", "may be", and every form of "not public domain". One such word wins over any open word beside it. Only a
// statement without one is read for an open licence. A statement that nobody can read is `unknown`, never an open class.
// Statements in English and in French are read, the rights statements of rightsstatements.org and of Europeana, and the
// addresses of the licences.
//
// Between open licences the rule is the same: the stricter one wins, and what nobody can sort is `unknown`. A line that names CC BY-SA, or that
// says "share alike" in any words, is never read as CC0, as CC BY or as the ODbL. The version is the one that stands beside the name of the licence.
import { closes } from './statement.ts';

export type Licence = { cls: string; version?: string; copy: boolean };

/** The classes whose pictures and texts a tool may copy. The check `schema` holds schema/licences.json to the same list. */
export const COPY: ReadonlySet<string> = new Set(['pd', 'cc0', 'cc-by', 'cc-by-sa', 'ogl', 'us-gov', 'official', 'law-text', 'open-attribution']);
/** The licences of data alone: the data may be taken into the records under its own terms, a picture or a text may not. */
export const DATA_ONLY: ReadonlySet<string> = new Set(['odbl']);

/** The classes that nobody copies, by the reason. */
const CLOSED = ['no-known-restrictions', 'read-only', 'link-only', 'nc', 'unknown', 'withdrawn'];
/** A harvest list may give the class itself in the place of a statement. */
const IDS: ReadonlySet<string> = new Set([...COPY, ...DATA_ONLY, ...CLOSED]);

/** One form for every spelling: small letters without accents; hyphens, underscores, slashes and apostrophes are spaces. */
const plain = (raw: string): string => {
  // What follows the address of a licence ("?ref=chooser") says nothing of the rights.
  let s = raw.replace(/(https?:\/\/[^\s?#]*)[?#]\S*/g, '$1');
  try { s = decodeURIComponent(s); } catch { /* a percent sign that is no code */ }
  return s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\s_/\\|+'"’‘`“”«»\p{Pd}]+/gu, ' ').trim();
};

/** "Not in copyright" says that a work is free, with the words of the opposite in it. */
const FREE_OF_COPYRIGHT = /\b(?:(?:not|no longer) (?:in|under|protected by|subject to) copyright|not copyrighted|out of copyright|copyright (?:has |is )?expired|n est plus (?:protegee?|sous droits?)(?: par le droit d auteur)?)\b/g;

const NON_COMMERCIAL = /\bby ?nc|\bnc(?: ?(?:nd|sa))?(?=\b|\d)|\bnon ?commercial|\bno[nt]? (?:for )?commercial|\bpas d utilisations? commerciales?|\b(?:utilisation|usage|fins?|reutilisation)s? (?:non|a but non) (?:commercial|lucrati)|\bnon lucrati|\b(?:personal|private|educational|research|study|editorial|scholarly) (?:use|purposes?|study)\b|\busage (?:prive|personnel|pedagogique|scolaire|editorial)\b|\bnoc nc\b/;
const NO_DERIVATIVES = /\bnd(?=\b|\d)|\bno ?deriv|\bsans deriv|\bpas (?:d oeuvres? derivees?|de modifications?|de travaux derives)|\bno (?:changes|modifications?|adaptations?)\b/;
const NO_KNOWN = /\bno known (?:copyright|rights?|restrictions?|legal)(?: restrictions?)?|\bno copyright restrictions?|\b(?:unaware|not aware) of any (?:copyright|rights?|restrictions?)|\bno restrictions?\b|\baucune? (?:restriction|droits?|protection)[a-z ]{0,30}\bconnue?s?\b|\bpas de (?:restriction|droit)s?[a-z ]{0,30}\bconnue?s?\b|\baucune restriction\b|\bvocab nkc\b|flickr\.com commons usage/;
const UNKNOWN = /\bunknown|\bundetermined|\bnot (?:yet )?(?:been )?(?:evaluated|determined|established|verified|checked|known|clear)\b|\bunclear|\buncertain|\bunsure|\binconnue?s?\b|\bindeterminee?s?\b|\bincertaine?s?\b|\bnon (?:evalue|determine|verifie|renseigne|precise)|\ba verifier\b|\bvocab (?:und|cne)\b|\?/;
const NOT_FREE = /\bnot (?:\w+ ){0,3}?public domain|\b(?:no longer|never|isn t) (?:\w+ ){0,3}?public domain|\bnon public domain|\b(?:pas|n est plus|non) (?:\w+ ){0,3}?domaine public|\bpublic domain (?:status )?(?:not|no)\b/;
const MAY_BE = /\b(?:may|might|could) (?:not )?(?:still )?be\b|\bpossibly|\bprobably|\bperhaps|\bpresumed|\bpeut ?etre|\bpourrai(?:t|ent) etre|\bprobablement|\bsans doute|\bpresumee?\b/;
const RESERVED = /\ball rights reserved|(?<!\bsome )\brights? reserved|(?<!\bcertains )\bdroits? (?:d auteur |de reproduction )?reserves?|\bin copyright|\bunder copyright|\bcopyrighted\b|\bprotected by copyright|\bcopyright (?:protected|restrict)|\bsous (?:copyright|droits?)|\bprotegee?s? par (?:le |un )?(?:droit|copyright)|\bfair (?:use|dealing)|\busage equitable|\butilisation equitable|\bcourte citation|\bpermission|\bautorisation|\bread and cite|\bnever republish|\bterms not (?:checked|stated)|\bvocab (?:inc|noc)\b|\bno copyright (?:united states|contractual|other)|\bother known legal restrictions|\bcontractual restrictions|\brr [fpr]\b|\bno (?:copying|reproduction|reuse)\b|\breproduction interdite/;
/** A work that is free in one country, and whose status elsewhere nobody has checked: read and cite. The museum is read everywhere. */
const IN_ONE_COUNTRY = /public domain in (?!the (?:united states|usa?\b|public domain)|united states|usa?\b|its|their|most|many|all|every)[a-z]|domaine public (?:en|au|aux) (?!raison\b|vertu\b|etats unis\b|titre\b|motif\b|usa\b)[a-z]|public domain (?:in )?(?:the )?(?:united states|usa?) only/;

/** The licences of the class `open-attribution`, by name. Each is at least as free as CC BY: any use, changes too, with credit. */
const OPEN_ATTRIBUTION = /\bunicode license(?: v3| 3)?\b|\bunicode licence\b|\bcopernicus sentinel data\b/;

/** The licences for intergovernmental organisations ("IGO"). Named in full: with the version beside the name, or by the address of the licence. */
const IGO = '(?:igo|inter ?governmental organi[sz]ations?)\\b';
const IGO_FULL = new RegExp(`\\b(?:(?:cc ?)?by|attribution)(?: ?(sa|share ?alike))? ?([34]\\.0) ${IGO}`, 'g');
const IGO_ANY = new RegExp(`\\b(?:(?:cc ?)?by|attribution)(?: ?(sa|share ?alike))?(?: \\d(?:\\.\\d)?)?(?: for)? ?${IGO}`, 'g');

/** True when a statement in its plain form names one of the IGO licences without its version. */
function igoBare(l: string): boolean {
  const kind = (m: RegExpMatchArray): string => (m[1] ? 'by-sa' : 'by');
  const full = [...l.matchAll(IGO_FULL)];
  const named = new Set(full.map(kind));
  return [...l.matchAll(IGO_ANY)].some((m) => !named.has(kind(m))) || (!full.length && /\bigo licen[cs]e/.test(l));
}

/**
 * "CC BY-IGO" without a version names no licence: some bodies of the United Nations use non-commercial ones (the founder's decision of
 * 26 December 2026). Such a statement is `unknown`. A restriction beside it is not looked at here: `normaliseLicence` reads it first.
 */
export const bareIgo = (statement: string): boolean => igoBare(plain(statement));

/** "Official text of a law": the words by which a source says that it holds the law itself, wherever they stand in the statement. */
const LAW_WORDS = 'laws?|constitutions?|decrees?|treat(?:y|ies)|conventions?|statutes?|codes?|acts?|lois?|decrets?|traites?';
const LAW_TEXT = new RegExp(`\\bofficial (?:\\w+ )?texts? of (?:a |an |the )?(?:\\w+ ){0,3}?(?:${LAW_WORDS})\\b|\\btextes? officiels? (?:de |du |d |des )(?:la |une? |l )?(?:\\w+ ){0,3}?(?:${LAW_WORDS})\\b`);
/**
 * The statement is that phrase and nothing else: the language, the law with its number, its state, its subject and its day, the gazette, and the law that leaves it free.
 * "English version of the official text", "by Jane Doe", "with commentary" and "not the official text" are the words of somebody else, or of nobody, and are not copied.
 */
const LAW_TEXT_ALONE = ((): RegExp => {
  const language = '(?:(?:arabic|armenian|chinese|dutch|english|french|german|hebrew|indonesian|italian|kurdish|ottoman|persian|portuguese|russian|spanish|syriac|turkish|urdu) )?';
  const day = '(?:\\d{1,2}(?:st|nd|rd|th|er)? )?(?:(?:january|february|march|april|may|june|july|august|september|october|november|december|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre) )?\\d{1,4}(?:[ .]\\d{1,4}){0,2}';
  const number = '(?:(?:no|nr|number|n°|n)\\.? ?)?\\d[\\d .]*';
  const state = '(?:of|de|du|des|d) (?:the |la |l )?[a-z]+(?: [a-z]+){0,3}';
  const gazette = `(?:the )?(?:official (?:gazette|journal|bulletin)|(?:journal|bulletin) officiel|state gazette)(?: ${state})?(?:,? ${number})?(?:,? (?:of )?${day})?`;
  const free = `(?:excluded|exempt|exempted) (?:from (?:protection|copyright) )?(?:by|under) (?:the )?(?:[a-z]+ ){0,2}law(?: ${number})?(?: ${state})?(?:,? art(?:icle)?\\.? \\d+)?`;
  const law = `(?:\\w+ ){0,3}?(?:${LAW_WORDS})(?: ${number})?(?:,? (?:of )?${day})?(?: ${state})?(?: on [a-z]+(?: [a-z]+){0,5})?(?:,? (?:of )?${day})?`;
  const core = `(?:official ${language}texts? of (?:a |an |the )?|textes? officiels? (?:de |du |d |des )(?:la |une? |l )?)${law}`;
  const made = `(?:(?:the )?official ${language}translation of (?:the )?|(?:la )?traduction officielle (?:de |du |d )(?:la |l )?)`;
  return new RegExp(`^(?:the )?(?:${made})?${core}(?:,? (?:as )?published in ${gazette})?(?: ?\\((?:${gazette}|${number}|${day})\\))?(?:[,;] ${free})?\\.?$`);
})();
/** Words that no such statement has, though a free place of it could hold one: a denial, another version, a person who worked on it. */
const NOT_THE_LAW = /\b(?:not|non|never|nor|pas|unofficial|un official|semi official|versions?|renderings?|renditions?|editions?|edited|editors?|by|par|por|von|oleh|with|avec|mit|con|annot\w*|comment\w*|kommentar\w*|notes?|introduction|preface|summar(?:y|ies)|resumes?|extracts?|excerpts?|abridged|adapt\w*|paraphras\w*|transcri\w*|draft|private|translat\w*|traduc\w*|traduit\w*|tradu\w*|ubersetz\w*|uebersetz\w*|vertal\w*|terjemah\w*|ceviri\w*|cevir\w*|tercume\w*|reword\w*|rewrit\w*|rewrote|rephras\w*|retold|modernis\w*|moderniz\w*|apostles?|gospels?|bible|scriptures?)\b/;
const OFFICIAL_TRANSLATION = /\bofficial (?:\w+ )?translations?\b|\btraductions? officielles?\b/g;

/** CC BY-SA by its name, in short, in full, or by its address. A comma may stand inside the name. */
const BY_SA = String.raw`\bcc ?by[ ,]*sa(?![a-z])|\blicen[cs]es by sa\b|\b(?:attribution|paternite)[ ,]*(?:share ?alike|partage (?:dans les memes conditions|a l identique))`;
const BY = String.raw`\bcc ?by\b|\blicen[cs]es by\b|\bcreative commons (?:attribution|paternite)\b|\b(?:attribution|paternite)(?= \d)`;
const ODBL = /\bodbl\b|open database licen[cs]e|opendatacommons\.org licenses odbl/;
const CC0 = /\bcc ?0\b|creative commons zero|public domain dedication|publicdomain zero/;
const OGL = /\bogl\b|open government licen[cs]e|open parliament licen[cs]e/;
/** The version of a Creative Commons licence, right after its name; only words that belong to the name may stand between. "Version 2.0 of the data" is none. */
const VERSION = /(?:[ (]*\b(?:licen[cs]e|public|international|unported|generic)\b)*(?:,?[ (]*\b(?:version|ver|v)\b[.:]?)?[ (]*(?:v\.? ?)?(1\.0|2\.[015]|3\.0|4\.0)(?!\d|\.\d| of\b)/y;
/** "Share alike" in other words than the name of CC BY-SA, and the licences that ask for the same. */
const SHARE_ALIKE = new RegExp([
  String.raw`share\P{L}{0,8}a?\P{L}{0,3}like|\balike\b|\bcc ?sa\b|\bby\b(?: [1-4]\.\d)?[^\p{L}\d]{0,4}(?:(?:and|or|und|et|y|e) )?sa(?!\p{L})|\bcopyleft|\bgfdl\b|\bgnu\b|\b[al]?gpl\b`,
  String.raw`\b(?:same|identical) (?:licen[cs]e|terms|conditions)|memes conditions|a l identique|partage ?identique|gleichen? (?:bedingungen|lizenz)|gleicher lizenz|gelijk ?delen|dela ?lika|samme vilk|misma licencia`,
  String.raw`(?:compartir|compartilha|partilha) ?igual|stesso modo|ayn[iı] ?lisans|benzer ?paylas|berbagi ?serupa|тех же условиях|tych samych warunkach|بالمثل|یکسان|يكسان|یکساں|همسان|همانند|مشابه|الائیک`,
].join('|'), 'u');
/** The ODbL asks to share alike itself. Those words are its own when they stand alone between two signs, or right after its name. */
const ODBL_OWN = /(^|[;,(.])[ ]?(?:odbl )?(?:attribution(?: and|,)? )?share ?alike(?= ?(?:$|[;,).:]))/g;
/** Commercial use is named. It is open only where the line allows it in clear words. */
const COMMERCIAL = /\bcommercial(?:e?s?|ly|ement)?\b|kommerziell|gewerblich|komersial|\bticari\b|\bcomercial|تجاري|коммерч|\bnon ?profit|\bnot for profit|\b(?:no|not for) (?:re)?s(?:ale|elling)\b/;
const COMMERCIAL_ALLOWED = /\b(?:also|even|including|both)(?: for)? commercial\b|\bcommercial (?:use|reuse)(?: is)?(?: also)? (?:allowed|permitted)\b|\bkommerzielle (?:nutzung|verwendung) (?:ist )?(?:gestattet|erlaubt)\b/;
const LIMITS = /\b(?:not|no|non|without|except|excluding|excluded|unless|only|requires?|required|prohibit\w*|forbid\w*|restrict\w*)\b/;

/** The versions that stand beside the names of one licence. Two different ones are no answer, and then there is none. */
function versionBeside(l: string, name: string): string | undefined {
  const found = new Set<string>();
  for (const m of l.matchAll(new RegExp(name, 'g'))) {
    VERSION.lastIndex = m.index + m[0].length;
    const v = VERSION.exec(l)?.[1];
    if (v) found.add(v);
  }
  return found.size === 1 ? [...found][0] : undefined;
}

/** True when a statement asks to share alike under Creative Commons, by the name of CC BY-SA or in other words. The ODbL's own words do not count. */
export function asksShareAlike(statement: string): boolean {
  const l = plain(statement);
  return new RegExp(BY_SA).test(l) || SHARE_ALIKE.test(ODBL.test(l) ? l.replace(ODBL_OWN, '$1') : l);
}

/** What a statement says of the rights, as a class. */
export function normaliseLicence(raw: string | undefined | null): Licence {
  const l = plain(raw ?? '');
  const done = (cls: string, version?: string): Licence => ({ cls, ...(version ? { version } : {}), copy: COPY.has(cls) });
  if (!l) return done('unknown');
  const id = (raw ?? '').trim();
  if (IDS.has(id)) return done(id);

  // 1. What restricts.
  if (NON_COMMERCIAL.test(l) || NO_DERIVATIVES.test(l)) return done('nc');
  const rest = l.replace(FREE_OF_COPYRIGHT, ' pd-free ');
  const noKnown = NO_KNOWN.test(l);
  if (RESERVED.test(noKnown ? rest.replace(NO_KNOWN, ' ') : rest)) return done('read-only');
  if (NOT_FREE.test(l)) return done('read-only');
  if (/\blink only/.test(l)) return done('link-only');
  if (IN_ONE_COUNTRY.test(l)) return done('read-only');
  if (UNKNOWN.test(l) || MAY_BE.test(l)) return done('unknown');
  if (noKnown) return done('no-known-restrictions');

  if (closes(rest)) return done(COMMERCIAL.test(l) ? 'nc' : 'read-only');
  if (COMMERCIAL.test(l) && (!COMMERCIAL_ALLOWED.test(l) || LIMITS.test(l))) return done('nc');

  // 2. What is open. Of two open licences the stricter one is the answer; two that do not fit together are none.
  if (igoBare(l)) return done('unknown');
  const others = l.replace(new RegExp(BY_SA, 'g'), ' # ');
  const [odbl, ogl, by] = [ODBL.test(l), OGL.test(l), new RegExp(BY).test(others)];
  if (others !== l) return odbl || ogl ? done('unknown') : done('cc-by-sa', versionBeside(l, BY_SA));
  if (asksShareAlike(raw!)) return done('unknown');
  if ([odbl, ogl, by].filter(Boolean).length > 1) return done('unknown');
  if (odbl) return done('odbl', '1.0');
  if (by) return done('cc-by', versionBeside(l, BY));
  if (ogl) return done('ogl', /(?<![\d.])([1-4]\.\d)(?!\d|\.\d)/.exec(l)?.[1]);
  // "CC0 for the data, BY 4.0 for the texts": the short form counts against CC0.
  if (CC0.test(l)) return /\bby [1-4]\.\d/.test(l) ? done('unknown') : done('cc0', '1.0');
  // The text of a law as a state published it, and nothing beside it. A translation of it is a work of whoever made it, unless the state made that too.
  if (LAW_TEXT.test(l)) {
    const more = l.replace(OFFICIAL_TRANSLATION, ' ');
    if (/\btranslat|\btraduct|\btraduit|\bterjemah|\bceviri/.test(more)) return done('read-only');
    return done(LAW_TEXT_ALONE.test(l) && !NOT_THE_LAW.test(more.replace(/\b((?:excluded|exempt(?:ed)?) (?:from \w+ )?)by /g, '$1')) ? 'law-text' : 'unknown');
  }
  if (/official document|excluded (?:from protection )?by (?:the )?[a-z ]{0,30}law|treaty text/.test(l)) return done('official');
  if (OPEN_ATTRIBUTION.test(l)) return done('open-attribution');
  if (/public domain|publicdomain mark|domaine public|^pd(?=$|[,.;:]| \()|\bpdm\b|pd-free|\bgov work\b|\b(?:united states|us|federal) government work\b|^government work\b|\bpd (?:old|us|usgov|art|mark|self|author|user|ineligible|textlogo|shape|expired)\b/.test(rest)) return done('pd');
  return done('unknown');
}

/** True when the holder's own words ask for more than the licence under which a file would be copied: credit, share-alike, or another version. A person looks at such a file. */
export function asksMore(of: Licence, holder: string): boolean {
  const said = normaliseLicence(holder);
  if (asksShareAlike(holder) && of.cls !== 'cc-by-sa') return true;
  if (said.cls === 'cc-by' && of.cls !== 'cc-by' && of.cls !== 'cc-by-sa') return true;
  return said.cls === of.cls && Boolean(said.version && of.version && said.version !== of.version);
}

/** The numbers of all versions that a statement names: "CC BY-SA 4.0,3.0,2.5". */
const versionsOf = (s: string): string[] => plain(s).match(/(?<![\d.])[1-4]\.\d(?!\d|\.\d)/g) ?? [];

type Stated = { id: string; lic?: string; facts?: { k: string; v: string | number }[]; x?: Record<string, unknown> };
/** The facts and the extra fields that hold what a holder or a licence says ("licence", "licence_url", "rights statement", "terms"). */
const STATES = /^(?:licen[cs]e|rights?|terms|copyright)(?:[ _-](?:url|statement|address|note|holder s statement|terms|name|short name))?$/i;

/** Every statement on the rights that a record keeps, with the name of the field. */
export function statementsOf(rec: Stated): { field: string; text: string }[] {
  const out: { field: string; text: string }[] = [];
  for (const f of rec.facts ?? []) if (STATES.test(f.k)) out.push({ field: `the fact "${f.k}"`, text: String(f.v) });
  for (const [k, v] of Object.entries(rec.x ?? {})) if (STATES.test(k)) for (const t of [v].flat()) if (typeof t === 'string' && t.trim()) out.push({ field: `x.${k}`, text: t });
  // The basis of the class of a book or a document, after the name of the harvest that gave it.
  if (typeof rec.x?.basis === 'string' && /^(?:harvest|rights statement|Project Gutenberg|no licence statement)/.test(rec.x.basis)) out.push({ field: 'x.basis', text: rec.x.basis.replace(/^harvest[^:]*: /, '') });
  return out;
}

/** Classes that say the same thing of a work in two ways: a work of the United States Government is in the public domain, and the text of a law is an official document. */
const SAME: Record<string, string> = { 'us-gov': 'pd', 'law-text': 'official' };
const group = (cls: string): string => (COPY.has(cls) || DATA_ONLY.has(cls) ? SAME[cls] ?? cls : 'closed');

/**
 * Where the statements that a record keeps and its licence class disagree. Two classes that are not copied say the same here:
 * they differ in the reason only. A class that the provider withdrew keeps the old statement. Pure.
 */
export function licenceDisagreements(rec: Stated): string[] {
  if (rec.lic === undefined || rec.lic === 'withdrawn') return [];
  const out: string[] = [];
  const read = statementsOf(rec).map((s) => ({ ...s, ...normaliseLicence(s.text) }));
  for (const s of read) {
    if (group(s.cls) !== group(rec.lic)) out.push(`${rec.id}: the licence class is "${rec.lic}", and ${s.field} says "${s.text.slice(0, 120)}", which reads as "${s.cls}"`);
  }
  // Each version of a Creative Commons licence is a text of its own, so the statements must name the same one.
  const versioned = read.filter((s) => /^cc-by/.test(s.cls) && versionsOf(s.text).length);
  for (const s of versioned.slice(1)) {
    const first = versioned[0]!;
    if (!versionsOf(s.text).some((v) => versionsOf(first.text).includes(v))) out.push(`${rec.id}: ${first.field} says "${first.text.slice(0, 120)}" and ${s.field} says "${s.text.slice(0, 120)}": two versions of the licence`);
  }
  return out;
}

/** What a museum may write in its own schema/licences.json, and what it wrote besides. Pure. */
export function ownLicenceFaults(base: { classes?: Record<string, unknown> }, own: { classes?: Record<string, Record<string, unknown>> }): string[] {
  const out: string[] = [];
  for (const k of Object.keys(own)) if (k !== 'classes' && k !== 'about') out.push(`"${k}" is no part of the file; it holds "classes" only`);
  for (const [id, cls] of Object.entries(own.classes ?? {})) {
    if (!cls || typeof cls !== 'object') { out.push(`the class "${id}" is no object`); continue; }
    if (base.classes && Object.hasOwn(base.classes, id)) {
      const allowed = id === 'official' ? ['law', 'law_source'] : [];
      for (const k of Object.keys(cls)) if (!allowed.includes(k)) out.push(`the class "${id}" is the engine's; a museum adds only the law of the class "official" (law, law_source), and not "${k}"`);
    } else {
      if (cls.copy !== false) out.push(`the class "${id}" is the museum's own and must say "copy": false; only a class of the engine is copied`);
      if (cls.data !== undefined) out.push(`the class "${id}" is the museum's own; only a class of the engine is taken as data`);
    }
  }
  return out;
}
