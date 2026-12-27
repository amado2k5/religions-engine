// The word of site/promises.json that the smoke test looks for in the texts stands in the built index (check:built), so that nobody learns it from a deploy.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TestMuseum } from './lib/ingest-museum.ts';

test('a promised word that no text holds fails check:built with the word', (t) => {
  const m = new TestMuseum(t, { fresh: false });
  assert.equal(m.museum(['build']).code, 0);
  const check = () => m.museum(['check:built', 'texts']);
  const good = check();
  assert.equal(good.code, 0, good.text);
  const promises = m.json<{ texts: object }>('site/promises.json');
  m.write('site/promises.json', { ...promises, texts: { ...promises.texts, word: 'zebrafish' } });
  const bad = check();
  assert.equal(bad.code, 1);
  assert.match(bad.text, /site\/promises\.json: no text of the site holds the word "zebrafish"/);
  m.write('site/promises.json', { ...promises, texts: false });
  assert.equal(check().code, 0, 'a museum that promises no texts is asked for no word');
});
