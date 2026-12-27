// What the first pieces of our four museums needed of the engine: more living scripts, a museum without chapters and areas, and texts that name their letters.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scriptOfCode, scriptsIn } from '../../site/lib/scripts.ts';
import { classLinks } from '../../site/reference/lists.ts';
import { load } from '../../site/lib/store.ts';
import { reservedNames } from '../../tools/fonts/licence.ts';
import { versionOf } from '../../tools/ingest/passages.ts';

test('the living scripts of the four museums are known, each by a letter of its own', () => {
  // One letter of each: Telugu, Kannada, Malayalam, Odia, Sinhala, Burmese, Thai, Lao, Khmer, Tibetan, Mongolian, Tai Tham, Hiragana, Katakana, Hangul, Gothic.
  const letters = [0x0C05, 0x0C85, 0x0D05, 0x0B05, 0x0D85, 0x1000, 0x0E01, 0x0E81, 0x1780, 0x0F40, 0x1820, 0x1A20, 0x3042, 0x30A2, 0xAC00, 0x10330];
  const found = letters.map((cp) => scriptOfCode(cp)?.id);
  assert.ok(found.every(Boolean), JSON.stringify(found));
  assert.equal(new Set(found).size, letters.length);
  assert.equal(scriptsIn('Bodh Gaya').some((s) => found.includes(s.id)), false);
});

test('the Greek Font Society writes a reserved name between angle brackets', () => {
  assert.deepEqual(reservedNames('Copyright (c) 2010, A Society, with Reserved Font Name <Some Greek>.\n\nThis Font Software is licensed under the SIL Open Font License, Version 1.1.'), { names: ['Some Greek'] });
});

test('a text may name its letters with its language, and one that also runs downward is set from left to right', () => {
  const raw = { title: 'x', reference_system: 'x', versions: [{ lang: 'sa', dir: 'ltr or vertical' as 'ltr', edition: 'x', licence: 'x', source_url: 'https://example.org/', lines: [['1', 'made up']] as [string, string][] }] };
  const pick = { id: 'x', version: 0, lic: 'pd', source: 'source/x' };
  assert.equal(versionOf(raw, 'x.json', { ...pick, lang: 'sa-Latn' }).lang, 'sa-Latn');
  assert.equal(versionOf(raw, 'x.json', pick).lang, 'sa');
  assert.equal(versionOf(raw, 'x.json', pick).dir, 'ltr');
});

test('no list is offered for a class that has no record', () => {
  const store = load();
  assert.match(String(classLinks(store)), /\/all\/route\//);
  const without = { ...store, byClass: new Map([...store.byClass].filter(([c]) => c !== 'route')) } as typeof store;
  assert.doesNotMatch(String(classLinks(without)), /\/all\/route\//);
  assert.match(String(classLinks(without)), /\/all\/place\//);
});
