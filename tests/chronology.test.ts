import './lib/many.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spansChapters } from '../site/lib/store.ts';
import { CHAPTERS, chapterForDate, chapterForYear, chapterNear, chapterOfState, chaptersInText, dateFromWikidata, endCannotBe, fitsDates, periodChapters, sharperDate, yearFor, yearOfHijriDeath }
  from '../tools/ingest/lib/chronology.ts';

test('the chapters come from the museum, numbered in order, and no year between the first and today is outside them', () => {
  assert.equal(CHAPTERS.length, 16);
  CHAPTERS.forEach((c, i) => assert.equal(c.n, i + 1));
  assert.deepEqual(CHAPTERS.filter((c) => c.deep).map((c) => c.id), ['period/deep-one', 'period/deep-two']);
  for (let y = CHAPTERS[0]!.start; y <= 2030; y += y < -1000 ? 1000 : 1) assert.ok(chapterForYear(y), `the year ${y} is in no chapter`);
});

test('a year falls in the right chapter', () => {
  const want: [number, string][] = [[-300000, 'deep-one'], [-5000, 'deep-two'], [-100, 'old-kingdom'], [39, 'old-kingdom'], [40, 'province'], [800, 'first-houses'], [1300, 'house-three'], [1700, 'house-five'], [1930, 'under-others'], [2024, 'today']];
  for (const [y, id] of want) assert.equal(chapterForYear(y)?.id, `period/${id}`, String(y));
});

test('where chapters overlap, the shorter one wins', () => {
  // House Two rose in 1121, when House One still ruled until 1147; House Three rose in 1244, before the end of House Two.
  assert.equal(chapterForYear(1130)?.id, 'period/house-one');
  assert.equal(chapterForYear(1150)?.id, 'period/house-two');
  assert.equal(chapterForYear(1250)?.id, 'period/house-two');
  assert.equal(chapterForYear(1420)?.id, 'period/coast-wars');
  assert.equal(chapterForYear(1610)?.id, 'period/house-five');
});

test('the day decides in the year in which one chapter followed another', () => {
  assert.equal(chapterForDate({ y: 1912, m: 1, d: 15, p: 'day' })?.id, 'period/crises');
  assert.equal(chapterForDate({ y: 1912, m: 4, d: 17, p: 'day' })?.id, 'period/under-others');
  assert.equal(chapterForDate({ y: 1999, m: 3, d: 1, p: 'day' })?.id, 'period/free-again');
  assert.equal(chapterForDate({ y: 1999, m: 7, d: 30, p: 'day' })?.id, 'period/today');
});

test('period words of museum records are read', () => {
  assert.deepEqual(chaptersInText('House Two'), ['period/house-two']);
  assert.deepEqual(chaptersInText('House One or House Two'), ['period/house-one', 'period/house-two']);
  assert.deepEqual(chaptersInText('stone age'), ['period/deep-two']);
  assert.deepEqual(chaptersInText('A coin of the Province'), ['period/province']);
  assert.deepEqual(chaptersInText('A house'), []);
  assert.deepEqual(chaptersInText(''), []);
});

test('a state stands in the chapter that its name says, when its years do not contradict it', () => {
  assert.equal(chapterOfState('Realm of House Two', { y: 1121, p: 'year' }, { y: 1269, p: 'year' }), 'period/house-two');
  assert.equal(chapterOfState('Realm of House Three', { y: 1244, p: 'year' }, { y: 1465, p: 'year' }), 'period/house-three');
  assert.equal(chapterOfState('Realm of House Two', { y: 1700, p: 'year' }, { y: 1750, p: 'year' }), undefined);
});

test('Wikidata times become dates; BCE years are negative; year 0 is refused', () => {
  assert.deepEqual(dateFromWikidata({ t: '+1147-00-00T00:00:00Z', p: 9 }), { y: 1147, p: 'year' });
  assert.equal(dateFromWikidata({ t: '-0146-00-00T00:00:00Z', p: 9 })?.y, -146);
  assert.equal(dateFromWikidata({ t: '+0000-00-00T00:00:00Z', p: 9 }), undefined);
  assert.equal(dateFromWikidata(undefined), undefined);
});

test('an end that cannot belong to its start is found, and a real long span is not', () => {
  const y = (n: number) => ({ y: n, p: 'year' as const });
  // The source had "+0715" for the end of a dynasty that began in 945 BCE, and "+1213" for a death.
  assert.equal(endCannotBe('state', 'dynasty', y(-945), y(715)), true);
  assert.equal(endCannotBe('person', 'person', y(-1300), y(1213)), true);
  // Real spans across the year 1: an era of 973 years, a dynasty of 275 years, a life of 76 years.
  assert.equal(endCannotBe('state', 'era', y(-332), y(641)), false);
  assert.equal(endCannotBe('state', 'dynasty', y(-305), y(-30)), false);
  assert.equal(endCannotBe('person', 'person', y(-63), y(14)), false);
  assert.equal(endCannotBe('person', 'person', y(-63), undefined), false);
  // A date that is not exact is as wide as its precision: born in the 1st century BCE, died in 36 CE.
  assert.equal(endCannotBe('person', 'person', { y: -100, p: 'century' }, y(36)), false);
  assert.equal(endCannotBe('person', 'person', { y: -100, p: 'century' }, { y: 100, p: 'century' }), false);
  assert.equal(endCannotBe('person', 'person', { y: -1300, p: 'millennium' }, y(1213)), true);
});

test('the name of a dynasty that ruled through several chapters gives all of them, and the dates choose', () => {
  const last = periodChapters('the last house');
  assert.equal(last.length, 6);
  assert.deepEqual([last[0], last[5]], ['period/house-five', 'period/today']);
  assert.deepEqual(chaptersInText('the last house'), [], 'the word alone does not say which chapter');
  assert.deepEqual(periodChapters('House Four'), ['period/house-four']);
  assert.deepEqual(periodChapters(undefined), []);
});

test('a chapter is near a span of years when it comes within sixty years of it', () => {
  assert.ok(chapterNear('period/house-two', 1150, 1200));
  assert.ok(!chapterNear('period/province', 1150, 1200));
  assert.ok(chapterNear('period/house-three', 1150, 1200));
  assert.ok(!chapterNear('period/house-four', 1150, 1200));
  assert.ok(!chapterNear('period/none-such', 1, 2));
});

test('the year that stands for a wide date is the middle of the time that the date can mean', () => {
  assert.equal(yearFor({ y: 1147, p: 'year' }), 1147);
  assert.equal(yearFor({ y: 1905, p: 'decade' }), 1905);
  // "The 3rd millennium BCE" is stored as its first year or as its last one: the same time, and so the same chapter.
  assert.equal(yearFor({ y: -3000, p: 'millennium' }), yearFor({ y: -2001, p: 'millennium' }));
  assert.equal(chapterForYear(yearFor({ y: -2001, p: 'millennium' }))?.id, 'period/deep-two');
});

test('a chapter must come near the dates of a record', () => {
  assert.ok(fitsDates('period/house-two', { y: 1150, p: 'year' }, { y: 1200, p: 'year' }));
  assert.ok(!fitsDates('period/house-two', { y: 1500, p: 'year' }, { y: 1550, p: 'year' }));
  assert.ok(fitsDates('period/house-two', undefined, undefined));
});

test('"born in the 13th century, died in 1260": the exact date stays, and two dates that cannot meet say nothing', () => {
  assert.equal(sharperDate({ y: 1300, p: 'century' }, { y: 1260, m: 10, d: 24, p: 'day' }), 'end');
  assert.equal(sharperDate({ y: 1300, p: 'century' }, { y: 1160, p: 'year' }), undefined);
  assert.equal(sharperDate({ y: 1300, p: 'year' }, { y: 1260, p: 'year' }), undefined);
  assert.equal(sharperDate({ y: -40, p: 'year' }, { y: -100, p: 'century' }), 'start');
});

test('the month of the Hijri year decides the year of a death', () => {
  assert.equal(yearOfHijriDeath("caliphs; died Dhu'l-Hijja 874 {cite:x p. 1}", 874), 1470);
  assert.equal(yearOfHijriDeath("died in Testland, Rabi\u2019 I 264", 264), 877);
  assert.equal(yearOfHijriDeath('died 3 Ramadan 658', 658), 1260);
  // The text names another year, or no month: the table of years stays.
  assert.equal(yearOfHijriDeath("died Dhu'l-Hijja 873", 874), undefined);
  assert.equal(yearOfHijriDeath('died in 874', 874), undefined);
});

test('an office or a script that lasted through more than one chapter says nothing about the chapter of its holder or its signs', () => {
  assert.equal(spansChapters({ start: { y: 1631 }, end: { y: 1912 } }), true);
  assert.equal(spansChapters({ start: { y: 1672 }, end: { y: 1727 } }), false);
  assert.equal(spansChapters({ start: { y: 1961 } }), false);
  assert.equal(spansChapters({}), false);
});
