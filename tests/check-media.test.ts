import assert from 'node:assert/strict';
import { test } from 'node:test';
import { licenceProblems } from '../tools/check/media.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { cardKey } from './lib/pictures.ts';

const licences = { cc0: { copy: true }, 'read-only': { copy: false } };
const media = (id: string, more: Partial<Rec> = {}): { file: string; line: number; rec: Rec } => ({
  file: 'data/media/test-00.jsonl', line: 1,
  rec: {
    // A picture of an unknown kind that states no year waits for a look, like a photograph without a date (tests/picture-rulings.test.ts, ruling 3): these are of 1890.
    id, kind: 'image', start: { y: 1890 }, label: 'A picture', lic: 'cc0', credit: 'A museum', page: 'https://example.org/1',
    file: { base: id.replace('media/', '').replace('-', '/'), w: [400], fmt: 'avif' },
    src: [{ id: 'source/test' }], prov: { by: 'test', v: 1 }, ...more,
  },
});
/** Human remains that somebody has looked at: only then the files are published. */
const REMAINS: Partial<Rec> = { flags: ['human-remains'], x: { reviewed: { by: 'A reviewer', at: '2026-12-24' } } };
const line = (k: string, p = 'pack-0001.tar') => ({ k, h: 'a'.repeat(64), n: 10, p });
const packs = (files: number) => [{ name: 'pack-0001.tar', sha256: 'b'.repeat(64), bytes: 4096, files }];
const picture = (id: string, img: string[], flags: string[] = []) => ({ file: 'data/object/test-00.jsonl', line: 1, id, img, flags });
const bare = (...args: Parameters<typeof licenceProblems>) => licenceProblems(...args).map((p) => p.message);
/** The problems of a set whose preview cards are all there, so that a test names only the files that it is about. */
const messages: typeof bare = (m, pictures, index, ...rest) => {
  const byId = new Map(m.map(({ rec }) => [rec.id, rec]));
  const cards = pictures.map((p) => cardKey(p, byId.get(p.img[0] ?? ''))).filter((k) => k !== undefined).sort().map((k) => line(k, 'cards-0001.tar'));
  const pack = cards.length ? [{ ...packs(cards.length)[0]!, name: 'cards-0001.tar' }] : [];
  return bare(m, pictures, { packs: [...index.packs, ...pack], lines: [...index.lines, ...cards] }, ...rest);
};

test('a full and matching set has no problem', () => {
  const m = [media('media/met-1'), media('media/met-2', REMAINS)];
  const index = { packs: packs(3), lines: [line('met/1-400.avif'), line('met/2-400.avif'), line('met/2-veil.avif')] };
  assert.deepEqual(messages(m, [picture('object/met-1', ['media/met-1'])], index, licences), []);
});

test('a media record needs a licence that allows copying, a credit and the address of its original', () => {
  const m = [media('media/met-1', { lic: 'read-only' }), media('media/met-2', { credit: '' }), media('media/met-3', { page: 'not an address' })];
  const index = { packs: packs(3), lines: [line('met/1-400.avif'), line('met/2-400.avif'), line('met/3-400.avif')] };
  const got = messages(m, [], index, licences);
  assert.equal(got.length, 3);
  assert.match(got[0], /media\/met-1: the licence class "read-only" does not allow copying/);
  assert.match(got[1], /media\/met-2: no credit/);
  assert.match(got[2], /media\/met-3: no address/);
});

test('img must point to a media record', () => {
  const got = messages([media('media/met-1')], [picture('object/met-9', ['media/met-9'])], { packs: packs(1), lines: [line('met/1-400.avif')] }, licences);
  assert.deepEqual(got, ['object/met-9: img points to media/met-9, which is not a media record']);
});

test('every file of a picture that may be shown must be in the pack index', () => {
  const got = messages([media('media/met-1', REMAINS)], [], { packs: packs(1), lines: [line('met/1-400.avif')] }, licences);
  assert.deepEqual(got, ['media/met-1: the file met/1-veil.avif is not in the pack index']);
});

test('a record has the preview card of its first picture, and a record that is guarded has none', () => {
  const lines = [line('met/1-400.avif'), line('met/2-400.avif'), line('met/2-veil.avif')];
  // The picture of an object of human remains shows human remains, and the picture of a record that islam.museum withholds waits with it (the rule of
  // the pictures): so the guarded records of this test have pictures of their own. A contested record keeps an open picture, and has no card.
  const m = [media('media/met-1'), media('media/met-2', REMAINS), media('media/met-4')];
  const of = [picture('object/a', ['media/met-1']), picture('object/b', ['media/met-2']), picture('object/c', ['media/met-1'], ['contested']), picture('object/d', ['media/met-4'], ['image-withheld'])];
  assert.deepEqual(bare(m, of, { packs: packs(3), lines }, licences), ['object/a: the preview card cards/object/a.jpg is not in the pack index (.engine/tools/media/share.ts makes it, then pack.ts --family cards)']);
  const share = { ...packs(4)[0]!, name: 'cards-0001.tar' };
  const cards = ['a', 'b', 'c', 'd'].map((x) => line(`cards/object/${x}.jpg`, 'cards-0001.tar'));
  const got = bare(m, of, { packs: [...packs(3), share], lines: [...lines, ...cards] }, licences);
  assert.equal(got.length, 3);
  for (const [i, x] of ['b', 'c', 'd'].entries()) assert.match(got[i]!, new RegExp(`^cards/object/${x}\\.jpg is a preview card of a record that has none`));
});

test('a model, a film and a sound need their own file in the pack index, and a picture must not have one', () => {
  const model = media('media/model-a1', { kind: 'model', play: { key: 'model/a1.glb', n: 10 } });
  const own = (n: number) => packs(n).map((p) => ({ ...p, name: 'av-0001.tar' }));
  const lines = [line('model/a1-400.avif', 'av-0001.tar'), line('model/a1.glb', 'av-0001.tar')];
  assert.deepEqual(messages([model], [], { packs: own(2), lines }, licences), []);
  // Films, sounds and scans have packs of their own (`tools/media/lib/pack-family.ts`).
  assert.deepEqual(messages([model], [], { packs: packs(2), lines: [line('model/a1-400.avif'), line('model/a1.glb')] }, licences),
    ['model/a1-400.avif is of the family "av" and is in pack-0001.tar', 'model/a1.glb is of the family "av" and is in pack-0001.tar']);
  assert.deepEqual(messages([model], [], { packs: own(1), lines: lines.slice(0, 1) }, licences), ['media/model-a1: the file model/a1.glb is not in the pack index']);
  const both = messages([media('media/met-1', { play: { key: 'met/1.glb', n: 10 } })], [], { packs: packs(2), lines: [line('met/1-400.avif'), line('met/1.glb')] }, licences);
  assert.deepEqual(both, ['media/met-1: a record of the kind "image" has no file to play']);
});

test('a picture flagged prophet-depiction has no file, is in no pack and is shown by no record', () => {
  const hidden = media('media/met-1', { flags: ['prophet-depiction'], file: undefined, x: { base: 'met/1' } });
  assert.deepEqual(messages([hidden], [], { packs: [], lines: [] }, licences), []);
  const packed = messages([hidden], [], { packs: packs(1), lines: [line('met/1-400.avif')] }, licences);
  assert.deepEqual(packed, ['met/1-400.avif is a file of a picture flagged prophet-depiction; it must not be in a pack']);
  const shown = messages([hidden], [picture('object/met-1', ['media/met-1'], ['prophet-depiction'])], { packs: [], lines: [] }, licences);
  assert.equal(shown.length, 2);
  assert.match(shown[0], /is flagged prophet-depiction and has a picture in img/);
  assert.match(shown[1], /img points to media\/met-1, which is flagged prophet-depiction/);
  const withFile = messages([media('media/met-1', { flags: ['prophet-depiction'] })], [], { packs: [], lines: [] }, licences);
  assert.deepEqual(withFile, ['media/met-1: is flagged prophet-depiction and still has a file']);
});

test('the index must be sorted, must name listed packs and must hold nothing that no record publishes', () => {
  const m = [media('media/met-1'), media('media/met-2')];
  const index = { packs: packs(2), lines: [line('met/2-400.avif'), line('met/1-400.avif', 'pack-0009.tar'), line('met/7-400.avif')] };
  const got = messages(m, [], index, licences);
  assert.ok(got.some((t) => /not sorted by key at met\/1-400.avif/.test(t)));
  assert.ok(got.some((t) => /met\/1-400.avif is in pack-0009.tar, which packs.json does not list/.test(t)));
  assert.ok(got.some((t) => /met\/7-400.avif is in the pack index and no media record publishes it/.test(t)));
  assert.ok(got.some((t) => /pack-0001.tar: packs.json says 2 files, the index has 2/.test(t)) === false);
});

test('many problems of one sort are counted, not all listed', () => {
  const m = Array.from({ length: 40 }, (_, i) => media(`media/met-${i + 1}`));
  const got = messages(m, [], { packs: [], lines: [] }, licences);
  assert.equal(got.length, 26);
  assert.match(got[25], /15 more problems of the sort "missing"/);
});

test('each family of packs has its own order, and a file stands in a pack of its own family', () => {
  const m = [media('media/met-1'), media('media/description-1')];
  const both = [...packs(1), { ...packs(1)[0], name: 'plates-0001.tar' }];
  const met = line('met/1-400.avif');
  const plate = line('description/1-400.avif', 'plates-0001.tar');
  assert.deepEqual(messages(m, [], { packs: both, lines: [met, plate] }, licences), []);
  const wrong = messages(m, [], { packs: [{ ...packs(2)[0] }], lines: [met, line('description/1-400.avif')] }, licences);
  assert.deepEqual(wrong, ['description/1-400.avif is of the family "plates" and is in pack-0001.tar']);
  const torn = messages([...m, media('media/met-2')], [], { packs: [packs(2)[0], both[1]], lines: [met, plate, line('met/2-400.avif')] }, licences);
  assert.deepEqual(torn, ['the lines of the family "main" do not stand together at met/2-400.avif']);
});

test('human remains that nobody has looked at have no file in a pack', () => {
  const m = [media('media/met-1', { flags: ['human-remains'] })];
  assert.deepEqual(messages(m, [], { packs: [], lines: [] }, licences), []);
  assert.match(messages(m, [], { packs: packs(1), lines: [line('met/1-400.avif')] }, licences).join(), /^met\/1-400\.avif is a file of a picture that the rule of the pictures holds back \(media\/met-1: the picture carries the flag human-remains and no review mark\); it must not be in a pack/);
});

test('a picture that only an unread page uses is asked for in no pack, and a file of it in a pack is a fault', () => {
  const rec = { id: 'media/x-1', kind: 'photograph', start: { y: 1890 }, label: 'X', lic: 'cc0', credit: 'c', page: 'https://x.example/1', src: [{ id: 'source/x' }], prov: { by: 't', v: 1 }, file: { base: 'x/1', w: [400], ow: 400, oh: 300, fmt: 'avif' } } as never;
  const of = (lines: string[], unread: Set<string>) => licenceProblems([{ file: 'data/media/x.jsonl', line: 1, rec }], [], { packs: [{ name: 'pack-0001.tar', sha256: 'a'.repeat(64), bytes: 9, files: lines.length }], lines: lines.map((k) => ({ k, h: 'a'.repeat(64), n: 1, p: 'pack-0001.tar' })) }, { cc0: { copy: true } }, undefined, unread).map((p) => p.message);
  assert.deepEqual(of([], new Set(['media/x-1'])), []);
  assert.match(of(['x/1-400.avif'], new Set(['media/x-1'])).join(), /waiting for its second reader uses/);
  assert.deepEqual(of(['x/1-400.avif'], new Set()), []);
});
