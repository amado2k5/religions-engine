// The head of a page is final before the first deploy: a change of its fields or of their order writes every page of a
// museum again. This test holds both. Do not edit the list below without a decision.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { head, type HeadOpts } from '../site/kit/head.ts';

const LOOK = { firstFonts: [], themeColour: { dark: '#111111', light: '#eeeeee' } };
const of = (o: Partial<HeadOpts> = {}) => head(LOOK, { url: '/object/test/', title: 'Test Object', desc: 'A test.', ...o }).s;
/** The fields of a head, each by its name. */
const fields = (html: string) => html.split('\n').map((l) => {
  const meta = /^<meta (?:name|property)="([^"]+)"/.exec(l)?.[1];
  if (meta) return meta;
  if (l.startsWith('<meta charset')) return 'charset';
  if (l.startsWith('<title>')) return 'title';
  const rel = /^<link rel="([^"]+)"/.exec(l)?.[1];
  if (rel) return rel;
  return l.startsWith('<script type="application/ld+json"') ? 'json-ld' : l.startsWith('<script src=') ? 'early script' : `unknown: ${l}`;
});
const START = ['charset', 'viewport', 'title', 'description'];
const CARD = ['og:image', 'og:image:type', 'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:card', 'twitter:image', 'twitter:image:alt'];
const END = ['color-scheme', 'theme-color', 'theme-color', 'icon', 'apple-touch-icon', 'api-catalog', 'service-desc', 'service-doc', 'mcp-server'];

test('the fields of the head stand in their fixed order', () => {
  assert.deepEqual(fields(of()), [...START, 'canonical', 'og:site_name', 'og:type', 'og:title', 'og:description', 'og:url', ...CARD, 'stylesheet', ...END]);
  assert.deepEqual(fields(of({ jsonLd: { '@type': 'Thing' }, styles: ['/assets/story.css'], early: ['/assets/theme.js'] })),
    [...START, 'canonical', 'og:site_name', 'og:type', 'og:title', 'og:description', 'og:url', ...CARD, 'json-ld', 'stylesheet', 'stylesheet', ...END, 'early script']);
  // The page of a record names the file of the open API that holds it (decision E36).
  assert.deepEqual(fields(of({ data: '/api/v1/object/test.json', early: ['/assets/theme.js'] })).slice(-3), ['mcp-server', 'alternate', 'early script']);
  // A page that search engines must not list has no address of its own.
  assert.deepEqual(fields(of({ url: '/404.html', index: false })), [...START, 'robots', 'og:site_name', 'og:type', 'og:title', 'og:description', ...CARD, 'stylesheet', ...END]);
});

test('the preview card is a JPEG of 1200 by 630 with its size and its words: of the record, or of the museum', () => {
  for (const [o, path] of [[{ card: '/media/cards/object/test.jpg' }, '/media/cards/object/test.jpg'], [{}, '/share.jpg']] as const) {
    const html = of(o);
    for (const field of ['property="og:image"', 'name="twitter:image"']) assert.match(html, new RegExp(`<meta ${field} content="https://[^"/]+${path.replaceAll('.', '\\.')}">`));
    assert.match(html, /og:image:type" content="image\/jpeg"/);
    assert.match(html, /og:image:width" content="1200"[\s\S]*og:image:height" content="630"/);
    assert.match(html, /og:image:alt" content="[^"]+"/);
    assert.match(html, /twitter:image:alt" content="[^"]+"/);
  }
  for (const card of ['/media/x.avif', 'https://example.org/x.jpg', '/a b.jpg']) assert.throws(() => of({ card }), /a preview card is a JPEG of this site/);
});

test('the head holds no version, no date, no commit and no count, and is the same twice', () => {
  const html = of();
  assert.equal(html, of());
  assert.doesNotMatch(html, /\b20\d\d-\d\d|\b[0-9a-f]{7,40}\b|\?v=|generator/);
});

test('an address is whole, and words of the page cannot leave their field', () => {
  assert.throws(() => of({ url: 'object/test/' }), /begins and ends/);
  assert.throws(() => of({ url: '/object/test' }), /begins and ends/);
  const html = of({ title: 'A "test" <b>', jsonLd: { name: '</script><b>' } });
  assert.doesNotMatch(html, /<b>/);
});
