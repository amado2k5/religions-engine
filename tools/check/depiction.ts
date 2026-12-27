// check:depiction. A protective flag needs a check that does not read the flag's own data (Egypt's handover). The flags
// `no-depiction`, `prophet-depiction` and `human-remains` are written by the ingest tools; a tool that drops a statement
// drops the flag with it, and a check that asks "is every flagged picture hidden?" stays green. So this check goes the
// other way: it looks for the subjects and the pictures that SHOULD carry a flag, by marks that stand outside it:
//
// - what the sources say of a person (occupation, office, title: the statements of Wikidata), the words of the label and
//   the line, and the names in schema/no-depiction.json;
// - the words of the title and the description of a picture or an object;
// - what a picture is a picture of: a picture that `depicts` a person who is never shown, and a picture of an object with
//   human remains.
//
// - a list of plain words of its own (`CANDIDATES`), wider than the rules of the ingest tools and not used by them, in every
//   field: titles, tags, descriptions, the subject terms and the classes of the holder. It finds too much on purpose.
//
// - who the person is: the frozen list schema/never-shown-names.json, by Wikidata id, by the id at islam.museum and by whole names, against the years;
// - the words of depiction-words.ts in seven languages: a person who has a picture, and every picture, with the names of what it illustrates;
// - the kind of the picture: an icon, a miniature, a wall painting, a mosaic or a wayang figure needs a look whatever its title says;
// - the words of schema/modern-dead.json: the dead, the wounded and the detained of the modern period (depiction-modern.ts).
//
// A person of these without the flag fails. A picture of these passes in two ways only: it is withheld, or a line of the museum's list
// content/reviews/media.json lets it through: who looked, on which day, at which file, why, and who looked again (tools/safety/never-shown/review-line.ts).
//
// Each hit is flagged, or cleared by name with such a line: a picture or an object under "clear" of schema/media-review/ and in
// content/reviews/media.json, a person under "cleared" of schema/no-depiction.json. Until then the check fails. The other side, a flagged picture that is shown all the same, is the check `images` of the built site.
import { schema } from '../lib/schema.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { indexNames, listedAs, livedLater, loadNames, type NameIndex } from '../safety/never-shown/names.ts';
import { PROTECTIVE_FLAGS } from '../safety/pictures/closed.ts';
import type { Look } from '../safety/pictures/lines.ts';
import { COMPANION_FIELD, textsOf } from '../safety/pictures/nets.ts';
import { readContext, readRecords, REVIEWS } from '../safety/pictures/read.ts';
import { engineLists, heldMessage, pictureRule, type One } from '../safety/pictures/rule.ts';
import type { Seen } from '../safety/pictures/word-flags.ts';
import { waitsForReview } from '../media/lib/published.ts';
import { holyWords, OFFICE, type Known } from './depiction-words.ts';
import { records, type Check, type Problem } from './lib.ts';

export { CANDIDATES, candidates, missingFlags, wordsOf, type Seen } from '../safety/pictures/word-flags.ts';

export { clearLines, picturesOf, soundLines } from '../safety/pictures/sound-lines.ts';
export { REVIEWS, parseLooks as parseReviews, readLooks as readReviews } from '../safety/pictures/read.ts';

let names: NameIndex | undefined;

/** A line of two readers that answers for everything: what a test or an older caller means by "reviewed". */
const letThrough = (id: string): Look => ({ id, reader: 'first reader', date: '2000-01-01', answer: ['no-figure', 'no-people'], saw: [], reason: 'let through by the caller', second: { reader: 'another one', date: '2000-01-01' } });

/**
 * The second look: who the person is (`index`, the frozen list), what the words say, what kind of picture it is. For a person it reads the words here;
 * for a picture it asks the rule of the pictures (tools/safety/pictures/rule.ts) and reports what the rule holds back without a flag: the narrow net,
 * the words of the modern dead, a photograph of the modern dead. `clearedPeople` holds ids of persons that schema/no-depiction.json clears,
 * `reviewed` the ids of pictures that two readers let through. Pure.
 */
export function unreviewed(recs: readonly Seen[], clearedPeople: ReadonlySet<string> = new Set(), reviewed: ReadonlySet<string> = new Set(), index: NameIndex = names ??= indexNames(loadNames())): { id: string; message: string }[] {
  const pictured = new Set(recs.filter((r) => r.id.startsWith('media/')).flatMap((m) => (m.rel ?? []).filter((e) => e[0] === 'depicts').map((e) => e[1])));
  const out: { id: string; message: string }[] = [];
  for (const r of recs) {
    if (!r.id.startsWith('person/') || r.flags?.includes('no-depiction') || clearedPeople.has(r.id) || !(r.img?.length || pictured.has(r.id))) continue;
    const texts = textsOf(r as Rec);
    const known: Known = { later: livedLater(r), office: texts.some((t) => OFFICE.test(t.text)) || Boolean(r.rel?.some((e) => e[0] === 'ruler_of')) };
    let why = listedAs(r, index);
    for (const { field, text, name } of why ? [] : texts) {
      const said = holyWords(text, name ? 'name' : 'text', known) ?? (COMPANION_FIELD.test(field) && /^\s*companions?\s*$/i.test(text) ? text.trim() : undefined);
      if (said) { why = `"${said}" stands in its ${field}`; break; }
    }
    if (why) out.push({ id: r.id, message: `${r.id} has a picture, and ${why}: it needs the flag no-depiction, or a line with a reason under "cleared" of schema/no-depiction.json` });
  }
  const ids = new Set(recs.map((r) => r.id));
  const rule = pictureRule(recs as One[], { clearedPeople, lists: { marks: engineLists().marks, names: index }, looks: [...reviewed].filter((id) => ids.has(id)).map(letThrough) });
  // What the words of the record ask for by themselves is said by `missingFlags`, and a picture that islam.museum withholds is asked when it is opened.
  for (const [id, v] of rule.held) {
    const m = recs.find((r) => r.id === id)!;
    if (!v.owes || v.why === 'person' || v.why === 'flag' || v.why === 'candidate' || m.flags?.includes(v.owes) || (m.flags?.includes('image-withheld') && waitsForReview(m))) continue;
    out.push({ id, message: heldMessage(id, v) });
  }
  return out;
}

export const depictionCheck: Check = {
  name: 'depiction',
  about: 'every subject and every picture that should carry a protective flag carries it, by marks that are not the flag; every line of a reader stands',
  run() {
    const where = new Map<string, { file: string; line: number }>();
    for (const { file, line, rec } of records()) where.set(rec.id, { file, line });
    const known = schema('flags').flags as Record<string, unknown>;
    const problems: Problem[] = PROTECTIVE_FLAGS.filter((f) => !known[f]).map((f) => ({ file: 'schema/flags.json', message: `the protective flag "${f}" is gone from the list` }));
    // The rule of the pictures, as the build, the packer and the upload read it: what it holds back without a flag fails here.
    const recs = readRecords();
    const ctx = readContext(recs);
    problems.push(...ctx.problems);
    const rule = pictureRule(recs, ctx);
    for (const f of rule.faults) problems.push({ ...(f.from === 'line' ? { file: f.file ?? REVIEWS } : where.get(f.id) ?? { file: 'data/' }), message: f.message });
    // A person with a picture and a word of the rule in the texts: the flag, or a line under "cleared".
    for (const { id, message } of unreviewed(recs.filter((r) => r.id.startsWith('person/')) as Seen[], ctx.clearedPeople)) if (!rule.closed(id)) problems.push({ ...where.get(id)!, message });
    return problems;
  },
};
