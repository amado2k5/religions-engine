// The page of a record that is never shown in a picture (tools/check/never-shown.ts): the addresses of the pictures decide, and
// no class name and no element does.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { jsonLdImages, neverShownOf, neverShownProblems, shownIn } from '../tools/check/never-shown.ts';

const ORIGIN = 'https://testland.islam.museum';
const media = (n: string, more: object = {}) => ({ id: `media/${n}`, cls: 'media', file: { base: `test/${n}`, w: [400], fmt: 'avif' }, ...more });
const person = (slug: string, more: object = {}) => ({ id: `person/${slug}`, cls: 'person', ...more });
const RECS = [
  person('figure', { flags: ['no-depiction'], img: ['media/named'] }),
  person('waiting', { flags: ['image-withheld'], img: ['media/kept'] }),
  person('seen', { flags: ['image-withheld'], img: ['media/kept'], x: { reviewed: { by: 'A reviewer', at: '2026-12-24' } } }),
  person('writer', { img: ['media/portrait'] }),
  media('named'), media('kept'), media('portrait'), media('nobody'), media('linked'), media('told'),
  media('shown', { rel: [['depicts', 'person/figure'], ['depicts', 'person/writer']] }),
  media('hidden', { file: undefined, x: { base: 'test/hidden' }, rel: [['depicts', 'person/figure']] }),
  media('film', { play: { key: 'test/film.mp4', n: 1 }, rel: [['depicts', 'person/figure']] }),
];
const store = { byId: new Map(RECS.map((r) => [r.id, r])), stories: new Map([['walk', { parts: [{ picture: 'media/told' }] }]]) } as unknown as Parameters<typeof neverShownOf>[0];
const rules = neverShownOf(store, [{ id: 'person/figure', img: ['media/linked'] }]);
const of = (main: string, head = '', url = '/person/figure/') => neverShownProblems(`<html><head>${head}</head><body><header><img src="/logo.png"></header><main id="main">${main}</main></body></html>`, url, rules, ORIGIN);

test('the pages are those of the records that no page shows today', () => {
  assert.deepEqual([...rules.pages.values()].sort(), ['person/figure', 'person/waiting']);
  assert.deepEqual(of('<img src="/media/test/portrait-400.avif">', '', '/person/writer/'), []);
});

test('a picture of the record is found in every form of the markup', () => {
  const at = '/media/test/named-400.avif';
  for (const markup of [
    `<img src="${at}" alt="">`, `<IMG alt='' SRC='${at}'>`, `<img src=${at}>`, `<picture><source srcset="${at} 400w, /media/test/named-960.avif 960w"></picture>`,
    `<div style="background-image: url('${at}')"></div>`, `<div style="background:url(${at}) center"></div>`, `<svg><image href="${at}"/></svg>`, `<video poster="${at}"></video>`,
    `<div data-src="${at}"></div>`, `<img src="${ORIGIN}${at}">`, '<img src="/media/test%2Fnamed-400.avif">', `<a href="${at}">The picture</a>`,
  ]) assert.match(of(markup).join(), /person\/figure/, markup);
  // By a picture link, by what the media record depicts, by a file that the record keeps back, and by a film.
  for (const file of ['linked-400.avif', 'shown-veil.avif', 'hidden-960.avif', 'film.mp4', 'film-400.avif']) assert.match(of(`<video src="/media/test/${file}"></video>`).join(), /is a picture of person\/figure/, file);
  assert.match(of('<img src="/media/test/kept-400.avif">', '', '/person/waiting/').join(), /is a picture of person\/waiting/);
});

test('the preview card and the JSON-LD name no picture but the card of the museum', () => {
  const card = (at: string) => `<meta property="og:image" content="${ORIGIN}${at}"><meta name="twitter:image" content="${ORIGIN}${at}">`;
  const ld = (v: unknown) => `<script type="application/ld+json">${JSON.stringify(v).replace(/</g, '\\u003c')}</script>`;
  assert.deepEqual(of('', card('/share.jpg') + ld({ '@type': 'Person', name: 'x' })), []);
  for (const at of ['/media/cards/person/figure.jpg', '/media/cards/person/writer.jpg', '/media/test/named-400.avif', '/figure.jpg']) {
    assert.ok(of('', card(at)).length, at);
    for (const v of [{ image: at }, { image: [`${ORIGIN}${at}`] }, { '@graph': [{ image: { '@type': 'ImageObject', contentUrl: at } }] }]) assert.ok(of('', ld(v)).length, JSON.stringify(v));
  }
  assert.equal(jsonLdImages('<script type="application/ld+json">{</script>'), undefined);
  assert.match(of('', '<script type="application/ld+json">{</script>').join(), /cannot be read/);
});

test('a picture of other records may stand in a list, a mark of the museum too, and a file of nobody may not', () => {
  assert.deepEqual(of('<img src="/media/test/portrait-400.avif"><img src="/media/test/told-400.avif"><img src="/assets/star.svg"><svg><path d="M0 0"/></svg><audio src="/media/test/name.m4a"></audio>'), []);
  for (const at of ['/media/test/nobody-400.avif', '/media/test/unknown-400.avif', '/plate.jpg', '/media/plate.svg', 'https://elsewhere.example/a.svg', '//elsewhere.example/a.svg', 'data:image/png;base64,AAAA']) {
    assert.match(of(`<img src="${at}">`).join(), /no record says whose it is/, at);
  }
  // The header is the same on every page, and a link to the page of a holder shows no picture.
  assert.deepEqual(of('<a href="https://holder.example/1.jpg">The original</a>'), []);
  assert.deepEqual(shownIn('<img src="/a.avif" srcset="/a.avif 1x, /b.avif 2x"><!-- <img src="/c.avif"> -->'), ['/a.avif', '/a.avif', '/b.avif']);
});
