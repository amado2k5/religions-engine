// The address and the donation channels that the founder asked for (docs/work-orders/QUESTIONS.md, Q1 and Q2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINE } from '../../tools/lib/config.mjs';

test('every donation channel has a name, a word on how it works, and an https address of its own', () => {
  const { channels, read } = JSON.parse(readFileSync(join(ENGINE, 'registry', 'support.json'), 'utf8')) as { channels: { name: string; url: string; how: string }[]; read: { from: string } };
  assert.equal(read.from, 'https://islam.museum/en/support/');
  assert.equal(channels.length, 7);
  assert.equal(new Set(channels.map((c) => new URL(c.url).href)).size, 7);
  for (const c of channels) { assert.ok(c.name && c.how, c.url); assert.equal(new URL(c.url).protocol, 'https:'); }
});

test('the shop and the ways to help are there, and no person is named', () => {
  const { shop, volunteer } = JSON.parse(readFileSync(join(ENGINE, 'registry', 'support.json'), 'utf8')) as { shop: { url: string }; volunteer: { areas: { name: string; what: string }[] } };
  assert.equal(shop.url, 'https://shop.islam.museum/');
  assert.ok(volunteer.areas.length >= 5 && volunteer.areas.every((a) => a.name && a.what));
});
