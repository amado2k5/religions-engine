// The checks that the engine has new: each one finds its fault, and is silent where there is none.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { builtStore, claimElements, claimProblems, sourceTitles, claimValues, figureOf, holdingWords, typedFigures } from '../tools/check/claims.ts';
import { coloursIn, surfaceProblems, undeclaredColours, type Design } from '../tools/check/contrast.ts';
import { candidates, missingFlags } from '../tools/check/depiction.ts';
import { belowFloor, rawLede } from '../tools/check/floor.ts';
import { classPathFaults, homeSlugs, pinFaults, readSubjects, registryCheck, registryFaults, registryLaunchCheck, sharedRows, subjectFaults, takenFromReference, workflowFaults, REGISTER } from '../tools/check/museum.ts';
import { heaps, knownFaults, positionFault, type Placed } from '../tools/check/positions.ts';
import { CHECKS } from '../tools/check/run.ts';
import { CALENDARS, dateProblem, officialFaults, sourceFaults } from '../tools/check/records.ts';
import { sourceRecordFaults } from '../tools/check/source-records.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { mergeSchema, schema } from '../tools/lib/schema.ts';
import { hasString } from '../site/lib/strings.ts';
import { standsAbove } from '../site/lib/floor.ts';

test('claims: a figure that the museum says of itself is counted, and never typed', () => {
  assert.deepEqual(typedFigures('The museum holds 1,234 records and 12 open sources.'), ['1,234 records', '12 open sources']);
  assert.deepEqual(typedFigures('In 1912 the town fell. Page 12.'), []);
  const values = (name: string) => (name === 'records' ? 1234 : undefined);
  const strict = new Set<string>();
  assert.deepEqual(claimProblems('<b data-claim="records">1,234</b>', values), []);
  assert.match(claimProblems('<b data-claim="records">1,200</b>', values).join(), /says 1,200 for "records"; the data has 1234/);
  assert.match(claimProblems('<b data-claim="records"></b>', values).join(), /says nothing/);
  assert.match(claimProblems('<b data-claim="wonders">3</b>', values).join(), /none that the engine can count/);
  // A page about the museum may hold no figure without the mark.
  assert.match(claimProblems('<main><p>We hold 40 records.</p></main>', values, strict).join(), /without data-claim/);
  assert.deepEqual(claimProblems('<main><p>We hold <b data-claim="records">1,234</b> records.</p></main>', values, strict), []);
});

test('a source title in the catalogue is distinct from a count of holdings', () => {
  const labels = new Map([['source/test', 'Volume 2 part 1']]);
  const html = '<a href="/source/test/">Volume 2 part 1</a> <a href="/source/test/">2 records</a>';
  assert.equal(sourceTitles(html, labels), '  <a href="/source/test/">2 records</a>');
  assert.equal(sourceTitles('<a href="/source/other/">Volume 2 part 1</a>', labels), '<a href="/source/other/">Volume 2 part 1</a>');
});

test('claims: a figure is read through the markup that stands inside its element', () => {
  const values = (name: string) => (name === 'records' ? 1234 : undefined);
  assert.deepEqual(claimProblems('<p><span class="n" data-claim="records"><b>1</b>,<span>23</span>4</span> records</p>', values, new Set()), []);
  assert.match(claimProblems('<span data-claim="records"><b>1,2</b><span>00</span></span>', values).join(), /says 1,200 for "records"/);
  assert.match(claimProblems('<span data-claim="records"><b>1,234</b>', values).join(), /never closed/);
  assert.deepEqual(claimElements('<a href="/x/" data-claim="records"><i>1</i></a> x').map((e) => e.inner), ['<i>1</i>']);
});

test('claims: a figure without the mark is found on any page, unless the records say it themselves', () => {
  const none = () => undefined;
  const home = (body: string, history: string[] = []) => claimProblems(`<body><header>9 records</header><main>${body}</main><footer>9 records</footer>`, none, new Set(history));
  assert.match(home('<p>Walk among <b>40</b> old monuments.</p>').join(), /"40 old monuments" is a figure of the museum about itself/);
  assert.deepEqual(home('<li>A hoard of 300 objects</li>', ['300 objects']), []);
  // A number at the end of one element and a word at the start of the next are no figure.
  assert.deepEqual(home('<li>Built in 1200</li><li>places of the south</li>'), []);
  // Nor is a year at the end of one piece of a row: the list of ages of Yemen, and a document of Turkey with its kind.
  assert.deepEqual(home('<li><a href="/era/a/">Test age</a> <span class="years">900 BCE – 275 CE</span> <span class="desc">The era in which the terraces were built.</span></li>'), []);
  assert.deepEqual(home('<li><a href="/source/a/">Convention signed on 30 January 1923</a> <span class="kind">Document</span></li>'), []);
  assert.deepEqual(home('<li><a href="/source/a/">Treaty of 24 July 1923</a> <span>Document</span></li><li><a href="/source/b/">Records of the town, 1874</a> <span>Photograph</span></li>'), []);
  for (const [html, said] of [['<b>1923</b> <span>documents</span>', '1923 documents'], ['<b>Records: 1874</b> <span>photographs</span>', '1874 photographs'], ['<span>Holdings 1950</span> <a>documents</a>', '1950 documents'], ['<span class="n">48</span> <span>places</span>', '48 places'], ['<p>The museum has <b>412</b> <span>places</span></p>', '412 places'],
    ['<span>We hold 1,923</span> <span>documents</span>', '1,923 documents'], ['<p>It holds 1923 documents.</p>', '1923 documents'], ['<p>From 275 CE on, 40 places.</p>', '40 places'], ['<p>275 sources</p>', '275 sources']] as const) assert.match(home(html).join(), new RegExp(`"${said}" is a figure of the museum`), html);
});

test('claims: the words of the holdings are those of the museum', () => {
  const words = holdingWords({ area: { label: 'island', plural: 'islands' }, holder: { label: 'museum or library', plural: 'museums, libraries and archives' } }, { source: { book: ['book', 'books'] }, object: { coin: ['coin', 'coins'] } }, { 'list.count': '{0} things', 'rec.near.km': '{0} km away' });
  for (const w of ['island', 'islands', 'museum', 'library', 'libraries', 'archives', 'book', 'things', 'thing']) assert.ok(words.has(w), w);
  for (const w of ['coin', 'km', '']) assert.ok(!words.has(w), w);
  assert.deepEqual(typedFigures('It has 17 islands and 12 coins.', figureOf(words)), ['17 islands']);
  // The engine's own lists still hold every word of the old list that was typed in the check.
  for (const w of 'record records source sources place places people persons object objects event events monument monuments story stories picture pictures photograph photographs book books holder holders route routes topic topics work works state states group groups chapter chapters area areas page pages museum museums'.split(' ')) {
    assert.deepEqual(typedFigures(`about 12 ${w}.`), [`12 ${w}`], w);
  }
});

test('claims: a part of a class is counted, and a class or a kind that does not exist is none', () => {
  const count = claimValues();
  assert.equal(count('records:place:kind:town'), 2);
  assert.equal(count('records:place:kind:oasis') ?? 0, 0);
  for (const name of ['records:palace', 'records:place:kind:nothing', 'records:place:colour:red']) assert.equal(count(name), undefined, name);
});

test('claims: the total of an age, of a crossing and of a holder has a name, and a part that does not exist has none', async () => {
  const store = await builtStore();
  const count = claimValues();
  const n = (f: (r: { cls: string; chapter?: string; area?: string; rel?: readonly (readonly unknown[])[] }) => boolean) => [...store.byId.values()].filter((r) => f(r as never)).length;
  const at = [...store.byId.values()].find((r) => r.cls === 'place' && r.chapter && r.area)!;
  const [chapter, area] = [at.chapter!.slice('period/'.length), at.area!.slice('area/'.length)];
  assert.ok(count(`all:chapter:${chapter}`)! >= count(`records:place:chapter:${chapter}`)!);
  assert.equal(count(`all:crossing:${chapter}:${area}`), n((r) => r.cls !== 'media' && r.chapter === at.chapter && r.area === at.area));
  assert.equal(count(`records:place:crossing:${chapter}:${area}`), n((r) => r.cls === 'place' && r.chapter === at.chapter && r.area === at.area));
  const held = n((r) => r.cls !== 'media' && Boolean(r.rel?.some((e) => e[0] === 'held_by' && e[1] === 'holder/test-holder-one')));
  assert.ok(held > 0);
  assert.equal(count('all:holder:test-holder-one'), held);
  for (const name of ['all:chapter:nothing', 'all:holder:nothing', `all:crossing:${chapter}`, `all:crossing:${chapter}:nothing`, `records:place:crossing:${chapter}:${area}:garbage`, `all:crossing:${chapter}:${area}:garbage`, `all:chapter:${chapter}:${area}`, 'all:kind:town', 'all']) assert.equal(count(name), undefined, name);
});

test('the table of the shared subjects: the id, the home, whether the record is there, and what is missing', () => {
  const subjects = [{ id: 'state/a', home: 'christianity', also: ['judaism'] }, { id: 'state/b', home: 'judaism', also: ['christianity'] }, { id: 'state/c', home: null, also: ['christianity', 'judaism'] }, { id: 'topic/d', home: 'im', also: ['judaism'] }, { id: 'state/e', home: 'hinduism', also: [] }] as unknown as Parameters<typeof sharedRows>[1];
  const rows = (recs: object[]) => sharedRows(recs as Parameters<typeof sharedRows>[0], subjects, 'judaism').map((r) => [r.id, r.home, r.there, r.missing]);
  assert.deepEqual(rows([]), [
    ['state/a', 'christianity', false, 'the record, with "own": "christianity" and a "tie"'], ['state/b', 'this museum', false, 'the record, with no "own"'],
    ['state/c', 'none', false, 'the record, with no "own"'], ['topic/d', 'im', false, 'the record, with "own": "im" and a "tie"'],
  ]);
  const all = rows([{ id: 'state/a', own: 'christianity', tie: 'It ruled Mosul.' }, { id: 'state/b' }, { id: 'state/c' }, { id: 'topic/d', own: 'im' }, { id: 'state/other' }]);
  assert.deepEqual(all.map((r) => r[3]), ['nothing', 'nothing', 'nothing', 'the record has no "tie"']);
  assert.match(String(rows([{ id: 'state/a' }])[0]![3]), /own/, 'the key is missing');
  assert.match(String(rows([{ id: 'state/b', own: 'christianity', tie: 'x' }])[1]![3]), /own/, 'the home carries no key');
});

test('positions: inside the map, the right way round', () => {
  const frame: [number, number, number, number] = [30, 0, 50, 10];
  assert.equal(positionFault([5, 40], frame), undefined);
  assert.match(positionFault([40, 5], frame)!, /exchanged/);
  assert.match(positionFault([60, 80], frame)!, /outside the frame/);
});

test('positions: the two known pairs find a source whose columns are exchanged', () => {
  const at = (p: Record<string, [number, number]>) => (id: string) => p[id];
  const known = { north_of: ['place/a', 'place/b'], east_of: ['place/b', 'place/a'] } as Parameters<typeof knownFaults>[0];
  assert.deepEqual(knownFaults(known, at({ 'place/a': [9, 1], 'place/b': [2, 8] })), []);
  assert.equal(knownFaults(known, at({ 'place/a': [1, 9], 'place/b': [8, 2] })).length, 2);
  assert.match(knownFaults(known, at({ 'place/a': [9, 1] })).join(), /place\/b has no position/);
  assert.equal(knownFaults(undefined, at({})).length, 2);
});

test('positions: many unrelated records on one point are a heap; records with a tie count once', () => {
  const r = (id: string, rel: Placed['rel'] = []): Placed => ({ id, geo: [1, 2], rel });
  assert.deepEqual(heaps([r('place/a'), r('place/b')], 2), []);
  assert.deepEqual(heaps([r('place/a'), r('place/b'), r('place/c')], 2), [{ geo: '1, 2', ids: ['place/a', 'place/b', 'place/c'] }]);
  assert.deepEqual(heaps([r('place/a'), r('monument/b', [['located_in', 'place/a']]), r('place/c')], 2), []);
});

test('floor: an account, a picture or enough connections give a page, and a tie is always needed', () => {
  const none = { account: false, picture: false, connections: 0 };
  assert.match(belowFloor({ ...none, connections: 1 }, 2)!, /1 connection; the floor of the museum is 2/);
  for (const has of [{ account: true }, { picture: true }, { connections: 2 }]) {
    assert.equal(belowFloor({ ...none, ...has }, 2), undefined);
    assert.equal(standsAbove({ ...none, ...has, tie: true }, 2), true);
    assert.equal(standsAbove({ ...none, ...has, tie: false }, 2), false);
  }
  assert.equal(standsAbove({ ...none, tie: true }, 2), false);
});

test('ledes: a raw description of Wikidata opens no page', () => {
  for (const raw of ['city in the north', 'Wikimedia list article', 'A scholar, d.1257', 'A test poet (1201–1257)', 'Family name']) assert.ok(rawLede(raw), raw);
  for (const good of ['A walled town on the river, seat of a test dynasty.', 'The first ruler of the house. He built the wall (still standing) in 1201.']) assert.equal(rawLede(good), undefined, good);
});

test('engine-pin: the checkout and every workflow follow the version of museum.json', () => {
  const pin = { ref: 'v1.2.0', sha: 'a'.repeat(40) };
  assert.deepEqual(pinFaults(pin, 'a'.repeat(40)), []);
  assert.match(pinFaults(pin, 'b'.repeat(40)).join(), /the engine is at b+/);
  assert.match(pinFaults(pin, undefined).join(), /no git checkout/);
  assert.match(pinFaults({ ref: 'v1.2.0' }, 'a'.repeat(40)).join(), /full commit/);
  const flow = (ref: string) => `jobs:\n  build:\n    uses: amado2k5/religions-engine/.github/workflows/build.yml@${ref}\n`;
  for (const ref of [pin.ref, pin.sha]) assert.deepEqual(workflowFaults(flow(ref), pin), []);
  assert.deepEqual(workflowFaults(flow('main'), pin).map((x) => x.line), [3]);
  // The checks and the keep-awake job follow the main branch (decision E13).
  for (const f of ['cloudflare-check.yml', 'neo4j-check.yml', 'keep-awake.yml']) {
    assert.deepEqual(workflowFaults(flow('main').replace('build.yml', f), pin), [], f);
    assert.match(workflowFaults(flow('v1.2.0').replace('build.yml', f), pin)[0]!.message, /follows the main branch/);
  }
});

test('own-design: a museum neither copies nor names the reference theme', () => {
  const twin = new Map([['b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9', 'site/reference/shell.ts']]);
  assert.match(takenFromReference(Buffer.from('hello world'), true, twin)!, /is a copy of site\/reference\/shell\.ts/);
  assert.match(takenFromReference(Buffer.from("import x from '../engine/site/reference/shell.ts';"), true, twin)!, /takes nothing/);
  assert.equal(takenFromReference(Buffer.from("import x from '../engine/site/kit/parts.ts';"), true, twin), undefined);
});

test('class-paths: a museum keeps the class words of the engine in its addresses, and gives a class of its own any word', () => {
  type Classes = { classes: Record<string, { path?: string; label?: string; plural?: string; page?: boolean }> };
  const base = schema<Classes>('classes');
  const faults = (own: Classes['classes']) => classPathFaults(base.classes, mergeSchema<Classes>('classes', base, { classes: own }).classes);
  assert.deepEqual(faults({}), []);
  for (const cls of Object.keys(base.classes)) {
    assert.match(faults({ [cls]: { path: 'own-word' } }).join(), new RegExp(`^the class "${cls}" has the path "own-word", .* begin with /${cls}/`), cls);
    assert.deepEqual(faults({ [cls]: { path: cls, label: 'a word of the page', plural: 'words' } }), [], 'the words that a visitor reads are the museum\'s own');
  }
  assert.deepEqual(faults({ voyage: { path: 'sailing', label: 'voyage', plural: 'voyages', page: true } }), []);
  // A path that the engine itself gives is the one that counts.
  assert.deepEqual(classPathFaults({ area: { path: 'land' } }, { area: { path: 'land' } }), []);
  assert.equal(classPathFaults({ area: { path: 'land' } }, { area: {} }).length, 1);
});

test('registry: a shared subject is written by its home museum', () => {
  const of = (recs: { id: string; own?: string }[], slug: string, more: { home?: string | null; also?: string[] } = {}) =>
    registryFaults(recs, [{ id: 'person/shared', home: 'christianity', also: ['judaism'], ...more }], slug).faults.map((f) => f.message).join();
  assert.equal(of([{ id: 'person/shared', own: 'christianity' }, { id: 'person/other' }], 'judaism'), '');
  assert.match(of([{ id: 'person/shared' }], 'judaism'), /must carry own "christianity"/);
  assert.equal(of([{ id: 'person/shared' }], 'christianity'), '');
  assert.match(of([{ id: 'person/shared', own: 'judaism' }], 'christianity'), /home is this museum/);
  // A museum that the list does not name may leave the subject out.
  assert.equal(of([], 'hinduism'), '');
  // Without a home, each museum tells the subject as its own.
  assert.equal(of([{ id: 'person/shared' }], 'judaism', { home: null }), '');
  assert.match(of([{ id: 'person/shared', own: 'im' }], 'judaism', { home: null }), /without a home/);
});

test('registry: a record that is not written yet waits, whatever else the museum has of the class, and the launch asks for it', () => {
  const subjects = [{ id: 'state/shared', home: 'christianity', also: ['judaism'] }, { id: 'state/no-home', home: null, also: ['judaism'] }];
  const of = (slug: string, recs: { id: string; own?: string }[] = [{ id: 'state/other' }]) => { const { faults, waiting } = registryFaults(recs, subjects, slug); return { faults: faults.length, waiting: waiting.map((w) => w.message).join('\n') }; };
  assert.equal(of('christianity').faults, 0);
  assert.match(of('christianity').waiting, /^state\/shared .*home is this museum, and the museum has no record of it$/);
  assert.equal(of('judaism').faults, 0);
  assert.match(of('judaism').waiting, /^state\/shared .*no short record of it \(own "christianity"\)\nstate\/no-home .*no short record of it$/);
  assert.deepEqual(of('hinduism'), { faults: 0, waiting: '' });
  // A record that is there and does not say whose it is stays a fault of `museum check`, and does not wait.
  assert.deepEqual(of('judaism', [{ id: 'state/shared' }, { id: 'state/no-home' }]), { faults: 1, waiting: '' });
  assert.ok(CHECKS.sources.includes(registryCheck) && CHECKS.launch.includes(registryLaunchCheck));
});

test('registry: a file that is missing, empty or of another form fails with a message and does not throw', () => {
  assert.match(readSubjects('/nowhere/subjects.json').faults.join(), /has no registry\/subjects\.json/);
  assert.match(readSubjects(import.meta.filename).faults.join(), /is no JSON/);
  const classes = new Set(['state']);
  const faults = (file: unknown) => subjectFaults(file, classes, homeSlugs()).join('; ');
  const good = { id: 'state/x', label: 'X', home: 'christianity', also: ['judaism', 'hinduism'], why: 'Its city', wikidata: null, im: null, live: false };
  const one = (more: object) => faults({ live: [], subjects: [{ ...good, ...more }] });
  assert.equal(one({}), '');
  for (const home of ['buddhism', 'im', null]) assert.equal(one({ home, also: [] }), '');
  for (const file of [null, [], 'x']) assert.match(faults(file), /one JSON object/);
  assert.match(faults({ live: [] }), /no list "subjects"/);
  assert.match(faults({ live: [], subjects: [] }), /is empty/);
  assert.match(faults({ live: [], subjects: [], none: ' ' }), /is empty/);
  assert.equal(faults({ live: [], subjects: [], none: 'nothing is shared yet' }), '');
  assert.match(faults({ live: [], subjects: [good], none: 'nothing' }), /the list holds some/);
  for (const country of ['egypt', 'turkey']) assert.match(one({ home: country }), /is no museum of the family/);
  assert.match(faults({ subjects: [good] }), /"live" must be a list/);
  assert.match(faults({ live: ['islam'], subjects: [good] }), /names "islam"/);
  assert.match(faults({ live: [], subjects: [good, good] }), /twice/);
  assert.match(one({ class: 'state' }), /"class" is no key/);
  assert.match(one({ id: 'dynasty/x' }), /"dynasty" is no class/);
  assert.match(one({ id: 'ottoman-empire' }), /must be <class>\/<slug>/);
  assert.match(one({ id: 'state/Bad Slug' }), /no legal slug/);
  assert.match(one({ home: 'islam' }), /the home "islam" is no museum/);
  assert.match(one({ home: 'testland' }), /is no museum/);
  assert.match(one({ also: ['france'] }), /names "france"/);
  assert.match(one({ also: ['christianity'] }), /names the home/);
  assert.match(one({ wikidata: 'Turkey' }), /"wikidata" must be null/);
  assert.match(faults({ live: [], subjects: [{ ...good, wikidata: 'Q1' }, { ...good, id: 'state/y', wikidata: 'Q1' }] }), /state\/y: "wikidata" is Q1, which state\/x has already/);
  assert.match(one({ live: 'yes' }), /"live" must be true or false/);
  assert.match(one({ live: true }), /"live" is true, and its home "christianity" is not in the list/);
  assert.equal(faults({ live: ['christianity'], subjects: [{ ...good, live: true }] }), '');
  const { why: _, ...without } = good;
  assert.match(faults({ live: [], subjects: [without] }), /"why" is missing/);
});

test('registry: the file of the engine is well formed, and the live museums are those of countries.json', () => {
  const { subjects, faults } = readSubjects(REGISTER);
  assert.deepEqual(faults, []);
  const ids = subjects!.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids, [...ids].sort());
  const read = (name: string) => JSON.parse(readFileSync(join(import.meta.dirname, '..', 'registry', name), 'utf8'));
  const { museums, sisters } = read('countries.json') as Record<string, { slug: string; live: boolean }[]>;
  assert.deepEqual(read('subjects.json').live.sort(), [...museums!, ...sisters!].filter((m) => m.live).map((m) => m.slug).sort());
});

const BANDS: Design = { themes: {
  light: { surfaces: [{ name: 'limestone', ground: '#F3EEE2', text: ['#23201C', '#1D6746'], ui: ['#857C6D'] }, { name: 'basalt', ground: '#1b1c1e', text: ['#f0ece2'], ui: ['#8d8a84'] }] },
  dark: { surfaces: [{ name: 'ground', ground: '#101113', text: ['#f0ece2'], ui: ['#8d8a84'] }] },
} };
const surface = (more: object): Design => ({ themes: { ...BANDS.themes, dark: { surfaces: [{ name: 'ground', ground: '#101113', text: ['#f0ece2'], ui: ['#8d8a84'], ...more }] } } });

test('contrast: one theme may have a light surface and a dark one, and each colour is measured on its own ground', () => {
  assert.deepEqual(surfaceProblems(BANDS), []);
  assert.match(surfaceProblems(surface({ text: ['#6a6a6a'] })).join(), /^dark, the surface "ground": the text colour #6a6a6a on #101113 is 3\.\d\d:1; it needs 4\.5:1$/);
  assert.deepEqual(surfaceProblems(surface({ ui: ['#6a6a6a'] })), [], 'what is no word needs 3:1');
  assert.match(surfaceProblems(surface({ ui: ['#333333'] })).join(), /the ui colour #333333 .* needs 3:1/);
});

test('contrast: both themes state at least one whole surface', () => {
  assert.equal(surfaceProblems({}).length, 2);
  assert.match(surfaceProblems({ themes: { light: BANDS.themes!.light!, dark: { surfaces: [] } } }).join(), /^the theme "dark" has no surface/);
  assert.match(surfaceProblems({ themes: { light: BANDS.themes!.light! } }).join(), /^the theme "dark" has no surface/);
  assert.match(surfaceProblems(surface({ ground: 'black' })).join(), /"black" is not a six-digit colour/);
  assert.match(surfaceProblems(surface({ text: undefined })).join(), /a surface is \{/);
  assert.match(surfaceProblems(surface({ txt: [] })).join(), /"txt" is no key/);
  assert.match(surfaceProblems(surface({ text: [] })).join(), /names no colour of text/);
});

test('contrast: a colour that no surface of its theme names is found, with its file and its line', () => {
  const faults = (css: string) => undeclaredColours([{ file: 'site/styles/a.css', css }], BANDS);
  const themes = ':root { --bg: #f3eee2; --ink: #23201c; }\n@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #101113; --ink: #f0ece2; } }\n:root[data-theme="dark"] { --bg: #101113; --ink: #f0ece2; }\n';
  assert.deepEqual(faults(`${themes}a { color: var(--ink); background: transparent; border: 1px solid currentColor; }`), []);
  // A custom property, in the theme where it stands.
  assert.deepEqual(faults(themes.replace(/--ink: #f0ece2; \}$/m, '--ink: #abcdef; }')).map((p) => [p.file, p.line, p.message.slice(0, 45)]), [['site/styles/a.css', 3, 'dark: the colour #abcdef of --ink is in no su']]);
  // A literal in a plain rule holds in both themes; one that the dark theme replaces holds in the light one alone.
  assert.deepEqual(faults('/* a\n note */\n.x { color: #1d6746 }').map((p) => [p.line, p.message.slice(0, 5)]), [[3, 'dark:']]);
  assert.deepEqual(faults('.x { color: #1d6746 }\n[data-theme="dark"] .x { color: #f0ece2 }'), []);
  assert.equal(faults('.x { color: #1d6746 }\n[data-theme="dark"] .y { color: #f0ece2 }').length, 1);
  // Every way to write a colour: a name, a short form, a function, a part of a shadow; what cannot be measured is refused.
  for (const [css, said] of [['color: tomato', 'tomato'], ['color: #abc', '#aabbcc'], ['color: rgb(1 2 3)', '#010203'], ['box-shadow: 0 1px 2px #00000033', '#00000033'], ['background: linear-gradient(#123456, transparent)', '#123456'], ['color: color-mix(in srgb, var(--a) 40%, #fff)', 'color-mix(in srgb, var(--a) 40%, #fff)']] as const) {
    assert.ok(faults(`.x { ${css} }`).every((p) => p.message.includes(`the colour ${said} of`)) && faults(`.x { ${css} }`).length === 2, css);
  }
  assert.deepEqual(faults('.x { font-family: Tan, "Red"; background: url(#abc); mask: linear-gradient(#000, transparent); color: #0000 } @media print { .x { color: #000 } }'), []);
  assert.deepEqual(coloursIn('color', 'RGBA(255, 255, 255, 1)'), ['#ffffff']);
});

const NO_MARKS = { wikidata: [], records: [], entities: [] } as unknown as Parameters<typeof missingFlags>[1];
const media = (more: object) => ({ id: 'media/x', kind: 'image', label: 'A bowl', ...more }) as Parameters<typeof missingFlags>[0][number];

test('depiction: a second look finds an unflagged picture by words that the flag does not come from', () => {
  // In each place where a holder writes: the title, the description, another title, a tag, a subject term.
  const skull = [{ label: 'A skull from the test cave' }, { desc: 'Two skeletons, in the ground' }, { names: [{ t: 'Trophy head', lang: 'en' }] },
    { facts: [{ k: 'tags', v: 'human bones' }] }, { x: { subjects: ['pottery', 'corpses'] } }];
  for (const more of skull) assert.deepEqual(candidates(media(more)).map((c) => c.flag), ['human-remains'], JSON.stringify(more));
  for (const more of [{ label: 'The Nativity' }, { desc: 'A miniature with Moses' }, { facts: [{ k: 'subject terms', v: 'Buraq' }] }]) {
    assert.deepEqual(candidates(media(more)).map((c) => c.flag), ['prophet-depiction'], JSON.stringify(more));
  }
  // A building that bears a holy name shows nobody, and a plain bowl is a plain bowl.
  for (const more of [{ label: 'Church of the Virgin Mary' }, { label: 'The Prophet’s Mosque' }, {}]) assert.deepEqual(candidates(media(more)), [], JSON.stringify(more));
});

test('depiction: a hit stands until the picture is flagged, or cleared by name', () => {
  const hit = media({ label: 'A skull from the test cave' });
  assert.match(missingFlags([hit], NO_MARKS)[0]!.message, /media\/x should carry the flag human-remains/);
  assert.deepEqual(missingFlags([{ ...hit, flags: ['human-remains'] }], NO_MARKS), []);
  assert.deepEqual(missingFlags([hit], NO_MARKS, new Set(['media/x human-remains'])), []);
  assert.equal(missingFlags([hit], NO_MARKS, new Set(['media/x prophet-depiction'])).length, 1, 'a hit is cleared for its own flag only');
});

test('depiction: a picture takes after its object, and after a person who is never shown', () => {
  const object = { id: 'object/o', kind: 'human-remains', label: 'A burial', img: ['media/x'], flags: ['human-remains'] } as Parameters<typeof missingFlags>[0][number];
  assert.deepEqual(missingFlags([object, media({})], NO_MARKS).map((x) => x.id), ['media/x']);
  const person = { id: 'person/p', kind: 'person', label: 'A', flags: ['no-depiction'] } as Parameters<typeof missingFlags>[0][number];
  assert.match(missingFlags([person, media({ rel: [['depicts', 'person/p']] })], NO_MARKS)[0]!.message, /prophet-depiction: it is a picture of person\/p/);
});

test('sources: a statement leaves out its source only when the record has exactly one', () => {
  const known = new Set(['source/a', 'source/b']);
  const rec = (src: string[], s?: number): Rec => {
    const at = s === undefined ? {} : { s };
    return { id: 'place/x', kind: 'town', label: 'X', names: [{ t: 'Eks', lang: 'fr', ...at }], facts: [{ k: 'height', v: 1, ...at }], rel: [['near', 'place/y', { ...at }]],
      stops: [{ t: 'A stop', ...at }], start: { y: 1, ...at }, end: { y: 2, ...at }, src: src.map((id) => ({ id })), prov: { by: 'test', v: 1 } };
  };
  assert.deepEqual(sourceFaults(rec(['source/a']), known), []);
  assert.deepEqual(sourceFaults(rec(['source/a', 'source/b'], 1), known), []);
  // Each of the six kinds of statement is asked, and each fault names its statement.
  const open = sourceFaults(rec(['source/a', 'source/b']), known);
  assert.deepEqual(open.map((m) => /: the (name|fact|edge|stop|date "start"|date "end")/.exec(m)?.[1]), ['name', 'fact', 'edge', 'stop', 'date "start"', 'date "end"']);
  assert.ok(open.every((m) => /names no source, and the record has 2/.test(m)));
  // A number that is there is held to the list, also with one source.
  assert.equal(sourceFaults(rec(['source/a'], 1), known).length, 6);
  assert.equal(sourceFaults(rec(['source/a', 'source/b'], 2), known).length, 6);
  assert.match(sourceFaults(rec(['source/a', 'source/c'], 0), known).join(), /source\/c does not exist/);
  assert.match(sourceFaults(rec([]), known).join(), /no source/);
});

test('sources: the description, the position, the identifiers, the tie and the texts in x follow the same rule', () => {
  const known = new Set(['source/a', 'source/b']);
  const rec = (n: number, x: Record<string, unknown> = {}): Rec => ({ id: 'place/x', kind: 'town', label: 'X', desc: 'A town.', tie: 'It traded with Testland.', geo: [1, 2], ext: { wikidata: 'Q1', geonames: '2' },
    x: { summary: 'A long text.', chapter_lines: { 'period/one': 'A line.' }, unit: 'u', ...x }, src: ['source/a', 'source/b'].slice(0, n).map((id) => ({ id })), prov: { by: 'test', v: 1 } });
  assert.deepEqual(sourceFaults(rec(1), known), []);
  const open = sourceFaults(rec(2), known);
  assert.deepEqual(open.map((m) => /: the (\w+)(?: "tie"| "ext"| of the chapters)? names no source/.exec(m)?.[1]), ['description', 'line', 'position', 'identifiers', 'summary', 'lines']);
  const all = { desc: 0, tie: 1, geo: 1, ext: 0, summary: 0, chapter_lines: 1 };
  assert.deepEqual(sourceFaults(rec(2, { s: all }), known), []);
  // One number for each identifier and each line, a sentence from two sources, and the two older keys.
  assert.deepEqual(sourceFaults(rec(2, { s: { ...all, desc: [0, 1], ext: { wikidata: 0, geonames: 1 }, chapter_lines: { 'period/one': 0 } } }), known), []);
  assert.deepEqual(sourceFaults(rec(2, { ds: 0, gs: 1, s: { tie: 1, ext: 0, summary: 0, chapter_lines: 1 } }), known), []);
  // The markers in a summary name its sources.
  assert.deepEqual(sourceFaults(rec(2, { summary: 'A text {cite:a p.1}.', s: { ...all, summary: undefined } }), known), []);
  for (const [s, says] of [
    [{ ...all, desc: 2 }, /the description points to source 2/], [{ ...all, desc: [0, 5] }, /the description points to source 5/], [{ ...all, desc: [] }, /the description points to source/], [{ ...all, geo: '1' }, /the position points to source 1/],
    [{ ...all, ext: { wikidata: 0 } }, /"geonames", names no source/], [{ ...all, ext: { wikidata: 0, geonames: 1, viaf: 1 } }, /"viaf", which the record does not have/], [{ ...all, label: 0 }, /x\.s names the field "label"/], [3, /x\.s is no list/],
  ] as const) assert.match(sourceFaults(rec(2, { s }), known).join('\n'), says);
  // A number is held to the list in a record with one source, too.
  assert.match(sourceFaults(rec(1, { s: { desc: 1 } }), known).join(), /points to source 1, and the record has 1/);
});

test('sources: a source record has a title, and a way to find the source again', () => {
  const rec = (more: Partial<Rec>): Rec => ({ id: 'source/x', kind: 'book', label: 'A History of Testland', src: [{ id: 'source/x' }], prov: { by: 'test', v: 1 }, page: 'https://book.example/', ...more });
  assert.deepEqual(sourceRecordFaults(rec({})), []);
  for (const label of ['', ' ', '—', '1234', '12/3', 'Untitled', '[untitled]', 'Untitled 3', 'Unknown', 'n/a', 'N.A.', 'Sans titre', 'Sans-titre', 'Inconnu', 'بدون عنوان', 'بِدُون عُنوان', 'غير معروف', 'مجهول', '١٢٣', 'İsimsiz', 'Başlıksız', 'BAŞLIKSIZ', 'Adsız', 'Bilinmiyor', 'Tanpa judul', 'بی عنوان', 'بی‌عنوان', 'نامعلوم', 'Без названия', 'Неизвестный', 'Ohne Titel', 'Sin título', 'Senza titolo', 'ללא כותרת', 'Χωρίς τίτλο']) {
    assert.match(sourceRecordFaults(rec({ label })).join(), /is no title/, JSON.stringify(label));
    if (label.trim()) assert.match(sourceRecordFaults(rec({ names: [{ t: label, lang: 'x' }] })).join(), /is no title; leave it out/, JSON.stringify(label));
  }
  for (const label of ['The Unknown Soldier', '1001 Nights', 'الأعلام', 'المجهول في التاريخ', 'Unknown Egypt', 'Title Deeds of Testland', '1984: a novel', 'تاريخ']) assert.deepEqual(sourceRecordFaults(rec({ label })), [], label);
  const bare = (more: Partial<Rec>) => sourceRecordFaults(rec({ page: undefined, ...more }));
  const facts = (...f: [string, string | number][]) => ({ facts: f.map(([k, v]) => ({ k, v })) });
  for (const good of [{ src: [{ id: 'source/x', url: 'https://book.example/1' }] }, facts(['holder', 'Test Library'], ['shelf mark', 'Or. 12']), facts(['archive', 'Test Archive'], ['call number', 17]), { ...facts(['shelf mark', 'Or. 12']), rel: [['held_by', 'holder/test']] as Rec['rel'] },
    facts(['author', 'A. Writer'], ['year', 1920]), facts(['publisher', 'Test Press'], ['year', '1920–1925']), { ...facts(['author', 'A. Writer']), start: { y: 1920 } }]) assert.deepEqual(bare(good as Partial<Rec>), [], JSON.stringify(good));
  for (const poor of [{}, { page: '' }, { page: 'book.example' }, { page: 'file:///a.pdf' }, { page: 'http://localhost/a' }, { src: [{ id: 'source/other', url: 'https://other.example/' }] }, facts(['holder', 'Test Library']), facts(['shelf mark', 'Or. 12']), facts(['holder', 'unknown'], ['shelf mark', 'Or. 12']), facts(['holder', 'Test Library'], ['shelf mark', 'n/a']),
    facts(['author', 'A. Writer']), facts(['year', 1920]), facts(['author', 'Unknown'], ['year', 1920]), facts(['author', 'A. Writer'], ['year', 'unknown'])]) assert.match(bare(poor as Partial<Rec>).join(), /nobody can find this source again/, JSON.stringify(poor));
});

test('schema: a date names only a calendar that the engine can show', () => {
  for (const cal of [undefined, ...CALENDARS]) assert.equal(dateProblem({ y: 1500, m: 1, d: 2, p: 'day', ...(cal ? { cal } : {}) }, 'start'), null);
  // The page has a name for each one that is not the common one.
  for (const cal of CALENDARS) if (cal !== 'gregorian') assert.ok(hasString(`date.calendar.${cal}`), cal);
  for (const cal of ['hijri', 'Julian', 'rumi', '']) assert.match(dateProblem({ y: 1500, cal }, 'start')!, /is no calendar that the engine can show/, cal);
});

test('schema: a museum that copies official texts names the law and its source', () => {
  const law = { law: 'Test Law 1, article 2', law_source: 'https://law.example/1' };
  assert.deepEqual(officialFaults([], {}, new Set()), []);
  assert.equal(officialFaults(['work/x'], schema<{ classes: Record<string, object> }>('licences').classes.official!, new Set()).length, 2, 'the base list of the engine names no law');
  assert.deepEqual(officialFaults(['work/x'], law, new Set()), []);
  assert.deepEqual(officialFaults(['work/x'], { ...law, law_source: 'source/law' }, new Set(['source/law'])), []);
  assert.match(officialFaults(['work/x'], { ...law, law: ' ' }, new Set()).join(), /names no law/);
  assert.match(officialFaults(['work/x'], { ...law, law_source: 'source/law' }, new Set()).join(), /neither an https address nor a record/);
  // The museum adds the two keys to the base class; it does not write the class again.
  const own = mergeSchema<{ classes: Record<string, object> }>('licences', schema('licences'), { classes: { official: law } });
  assert.deepEqual(officialFaults(['work/x'], own.classes.official!, new Set()), []);
});
