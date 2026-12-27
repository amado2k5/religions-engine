// Nothing of a withheld picture leaves the museum: not its files, and not its name in the open data or in any other file of the build.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { leaksIn } from '../tools/check/depiction-built.ts';
import { pictureProblems } from '../tools/check/built.ts';
import { dataFiles } from '../site/lib/licence.ts';
import type { R, Store } from '../site/lib/store.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { namer, openRecord, uploadRule, withheldOf } from '../tools/media/lib/withheld.ts';

const rec = (id: string, more: Partial<Rec> = {}): Rec => ({ id, kind: 'thing', label: id, src: [{ id: 'source/test' }], prov: { by: 'test', v: 1 }, ...more });
// These photographs are of 1890: a photograph of 1900 or later, or without a date, waits for a look (tests/picture-rule.test.ts).
const pic = (n: string, more: Partial<Rec> = {}) => rec(`media/test-${n}`, { kind: 'photograph', start: { y: 1890 }, lic: 'cc0', file: { base: `test/${n}`, w: [400], fmt: 'avif' }, ...more });
const RECS = [
  rec('person/figure', { flags: ['no-depiction'], img: ['media/test-named'], desc: 'A text that stays.' }),
  rec('person/writer', { img: ['media/test-portrait'] }),
  rec('object/page', { img: ['media/test-hidden', 'media/test-portrait'], rel: [['made_in', 'place/a'], ['shown_in', 'media/test-hidden']], x: { still: '/media/test/hidden-400.avif', note: 'kept' } }),
  pic('named'), pic('portrait'), pic('depicts', { rel: [['depicts', 'person/figure']] }),
  pic('hidden', { flags: ['prophet-depiction'], file: undefined, x: { base: 'test/hidden' }, src: [{ id: 'source/commons', loc: 'File:A made up scene.jpg' }] }),
  pic('waits', { flags: ['human-remains'] }), pic('seen', { flags: ['human-remains'], x: { reviewed: { by: 'A reviewer', at: '2026-12-26' } } }),
  pic('closed', { lic: 'nc' }),
];
const withheld = withheldOf(RECS);
const named = namer(withheld, RECS);

test('withheld: by a flag, or because the person is never shown', () => {
  assert.deepEqual([...withheld].map(([id, w]) => `${id} ${w.why}`).sort(), ['media/test-depicts person', 'media/test-hidden flag', 'media/test-named person', 'media/test-waits flag']);
});

test('a name of a withheld picture is found in every form', () => {
  for (const t of ['media/test-hidden', '"test/hidden"', '/media/test/hidden-960.avif', 'https://testland.islam.museum/media/test/named-400.avif', '\\/media\\/test\\/hidden-400.avif', 'media%2Ftest%2Fhidden-veil.avif', '/media/cards/person/figure.jpg', 'File:A made up scene.jpg', 'File:A_made_up_scene.jpg', 'https://upload.example/commons/a/ab/A_made%20up_scene.jpg', 'See media/test-hidden.']) assert.ok(named(t), t);
  for (const t of ['media/test-portrait', '/media/test/seen-400.avif', '/person/figure/', 'a text that stays', '/media/cards/person/writer.jpg', 'test/hidden-valley']) assert.equal(named(t), undefined, t);
});

test('the open data: no line for such a picture, and no other line names it', () => {
  assert.equal(openRecord(RECS.find((r) => r.id === 'media/test-hidden')!, withheld, named), undefined);
  const page = openRecord(RECS[2]!, withheld, named)!;
  assert.deepEqual(page, { ...RECS[2], img: ['media/test-portrait'], rel: [['made_in', 'place/a']], x: { note: 'kept' } });
  const figure = openRecord(RECS[0]!, withheld, named)!;
  assert.equal(figure.desc, 'A text that stays.');
  assert.equal('img' in figure, false);
  const byId = new Map(RECS.map((r) => [r.id, r as unknown as R]));
  const store = { byId, byClass: new Map([['media', [...byId.values()].filter((r) => r.id.startsWith('media/'))]]), schema: { licences: {} } } as unknown as Store;
  assert.deepEqual([...dataFiles(store)[0]!.ids].sort(), ['media/test-closed', 'media/test-portrait', 'media/test-seen']);
});

test('the built check reads the open data, the search, the sitemap and llms.txt', () => {
  const line = `${JSON.stringify(RECS[2])}\n`;
  assert.match(leaksIn('data/object.jsonl.gz', gzipSync(line), named).join(), /names media\/test-hidden.*in the record object\/page/);
  for (const f of ['data/search/al.json', 'sitemaps/media-1.xml', 'llms.txt', 'assets/site.js']) {
    assert.equal(leaksIn(f, Buffer.from('x /media/test/named-400.avif x'), named).length, 1, f);
    assert.deepEqual(leaksIn(f, Buffer.from('x /media/test/portrait-400.avif x'), named), [], f);
  }
  assert.match(leaksIn('data/object.jsonl.gz', Buffer.from('no gzip'), named).join(), /cannot be read/);
  assert.deepEqual(leaksIn('assets/font.woff2', Buffer.from('media/test-hidden'), named), []);
  // The picture of such a person on the page of another record, with no flag of its own.
  assert.match(pictureProblems('<img src="/media/test/depicts-400.avif">', new Map([['test/depicts', 'person']])).join(), /is never shown by the rule of the pictures \(a record that is never shown/);
});

test('the upload rule: a record, an open licence, and no flag that withholds', () => {
  const why = uploadRule([...RECS, rec('object/lamp', { img: ['media/test-portrait'] }), rec('object/late', { img: ['media/test-closed'] })], { cc0: { copy: true }, nc: { copy: false } });
  for (const k of ['test/portrait-400.avif', 'test/seen-400.avif', 'test/seen-veil.avif', 'cards/object/lamp.jpg', 'cards/person/writer.jpg']) assert.equal(why(k), undefined, k);
  for (const [k, says] of [['test/hidden-400.avif', /prophet-depiction/], ['test/waits-400.avif', /human-remains and no review mark/], ['test/named-400.avif', /person\/figure, who is never shown/], ['test/depicts-400.avif', /never shown/], ['test/closed-400.avif', /"nc" does not allow copying/],
    ['test/portrait-960.avif', /publishes no file of this name/], ['test/unknown-400.avif', /no media record names it/], ['cards/person/figure.jpg', /no preview card/], ['cards/object/late.jpg', /does not allow copying/], ['cards/object/none.jpg', /no preview card/]] as const) assert.match(why(k) ?? '', says, k);
  // Calligraphy with the name of such a person goes up after two readers looked at it.
  const look = (id: string, more: object = {}) => ({ looks: [{ id, reader: 'A reviewer', date: '2026-12-26', answer: ['no-figure' as const], saw: ['a'.repeat(64)], reason: 'A panel of calligraphy with the name; no figure is in it.', second: { reader: 'Another reader', date: '2026-12-26' }, ...more }] });
  assert.equal(uploadRule(RECS, { cc0: { copy: true } }, look('media/test-depicts'))('test/depicts-400.avif'), undefined);
  assert.match(uploadRule(RECS, { cc0: { copy: true } }, look('media/test-hidden'))('test/hidden-400.avif') ?? '', /prophet-depiction/);
  // One reader does not open what is never shown, and no more does the importer of the record.
  assert.match(uploadRule(RECS, { cc0: { copy: true } }, look('media/test-depicts', { second: undefined }))('test/depicts-400.avif') ?? '', /never shown/);
  assert.match(uploadRule(RECS, { cc0: { copy: true } }, look('media/test-depicts', { reader: 'Test' }))('test/depicts-400.avif') ?? '', /never shown/);
});
