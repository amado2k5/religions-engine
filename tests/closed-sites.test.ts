// Sites whose robots.txt says no (schema/closed-sites.json) are no source of the museum.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closedCheck, closedProblems, closedSite } from '../tools/check/closed-sites.ts';

const sites = [['example.com', 'Closed to all robots', '2026-12-24']];

test('a host stands for its subdomains and for no other host', () => {
  assert.ok(closedSite('https://example.com/a', sites));
  assert.ok(closedSite('https://www.example.com/a', sites));
  assert.equal(closedSite('https://notexample.com/a', sites), undefined);
  assert.equal(closedSite('https://example.com.eg/a', sites), undefined);
  assert.equal(closedSite('no address', sites), undefined);
});

test('a source on a closed site is a problem, and so is a row without a day', () => {
  assert.match(closedProblems([{ id: 'source/x', url: 'https://www.example.com/a' }], sites).join(), /source\/x is a page of example\.com/);
  assert.deepEqual(closedProblems([{ id: 'source/y', url: 'https://other.org/' }, { id: 'source/book' }], sites), []);
  assert.match(closedProblems([], [['example.com', 'why', '']]).join(), /without a host, a reason or a day/);
});

test('a site that is closed to programs alone: its page is a source when it was read in Chrome on a day, and else not', () => {
  const list = [...sites, ['paper.example', 'robots.txt names ClaudeBot', '2026-12-27', 'programs']];
  const page = { id: 'source/z', url: 'https://www.paper.example/news/1' };
  assert.deepEqual(closedProblems([{ ...page, read: 'chrome', read_on: '2026-12-27' }], list), []);
  assert.match(closedProblems([page], list).join(), /source\/z is a page of paper\.example, which is closed to programs/);
  for (const bad of [{ read: 'chrome' }, { read_on: '2026-12-27' }, { read: 'chrome', read_on: '27 December' }, { read: 'chrome', read_on: '2026-02-31' }, { read: 'chrome', read_on: '2999-01-01' }, { read: 'curl', read_on: '2026-12-27' }])
    assert.ok(closedProblems([{ ...page, ...bad }], list).length >= 1, JSON.stringify(bad));
  // A site with a bot check stays closed, whatever the source says of itself.
  assert.match(closedProblems([{ id: 'source/x', url: 'https://example.com/a', read: 'chrome', read_on: '2026-12-27' }], list).join(), /which is closed to the museum/);
  // Of a site and its subsite, or of two rows for one site, the strictest speaks, in either order.
  for (const strict of ['shop.paper.example', 'paper.example']) for (const rows of [[list[1]!, [strict, 'a bot check', '2026-12-27']], [[strict, 'a bot check', '2026-12-27'], list[1]!]])
    assert.match(closedProblems([{ id: 'source/s', url: 'https://shop.paper.example/a', read: 'chrome', read_on: '2026-12-27' }], rows).join(), /closed to the museum \(a bot check\)/);
  // The marks are read on every source, and a word that nobody knows opens nothing.
  assert.equal(closedProblems([{ id: 'source/o', url: 'https://other.org/', read: 'chrome' }], list).length, 1);
  assert.match(closedProblems([], [['a.example', 'why', '2026-12-27', 'program']]).join(), /the only word there is "programs"/);
});

test('the data file that a museum gives out under an open licence is no page of its site', () => {
  const museum = { id: 'source/museum', url: 'https://www.example.com/data', kind: 'museum-collection' };
  assert.deepEqual(closedProblems([{ ...museum, lic: 'cc-by' }], sites), []);
  assert.equal(closedProblems([{ ...museum, lic: 'link-only' }], sites).length, 1);
  assert.equal(closedProblems([{ ...museum, kind: 'web-page', lic: 'cc-by' }], sites).length, 1);
});

test('the sources of today are open', async () => {
  assert.deepEqual(await closedCheck.run(), []);
});
