// The check `own-voice`: no word that carries a judgment in the museum's own strings, titles, class names and printed kinds.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { DECIDED_SENTENCES, FOUNDERS_SENTENCE, labelFaults, labelsReport, nameFaults, ownVoice, ownWords, ownVoiceCheck, ownVoiceLaunchCheck, recordVoice, textVoice, voiceFaults, writtenVoice, type OwnVoice } from '../tools/check/own-voice.ts';
import { wordFaults } from '../tools/check/frames.ts';
import { ENGINE } from '../tools/lib/paths.ts';
import { needsFrame, perspectives } from '../site/lib/frames.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { mergeSchema, schema } from '../tools/lib/schema.ts';

const list = schema<OwnVoice & { rule: string }>('own-voice');
const of = (text: string, names: OwnVoice['names'] = []) => voiceFaults([{ file: 'f', what: 'w', text }], { ...list, names }).length;

test('the list is the one of the editorial method, and it holds the sentence that it enforces', () => {
  const method = readFileSync(join(ENGINE, 'docs', 'engineering', '08-editorial-method.md'), 'utf8').replace(/\*\*/g, '').replace(/\s+/g, ' ');
  assert.ok(method.includes(list.rule), 'the sentence stands in section 5');
  assert.deepEqual(list.rule.replace(/^.*?: |\.$/g, '').split(', '), list.words);
});

test('a listed word is found as a whole word, in any letter case and in the plural', () => {
  for (const w of list.words) for (const text of [w, w.toUpperCase(), `The ${w[0]!.toUpperCase()}${w.slice(1)} of 711`, `${w}s`, `post-${w}, and after`]) assert.equal(of(text), 1, text);
  for (const text of ['Sindh in 711 and 712', 'regimen', 'coupon', 'the couple', 'revolutionary', 'occupational', 'A change of government']) assert.equal(of(text), 0, text);
});

test('a settled name with a reason may stand, and the word beside it may not', () => {
  const names = [{ name: 'Archive of the Revolution', why: 'The name that the holder gives its collection.' }];
  assert.deepEqual(nameFaults({ ...list, names }), []);
  assert.equal(of('Pictures of the Archive of the Revolution', names), 0);
  assert.equal(of('The revolution in the Archive of the Revolution', names), 1);
  const faults = (name: string, why = 'x') => nameFaults({ ...list, names: [{ name, why }] }).join();
  assert.match(faults('Archive of the Revolution', ' '), /no reason/);
  for (const word of ['Revolution', 'the revolution']) assert.match(faults(word), /no settled name/);
  assert.match(faults('National Archive'), /needs no exception/);
  // A museum adds names in its own file and cannot shorten the list or change the rule.
  assert.deepEqual(mergeSchema<OwnVoice>('own-voice', list, { names }).words, list.words);
  assert.throws(() => mergeSchema('own-voice', list, { rule: 'Anything goes.' }), /changes the base key/);
});

test('the check reads the strings, the chapters, the classes and the printed kinds, and Testland passes', async () => {
  const said = [...ownVoice()];
  for (const file of ['site/strings/en.json', 'schema/periods.json', 'schema/classes.json', 'schema/kinds.json']) assert.ok(said.some((s) => s.file === file), file);
  // The four kinds of the engine that a museum must name in its own words: Testland does.
  const kinds = JSON.parse(readFileSync(join(ENGINE, 'schema', 'kinds.json'), 'utf8')).kinds as Record<string, Record<string, string[]>>;
  const needs = Object.entries(kinds).flatMap(([cls, rows]) => Object.entries(rows).filter(([, words]) => words.some((w) => of(w))).map(([kind]) => `${cls}/${kind}`));
  assert.deepEqual(needs, ['event/conquest', 'event/massacre', 'event/occupation', 'event/revolution']);
  assert.ok(said.some((s) => s.what === 'the string "kind.event.conquest"' && s.text === 'change of rule'));
  assert.deepEqual(await ownVoiceCheck.run(), []);
});

test('the adjectives of feeling are those of the method, and fail as the words do', () => {
  const method = readFileSync(join(ENGINE, 'docs', 'engineering', '08-editorial-method.md'), 'utf8').replace(/\s+/g, ' ');
  assert.ok(method.includes(`No adjectives of feeling: ${list.feeling.join(', ')}.`));
  for (const w of list.feeling) assert.equal(of(`The ${w} days of 711`), 1, w);
});

test('every text of the museum itself is read, and accounts, quotations, addresses and the words of others are free', () => {
  const inText = (body: string, front = '') => voiceFaults(textVoice(`---\nby: X\n${front}---\n${body}`, 'f'), list).length;
  assert.equal(inText('Plain words.'), 0);
  assert.equal(inText('Plain.', 'title: The Conquest\nline: A heroic day.\n'), 2);
  assert.equal(inText('The massacre.\n\n## The uprising\n\nText.\n\n:: view Academic consensus\n\nA massacre.\n\n:: end\n\nThe tragic end.'), 3);
  assert.equal(inText(':: view Academic consensus\n\nA massacre.\n\n## Next\n\nThe coup.'), 1, 'an account ends with its part');
  assert.equal(inText('The paper wrote “a massacre” and "a coup" {cite:x "the coup"}.\n\n> A revolution.\n\nSee [this](/event/the-coup/).'), 0);
  const rec = (more: object) => voiceFaults(recordVoice({ id: 'event/a', kind: 'battle', label: 'A', src: [], prov: { by: 'x', v: 1 }, ...more } as Rec, 'f'), list).length;
  assert.equal(rec({ desc: 'A coup', tie: 'The coup.', x: { summary: 'The coup.', chapter_lines: { 'period/a': 'The coup.' } } }), 4);
  assert.equal(rec({ desc: 'A coup', x: { ds: 0 } }), 0, 'the text of a source');
  assert.equal(rec({ own: 'im', desc: 'A coup', x: { summary: 'The coup.' } }), 0, 'the words of islam.museum');
  assert.equal(rec({ id: 'media/a', desc: 'A coup' }), 0, 'the words of the holder of a picture');
  const said = [...writtenVoice()].map((s) => s.file);
  for (const file of ['content/tensions/test-first-building.json', 'content/en/story/test-walk.md', 'content/en/event/test-expulsion.md']) assert.ok(said.includes(file), file);
  assert.equal([...writtenVoice()].filter((s) => s.file.startsWith('content/tensions/')).length, 3);
  assert.ok(said.some((f) => f.startsWith('data/')));
});

test('a label with such a word fails at once under a frame, and waits for the launch elsewhere', async () => {
  const at = (id: string, label: string, more: object = {}) => ({ file: 'f', line: 1, rec: { id, label, kind: 'x', src: [], ...more } as unknown as Rec });
  const recs = [at('event/a', 'The Massacre of A'), at('event/b', 'The Conquest of B'), at('event/c', 'Battle of C'), at('event/d', 'The Coup of D', { own: 'im' }), at('event/e', 'The Famine and Coup of E', { kind: 'famine' }),
    ...['source', 'work', 'media'].map((cls) => at(`${cls}/a`, 'The Conquest of A'))];
  const of = (l = list) => { const { now, waiting } = labelFaults(recs, l, (need) => new Set(need.map((r) => r.id)), (id) => id === 'event/a'); return { now: now.map((x) => x.id), waiting: waiting.map((x) => x.id) }; };
  assert.deepEqual(of(), { now: ['event/a', 'event/e'], waiting: ['event/b'] });
  assert.deepEqual(of({ ...list, names: [{ name: 'The Conquest of B', why: 'x' }] }).waiting, []);
  assert.match(labelsReport([{ id: 'event/b', label: 'The Conquest of B', file: 'f', line: 1 }]), /- `event\/b`: The Conquest of B\n/);
  assert.deepEqual(await ownVoiceLaunchCheck.run(), []);
});

test('a record that the museum wrote itself of a subject of islam.museum is the museum\'s own voice; a copied one is not', () => {
  const rec = (by: string) => ({ id: 'state/x', kind: 'caliphate', label: `The ${list.words[0]} X`, own: 'im', desc: `A ${list.words[0]} state.`, src: [], prov: { by, v: 1 } }) as unknown as Rec;
  const said = (by: string) => [...recordVoice(rec(by), 'f')].length;
  assert.deepEqual([said('ingest/im'), said('ingest/selected-first')], [0, 1]);
  const labels = (by: string) => { const { now, waiting } = labelFaults([{ rec: rec(by), file: 'f', line: 1 }], list); return now.length + waiting.length; };
  assert.deepEqual([labels('ingest/im'), labels('ingest/selected-first')], [0, 1]);
  // It needs a frame like any other record of the museum, too.
  const event = (by: string) => ({ id: 'event/x', kind: perspectives().needs_frame.kinds[0]!, own: 'im', prov: { by, v: 1 } });
  assert.deepEqual([needsFrame(event('ingest/im')), needsFrame(event('ingest/selected-first'))], [false, true]);
});

test('a sentence that the founder decided for one museum may stand there, whole and word for word; a changed word, a part and another museum are refused', () => {
  assert.deepEqual(DECIDED_SENTENCES, {
    turkey: 'Turkey, the United States and the European Union list this group as a terrorist organisation.',
    syria: 'The war was fought by the army and its allies, by armed opposition groups, by Kurdish-led forces in the north-east, and by armed groups that the United Nations lists as terrorist.',
  });
  const at = (slug: string, text: string) => voiceFaults([{ file: 'f', what: 'x', text }], list, slug).length;
  for (const [slug, sentence] of Object.entries(DECIDED_SENTENCES)) {
    const word = list.words.find((w) => new RegExp(`\\b${w}\\b`).test(sentence))!;
    assert.ok(word, slug);
    for (const text of [sentence, `The first sentence. ${sentence} The next one.`, `- ${sentence}`, sentence.replace(' by ', '\nby '), ownWords(sentence.replace(/\.$/, ' {cite:test-book p.1}.'))]) assert.equal(at(slug, text), 0, text);
    for (const other of ['turkey', 'syria', 'iraq', 'yemen', 'testland'].filter((s) => s !== slug)) assert.equal(at(other, sentence), 1, `${slug} in ${other}`);
    const without = sentence.split(' ').map((_, i, all) => all.filter((_w, n) => n !== i).join(' ')).filter((s) => new RegExp(`\\b${word}\\b`).test(s));
    assert.ok(without.length > 10);
    for (const text of [...without, sentence.replace(/\.$/, ', it says.'), `They say that ${sentence}`, `${sentence} It is a ${word} group.`]) assert.equal(at(slug, text), 1, text);
    // On a framed page the same rule reads the same list.
    const voice = { words: list.words, feeling: list.feeling, names: [] };
    assert.deepEqual(wordFaults([{ what: 'the text', text: sentence }], { left_to_others: [] }, voice, slug), []);
    assert.equal(wordFaults([{ what: 'the text', text: sentence }], { left_to_others: [] }, voice, 'iraq').length, 1);
  }
});

test('the founder\'s sentence on armed groups may stand, whole and unchanged; a changed word and the word anywhere else are refused', () => {
  const word = list.words.find((w) => new RegExp(`\\b${w}\\b`).test(FOUNDERS_SENTENCE))!;
  assert.ok(word, 'the sentence holds a word of the list: without the rule it would be refused');
  const folded = FOUNDERS_SENTENCE.replace(/ (?=only|state,|tells)/g, '\n');
  for (const text of [FOUNDERS_SENTENCE, `${FOUNDERS_SENTENCE} The next sentence.`, `The first sentence. ${FOUNDERS_SENTENCE}`, `- ${FOUNDERS_SENTENCE}`, `4. ${folded}`]) assert.equal(of(text), 0, text);
  const [first, second] = FOUNDERS_SENTENCE.split(/(?<=\.) /);
  const changed = [
    ...FOUNDERS_SENTENCE.split(' ').map((_, i, all) => all.filter((_w, n) => n !== i).join(' ')).filter((s) => new RegExp(`\\b${word}\\b`).test(s)),
    FOUNDERS_SENTENCE.replace('This museum', 'The museum'), FOUNDERS_SENTENCE.replace('names an', 'names no'), FOUNDERS_SENTENCE.replace('This', 'this'), FOUNDERS_SENTENCE.replace('published agreement', 'agreement'),
    first!, `${second} ${first}`, `They say that ${FOUNDERS_SENTENCE}`, FOUNDERS_SENTENCE.replace(/\.$/, ', as we hold.'),
  ];
  assert.ok(changed.length > 50);
  // A quotation that somebody puts into it does not vanish before the sentence is compared.
  for (const q of ['"made up"', '“made up”']) assert.equal(of(ownWords(FOUNDERS_SENTENCE.replace(' names an', ` ${q} names an`))), 1, q);
  assert.equal(of(ownWords(FOUNDERS_SENTENCE)), 0);
  for (const text of changed) assert.equal(of(text), 1, text);
  for (const text of [`A ${word} group.`, `${FOUNDERS_SENTENCE} It was a ${word} group.`, `A ${word} group. ${FOUNDERS_SENTENCE}`]) assert.equal(of(text), 1, text);
  // On a framed page the same rule reads the same list.
  const voice = { words: list.words, feeling: list.feeling, names: [] };
  assert.deepEqual(wordFaults([{ what: 'the text', text: FOUNDERS_SENTENCE }], { left_to_others: [] }, voice), []);
  assert.equal(wordFaults([{ what: 'the text', text: FOUNDERS_SENTENCE.replace('army', 'force') }], { left_to_others: [] }, voice).length, 1);
});
