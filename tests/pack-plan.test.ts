import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { familyNamed, familyOfIndexFile, familyOfKey, familyOfPack } from '../tools/media/lib/pack-family.ts';
import { cutIndex, indexLine, readIndex, writeIndex } from '../tools/media/lib/pack-index.ts';
import { packName, packNumber, planPacks, tarBytes, type FileEntry, type IndexLine } from '../tools/media/lib/pack-plan.ts';
import { baseOfKey, keyOfBase, originalOf, waitsForReview } from '../tools/media/lib/published.ts';
import { cardKey, publishedKeys } from './lib/pictures.ts';
import { TAR_END, tarHeader, tarPadding } from '../tools/media/lib/tar-write.ts';
import { fileKey, keysOf, widthsFor } from '../tools/media/lib/widths.ts';

const f = (k: string, n: number, h = `h-${k}`): FileEntry => ({ k, h, n });

test('widths: the standard widths below the original, then the original up to 1920; never enlarged', () => {
  assert.deepEqual(widthsFor(4000), [400, 960, 1920]);
  assert.deepEqual(widthsFor(1920), [400, 960, 1920]);
  assert.deepEqual(widthsFor(1200), [400, 960, 1200]);
  assert.deepEqual(widthsFor(900), [400, 900]);
  assert.deepEqual(widthsFor(400), [400]);
  assert.deepEqual(widthsFor(250), [250]);
  assert.deepEqual(widthsFor(0), []);
  assert.equal(fileKey('met/546454', 960, 'avif'), 'met/546454-960.avif');
  assert.deepEqual(keysOf({ base: 'met/5', w: [400, 900], fmt: 'avif' }, true), ['met/5-400.avif', 'met/5-900.avif', 'met/5-veil.avif']);
});

test('a media record publishes its widths, a veil for human remains, and nothing when it is hidden', () => {
  const file = { base: 'met/5', w: [400, 960], fmt: 'avif' };
  // A picture of an unknown kind that states no year waits for a look (tests/picture-rulings.test.ts, ruling 3): these are of 1890.
  const old = { start: { y: 1890 } };
  const seen = { reviewed: { by: 'A reviewer', at: '2026-12-24' } };
  assert.deepEqual(publishedKeys({ file, ...old }), ['met/5-400.avif', 'met/5-960.avif']);
  assert.deepEqual(publishedKeys({ file, ...old, flags: ['human-remains'], x: seen }), ['met/5-400.avif', 'met/5-960.avif', 'met/5-veil.avif']);
  assert.deepEqual(publishedKeys({ file, ...old, flags: ['prophet-depiction'] }), []);
  assert.deepEqual(publishedKeys({}), []);
  // Human remains and a hidden picture get no preview card: nobody in a chat chose to see them.
  assert.equal(cardKey({ id: 'object/a' }, { file, ...old }), 'cards/object/a.jpg');
  for (const flag of ['human-remains', 'prophet-depiction', 'no-depiction', 'image-withheld']) {
    assert.equal(cardKey({ id: 'object/a', flags: [flag] }, { file, ...old }), undefined, flag);
    assert.equal(cardKey({ id: 'object/a' }, { file, ...old, flags: [flag] }), undefined, flag);
  }
  assert.equal(baseOfKey('met/5-960.avif'), 'met/5');
  assert.ok(keyOfBase('met/5-960.avif', 'met/5') && !keyOfBase('met/5-960.avif', 'met/55'));
  // A flagged picture publishes nothing until the review list names who looked, and when.
  for (const flag of ['human-remains', 'image-withheld']) {
    assert.deepEqual(publishedKeys({ file, ...old, flags: [flag] }), []);
    assert.deepEqual(publishedKeys({ file, ...old, flags: [flag], x: { reviewed: { by: 'A reviewer' } } }), [], 'a mark without a day is none');
    assert.equal(waitsForReview({ flags: [flag], x: seen }), false);
  }
  assert.deepEqual(publishedKeys({ file, ...old, flags: ['prophet-depiction'], x: seen }), [], 'no mark opens a depiction of a prophet');
  // A model, a film and a sound publish their own file beside the still.
  assert.deepEqual(publishedKeys({ file, ...old, play: { key: 'model/a1.glb', n: 5 } }), ['met/5-400.avif', 'met/5-960.avif', 'model/a1.glb']);
  assert.deepEqual(publishedKeys({ kind: 'sound', play: { key: 'sound/a.m4a', n: 5 } }), ['sound/a.m4a']);
  assert.deepEqual(publishedKeys({ file, ...old, play: { key: 'film/a.mp4', n: 5 }, flags: ['prophet-depiction'] }), []);
  assert.ok(!keyOfBase('model/a1.glb', 'model/a1'));
  assert.equal(baseOfKey('model/a1.glb'), 'model/a1.glb');
  assert.equal(baseOfKey('walters/10062-3-1920.avif'), 'walters/10062-3');
  assert.ok(keyOfBase('met/5-960.avif', 'met/5'));
  assert.ok(keyOfBase('met/5-veil.avif', 'met/5'));
  assert.ok(!keyOfBase('met/54-960.avif', 'met/5'));
  assert.ok(!keyOfBase('walters/10062-3-960.avif', 'walters/10062'));
});

test('the size of a tar file: a header and padded data for each file, and the end mark', () => {
  assert.equal(tarBytes([]), 1024);
  assert.equal(tarBytes([1]), 1024 + 512 + 512);
  assert.equal(tarBytes([512, 513]), 1024 + (512 + 512) + (512 + 1024));
  assert.equal(packName(7), 'pack-0007.tar');
  assert.equal(packNumber('pack-0012.tar'), 12);
  assert.throws(() => packNumber('other.tar'));
});

test('a first run fills packs in the order of the keys and starts a new pack at the limit', () => {
  const files = [f('b/2-400.avif', 1000), f('a/1-400.avif', 1000), f('c/3-400.avif', 1000)];
  // Each file takes 512 + 1024 bytes; two files and the end mark are 4096 bytes.
  const plan = planPacks([], files, 4096);
  assert.deepEqual(plan.lines.map((l) => [l.k, l.p]), [
    ['a/1-400.avif', 'pack-0001.tar'], ['b/2-400.avif', 'pack-0001.tar'], ['c/3-400.avif', 'pack-0002.tar'],
  ]);
  assert.deepEqual(plan.write, ['pack-0001.tar', 'pack-0002.tar']);
  assert.deepEqual(plan.keep, []);
  for (const p of plan.write) {
    const sizes = plan.lines.filter((l) => l.p === p).map((l) => l.n);
    assert.ok(tarBytes(sizes) <= 4096);
  }
});

test('a second run with new pictures adds a new pack and leaves the old packs as they are', () => {
  const first = planPacks([], [f('a/1-400.avif', 1000), f('c/3-400.avif', 1000)], 1_000_000);
  assert.deepEqual(first.write, ['pack-0001.tar']);
  const second = planPacks(first.lines, [f('a/1-400.avif', 1000), f('b/2-400.avif', 500), f('c/3-400.avif', 1000)], 1_000_000);
  assert.deepEqual(second.keep, ['pack-0001.tar']);
  assert.deepEqual(second.write, ['pack-0002.tar']);
  // The old pack was not full, and still the new file does not go into it.
  assert.deepEqual(second.lines.map((l) => [l.k, l.p]), [
    ['a/1-400.avif', 'pack-0001.tar'], ['b/2-400.avif', 'pack-0002.tar'], ['c/3-400.avif', 'pack-0001.tar'],
  ]);
  // The same input again changes nothing.
  const third = planPacks(second.lines, second.lines.map(({ k, h, n }) => ({ k, h, n })), 1_000_000);
  assert.deepEqual(third.write, []);
  assert.deepEqual(third.keep, ['pack-0001.tar', 'pack-0002.tar']);
  assert.deepEqual(third.lines, second.lines);
});

test('a file that left makes its pack be written again without it; a changed file goes to a new pack', () => {
  const old: IndexLine[] = [
    { ...f('a/1-400.avif', 100), p: 'pack-0001.tar' }, { ...f('a/2-400.avif', 100), p: 'pack-0001.tar' },
    { ...f('b/1-400.avif', 100), p: 'pack-0002.tar' }, { ...f('c/1-400.avif', 100), p: 'pack-0003.tar' },
  ];
  // a/2 was flagged and must go; b/1 was made again with other bytes; c/1 stays.
  const plan = planPacks(old, [f('a/1-400.avif', 100), f('b/1-400.avif', 120, 'new-hash'), f('c/1-400.avif', 100)]);
  assert.deepEqual(plan.write, ['pack-0001.tar', 'pack-0004.tar']);
  assert.deepEqual(plan.keep, ['pack-0003.tar']);
  assert.deepEqual(plan.drop, ['pack-0002.tar']);
  assert.deepEqual(plan.lines.map((l) => [l.k, l.p]), [
    ['a/1-400.avif', 'pack-0001.tar'], ['b/1-400.avif', 'pack-0004.tar'], ['c/1-400.avif', 'pack-0003.tar'],
  ]);
  assert.ok(!plan.lines.some((l) => l.k === 'a/2-400.avif'));
});

test('a pack number is never used again, and a file larger than a pack is refused', () => {
  const plan = planPacks([], [f('a/1-400.avif', 100)], 1_000_000, 9);
  assert.deepEqual(plan.write, ['pack-0010.tar']);
  assert.throws(() => planPacks([], [f('a/1-400.avif', 5000)], 4096), /larger than a pack/);
  assert.throws(() => planPacks([], [f('a/1-400.avif', 1), f('a/1-400.avif', 1)]), /listed twice/);
});

test('a tar header has the name, the size in octal and a valid checksum; the same input gives the same bytes', () => {
  const h = tarHeader('met/546454-960.avif', 1000);
  assert.equal(h.length, 512);
  assert.equal(h.subarray(0, 19).toString('ascii'), 'met/546454-960.avif');
  assert.equal(parseInt(h.subarray(124, 135).toString('ascii'), 8), 1000);
  assert.equal(h.subarray(257, 262).toString('ascii'), 'ustar');
  const stored = parseInt(h.subarray(148, 154).toString('ascii'), 8);
  const copy = Buffer.from(h);
  copy.fill(0x20, 148, 156);
  assert.equal(copy.reduce((s, b) => s + b, 0), stored);
  assert.ok(h.equals(tarHeader('met/546454-960.avif', 1000)));
  assert.equal(tarPadding(1000).length, 24);
  assert.equal(tarPadding(1024).length, 0);
  assert.equal(TAR_END.length, 1024);
  assert.throws(() => tarHeader('x'.repeat(101), 1));
});

test('the index is cut into files below the limit and the order of the lines is kept', () => {
  const lines: IndexLine[] = Array.from({ length: 10 }, (_, i) => ({ k: `a/${i}-400.avif`, h: 'f'.repeat(64), n: 1000 + i, p: 'pack-0001.tar' }));
  assert.equal(indexLine(lines[0]), `{"k":"a/0-400.avif","h":"${'f'.repeat(64)}","n":1000,"p":"pack-0001.tar"}`);
  const one = Buffer.byteLength(indexLine(lines[0])) + 1;
  const files = cutIndex(lines, one * 4);
  assert.equal(files.length, 3);
  assert.ok(files.every((t) => Buffer.byteLength(t) <= one * 4 && t.endsWith('\n')));
  assert.deepEqual(files.join('').trim().split('\n').map((t) => JSON.parse(t).k), lines.map((l) => l.k));
});

test('a family of packs has its own names and numbers', () => {
  assert.equal(familyOfKey('met/5-400.avif').name, 'main');
  assert.equal(familyOfKey('description/1267830-400.avif').name, 'plates');
  assert.equal(familyOfKey('later/met-447000-400.avif').name, 'later');
  assert.equal(familyOfKey('cards/object/later-met-447000.jpg').name, 'cards');
  assert.equal(familyOfPack('cards-0001.tar')?.name, 'cards');
  assert.equal(familyOfPack('pack-0003.tar')?.name, 'main');
  assert.equal(familyOfPack('later-0001.tar')?.name, 'later');
  assert.equal(familyOfIndexFile('files-later00.jsonl')?.name, 'later');
  assert.equal(familyOfPack('plates-0001.tar')?.name, 'plates');
  assert.equal(familyOfPack('other-0001.tar'), undefined);
  assert.equal(familyOfIndexFile('files-00.jsonl')?.name, 'main');
  assert.equal(familyOfIndexFile('files-plates00.jsonl')?.name, 'plates');
  assert.equal(familyOfIndexFile('files-other00.jsonl'), undefined);
  assert.throws(() => familyNamed('nothing'));
  const plan = planPacks([], [f('description/1-400.avif', 1000), f('description/2-400.avif', 1000)], 2600, 4, 'plates');
  assert.deepEqual(plan.write, ['plates-0005.tar', 'plates-0006.tar']);
  assert.equal(packNumber('plates-0006.tar', 'plates'), 6);
  assert.throws(() => packNumber('plates-0006.tar'));
});

test('the index keeps the lines of each family in files of their own and reads them all back', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pack-index-'));
  try {
    const line = (k: string, p: string): IndexLine => ({ k, h: 'a'.repeat(64), n: 1, p });
    const packs = [{ name: 'pack-0001.tar', sha256: 'x', bytes: 1, files: 1 }, { name: 'plates-0001.tar', sha256: 'y', bytes: 1, files: 1 }];
    // The key of the plate sorts before the key of the Met picture; the families stay apart.
    const names = writeIndex({ packs, lines: [line('description/1-400.avif', 'plates-0001.tar'), line('met/1-400.avif', 'pack-0001.tar')] }, dir);
    assert.deepEqual(names, ['packs.json', 'files-00.jsonl', 'files-plates00.jsonl']);
    const back = readIndex(dir);
    assert.deepEqual(back.lines.map((l) => l.k), ['met/1-400.avif', 'description/1-400.avif']);
    assert.deepEqual(back.packs, packs);
    assert.deepEqual(writeIndex({ packs: [packs[0]], lines: [line('met/1-400.avif', 'pack-0001.tar')] }, dir), ['packs.json', 'files-00.jsonl']);
    assert.deepEqual(readdirSync(dir).sort(), ['files-00.jsonl', 'packs.json']);
  } finally { rmSync(dir, { recursive: true }); }
});

// "--help" was once a real run on the shared folder. The work folder of this test is empty and stays empty.
test('the pack tool stops on an option that it does not know, before it reads or writes anything', () => {
  const work = mkdtempSync(join(tmpdir(), 'pack-options-'));
  try {
    for (const args of [['--help'], ['--dry', 'plates'], ['--family', 'plates', '--dyr']]) {
      const run = spawnSync(process.execPath, [join(import.meta.dirname, '..', 'tools', 'media', 'pack.ts'), ...args], { env: { ...process.env, MUSEUM_WORK: work }, encoding: 'utf8' });
      assert.equal(run.status, 2, args.join(' '));
      assert.match(run.stderr, /does not know "(--help|plates|--dyr)"/);
    }
    assert.deepEqual(readdirSync(work), []);
  } finally { rmSync(work, { recursive: true }); }
});

test('the original of a plate is the harvested file that its record names', () => {
  assert.equal(originalOf({ file: { base: 'met/5', w: [400], fmt: 'avif' } }), 'met/5');
  assert.equal(originalOf({ file: { base: 'description/1', w: [400], fmt: 'avif' }, x: { original: 'commons/7' } }), 'commons/7');
});

// A card belongs to a record and no media record names it: the family "cards" once planned 0 files, and `check licences` asked for the cards all the same.
test('the pack tool packs the preview cards that the check asks for, of records and of stories', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pack-cards-'));
  try {
    const engine = join(import.meta.dirname, '..');
    const museum = join(dir, 'museum');
    cpSync(join(engine, 'fixture'), museum, { recursive: true, filter: (f) => !f.startsWith(join(engine, 'fixture', 'dist')) });
    const env = { ...process.env, MUSEUM_ROOT: museum, MUSEUM_WORK: join(dir, 'work') };
    const run = (...args: string[]) => { const r = spawnSync(process.execPath, args, { cwd: museum, env, encoding: 'utf8' }); return { code: r.status, out: `${r.stdout}${r.stderr}` }; };
    const pack = (...args: string[]) => run(join(engine, 'tools/media/pack.ts'), '--family', 'cards', ...args);
    const licences = () => run(join(engine, 'bin/museum.ts'), 'check', 'licences');
    const index = join(museum, 'derived/media');
    const wanted = readFileSync(join(index, 'files-cards00.jsonl'), 'utf8').trim().split('\n').map((l) => (JSON.parse(l) as IndexLine).k);
    assert.ok(wanted.length > 3 && wanted.some((k) => k.startsWith('cards/story/')) && wanted.some((k) => k.startsWith('cards/person/')));
    // Before the cards are packed the check misses them.
    rmSync(join(index, 'files-cards00.jsonl'));
    const packs = JSON.parse(readFileSync(join(index, 'packs.json'), 'utf8')) as { packs: { name: string }[] };
    writeFileSync(join(index, 'packs.json'), JSON.stringify({ ...packs, packs: packs.packs.filter((p) => !p.name.startsWith('cards-')) }));
    assert.match(licences().out, new RegExp(`FAIL {2}licences {8}${wanted.length} problem`));
    // Nothing is made yet: the tool names what is missing and how it is made.
    const none = pack();
    assert.equal(none.code, 1);
    assert.match(none.out, new RegExp(`${wanted.length} files are not made yet[\\s\\S]*share\\.ts`));
    for (const k of [...wanted, 'cards/object/test-nobody.jpg']) { const f = join(dir, 'work/media', k); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, `card ${k}`); }
    assert.match(pack('--dry').out, new RegExp(`plan: ${wanted.length} files`));
    const got = pack();
    assert.equal(got.code, 0, got.out);
    assert.match(got.out, /1 files below .* belong to no record that publishes them: left out/);
    assert.deepEqual(readIndex(index).lines.filter((l) => l.k.startsWith('cards/')).map((l) => l.k), wanted);
    assert.equal(licences().code, 0, licences().out);
  } finally { rmSync(dir, { recursive: true }); }
});
