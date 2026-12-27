// The signs of Chinese and Japanese go with Chinese characters, whatever stands around them (tools/fonts/text.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { addText, type Need } from '../../tools/fonts/text.ts';

test('a full-width comma in a file without a language is a sign of Chinese characters, and a Latin comma is not', () => {
  const need: Need = new Map();
  addText(need, 'Lotus Sutra 如是我聞，一時。 and, then', 'latn');
  assert.ok(need.get('hani')!.has(0xff0c) && need.get('hani')!.has(0x3002));
  assert.ok(!need.get('latn')!.has(0xff0c) && need.get('latn')!.has(0x2c));
});
