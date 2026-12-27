import './lib/many.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapterForDate, chapterForYear } from '../tools/ingest/lib/chronology.ts';

const day = (y: number, m: number, d?: number) => chapterForDate({ y, m, ...(d ? { d } : {}), p: d ? 'day' : 'month' })?.id;
test('in a year in which one chapter follows another, the day decides', () => {
  // The museum states the days: 30 March 1912, 2 March 1956.
  assert.equal(day(1956, 3, 1), 'period/under-others');
  assert.equal(day(1956, 3, 3), 'period/free-again');
  // A date that is known to its month goes by the month, and the month of the change belongs to the later chapter.
  assert.equal(day(1912, 2), 'period/crises');
  assert.equal(day(1912, 3), 'period/under-others');
  assert.equal(day(1912, 5), 'period/under-others');
  // A life that began and ended in the year of the change stands in the chapter of its end.
  assert.equal(chapterForDate({ y: 1912, m: 1, d: 6, p: 'day' }, 1912, { y: 1912, m: 12, d: 9, p: 'day' })?.id, 'period/under-others');
  // A year alone is the year of the later chapter.
  assert.equal(chapterForDate({ y: 1956, p: 'year' })?.id, 'period/free-again');
  assert.equal(chapterForDate({ y: 1999, p: 'year' })?.id, 'period/today');
});
test('a year in which one chapter ends and the next begins has a chapter, and a year before the first chapter has none', () => {
  assert.equal(chapterForYear(1757)?.id, 'period/long-peace');
  assert.equal(chapterForYear(1844)?.id, 'period/crises');
  assert.equal(chapterForYear(-900000), undefined);
});
