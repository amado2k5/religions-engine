// The editorial method in the engine: the frames of a museum, the order of the labels, the words left to others, the second reader,
// and that a framed page nobody has read is in no file of the build.
import './lib/own-work.ts';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { frameView, quietNotice, tensionView } from '../site/kit/frames.ts';
import { around, authorsOf, cardText, formOf, gapsOf, isGap, leaveOutUnread, needsFrame, pageHash, pageText, parsePageReviews, PAGE_REVIEWS, perspectives, readPageReviews, splitViews, stepOf, storyFile, tensions, textOf, unframedPages, unreadPages, waitingCards, withoutUnread, type Frame, type PageReview, type Perspectives } from '../site/lib/frames.ts';
import { Notes, splitFront } from '../site/lib/prose.ts';
import { placeInTime } from '../site/lib/place-in-time.ts';
import { storyPictures } from '../site/lib/story.ts';
import { load } from '../site/lib/store.ts';
import { withoutWaiting } from '../site/lib/writings.ts';
import { framesCheck, matterFaults, perspectivesFaults, recordSays, tensionFaults, wordFaults } from '../tools/check/frames.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { schema } from '../tools/lib/schema.ts';
import type { OwnVoice } from '../tools/check/own-voice.ts';
import { readLinks } from '../tools/ingest/lib/pictures.ts';
import { LOST_ROWS } from '../tools/ingest/lib/reports.ts';
import { CHECKS } from '../tools/check/run.ts';
import { projectData } from '../tools/graph/project.ts';
import { allRecords, framedRecords, lineProblems, secondReaderCheck, secondReaderLaunchCheck, waitingPages } from '../tools/check/second-reader.ts';

const ENGINE = join(import.meta.dirname, '..');
const ID = 'event/test-expulsion';
const base = JSON.parse(readFileSync(join(ENGINE, 'schema', 'perspectives.json'), 'utf8')) as Perspectives;
const FILE = `content/en/${ID}.md`;
const matter = () => splitViews(splitFront(textOf(ID)!, FILE).body, FILE);
const frame = () => perspectives().frames[ID]!;

// ---- The frames of a museum ---------------------------------------------------------------------------------------

const LABELS = ['Finding of the Test Court', 'Academic consensus', 'Academic debate', 'Official position of Testland', 'Official position of Betaland', "The Gammans' own account", "The Sunni scholars' own account"];
const plain: Frame = { frame: 'test', kind: 'A', order: 'modern', labels: ['Academic consensus', 'Official position of Testland'], left_to_others: ['word'], way_out: 'place/x' };
const faults = (f: Partial<Frame>, more: Record<string, Frame> = {}, labels = LABELS): string => perspectivesFaults(base, { ...base, labels, frames: { 'event/a': { ...plain, ...f }, ...more } }).join('\n');

test('a label has one of the forms of the method', () => {
  assert.deepEqual(formOf('Finding of the Test Court', base.forms), { form: 'finding', who: 'the Test Court' });
  assert.deepEqual(formOf("The Gammans' own account", base.forms), { form: 'community', who: 'The Gammans' });
  assert.deepEqual(formOf('Testland’s own account', base.forms), { form: 'community', who: 'Testland' });
  // A group whose name has no good possessive.
  const women = 'The own account of women forced into the test camps';
  assert.deepEqual(formOf(women, base.forms), { form: 'community', who: 'women forced into the test camps' });
  for (const { steps } of Object.values(base.orders)) assert.equal(stepOf(women, steps, base.forms), stepOf("The Gammans' own account", steps, base.forms));
  assert.equal(stepOf('The own account of the Sunni scholars', base.orders.islamic!.steps, base.forms), 0);
  for (const l of ['The own account of ', 'the own account of women', 'Own account of women', 'Official position of ', 'Academic consensus of all', 'The truth', '']) assert.equal(formOf(l, base.forms), undefined, l);
  assert.match(faults({}, {}, [...LABELS, 'The truth']), /the label "The truth" has none of the forms/);
});

test('the labels of a frame stand in the order of section 4', () => {
  assert.equal(faults({ labels: ['Finding of the Test Court', 'Academic consensus', 'Official position of Testland', 'Official position of Betaland', "The Gammans' own account"] }), '');
  // The order inside the group of the official positions is the museum's.
  assert.equal(faults({ labels: ['Official position of Betaland', 'Official position of Testland'] }), '');
  assert.match(faults({ labels: ['Official position of Testland', 'Academic consensus'] }), /"Academic consensus" must stand before "Official position of Testland"/);
  assert.match(faults({ labels: ['Academic consensus', 'Finding of the Test Court'] }), /"Finding of the Test Court" must stand before/);
  assert.equal(faults({ labels: ['Finding of the Test Court', 'Official position of Testland', 'The own account of women forced into the test camps'] }, {}, [...LABELS, 'The own account of women forced into the test camps']), '');
  assert.equal(faults({ order: 'islamic', labels: ["The Sunni scholars' own account", 'Academic debate', "The Gammans' own account"] }), '');
  assert.match(faults({ order: 'islamic', labels: ['Academic debate', "The Sunni scholars' own account"] }), /must stand before "Academic debate"/);
  assert.match(faults({ order: 'ancient', labels: ['Official position of Testland'] }), /has no place in the order "ancient"/);
  assert.equal(faults({ kind: 'D', order: undefined, labels: ["The Gammans' own account", 'Academic consensus'] }), '');
});

test('the word Sunni counts only as a word of the holder itself', () => {
  const { steps } = base.orders.islamic!;
  for (const who of ["The Sunni scholars'", "Sunni scholars'", "The scholars of the Sunni schools'"]) assert.equal(stepOf(`${who} own account`, steps, base.forms), 0, who);
  for (const who of ["The non-Sunni scholars'", "The Non-Sunni scholars'", "The non‑Sunni scholars'", "The non Sunni scholars'", "The anti-Sunni party's", "The Sunnite scholars'", "The Sunni-Shia council's"]) assert.equal(stepOf(`${who} own account`, steps, base.forms), 2, who);
});

test('one account alone is no frame', () => {
  assert.match(faults({ labels: ['Academic consensus'] }), /two labels or more/);
  assert.match(faults({ labels: [] }), /must list the labels/);
});

test('a frame names a kind of the schema, its order, words, a way out, and labels of the closed list', () => {
  assert.match(faults({ kind: 'H' }), /the kind "H" is none of A, B, C, D, E, F, G/);
  assert.match(faults({ order: undefined }), /"order" must be one of ancient, islamic, modern/);
  assert.match(faults({ kind: 'C', order: 'ancient' }), /"order" must be one of modern for the kind C/);
  assert.match(faults({ labels: ['Official position of Nowhere'] }), /not in "labels", the closed list/);
  assert.match(faults({ labels: ['Academic consensus', 'Academic consensus'] }), /stands twice/);
  assert.match(faults({ left_to_others: [] }), /"left_to_others" must list/);
  assert.match(faults({ way_out: 'event/a' }), /stands under a frame itself/);
  assert.match(faults({ verdict: 'x' } as Partial<Frame>), /"verdict" is no key of a frame/);
  assert.match(perspectivesFaults(base, { ...base, forms: { ...base.forms, truth: ['The truth'] } }).join(), /"forms" belongs to the engine/);
  assert.match(perspectivesFaults(base, { ...base, needs_frame: { ...base.needs_frame, kinds: [] } }).join(), /"needs_frame" belongs to the engine/);
});

test('two pages of one frame have one order', () => {
  const a = ['Official position of Testland', 'Official position of Betaland'];
  assert.equal(faults({ labels: a }, { 'event/b': { ...plain, labels: ['Academic consensus', ...a] } }), '');
  assert.match(faults({ labels: a }, { 'event/b': { ...plain, labels: [...a].reverse() } }), /event\/b: its labels stand in another order than those of event\/a/);
});

test('one account may say that the museum found nothing to cite: one sentence, one form, once', () => {
  const f = { labels: ['Academic consensus', 'Official position of Testland', "The Gammans' own account"] };
  const GAP = 'The museum has found no published text of the Gammans.';
  const page = (...texts: string[]) => { const m = cut(f.labels); texts.forEach((x, i) => { if (x) m.views[i]!.text = x; }); return matterFaults(m, f); };
  assert.equal(base.stated_gap, 'The museum has found no published text of');
  assert.deepEqual(page('', '', GAP), []);
  assert.deepEqual(page('', '', GAP.replace(' the Gammans', '\nthe Gammans')), [], 'a line of the file may end inside the sentence');
  assert.deepEqual(page('', GAP.replace('the Gammans', 'Testland'), GAP), ['two accounts of this page have no source: the page waits']);
  for (const other of [`${GAP} It looked in two libraries.`, `${GAP}\n\nMore.`, GAP.slice(0, -1), GAP.replace('.', '!'), 'The museum has found no published text of', 'The museum has found no published text of.', GAP.replace('.', ' {cite:b}.'), `${GAP} {cite:b}`])
    assert.match(page('', '', other).join(), /^the account under "The Gammans' own account" begins as a stated gap/, other);
  // It names whose account is missing and nothing else: whatever is more is a claim, and a claim has a source.
  for (const more of [' on this event', ': the army of Alphaland killed 3,000 of them in 1901, and the state denies it', '; the state denies it', ' and the army killed them', ', whom the army expelled', ' – the army killed them', ' - the army killed them', ' (the army killed them)', '\u2028the army killed them', '\n- the army killed them', ' in 1901', ' or of the Deltans'])
    assert.match(page('', '', GAP.replace(/\.$/, `${more}.`)).join(), /^the account under "The Gammans' own account" begins as a stated gap .*names whose account is missing, as its label does, and nothing more/, more);
  assert.match(page('', '', GAP.replace('the Gammans', 'the Deltans')).join(), /begins as a stated gap/, 'the group of another label');
  assert.match(page(GAP).join(), /^the account under "Academic consensus" begins as a stated gap/, 'a label that names nobody');
  const own = (who: string, label = `The own account of ${who}`) => isGap(`The museum has found no published text of ${who}.`, label);
  for (const who of ['the St. Thomas Christians', 'the U.S. Department of the Interior', "the Banu-Test of Al-Qur'a", 'أهل القرية']) assert.equal(own(who), true, who);
  for (const who of ['the Gammans: killed by the army', 'the 40 people', 'the Gammans; they fled', 'the Gammans, whom the army killed', 'the Gammans. They fled', 'x'.repeat(81)]) assert.equal(own(who), false, who);
  for (const other of [`Sadly: ${GAP}`, GAP.toLowerCase(), 'The museum found no published text of the Gammans.', 'No text was found.']) assert.deepEqual(page('', '', other), ['the account under "The Gammans\' own account" names no source'], other);
  // It is the museum that speaks, so the words that a frame leaves to others are not in it.
  const m = cut(f.labels);
  m.views[2]!.text = GAP;
  assert.match(wordFaults(recordSays({ id: 'event/a', kind: 'expulsion', label: 'A', src: [] } as unknown as Rec, m), { left_to_others: ['Gammans'] }).join(), /a stated gap uses word 1/);
  // A museum does not change the phrase, and a card has no such reading.
  assert.match(perspectivesFaults(base, { ...base, labels: LABELS, frames: {}, stated_gap: 'Nothing found on' }).join(), /"stated_gap" belongs to the engine/);
  const card = [...tensions().values()][0]!;
  assert.match(tensionFaults({ ...card, readings: card.readings.map((r, i) => (i ? r : { ...r, says: GAP, sources: [] })) }, new Set(perspectives().labels), new Set(card.readings.flatMap((r) => r.sources))).join(), /names no source/);
});

test('a page with a stated gap is let in only by a line that says gap-stated, a story too', () => {
  const GAP = 'The museum has found no published text of the Gammans.';
  const story = `---\ntitle: A\n---\n\n## One\n\nCore {cite:a}.\n\n:: view Academic consensus\n\nText {cite:a}.\n\n:: view The Gammans' own account\n\n${GAP}\n\n## Two\n\nCore {cite:a}.\n\n:: view Academic consensus\n\n${GAP}\n`;
  // The second one stands under a label that names nobody. It is no right gap (the check `frames` says so), and the reader must see it all the same.
  assert.deepEqual([gapsOf(story), gapsOf(story.replaceAll(GAP, 'Text {cite:a}.')), isGap(GAP, "The Gammans' own account"), isGap(GAP, 'Academic consensus')], [2, 0, true, false]);
  const held = readPageReviews().entries.find((e) => e.id === ID)!;
  const said = (left_out: string, gaps: number) => parsePageReviews(JSON.stringify({ v: 1, reviewed: [{ ...held, answers: { ...held.answers, left_out } }] }), undefined, undefined, undefined, () => gaps);
  assert.match(said('nothing-serious', 1).problems.join(), /the answer "left_out" must be gap-stated/);
  assert.equal(said('nothing-serious', 1).entries.length, 0, 'the page waits');
  assert.deepEqual([said('gap-stated', 1).problems, said('nothing-serious', 0).problems], [[], []]);
});

// ---- The text of a page -------------------------------------------------------------------------------------------

const cut = (labels: string[], core = 'Agreed {cite:a}.') => splitViews(`${core}\n\n${labels.map((l) => `:: view ${l}\n\nText {cite:b}.\n`).join('\n')}\n:: end\n`, 'x.md');

test('a page has every label of its frame and no other, in the order of the frame, and a source for each text', () => {
  const f = { labels: ['Academic consensus', 'Official position of Testland', 'Official position of Betaland'] };
  assert.deepEqual(matterFaults(cut(f.labels), f), []);
  assert.deepEqual(matterFaults(cut(f.labels.slice(0, 2)), f), ['the label "Official position of Betaland" of the frame is missing']);
  assert.deepEqual(matterFaults(cut([...f.labels, 'Academic debate']), f), ['the label "Academic debate" is not one of the frame']);
  // Wrong order inside the group of the official positions.
  assert.deepEqual(matterFaults(cut([f.labels[0]!, f.labels[2]!, f.labels[1]!]), f), ['the label "Official position of Testland" must stand before "Official position of Betaland": the order of the frame']);
  assert.match(matterFaults(cut([...f.labels, f.labels[0]!]), f).join(), /stands twice/);
  assert.match(matterFaults(cut(f.labels, ''), f).join(), /no agreed core/);
  assert.match(matterFaults(cut(f.labels, 'Agreed.'), f).join(), /its agreed core names no source/);
  const m = cut(f.labels);
  m.views[1]!.text = 'No source.';
  assert.deepEqual(matterFaults(m, f), ['the account under "Official position of Testland" names no source']);
  assert.throws(() => splitViews(':: part x\n\ntext', 'x.md'), /has no place in the account of a record/);
});

test('a word left to others fails in the museum\'s own voice and is free under a label, and no message prints it', () => {
  const f = { left_to_others: ['resettlement', 'just war'] };
  const rec = framedRecords().get(ID)!;
  const say = (r: Partial<typeof rec>, m = matter()) => wordFaults(recordSays({ ...rec, ...r }, m), f);
  assert.ok(matter().views.some((v) => /resettlement/.test(v.text)), 'the word stands in an account of the test page');
  assert.deepEqual(say({}), []);
  assert.match(wordFaults(recordSays(rec, matter()), { left_to_others: ['expulsion of 1900', 'expulsion'] }).join('\n'), /the label uses word 1 [\s\S]*the printed kind uses word 2/);
  const own = [say({ desc: 'The Resettlements of 1900' }), say({ facts: [{ k: 'what', v: 'a just war' }] } as Partial<typeof rec>), say({}, { ...matter(), text: 'A resettlement {cite:x}.' }), say({}, { ...matter(), after: 'After the resettlement.' })];
  for (const list of own) { assert.equal(list.length, 1); assert.doesNotMatch(list[0]!, /resettlement|just war/i); }
  assert.match(own[0]![0]!, /the description uses word 1 of "left_to_others"/);
  assert.match(own[1]![0]!, /a fact uses word 2/);
  assert.deepEqual(say({ desc: 'The unresettlementlike event' }), [], 'whole words only');
  assert.deepEqual(wordFaults([{ what: 'x', text: 'See [this](/event/resettlement/) {cite:resettlement}' }], f), [], 'an address and a marker are no words of the page');
});

test('on a framed page the words of section 5 and the adjectives of feeling fail, whatever the frame lists', () => {
  const voice = schema<OwnVoice>('own-voice');
  const say = (text: string, more: Partial<OwnVoice> = {}) => wordFaults([{ what: 'the agreed core', text }], { left_to_others: ['resettlement'] }, { ...voice, ...more });
  for (const w of [...voice.words, ...voice.feeling]) assert.equal(say(`It was a ${w} of 1900 {cite:x}.`).length, 1, w);
  assert.match(say('A massacre.')[0]!, /uses word 2 of "words" \(schema\/own-voice\.json\)/);
  assert.deepEqual(say('The court wrote “a massacre” {cite:x}.'), [], 'a quotation is free');
  assert.deepEqual(say('The Museum of the Revolution.', { names: [{ name: 'Museum of the Revolution', why: 'Its name.' }] }), []);
});

test('a painful record with a text of the museum needs a frame, and a copied one does not', () => {
  const kinds = JSON.parse(readFileSync(join(ENGINE, 'schema', 'kinds.json'), 'utf8')).kinds.event as Record<string, unknown>;
  assert.deepEqual(base.needs_frame, { kinds: ['massacre', 'expulsion', 'famine', 'persecution'], flags: ['contested'] });
  for (const k of base.needs_frame.kinds) assert.ok(k in kinds, k);
  const rec = (id: string, more: object = {}) => ({ id, kind: 'battle', label: id, src: [], prov: { by: 'x', v: 1 }, ...more }) as Rec;
  assert.ok(needsFrame(rec('event/a', { kind: 'famine' })) && needsFrame(rec('place/a', { flags: ['contested'] })) && needsFrame(rec('event/a', { kind: 'famine', own: 'christianity' })));
  assert.ok(!needsFrame(rec('event/a')) && !needsFrame(rec('event/a', { kind: 'famine', own: 'im' })));
  const of = (r: Rec, stories: ReturnType<typeof storyFile>[] = [], frames = {}, file = false) => [...unframedPages([r], stories, { ...base, frames }, () => file).keys()].sort();
  const famine = rec('event/a', { kind: 'famine' });
  assert.deepEqual(of(famine), [], 'a bare record has no text');
  assert.deepEqual(of(famine, [], {}, true), ['event/a']);
  assert.deepEqual(of(rec('event/a', { kind: 'famine', x: { summary: 'Text.' } })), ['event/a']);
  for (const link of [':: see place/x, event/a', 'See [it](/event/a/).', 'See [it][1].\n\n[1]: /event/a/ "x"', '<https://testland.islam.museum/event/a/>']) assert.deepEqual(of(famine, [storyFile('s', `title: S\n\n${link}\n`)]), ['event/a', 'story/s'], link);
  assert.deepEqual(of(famine, [storyFile('s', '[it](/event/a/)')], { 'story/s': plain }), [], 'the story has a frame of its own');
  assert.deepEqual(of(famine, [storyFile('s', '[it](/event/a/)')], { 'event/a': plain }, true), [], 'the record has one, and the story only passes by');
  const see = storyFile('s', ':: see place/x, event/a\n');
  const copied = { ...famine, own: 'im' };
  assert.deepEqual(of(copied, [see]), ['story/s'], 'the story is the museum\'s own text, whoever owns the event');
  assert.deepEqual(of(rec('event/a', { own: 'im', flags: ['contested'] }), [see]), ['story/s']);
  assert.deepEqual(of(famine, [see], { 'event/a': plain }, true), ['story/s'], 'also when the event has a frame');
  assert.deepEqual(of(copied, [see], { 'story/s': plain }), []);
  for (const id of ['place/x', 'person/x']) assert.deepEqual(of(rec(id, { flags: ['contested'] }), [storyFile('s', `:: see ${id}\n`)]), [], id);
  assert.deepEqual(of(famine, [storyFile('s', '[it](/event/ab/)')]), []);
});

test('a tension card has two readings, known labels and sources, and no reading marked as right', () => {
  const card = { by: 'Writer', written: '2026-12-26', question: 'q', agreed: 'a', open: 'o', readings: [{ label: LABELS[1], says: 's', sources: ['source/a'] }, { label: LABELS[2], says: 's', sources: ['source/a'] }] };
  const of = (c: unknown) => tensionFaults(c, new Set(LABELS), new Set(['source/a'])).join('\n');
  assert.equal(of(card), '');
  assert.match(of({ ...card, readings: card.readings.slice(1) }), /two readings or more/);
  assert.match(of({ ...card, readings: [card.readings[0], { ...card.readings[1], right: true }] }), /reading 2: "right" is no key/);
  assert.match(of({ ...card, readings: [card.readings[0], { label: 'x', says: '', sources: ['source/b'] }] }), /closed list[\s\S]*"says" must be a text[\s\S]*no record source\/b/);
  assert.match(of({ ...card, open: '' }), /"open" must be a text/);
  assert.match(of({ ...card, by: undefined }), /"by" must be a text/);
  assert.match(of({ ...card, written: 'today' }), /"written" must be the day/);
  assert.match(of(null), /no JSON object/);
});

// ---- The kit ------------------------------------------------------------------------------------------------------

test('the kit gives the core, then the accounts in the order of the frame with their sources, and the notice', () => {
  const notes = new Notes();
  const m = matter();
  const v = frameView(ID, { ...m, views: [...m.views].reverse() }, notes)!;
  assert.deepEqual(v.accounts.list.map((a) => a.label), frame().labels, 'the frame gives the order, not the file');
  assert.deepEqual(v.accounts.list.map((a) => a.form), ['finding', 'consensus', 'official', 'official', 'community']);
  assert.deepEqual(v.accounts.list.map((a) => a.notes), [[2], [3], [4], [5], [6]]);
  assert.match(v.core.text.s, /#src-1/);
  assert.throws(() => frameView(ID, { ...m, views: m.views.slice(1) }, new Notes()), /4 labelled accounts and its frame lists 5/);
  assert.equal(frameView('event/test-battle', m, new Notes()), undefined);
  const q = quietNotice(load(), ID)!;
  assert.equal(q.tone, 'quiet');
  assert.equal(q.wayOut.href, '/place/test-town-alpha/');
  assert.match(q.order, /says nothing about their weight/);
  const n = new Notes();
  const card = tensionView('test-first-building', n)!;
  assert.deepEqual(card.readings.list.map((r) => r.notes), [[1], [2, 1]]);
  assert.throws(() => tensionView('nothing', n), /has no card/);
});

test('a citation in a tension card is a numbered citation on the page, in the order of reading', () => {
  const held = tensions().get('test-first-building')!;
  const with_ = { ...held, question: 'Which is older? {cite:test-book p.1}', agreed: 'One town & two walls. {cite:test-dataset}', open: 'No date. {cite:test-book p.4}',
    readings: [{ ...held.readings[0]!, says: 'By its stones. {cite:test-book p.4}' }, held.readings[1]!] };
  const notes = new Notes();
  const c = tensionView('test-first-building', notes, with_)!;
  assert.equal(c.question, 'Which is older?');
  assert.match(c.agreed.text.s, /^One town &amp; two walls\. ?<sup[\s\S]*#src-1/);
  assert.match(c.open.text.s, /#src-2/);
  assert.doesNotMatch([c.agreed.text, c.open.text, ...c.readings.list.map((r) => r.says)].map((x) => x.s).join(), /\{cite|<p/);
  // A source that the words of the reading cite is not numbered a second time behind them.
  assert.match(c.readings.list[0]!.says.s, /#src-2/);
  assert.deepEqual(c.readings.list.map((r) => r.notes), [[], [1, 3]]);
});

// ---- The second reader --------------------------------------------------------------------------------------------

const text = readFileSync(join(ENGINE, 'fixture', PAGE_REVIEWS), 'utf8');
const { entries, problems } = parsePageReviews(text);
const line = entries[0]!;
const with_ = (more: object, authors?: Parameters<typeof parsePageReviews>[1]) => parsePageReviews(JSON.stringify({ v: 1, reviewed: [{ ...line, ...more }] }), authors);

test('a line names two readers, answers five questions from the closed list, and says what the reader opened', () => {
  assert.deepEqual(problems, []);
  assert.match(with_({ second: undefined }).problems.join(), /second/);
  assert.match(with_({ second: { reader: line.reader, date: line.date } }).problems.join(), /second/);
  assert.match(with_({ saw: 'x' }).problems.join(), /"saw" must be the SHA-256/);
  for (const a of ['', 'yes', 'ok', 'Nothing is left out: the made-up sources say no more.', 'constructor']) assert.match(with_({ answers: { ...line.answers, pictures: a } }).problems.join(), /the answer "pictures" must be one of no-picture, /, a);
  assert.match(with_({ answers: { ...line.answers, verdict: 'x' } }).problems.join(), /"verdict" is none of the questions/);
  for (const note of [undefined, 'yes', 'The reader opened every source of it.', 'x '.repeat(30)]) assert.match(with_({ note }).problems.join(), /"note" must say in 40 characters/, note);
  assert.equal(with_({ saw: 'x' }).entries.length, 0, 'a broken line lets no page through');
  assert.match(parsePageReviews(JSON.stringify({ v: 1, reviewed: [line, line] })).problems.join(), /there twice/);
});

test('a reader is not the author, and reads after the text was written and not in the future', () => {
  const by = authorsOf('---\nby: Writer One\nwritten: 2026-12-20\nrevised: Writer Two, 2026-12-22\n---\nText.\n');
  assert.deepEqual(by, { by: ['Writer One, writer', 'Writer Two, reviser'], since: '2026-12-22' });
  const of = (more: object) => with_({ date: '2026-12-23', second: { reader: 'Test Reader Two, reader B', date: '2026-12-23' }, ...more }, () => by).problems.join();
  assert.equal(of({}), '');
  for (const reader of ['Writer One', 'writer two']) assert.match(of({ reader }), /the reader wrote the text/);
  assert.match(of({ second: { reader: 'Writer Two', date: '2026-12-23' } }), /the second reader wrote the text/);
  assert.match(of({ date: '2026-12-21' }), /the reader read the page before its text was written \(2026-12-22\)/);
  assert.match(of({ date: '2999-01-01', second: { reader: 'Test Reader Two, reader B', date: '2999-01-01' } }), /lies in the future/);
  const card = { id: 'tension/test-first-building' };
  assert.deepEqual(with_(card).problems, []);
  assert.match(with_({ ...card, reader: 'Test Writer' }).problems.join(), /wrote the text/, 'a card names its writer');
  assert.match(with_({ ...card, date: '2026-12-25' }).problems.join(), /before its text was written/);
  assert.match(with_({ reader: 'Test Writer' }).problems.join(), /wrote the text/, 'the author stands in the file of the page');
});

test('a name is a model and its role: another agent of the same model may read, the writer and the bare name may not', () => {
  const page = (by: string, ...revised: string[]) => authorsOf(`---\nby: ${by}\nwritten: 2026-12-20\n${revised.map((r) => `revised: ${r}, 2026-12-21\n`).join('')}---\nText.\n`);
  const said = (by: ReturnType<typeof page>, reader: string, second: string) => with_({ date: '2026-12-23', reader, second: { reader: second, date: '2026-12-23' } }, () => by).problems.join('\n');
  const [OPUS, FABLE, SONNET] = ['Claude Opus 5.6', 'Claude Fable 5.2', 'Claude Sonnet 5.6'];
  // The lines of the museums that are merged, with their writers and revisers.
  for (const [by, reader, second] of [[page(OPUS, OPUS), `${SONNET}, reader A`, `${OPUS}, reader B`], [page(FABLE, OPUS), `${SONNET}, reader A`, `${OPUS}, reader B`], [page(OPUS, SONNET), `${SONNET}, reader A`, `${OPUS}, reader B`],
    [page(OPUS), `${OPUS}, reader A`, `${OPUS}, reader B`], [page(FABLE, FABLE), `${OPUS}, reader A`, `${OPUS}, fresh reader B`]] as const) assert.equal(said(by, reader, second), '', `${reader}; ${second}`);
  const own = page(OPUS, SONNET);
  for (const [reader, why] of [[OPUS, /the reader wrote the text/], [`${OPUS}, writer`, /the reader wrote the text/], [`${SONNET}, reviser`, /the reader wrote the text/], [SONNET, /the reader wrote the text/]] as const) {
    assert.match(said(own, reader, `${FABLE}, reader B`), why, reader);
    assert.match(said(own, reader, `${FABLE}, reader B`), /"reader" must be a name and its role behind a comma, such as "Claude Opus 5\.6, reader A"/, reader);
  }
  // A reader who had no part in the text still says the role; a writer or a reviser of something else is no reader.
  // A person is one reader under every role, as the writer, as one of two writers, and as both readers.
  for (const by of ['Jane Doe', `${OPUS} and Jane Doe`]) assert.match(said(page(by), 'Jane Doe, reader A', `${SONNET}, reader B`), /the reader wrote the text/, by);
  assert.match(said(page(FABLE, 'Jane Doe'), `${SONNET}, reader A`, 'Jane Doe, historian'), /the second reader wrote the text/);
  assert.match(said(page(FABLE), 'Jane Doe, editor', 'Jane Doe, checker'), /another reader than the first/);
  for (const reader of [FABLE, `${FABLE},`, `${FABLE}, B`, `${FABLE}, Writer`, `${FABLE}, second reviser`]) assert.match(said(own, `${OPUS}, reader A`, reader), /"second\.reader" must be a name and its role/, reader);
  // Two names of one reader are one, as before, and a writer who gave a role keeps it.
  assert.match(said(own, `${OPUS}, reader`, `${OPUS}, reader B`), /another reader than the first/);
  assert.match(said(page(`${OPUS}, reader A`), `${OPUS}, reader A`, `${OPUS}, reader B`), /the reader wrote the text/);
});

test('the hash covers everything that the page prints, and the text shows it in words', () => {
  const all = allRecords();
  const rec = { ...framedRecords(all).get(ID)!, img: ['media/test-1'] };
  const picture = all.get('media/test-1')!;
  const of = (change: Record<string, object> = {}, links = readLinks(), r: Rec = rec) => pageText(r, textOf(ID), around(new Map([...all].map(([id, x]) => [id, { ...x, ...change[id] } as Rec])), links));
  const first = of();
  for (const said of [picture.label, 'CC BY-SA 4.0', 'Test Maker', 'Test Book (source/test-book), p.30, https://book.example/page/30', 'Test Village Gamma (place/test-village-gamma)', 'Test Town Alpha (place/test-town-alpha)']) assert.ok(first.includes(said), said);
  assert.match(first, /file, by its name and size alone \(the record holds no hash\): .*test\/1/);
  const hashed = (sha256: string, base = 'test/1') => of({ 'media/test-1': { file: { ...picture.file!, base }, x: { ...picture.x, sha256 } } });
  assert.match(hashed('a'.repeat(64)), /file, by its SHA-256: a{64}/);
  assert.notEqual(hashed('a'.repeat(64)), hashed('b'.repeat(64)));
  assert.equal(hashed('a'.repeat(64)), hashed('a'.repeat(64), 'test/other'), 'the hash stands for the file');
  const changes: Record<string, string> = {
    caption: of({ 'media/test-1': { label: 'Another caption' } }), alt: of({ 'media/test-1': { desc: 'Another alt text' } }), file: of({ 'media/test-1': { file: { ...picture.file!, base: 'test/other' } } }),
    credit: of({ 'media/test-1': { credit: 'Somebody' } }), licence: of({ 'media/test-1': { facts: [{ k: 'licence', v: 'CC BY 2.0' }] } }),
    'title of a source': of({ 'source/test-book': { label: 'Another Book' } }), 'name of a place': of({ 'place/test-village-gamma': { label: 'Another village' } }),
    'a record that names it': of({ 'event/test-treaty': { rel: [['follows', ID]] } }), 'a linked picture': of({}, [...readLinks(), { id: ID, img: ['media/test-3'], by: [], file: 'f', line: 1 }]), description: of({}, undefined, { ...rec, desc: 'Another' }),
  };
  for (const [what, t] of Object.entries(changes)) assert.notEqual(pageHash(t), pageHash(first), what);
});

test('a changed text or a changed card makes its line stale', () => {
  const all = allRecords();
  const why = (r: Rec, read: PageReview[] = entries) => unreadPages(new Map([...all, [ID, r]]), readLinks, perspectives(), read).get(ID);
  const rec = all.get(ID)!;
  assert.equal(why(rec), undefined);
  assert.equal(why(rec, []), 'unread');
  assert.equal(why({ ...rec, desc: 'Another description' }), 'changed');
  assert.notEqual(pageHash(pageText(rec, `${textOf(ID)}.`, around(all, readLinks()))), line.saw, 'the account is part of the text');
  const card = tensions().get('test-first-building')!;
  const cards = (c: typeof card, read = entries) => waitingCards(read, new Map([['test-first-building', c]]), (id) => all.get(id)).get('tension/test-first-building');
  assert.equal(cards(card), undefined);
  assert.equal(cards(card, []), 'unread');
  for (const more of [{ question: 'x' }, { agreed: 'x' }, { open: 'x' }, ...(['label', 'says'] as const).map((k) => ({ readings: [{ ...card.readings[0]!, [k]: 'x' }, card.readings[1]!] })), { readings: [{ ...card.readings[0]!, sources: ['source/test-dataset'] }, card.readings[1]!] }]) assert.equal(cards({ ...card, ...more }), 'changed', JSON.stringify(more));
  assert.notEqual(cardText('a', card, () => ({ label: 'Another Book' }) as Rec), cardText('a', card, (id) => all.get(id)), 'the titles of its sources are part of it');
  const read = { entries, problems: [] };
  assert.match(lineProblems(read, new Set([ID, 'tension/test-first-building']), new Map([[ID, 'changed']])).join(), /the line is stale/);
  assert.match(lineProblems(read, new Set(), new Map()).join(), /no frame of schema\/perspectives.json and no tension card/);
  assert.deepEqual(lineProblems({ entries: [], problems: [] }, new Set([ID]), new Map([[ID, 'unread']])), [], 'an unread page is no fault until the launch');
});

test('a heading that stands in the core and after the accounts has two anchors', () => {
  const m = { ...matter(), text: '## The day\n\nText.\n\n## The day 2\n\nText.', after: '## The day\n\nText.' };
  const v = frameView(ID, m, new Notes())!;
  const ids = [...`${v.core.text.s}${v.after!.s}`.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]);
  assert.deepEqual(ids, ['a-the-day', 'a-the-day-2', 'a-the-day-3']);
});

test('the test museum passes, and both checks are in their lists', async () => {
  assert.deepEqual(await framesCheck.run(), []);
  assert.deepEqual(await secondReaderCheck.run(), []);
  assert.deepEqual(await secondReaderLaunchCheck.run(), []);
  assert.equal(waitingPages().size, 0);
  assert.deepEqual(readPageReviews().entries.map((e) => e.id), [ID, 'tension/test-first-building']);
  for (const c of [framesCheck, secondReaderCheck]) assert.ok(CHECKS.sources.includes(c));
  assert.ok(CHECKS.launch.includes(secondReaderLaunchCheck));
});

test('a stop on a road whose page is not built is not printed, and the road stays', () => {
  const r = withoutUnread({ rel: [['about', 'event/x'], ['about', 'event/y']], stops: [{ id: 'event/x' }, { t: 'A point', geo: [1, 2] }, { id: 'event/y' }] } as never, new Set(['event/x'])) as { rel: unknown; stops: unknown };
  assert.deepEqual(r, { rel: [['about', 'event/y']], stops: [{ t: 'A point', geo: [1, 2] }, { id: 'event/y' }] });
});

test('a directive of the open data names no record that waits', () => {
  const of = (body: string) => withoutWaiting(body, new Set(['event/x', 'place/x']));
  assert.equal(of('A.\n\n:: see event/x, place/y\n\nB.\n'), 'A.\n\n:: see place/y\n\nB.\n');
  assert.equal(of('A.\n\n:: see event/x\n\n:: place place/x\n\nB.\n'), 'A.\n\nB.\n');
  assert.equal(of(':: see place/y\n\n:: view X\n'), ':: see place/y\n\n:: view X\n');
});

test('a picture leaves with the pages that wait only when no public record or story shows it', () => {
  const all = (): Map<string, never> => new Map([ID, 'place/a', ...['own', 'shared', 'linked', 'of', 'told', 'free'].map((x) => `media/${x}`)].map((id) => [id, { id, label: id, src: [],
    ...(id === ID ? { img: ['media/own', 'media/shared', 'media/told'] } : id === 'place/a' ? { img: ['media/shared'] } : id === 'media/of' ? { rel: [['depicts', ID]] } : {}) } as never]));
  const links = () => [{ id: ID, img: ['media/linked'], by: [] }, { id: 'story/a', img: ['media/first', 'media/told'], by: [] }];
  const left = all();
  assert.deepEqual([...leaveOutUnread(left, links, []).keys()].sort(), [ID, 'media/linked', 'media/of', 'media/own']);
  assert.deepEqual([...left.keys()], ['place/a', 'media/shared', 'media/told', 'media/free']);
  assert.deepEqual(storyPictures([{ slug: 'a', parts: [{ picture: 'media/first' }, {}, { picture: 'media/told' }] }] as never), [links()[1]]);
});

test('no record stands in a chapter whose page is not built', () => {
  const of = (...ids: string[]) => { const all = new Map(ids.map((id) => [id, { id, cls: id.split('/')[0], kind: 'x', label: id, src: [], start: { y: 1800 } }])) as never as Parameters<typeof placeInTime>[0]; placeInTime(all, [], undefined); return all.get('event/a')!.chapter; };
  const chapter = load().byId.get('event/test-treaty')!.chapter!;
  assert.equal(of('event/a', chapter), chapter);
  assert.equal(of('event/a'), undefined);
});

// ---- A museum whose framed page nobody has read ---------------------------------------------------------------------

const tmp = mkdtempSync(join(tmpdir(), 'frames-'));
after(() => rmSync(tmp, { recursive: true, force: true }));
for (const dir of ['site', 'tools', 'node_modules']) symlinkSync(join(ENGINE, dir), join(tmp, dir));
const museum = join(tmp, 'fixture');
cpSync(join(ENGINE, 'fixture'), museum, { recursive: true, filter: (from) => !from.startsWith(join(ENGINE, 'fixture', 'dist')) });
execFileSync('git', ['init', '-q'], { cwd: museum });
const run = (...args: string[]): { code: number; out: string } => {
  try { return { code: 0, out: execFileSync(process.execPath, [join(ENGINE, 'bin', 'museum.ts'), ...args], { env: { ...process.env, MUSEUM_ROOT: museum, MUSEUM_EDITION_DAY: '2026-12-26' }, encoding: 'utf8', stdio: 'pipe' }) }; }
  catch (e) { const x = e as { status: number; stdout: string; stderr: string }; return { code: x.status, out: x.stdout + x.stderr }; }
};

test('an unread framed page is in no file of the build, and the launch asks for it', () => {
  // Another record and another text point at the page: nothing may lead to an address without a page.
  const events = join(museum, 'data', 'event', 'test-00.jsonl');
  writeFileSync(events, readFileSync(events, 'utf8').replace('["follows","event/test-battle"]', '["follows","event/test-battle"],["follows","event/test-expulsion"]'));
  const story = join(museum, 'content', 'en', 'story', 'test-walk.md');
  const before = readFileSync(story, 'utf8');
  // Every form in which Markdown writes a link.
  const links = ['[plain](/event/test-expulsion/)', '[titled](/event/test-expulsion/ "Zq title")', '[pointed](</event/test-expulsion/>)', '[*set* off](/event/test-expulsion/#a-part)', '[whole](https://testland.islam.museum/event/test-expulsion/?a=1)',
    '[relative](../../event/test-expulsion/)', '[in [brackets]](/event/test-expulsion)', '[by number][1]', '[short][]', '[bare]', '<https://testland.islam.museum/event/test-expulsion/>'];
  const refs = ['[1]: /event/test-expulsion/ "Zq title"', '[short]: </event/test-expulsion/>', "[bare]: https://testland.islam.museum/event/test-expulsion/ 'Zq title'"].join('\n');
  writeFileSync(story, before.replace('\n## The first town\n', `\nThe walk passes ${links.join(', ')} and [the town][2].\n\n${refs}\n[2]: /place/test-town-beta/\n\n## The first town\n`));
  assert.ok(links.every((l) => readFileSync(story, 'utf8').includes(l)));
  const roads = join(museum, 'data', 'route', 'test-00.jsonl');
  writeFileSync(roads, readFileSync(roads, 'utf8').replace('"stops":[', '"stops":[{"id":"event/test-expulsion","s":0},'));
  assert.match(readFileSync(roads, 'utf8'), /"stops":\[\{"id":"event/);
  // It shows two pictures: one of its own, and one that the page of a town shows too.
  // Its own picture is of 1890: a picture of 1900 or later, or without a year, waits for a look of its own (tests/picture-rulings.test.ts), and this test is of the second reader.
  const media = join(museum, 'data', 'media');
  const shard = join(media, readdirSync(media).find((f) => f.endsWith('.jsonl') && readFileSync(join(media, f), 'utf8').includes('"media/test-1"'))!);
  const lines = readFileSync(shard, 'utf8').trim().split('\n');
  const own = JSON.parse(lines.find((l) => l.includes('"id":"media/test-1"'))!);
  writeFileSync(shard, `${[...lines, JSON.stringify({ ...own, id: 'media/test-zz-own', start: { y: 1890 }, label: 'Zz Own', rel: [], file: { ...own.file, base: 'test/zz-own' } })].join('\n')}\n`);
  writeFileSync(events, readFileSync(events, 'utf8').replace('"x":{"frame":"test-expulsion"}', '"img":["media/test-zz-own","media/test-1"],"x":{"frame":"test-expulsion"}'));
  writeFileSync(join(museum, PAGE_REVIEWS), '{ "v": 1, "reviewed": [] }\n');

  const built = run('build');
  assert.equal(built.code, 0, built.out);
  const dist = join(museum, 'dist');
  const files = (readdirSync(dist, { recursive: true }) as string[]);
  assert.ok(files.length > 100);
  assert.deepEqual(files.filter((f) => f.includes('test-expulsion')), [], 'no page and no stub');
  // Every file as bytes, so the sitemap, the search index, the open data and the texts are all in it. The redirects and the lock are read too.
  // The packed ones (.gz, such as the open data) are opened first.
  const bytes = (f: string): string => { const b = readFileSync(join(dist, f)); return (f.endsWith('.gz') ? gunzipSync(b) : b).toString('latin1'); };
  const all = files.filter((f) => statSync(join(dist, f)).isFile());
  assert.ok(all.some((f) => f.endsWith('.gz')));
  const LEFT = /test-expulsion|Test Expulsion|Zq title|zz-own|Zz Own|oldest\?|by the shape of its stones|\/tensions\//i;
  const naming = all.flatMap((f) => { const b = bytes(f); const at = LEFT.exec(b); return at ? [`${f}: ${b.slice(Math.max(0, at.index - 60), at.index + 60)}`] : []; });
  assert.deepEqual(naming, []);
  assert.ok(files.some((f) => /^sitemaps\//.test(f)));
  assert.match(readFileSync(join(dist, 'story', 'test-walk', 'index.html'), 'utf8'), /The walk passes plain, titled, pointed, <em>set<\/em> off, whole, relative, in \[brackets\], by number, short, bare,  and <a href="\/place\/test-town-beta\/">the town<\/a>\./);
  const walk = bytes('data/texts.jsonl.gz').split('\n').filter(Boolean).map((l) => JSON.parse(l) as { id: string; text: string }).find((w) => w.id === 'story/test-walk')!.text;
  assert.ok(walk.includes('The walk passes plain, titled, pointed, *set* off, whole, relative, in [brackets], by number, short, bare,  and [the town][2].') && walk.includes('[2]: /place/test-town-beta/'), walk);
  const road = bytes('route/test-road/index.html');
  assert.match(road, /Test Milestone/);
  assert.equal(/<ol>(?:(?!<\/ol>).)*Test Milestone.*?<\/ol>/s.exec(road)![0].match(/<li>/g)!.length, 3, 'three stops, and no trace of the fourth');

  // The addresses that only its pages and the card had are not lost, and stay in the file.
  const lock = readFileSync(join(museum, 'site', 'addresses.lock'), 'utf8');
  const good = run('check:built');
  assert.equal(good.code, 0, good.out);
  assert.match(good.out, /ok +addresses .*without a page while theirs wait for a second reader: .*\/all\/event\/kind\/expulsion\/.*\/tensions\//);
  assert.match(run('addresses:lock').out, /= \/tensions\/ \(stays: its pages wait for a second reader\)/);
  assert.equal(readFileSync(join(museum, 'site', 'addresses.lock'), 'utf8'), lock);
  writeFileSync(join(museum, 'site', 'addresses.lock'), lock.replace('/tensions/\n', '/tensions/\n/test-lost/\n'));
  assert.match(run('check:built').out, /FAIL +addresses [^]*site\/addresses\.lock: 1 row\(s\) name what the museum does not hold/, 'an address that is lost is still a fault');
  assert.match(readFileSync(LOST_ROWS, 'utf8'), /the address \/test-lost\/ is not in the build/);
  writeFileSync(join(museum, 'site', 'addresses.lock'), lock);

  assert.ok(all.some((f) => f.endsWith('.html') && bytes(f).includes('test/1-400.avif')), 'the shared picture stays');

  // What is made and packed, what is uploaded, and the check of the index.
  const ask = (): { made: string[]; own?: string; shared?: string } => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
    const { openMedia } = await import(${JSON.stringify(join(ENGINE, 'tools/media/lib/unread.ts'))});
    const { readUploadRule } = await import(${JSON.stringify(join(ENGINE, 'tools/deploy/lib/uploadable.ts'))});
    const why = readUploadRule();
    console.log(JSON.stringify({ made: [...openMedia()].map((r) => r.id), own: why('test/zz-own-400.avif'), shared: why('test/1-400.avif') }));`],
  { env: { ...process.env, MUSEUM_ROOT: museum }, encoding: 'utf8' }));
  const waits = ask();
  assert.ok(waits.made.includes('media/test-1') && !waits.made.includes('media/test-zz-own'));
  assert.match(waits.own!, /only a page that waits for its second reader uses it/);
  assert.equal(waits.shared, undefined);
  assert.equal(run('check', 'licences').code, 0, 'the index need not hold it yet');

  // The graph reads data/ itself.
  assert.equal(run('graph:plan').code, 0);
  assert.equal((JSON.parse(readFileSync(join(museum, 'derived', 'graph-plan.json'), 'utf8')) as { nodes: number }).nodes, projectData().nodes.length - 1);

  const launch = run('check:launch', '--list');
  assert.match(launch.out, /event\/test-expulsion is not in the museum: no second reader has read it[\s\S]*tension\/test-first-building is not in the museum/);
  const check = run('check');
  assert.match(check.out, /ok +second-reader .*left out of the build: event\/test-expulsion, tension\/test-first-building; stops that wait: event\/test-expulsion on route\/test-road/);

  // Its page is read: the picture is made, packed and uploaded.
  const line = JSON.parse(readFileSync(join(ENGINE, 'fixture', PAGE_REVIEWS), 'utf8')) as { reviewed: { saw: string }[] };
  line.reviewed[0]!.saw = /^saw: (\w+)$/m.exec(execFileSync(process.execPath, [join(ENGINE, 'tools/check/second-reader.ts'), ID], { env: { ...process.env, MUSEUM_ROOT: museum }, encoding: 'utf8' }))![1]!;
  writeFileSync(join(museum, PAGE_REVIEWS), JSON.stringify(line));
  const read = ask();
  assert.ok(read.made.includes('media/test-zz-own'));
  assert.equal(read.own, undefined);
  assert.match(run('check', 'licences').out, /the file test\/zz-own-400\.avif is not in the pack index/);
});

test('a painful record without a frame, told in a story, fails `frames` and is left out with its story', () => {
  const at = join(museum, 'schema', 'perspectives.json');
  const [before, reviews] = [readFileSync(at, 'utf8'), readFileSync(join(museum, PAGE_REVIEWS), 'utf8')];
  const p = JSON.parse(before) as Perspectives;
  const events = join(museum, 'data', 'event', 'test-00.jsonl');
  const records = readFileSync(events, 'utf8');
  try {
    writeFileSync(at, JSON.stringify({ ...p, frames: {} }));
    writeFileSync(join(museum, PAGE_REVIEWS), '{ "v": 1, "reviewed": [] }');
    writeFileSync(events, records.replace(',"x":{"frame":"test-expulsion"}', '').replace('"label":"Test Expulsion of 1900"', '"label":"The tragic Test Expulsion"'));
    rmSync(join(museum, 'content', 'en', `${ID}.md`));
    rmSync(join(museum, 'content', 'en', `${ID}.cites.json`));
    const story = join(museum, 'content', 'en', 'story', 'test-walk.md');
    writeFileSync(story, readFileSync(story, 'utf8').replace('The two test sources do not agree', 'The two test sources tell of a massacre and do not agree'));
    const check = run('check', 'frames', 'own-voice');
    assert.match(check.out, /test-walk\.md: the text says "massacre" in the museum's own voice/);
    assert.match(check.out, /event\/test-expulsion tells of mass violence[^\n]*content\/en\/story\/test-walk\.md\): it needs a frame/);
    assert.match(check.out, /story\/test-walk tells of event\/test-expulsion, a painful or contested event: the story must stand under a frame/);
    assert.match(check.out, /the label of event\/test-expulsion \("The tragic Test Expulsion"\) holds a word/);
    assert.equal(run('build').code, 0);
    const files = readdirSync(join(museum, 'dist'), { recursive: true }) as string[];
    assert.deepEqual(files.filter((f) => /test-expulsion|test-walk/.test(f)), []);
  } finally { writeFileSync(at, before); writeFileSync(events, records); writeFileSync(join(museum, PAGE_REVIEWS), reviews); }
});
