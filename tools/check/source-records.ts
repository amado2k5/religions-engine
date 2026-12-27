// What a source record must say, so that a reader can find the source again. Pure. The check `sources` runs it.
import type { Rec } from '../ingest/lib/types.ts';

/**
 * The words that stand in the place of a title, in the languages of the museums. Compared after `bare`: small letters,
 * no accents, no vowel marks, no signs. A title that has one of these words among others ("The Unknown Soldier") is a title.
 */
const PLACEHOLDERS: ReadonlySet<string> = new Set([
  // English
  'untitled', 'no title', 'without title', 'title unknown', 'unknown title', 'unknown', 'unknown source', 'source unknown', 'unnamed', 'no name', 'not known', 'not available', 'not given', 'none', 'null', 'undefined', 'nan', 'n a', 'na', 'tbd', 'tba', 'todo', 'to do', 'title', 'source', 'document', 'test', 'xxx', 'x',
  // French, German, Spanish, Italian, Portuguese, Dutch
  'sans titre', 'titre inconnu', 'inconnu', 'inconnue', 'source inconnue', 'non disponible', 'neant', 's t', 'ohne titel', 'unbekannt', 'titel unbekannt', 'o t', 'sin titulo', 'desconocido', 'desconocida', 'titulo desconocido', 'senza titolo', 'sconosciuto', 'ignoto', 'sem titulo', 'desconhecido', 'zonder titel', 'onbekend',
  // Turkish, Azerbaijani, Indonesian, Malay
  'basliksiz', 'isimsiz', 'adsız', 'adsiz', 'bilinmiyor', 'bilinmeyen', 'bilinmeyen kaynak', 'yok', 'namelum', 'tanpa judul', 'tidak diketahui', 'tidak ada', 'tak diketahui', 'tiada tajuk', 'tidak berjudul',
  // Russian, Ukrainian
  'без названия', 'без заглавия', 'неизвестно', 'неизвестныи', 'нет данных', 'без назви', 'невідомо', 'невидомо',
  // Arabic, Persian, Urdu, Kurdish
  'بدون عنوان', 'بلا عنوان', 'دون عنوان', 'من دون عنوان', 'غير معروف', 'غير معروفة', 'مجهول', 'مجهولة', 'العنوان غير معروف', 'مصدر غير معروف', 'غير معنون', 'غير متوفر', 'غير متاح', 'لا يوجد', 'لا يوجد عنوان', 'عنوان',
  'بی عنوان', 'بي عنوان', 'بدون نام', 'نامعلوم', 'ناشناخته', 'ناشناس', 'نامشخص', 'بلا عنوان', 'بغیر عنوان', 'بغير عنوان', 'بی ناونیشان', 'نەزانراو',
  // Hebrew, Greek
  'ללא כותרת', 'ללא שם', 'לא ידוע', 'χωρις τιτλο', 'ανευ τιτλου', 'αγνωστο', 'αγνωστος',
].map((w) => bare(w)));

function bare(s: string): string {
  return s.normalize('NFKD').replace(/[\p{M}\u0640]/gu, '').toLowerCase().replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** Whether words stand in the place of a title or a name: nothing, signs only, a number only, or a word for "unknown" or "untitled". */
export function isPlaceholder(text: unknown): boolean {
  if (typeof text !== 'string') return true;
  const b = bare(text);
  return !/\p{L}/u.test(b) || PLACEHOLDERS.has(b) || PLACEHOLDERS.has(b.replace(/(?: \p{N}+)+$/u, ''));
}

const isAddress = (u: unknown): boolean => {
  if (typeof u !== 'string') return false;
  try { const { protocol, hostname } = new URL(u); return /^https?:$/.test(protocol) && /[^.]\.[^.]/.test(hostname); } catch { return false; }
};

const AUTHOR = /^(?:authors?|editors?|translators?|compilers?|publisher|issuer|issued by|issuing body|institution)$/i;
const HOLDER = /^(?:holder|held by|library|archive|repository|collection)$/i;
const SHELF = /^(?:shelf[ -]?mark|call number|inventory number|accession number|reference code)$/i;

/** What a source record lacks: a title, and one way to find the source (an address, a holder with a shelf mark, or a full citation). */
export function sourceRecordFaults(rec: Rec): string[] {
  const out: string[] = [];
  if (isPlaceholder(rec.label)) out.push(`${rec.id}: the title "${rec.label ?? ''}" is no title; write the real one, or do not cite the source`);
  for (const n of rec.names ?? []) if (isPlaceholder(n.t)) out.push(`${rec.id}: the title "${n.t}" (${n.lang}) is no title; leave it out`);
  const says = (key: RegExp) => (rec.facts ?? []).some((f) => key.test(f.k) && !isPlaceholder(f.v));
  const marked = (rec.facts ?? []).some((f) => SHELF.test(f.k) && /[\p{L}\p{N}]/u.test(String(f.v)) && !(typeof f.v === 'string' && /\p{L}/u.test(f.v) && isPlaceholder(f.v)));
  const address = isAddress(rec.page) || (rec.src ?? []).some((s) => s.id === rec.id && isAddress(s.url));
  const held = marked && (says(HOLDER) || (rec.rel ?? []).some(([p, to]) => p === 'held_by' && to.startsWith('holder/')));
  const dated = rec.start?.y !== undefined || (rec.facts ?? []).some((f) => /^(?:year|date|published)$/i.test(f.k) && /\p{N}{3,4}/u.test(String(f.v)));
  if (!address && !held && !(says(AUTHOR) && dated)) {
    out.push(`${rec.id}: nobody can find this source again: it needs an address, or a holder with a shelf mark, or an author (or the body that issued it) with a year`);
  }
  return out;
}
