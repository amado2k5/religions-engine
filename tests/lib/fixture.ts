// Writes the records, the texts and the media index of the test museum (fixture/). Every value is made up, and says so.
// Run it after a change here, then run the chapters, the areas, the sources and the holders from the schema files:
//
//   MUSEUM_ROOT=fixture node tools/ingest/base.ts && MUSEUM_ROOT=fixture node tests/lib/fixture.ts
//
// The records of fixture/ingest/ (contracts/selected.md) are not written here: the import makes them. After a change of them
// run `MUSEUM_ROOT=fixture MUSEUM_OWN_RAW=tests/fixtures/ingest/own node bin/museum.ts ingest --on 2026-12-27`, then this tool,
// which adds their pictures to the index of the media.
import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { country } from '../../tools/lib/config.mjs';
import { ROOT } from '../../tools/lib/paths.ts';
import { findMarkers } from '../../tools/cite/markers.ts';
import { allRecords, takeShardKey, writeShards } from '../../tools/ingest/lib/jsonl.ts';
import { classOf, type Rec } from '../../tools/ingest/lib/types.ts';
import { around, cardId, cardText, PAGE_REVIEWS, pageHash, pageText, tensions, textOf } from '../../site/lib/frames.ts';
import { records } from '../../tools/check/lib.ts';
import { readLinks } from '../../tools/ingest/lib/pictures.ts';
import { writeIndex } from '../../tools/media/lib/pack-index.ts';
import { markReviewed } from '../../tools/ingest/lib/media-review.ts';
import { publishedKeys } from '../../tools/media/lib/published.ts';
import { pictureRule } from '../../tools/safety/pictures/rule.ts';
import { parseLooks, REVIEWS } from '../../tools/safety/pictures/read.ts';
import { familyOfKey } from '../../tools/media/lib/pack-family.ts';

if (country().slug !== 'testland') throw new Error('this tool writes the test museum only: set MUSEUM_ROOT=fixture');

const recs: Rec[] = [];
const add = (id: string, kind: string, label: string, more: Partial<Rec> = {}) =>
  recs.push({ id, kind, label, src: [{ id: 'source/test-dataset', loc: id.split('/')[1]! }], prov: { by: 'tests/fixture', v: 1 }, ...more });
const file = (base: string) => ({ base, w: [400, 960], ow: 1200, oh: 800, fmt: 'avif' });
const picture = (n: string, label: string, lic: string, more: Partial<Rec> = {}) => add(`media/test-${n}`, 'photograph', label, {
  file: file(`test/${n}`), lic, credit: 'Test Maker', page: `https://collection.example/${n}`, x: { set: 'test' },
  src: [{ id: 'source/test-collection', loc: n, url: `https://collection.example/${n}` }], ...more,
});

/** A line of a unit for every chapter, as the check `places-complete` asks for it. Those of the north, and its key, come from files of the museum: ingest/unit-lines.json and schema/admin.json. */
const lines = (where: string) => ({ 'period/test-chapter-one': `A made-up line on the ${where} in the first chapter.`, 'period/test-chapter-two': `A made-up line on the ${where} in the second chapter.` });

// The places: one country, two provinces, two communes, and what lies in them.
add('place/test-country', 'country', 'Testland', { imp: 1, geo: [5, 5], geop: 'centroid' });
add('place/test-province-north', 'province', 'Test Province North', { imp: 1, geo: [7.5, 5], geop: 'centroid', names: [{ t: 'شمال الاختبار', lang: 'ar', s: 0 }], rel: [['located_in', 'place/test-country']] });
add('place/test-province-south', 'province', 'Test Province South', { imp: 1, geo: [2.5, 5], geop: 'centroid', names: [{ t: 'جنوب الاختبار', lang: 'ar', s: 0 }], x: { unit: 'ts', chapter_lines: lines('south') }, rel: [['located_in', 'place/test-country']] });
add('place/test-commune-one', 'commune', 'Test Commune One', { geo: [7, 4], x: { unit: 'tn' }, rel: [['located_in', 'place/test-province-north']] });
add('place/test-commune-two', 'commune', 'Test Commune Two', { geo: [3, 6], x: { unit: 'ts' }, rel: [['located_in', 'place/test-province-south']] });
add('place/test-town-alpha', 'town', 'Test Town Alpha', { imp: 1, geo: [7.1, 4.1], geop: 'exact', desc: 'A made-up town in the north of the test museum',
  names: [{ t: 'ألفا', lang: 'ar', s: 0 }, { t: 'אלפא', lang: 'he', s: 0 }, { t: 'ܐܠܦܐ', lang: 'syc', s: 0 }, { t: 'Alphe', lang: 'fr', s: 0 }],
  rel: [['located_in', 'place/test-commune-one']], facts: [{ k: 'population', v: 1000, at: '2000', s: 0 }], img: ['media/test-1'] });
// Its two pictures are the examples of the rule of the pictures: a photograph of 1950 that a reader has looked at, and a work of art that waits for a look.
add('place/test-town-beta', 'town', 'Test Town Beta', { geo: [3.1, 6.1], geop: 'exact', names: [{ t: 'بيتا', lang: 'ar', s: 0 }], rel: [['located_in', 'place/test-commune-two']], img: ['media/test-7', 'media/test-8'] });
add('place/test-village-gamma', 'village', 'Test Village Gamma', { geo: [7.3, 4.6], names: [{ t: 'جاما', lang: 'ar', s: 0 }], rel: [['located_in', 'place/test-commune-one']] });
add('place/test-ruin-delta', 'ancient-city', 'Test Ruin Delta', { geo: [3.4, 6.7], names: [{ t: '𒀀𒁀', lang: 'akk', type: 'ancient', s: 0 }], start: { y: -900, p: 'century' }, rel: [['located_in', 'place/test-commune-two']] });
add('place/test-river', 'river', 'Test River', { geo: [5.5, 5.5], geop: 'approx', rel: [['located_in', 'place/test-country']] });

// States, people, groups, events.
add('state/test-dynasty-one', 'dynasty', 'Test Dynasty One', { imp: 1, start: { y: 100 }, end: { y: 300 }, rel: [['seat_at', 'place/test-town-beta']] });
add('state/test-dynasty-two', 'dynasty', 'Test Dynasty Two', { imp: 1, ext: { wikidata: 'Q90000012' }, start: { y: 600 }, end: { y: 900 }, rel: [['seat_at', 'place/test-town-alpha'], ['successor_of', 'state/test-dynasty-one']] });
add('person/test-ruler-one', 'person', 'Test Ruler One', { imp: 1, desc: 'A made-up ruler of the first test dynasty', start: { y: 200, p: 'circa' }, end: { y: 260 }, aliases: ['person/test-ruler-old'],
  names: [{ t: 'حاكم الاختبار', lang: 'ar', s: 0 }], rel: [['member_of', 'state/test-dynasty-one'], ['ruler_of', 'place/test-country'], ['born_in', 'place/test-town-beta']], facts: [{ k: 'occupation', v: 'test ruler', s: 0 }], img: ['media/test-2'] });
add('person/test-ruler-two', 'person', 'Test Ruler Two', { start: { y: 640 }, end: { y: 700, m: 3, d: 4, p: 'day' }, rel: [['member_of', 'state/test-dynasty-two'], ['born_in', 'place/test-town-alpha'], ['successor_of', 'person/test-ruler-one']], facts: [{ k: 'occupation', v: 'test ruler', s: 0 }] });
add('person/test-writer', 'person', 'Test Writer', { start: { y: 1500 }, end: { y: 1560 }, rel: [['born_in', 'place/test-town-alpha'], ['died_in', 'place/test-town-beta']], facts: [{ k: 'occupation', v: 'test writer', s: 0 }] });
add('person/test-figure-never-shown', 'person', 'Test Figure Never Shown', { desc: 'A made-up record that no page may show in a picture', start: { y: 50, p: 'circa' }, end: { y: 90, p: 'circa' }, flags: ['no-depiction'], rel: [['lived_in', 'place/test-town-beta'], ['related_to', 'person/test-ruler-one']] });
add('person/test-scholar-shared', 'person', 'Test Scholar Shared', { own: 'im', ext: { im: 'person/test-scholar-shared' }, tie: 'A made-up scholar who taught in Test Town Alpha.', start: { y: 1000 }, end: { y: 1060 }, rel: [['worked_in', 'place/test-town-alpha'], ['member_of', 'group/test-order']] });
add('person/test-traveller-sister', 'person', 'Test Traveller of a Sister Museum', { own: 'christianity', tie: 'A made-up traveller who came to Test Town Beta.', start: { y: 1700 }, end: { y: 1750 }, rel: [['travelled_to', 'place/test-town-beta'], ['travelled_to', 'place/test-town-alpha']] });
// Two records as an importer of Wikidata makes them: a person who may be living, and an event before the first dated year.
const wikidata = (q: string): Partial<Rec> => ({ src: [{ id: 'source/wikidata', loc: q }], ext: { wikidata: q }, prov: { by: 'ingest/wikidata', v: 1 } });
add('person/test-living-writer', 'person', 'Test Living Writer', { ...wikidata('Q90000010'), desc: 'Test writer', start: { y: 1950 }, rel: [['born_in', 'place/test-town-beta'], ['member_of', 'group/test-order']], facts: [{ k: 'occupation', v: 'test writer', s: 0 }] });
add('event/test-early-battle', 'battle', 'Test Early Battle', { ...wikidata('Q90000011'), start: { y: -500, m: 4, d: 6, p: 'day', s: 0 }, rel: [['occurred_at', 'place/test-ruin-delta'], ['in_period', 'period/test-chapter-one']] });
add('group/test-order', 'order', 'Test Order', { start: { y: 950 }, rel: [['founded_in', 'place/test-town-alpha']] });
add('group/test-people', 'people', 'Test People', { rel: [['lived_in', 'place/test-village-gamma'], ['in_period', 'period/test-chapter-one'], ['related_to', 'group/test-order']] });
add('event/test-battle', 'battle', 'Test Battle', { imp: 1, start: { y: 250 }, rel: [['occurred_at', 'place/test-town-beta'], ['had_participant', 'person/test-ruler-one']] });
add('event/test-treaty', 'treaty', 'Test Treaty', { start: { y: 1800, m: 5, d: 6, p: 'day' }, rel: [['signed_at', 'place/test-town-alpha'], ['follows', 'event/test-battle']] });

// One record under an editorial frame (schema/perspectives.json of the fixture). Nobody was ever expelled from Testland.
add('event/test-expulsion', 'expulsion', 'Test Expulsion of 1900', { start: { y: 1900 }, desc: 'A made-up removal of the people of Test Village Gamma', x: { frame: 'test-expulsion' }, rel: [['occurred_at', 'place/test-village-gamma']] });

// Monuments, objects, works, subjects, a road.
add('monument/test-temple', 'temple', 'Test Temple', { imp: 1, geo: [3.2, 6.3], start: { y: 120 }, rel: [['located_in', 'place/test-town-beta'], ['commissioned_by', 'person/test-ruler-one']], img: ['media/test-3'] });
add('monument/test-mosque', 'mosque', 'Test Mosque', { geo: [7.15, 4.2], start: { y: 700 }, names: [{ t: 'مسجد الاختبار', lang: 'ar', s: 0 }], rel: [['located_in', 'place/test-town-alpha'], ['commissioned_by', 'person/test-ruler-two']] });
add('monument/test-church', 'church', 'Test Church', { geo: [3.05, 6.05], start: { y: 560 }, names: [{ t: 'ܥܕܬܐ', lang: 'syc', s: 0 }], rel: [['located_in', 'place/test-town-beta'], ['near', 'monument/test-temple']] });
add('object/test-tool', 'stone-tool', 'Test Tool', { start: { y: -300000, p: 'ka' }, rel: [['found_at', 'place/test-ruin-delta'], ['held_by', 'holder/test-holder-one']], facts: [{ k: 'accession number', v: 'T.1', s: 0 }] });
add('object/test-tablet', 'inscription', 'Test Tablet', { start: { y: -800, p: 'century' }, names: [{ t: '𒁾', lang: 'akk', s: 0 }], rel: [['found_at', 'place/test-ruin-delta'], ['held_by', 'holder/test-holder-one']], facts: [{ k: 'accession number', v: 'T.2', s: 0 }], img: ['media/test-1'] });
// An inscription with its text from an edition under CC BY-SA: it stands in a data file of its own (contracts/inscriptions.md, section 1a).
add('object/test-stone', 'inscription', 'Test Stone', { start: { y: 230 }, rel: [['found_at', 'place/test-town-beta'], ['held_by', 'holder/test-holder-one']], facts: [{ k: 'accession number', v: 'T.7', s: 0 }],
  src: [{ id: 'source/test-inscriptions', loc: 'TI 1', url: 'https://inscriptions.example/1' }], x: { text: [{ role: 'edition', lang: 'ar', t: 'هذا حجر\nللاختبار', by: 'Test Editor', s: 0 }, { role: 'translation', lang: 'en', t: 'This is a stone\nfor the test', by: 'Test Editor', s: 0 }] } });
add('object/test-coin', 'coin', 'Test Coin', { start: { y: 210 }, end: { y: 220 }, rel: [['in_reign_of', 'person/test-ruler-one'], ['held_by', 'holder/test-holder-one']], facts: [{ k: 'accession number', v: 'T.3', s: 0 }] });
add('object/test-remains', 'human-remains', 'Test Human Remains', { start: { y: 300, p: 'century' }, flags: ['human-remains'], rel: [['found_at', 'place/test-ruin-delta'], ['held_by', 'holder/test-holder-one']], img: ['media/test-4', 'media/test-6'], facts: [{ k: 'accession number', v: 'T.4', s: 0 }] });
add('object/test-manuscript', 'manuscript', 'Test Manuscript', { start: { y: 1400 }, flags: ['prophet-depiction'], rel: [['made_in', 'place/test-town-alpha'], ['held_by', 'holder/test-holder-one']], facts: [{ k: 'accession number', v: 'T.5', s: 0 }] });
add('object/test-low-row', 'vessel', 'Test Low Row', { start: { y: 400 }, rel: [['held_by', 'holder/test-holder-one']], facts: [{ k: 'accession number', v: 'T.6', s: 0 }] });
add('work/test-chronicle', 'chronicle', 'Test Chronicle', { start: { y: 1530 }, rel: [['written_by', 'person/test-writer'], ['about', 'state/test-dynasty-two']] });
add('work/test-song', 'song', 'Test Song', { start: { y: 1550 }, rel: [['composed_by', 'person/test-writer'], ['about', 'place/test-river']] });
add('topic/test-craft', 'craft', 'Test Craft', { rel: [['related_to', 'group/test-people'], ['related_to', 'place/test-village-gamma']] });
add('topic/test-script', 'script', 'Test Script', { rel: [['related_to', 'object/test-tablet'], ['related_to', 'place/test-ruin-delta']] });
add('route/test-road', 'road', 'Test Road', { start: { y: 150 }, rel: [['related_to', 'place/test-river']],
  stops: [{ id: 'place/test-town-alpha', s: 0 }, { t: 'Test Milestone', geo: [5, 5.2], s: 0 }, { id: 'place/test-town-beta', s: 0 }] });

// The pictures: three open ones, two of human remains (one was reviewed, one waits), one that is never shown, a photograph of 1950 that a reader
// has looked at, and a drawing that waits for its look. A photograph of 1900 or later, or without a date, is shown only after a look
// (content/reviews/media.json, written below). The two pictures of human remains depict an object of the fourth century: the remains are old, whatever
// the date of the picture. The first is a photograph of 2015 and stands behind its notice; the second has no date and waits for its mark.
picture('1', 'Test view of Test Town Alpha', 'cc-by-sa', { facts: [{ k: 'licence', v: 'CC BY-SA 4.0' }], rel: [['depicts', 'place/test-town-alpha']] });
picture('2', 'Test coin portrait', 'pd', { rel: [['depicts', 'person/test-ruler-one']] });
picture('3', 'Test view of the temple', 'cc0', { rel: [['depicts', 'monument/test-temple']] });
picture('4', 'Test picture of human remains', 'cc-by', { start: { y: 2015 }, flags: ['human-remains'], facts: [{ k: 'licence', v: 'CC BY 4.0' }], rel: [['depicts', 'object/test-remains']] });
picture('5', 'Test miniature that is never shown', 'pd', { flags: ['prophet-depiction'], file: undefined, x: { set: 'test', base: 'test/5' }, rel: [['depicts', 'object/test-manuscript']] });
picture('6', 'Test second picture of human remains', 'cc-by', { flags: ['human-remains'], facts: [{ k: 'licence', v: 'CC BY 4.0' }], rel: [['depicts', 'object/test-remains']] });
picture('7', 'Test view of the market of Test Town Beta in 1950', 'cc0', { start: { y: 1950 }, rel: [['depicts', 'place/test-town-beta']] });
// A work of art whose title holds a name of the engine's lists: the wide net. Nobody has looked, so it waits: no file of it is in the index, and no page shows it.
add('media/test-8', 'drawing', 'Test drawing of Mehmed Ali Pasha', { file: file('test/8'), lic: 'pd', credit: 'Test Maker', page: 'https://collection.example/8', x: { set: 'test' },
  src: [{ id: 'source/test-collection', loc: '8', url: 'https://collection.example/8' }], rel: [['depicts', 'place/test-town-beta']] });
// A source that may be read and cited, and not copied.
add('source/test-closed-book', 'book', 'Test Closed Book', { lic: 'read-only', page: 'https://closed-book.example/', src: [{ id: 'source/test-closed-book', url: 'https://closed-book.example/' }] });

const classes = new Map<string, Rec[]>();
for (const r of recs) classes.set(classOf(r.id), [...(classes.get(classOf(r.id)) ?? []), r]);
// The one tool beside the gate that takes the key: it makes the records of the test museum, which have no harvest.
const KEY = takeShardKey();
for (const [cls, list] of classes) writeShards(cls, 'test', list, undefined, KEY);

// The texts, with a checked result for every citation.
const put = (path: string, text: string) => { const f = join(ROOT, path); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); };
rmSync(join(ROOT, 'content'), { recursive: true, force: true });
const write = (path: string, front: string, body: string) => {
  const text = `---\nby: Test Writer\nwritten: 2026-12-26\n${front}---\n${body}`;
  put(`content/en/${path}.md`, text);
  const cites = findMarkers(text).map((m) => ({ s: `source/${m.slug}`, loc: m.loc, hash: m.hash, status: 'verified', ...(m.page ? { leaf: `https://book.example/page/${m.page}`, offset: 0 } : {}) }));
  put(`content/en/${path}.cites.json`, `${JSON.stringify({ v: 1, cites }, null, 1)}\n`);
};
write('person/test-ruler-one', '', `Test Ruler One is a made-up person of the test museum {cite:test-book p.12}. The ruler is said to have built the [Test Temple](/monument/test-temple/) {cite:test-book p.13}.

## The test name

The name is written حاكم الاختبار in Arabic letters {cite:test-dataset ruler-one}.
`);
write('period/test-chapter-one', '', `The first test chapter holds the made-up records of the years before 500 {cite:test-book p.1}.
`);
write('period/test-chapter-two', '', `The second test chapter holds the made-up records of the years from 500 to the present {cite:test-book p.2}.
`);
write('story/test-walk', 'title: A Test Walk\nkind: walk\nline: A made-up walk through two test towns.\n', `This story walks through two made-up towns {cite:test-book p.20}.

## The first town

:: place place/test-town-alpha

:: picture media/test-1

:: period period/test-chapter-two

:: see monument/test-mosque

The walk begins in [Test Town Alpha](/place/test-town-alpha/) {cite:test-book p.21}.

## Two test accounts

:: place monument/test-temple

The two test sources do not agree {cite:test-book p.22}.

:: view The first test account

One made-up account names the temple first {cite:test-book p.23}.

:: view The second test account

The other made-up account names the town first {cite:test-dataset walk}.

:: end

Both accounts are made up {cite:test-book p.24}.
`);

write('event/test-expulsion', '', `In 1900 the made-up authorities of Testland expelled 40 people from [Test Village Gamma](/place/test-village-gamma/); the test register counted them in the same year {cite:test-book p.30}.

:: view Finding of the Test Court

The made-up court found in 1910 that the order had no ground in the law of Testland {cite:test-book p.31}.

:: view Academic consensus

The made-up historians agree on the number and on the day {cite:test-book p.32}.

:: view Official position of Testland

The made-up government calls the event a resettlement {cite:test-dataset position-testland}.

:: view Official position of Betaland

The made-up neighbour calls it a banishment {cite:test-dataset position-betaland}.

:: view The Gammans' own account

The made-up families remember a banishment, and tell it on the same day each year {cite:test-book p.33}.

:: end

A made-up stone in the village names the 40 people {cite:test-book p.34}.
`);
put('content/tensions/test-first-building.json', `${JSON.stringify({
  by: 'Test Writer', written: '2026-12-26',
  question: 'Which building of the test museum is the oldest?', agreed: 'The two made-up buildings stand in one town.', open: 'No made-up source dates both of them.',
  readings: [{ label: 'Academic debate', says: 'The temple is older, by the shape of its stones.', sources: ['source/test-book'] }, { label: "The Gammans' own account", says: 'The church is older, by the memory of the families.', sources: ['source/test-dataset', 'source/test-book'] }],
}, null, 1)}\n`);
// The two made-up readers have read the framed page and the card as they are now. The chapters, the areas and the sources come from base.ts, which has run before.
const everything = new Map([...records()].map(({ rec }) => [rec.id, rec]));
const readBy = (id: string, text: string, labels: string) => ({
  id, reader: 'Test Reader One, reader A', date: '2026-12-26', saw: pageHash(text),
  answers: { left_out: 'nothing-serious', labels, own_voice: 'none', hard_block: 'no-organisation', pictures: 'no-picture' },
  note: 'The reader opened the made-up test book at every page that is cited, and the test dataset.', second: { reader: 'Test Reader Two, reader B', date: '2026-12-26' },
});
const expulsion = everything.get('event/test-expulsion')!;
put(PAGE_REVIEWS, `${JSON.stringify({ v: 1, reviewed: [readBy(expulsion.id, pageText(expulsion, textOf(expulsion.id), around(everything, readLinks())), 'right-and-in-order'),
  ...[...tensions()].map(([slug, card]) => readBy(cardId(slug), cardText(slug, card, (id) => everything.get(id)), 'right-and-in-order'))] }, null, 1)}\n`);

// The index of the media packs: the files do not exist, so a hash is the hash of the key.
const imported = [...allRecords()].filter((r) => r.prov.by.startsWith('ingest/selected-'));
const byId = new Map([...recs, ...imported].map((r) => [r.id, r]));
for (const r of recs) markReviewed(r as unknown as Record<string, unknown>);
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
// The looks of the made-up reader: what each open photograph shows. The hash is the hash of the widest file, as the index below gives it.
const look = (id: string, answer: string) => { const f = byId.get(id)!.file!; return { id, reader: 'Test Reviewer, reader A', date: '2026-12-26', answer, saw: sha(`${f.base}-${f.w.at(-1)}.${f.fmt}`) }; };
const looks = [look('media/test-1', 'no-people'), look('media/test-2', 'no-people'), look('media/test-3', 'no-people'), look('media/test-7', 'people-alive-and-free'), look('media/test-cup', 'no-people')];
put(REVIEWS, `${JSON.stringify({ v: 1, reviewed: looks }, null, 1)}\n`);
// The rule of the pictures says which files are published and which records have a card, here as everywhere.
const all = [...byId.values(), { id: 'story/test-walk', img: ['media/test-1'] } as unknown as Rec];
const rule = pictureRule(all, { looks: parseLooks(JSON.stringify({ v: 1, reviewed: looks })).looks });
const keys = all.filter((r) => r.id.startsWith('media/')).flatMap((r) => publishedKeys(r, rule.of(r.id))).concat(all.flatMap((r) => (r.id.startsWith('media/') ? [] : rule.card(r) ?? [])));
const index = [...new Set(keys)].sort().map((k) => ({ k, h: sha(k), n: 1000 + k.length, p: `${familyOfKey(k).prefix}-0001.tar` }));
const packs = [...new Set(index.map((l) => l.p))].sort().map((name) => {
  const own = index.filter((l) => l.p === name);
  return { name, sha256: sha(name), bytes: own.reduce((n, l) => n + l.n, 0), files: own.length };
});
writeIndex({ packs, lines: index });
console.log(`${recs.length} records in ${classes.size} classes, ${index.length} media files in ${packs.length} packs`);
