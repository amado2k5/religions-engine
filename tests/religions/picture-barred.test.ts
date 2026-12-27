// The holders whose pictures are never copied (schema/no-pictures-from.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import { noPicturesFrom, pictureBarred } from '../../tools/ingest/lib/picture-barred.ts';

test('a holder of the list gives no picture: by its name, by its host, by a host below it, and by an address inside an archive', () => {
  assert.ok(noPicturesFrom().length > 10);
  assert.equal(pictureBarred({ source: 'louvre', source_url: 'https://example.org/1.jpg' }), true);
  assert.equal(pictureBarred({ source: 'x', source_url: 'https://collections.louvre.fr/1.jpg' }), true);
  assert.equal(pictureBarred({ source: 'x', source_url: 'https://web.archive.org/web/2020/https://www.rijksmuseum.nl/1.jpg' }), true);
  assert.equal(pictureBarred({ source: 'x', source_url: 'no address' }), true);
});
test('the three collections that our pictures come from are open', () => {
  for (const url of ['https://images.metmuseum.org/CRDImages/a.jpg', 'https://openaccess-cdn.clevelandart.org/a.jpg', 'https://api.nga.gov/iiif/a.jpg']) assert.equal(pictureBarred({ source: 'met', source_url: url }), false, url);
});
