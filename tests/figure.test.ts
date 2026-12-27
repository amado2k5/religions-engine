// The caption of a picture and the notice for a picture that the museum does not show.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { captionLicence, figure, originalFile, thumb, withheld } from '../site/kit/parts.ts';
import { recordView } from '../site/kit/views.ts';
import { hasThumb, neverShown, picturesOf } from '../site/lib/labels.ts';
import { schema } from '../tools/lib/schema.ts';

const CLASSES = {
  pd: { label: 'Public domain', url: 'https://creativecommons.org/publicdomain/mark/1.0/' },
  cc0: { label: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  'cc-by': { label: 'CC BY', url: 'https://creativecommons.org/licenses/by/4.0/' },
  'cc-by-sa': { label: 'CC BY-SA', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
};

test('the notice for a picture that is not shown holds its words and no link: neither to the picture nor to its page at the holder', () => {
  assert.match(withheld().s, /does not show pictures of prophets/);
  assert.match(withheld('notHere.review').s, /waits until a person has looked/);
  assert.match(withheld('notHere.modern').s, /the dead, the wounded or the detained of the modern period/);
  assert.match(withheld('notHere.remains').s, /does not show pictures of human remains/);
  for (const words of ['notHere.prophet', 'notHere.review', 'notHere.modern', 'notHere.remains'] as const) assert.doesNotMatch(withheld(words).s, /href|<a\b|https?:/, words);
  // An address is no key of the interface strings: the notice takes none.
  assert.throws(() => withheld('https://example.org/works/1' as never));
});

test('the caption names the exact licence and links only to the address of that version', () => {
  // The source gives the version and its address.
  assert.deepEqual(captionLicence({ lic: 'cc-by-sa', facts: [{ k: 'licence', v: 'CC BY-SA 2.0' }], x: { licence_url: 'https://creativecommons.org/licenses/by-sa/2.0/' } }, CLASSES),
    { label: 'CC BY-SA 2.0', url: 'https://creativecommons.org/licenses/by-sa/2.0/' });
  // A versioned class without an address of its own gets no link: the 4.0 text is not the text of 2.0.
  assert.deepEqual(captionLicence({ lic: 'cc-by', facts: [{ k: 'licence', v: 'CC BY 2.5' }] }, CLASSES), { label: 'CC BY 2.5' });
  assert.deepEqual(captionLicence({ lic: 'cc-by' }, CLASSES), { label: 'CC BY' });
  // A class with one text keeps its address.
  assert.deepEqual(captionLicence({ lic: 'cc0' }, CLASSES), { label: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' });
  assert.deepEqual(captionLicence({ lic: 'pd', facts: [{ k: 'licence', v: 'Public domain' }] }, CLASSES),
    { label: 'Public domain', url: 'https://creativecommons.org/publicdomain/mark/1.0/' });
  // An address that is not of Creative Commons is not trusted as a licence address.
  assert.deepEqual(captionLicence({ lic: 'cc-by', x: { licence_url: 'https://example.org/licence' } }, CLASSES), { label: 'CC BY' });
  // The older "http:" address of a Creative Commons licence is the same page.
  assert.deepEqual(captionLicence({ lic: 'cc-by-sa', facts: [{ k: 'licence', v: 'CC BY-SA 3.0' }], x: { licence_url: 'http://creativecommons.org/licenses/by-sa/3.0/' } }, CLASSES),
    { label: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' });
  assert.equal(captionLicence({}, CLASSES), undefined);
});

// ── A person who is never shown ───────────────────────────────────────────────────────────────────────────
import { CHAPTERS } from '../tools/ingest/lib/chronology.ts';
import type { R, Store } from '../site/lib/store.ts';
/** A small store with the real schema and the given records. */
function storeOf(recs: Partial<R>[]): Store {
  const byId = new Map<string, R>();
  const byClass = new Map<string, R[]>();
  for (const x of recs) {
    const cls = x.id!.slice(0, x.id!.indexOf('/'));
    const r = { kind: cls, src: [{ id: 'source/test' }], prov: { by: 'test', v: 1 }, ...x, cls, slug: x.id!.slice(cls.length + 1), url: `/${x.id}/`, sort: (x.label ?? '').toLowerCase(), inb: [] } as R;
    byId.set(r.id, r);
    byClass.set(cls, [...(byClass.get(cls) ?? []), r]);
  }
  return {
    byId, byClass, chapters: CHAPTERS, areas: [], admin: { levels: [] }, inChapter: new Map(), inArea: new Map(), inCrossing: new Map(),
    schema: { classes: schema('classes').classes, kinds: schema('kinds').kinds, predicates: schema('predicates').predicates, calendars: schema('calendars').calendars, licences: schema('licences').classes },
    stories: new Map(), unread: new Map(), texts: [], library: new Map(),
  };
}
// A picture of an unknown kind that states no year waits for a look, like a photograph without a date (tests/picture-rulings.test.ts, ruling 3): this portrait is a painting of 1850.
const PICTURE: Partial<R> = {
  id: 'media/commons-7', kind: 'image', start: { y: 1850 }, label: 'A portrait', desc: 'A portrait of a man.', lic: 'pd', credit: 'A painter, public domain, via Wikimedia Commons',
  page: 'https://commons.wikimedia.org/wiki/File:A.jpg', file: { base: 'commons/7', w: [400, 960], ow: 1200, oh: 900, fmt: 'avif' },
};
const html = (x: unknown): string => (x === '' ? '' : (x as { s: string }).s);

test('picturesOf gives the pictures of a record, and none for a person who is never shown', () => {
  const store = storeOf([{ id: 'person/open', img: ['media/a', 'media/b'] }, { id: 'person/none' }, { id: 'person/never', img: ['media/a'], flags: ['no-depiction'] }, { id: 'person/contested', img: ['media/a'], flags: ['contested'] }]);
  const of = (id: string) => picturesOf(store, store.byId.get(id)!);
  assert.deepEqual(of('person/open'), ['media/a', 'media/b']);
  assert.deepEqual(of('person/none'), []);
  assert.deepEqual(of('person/never'), []);
  assert.deepEqual(of('person/contested'), ['media/a']);
  assert.equal(neverShown({ flags: ['no-depiction'] }), true);
});

test('figure shows a picture on the page of a person, and nothing on the page of a person who is never shown', () => {
  const store = storeOf([PICTURE]);
  assert.match(html(figure(store, 'media/commons-7', { lead: true, of: { flags: [] } })), /<img src="\/media\/commons\/7-960\.avif"/);
  assert.match(html(figure(store, 'media/commons-7', { lead: true })), /<img src="\/media\/commons\/7-960\.avif"/);
  assert.equal(figure(store, 'media/commons-7', { lead: true, of: { flags: ['no-depiction'] } }), '');
  assert.equal(figure(store, 'media/commons-7', { of: { flags: ['contested', 'no-depiction'] } }), '');
});

test('a list shows no thumbnail of a person who is never shown', () => {
  const shown = { id: 'person/a-painter', label: 'A painter', img: ['media/commons-7'] };
  // A picture that a record which is never shown names is shown nowhere (the rule of the pictures): so the two persons have a picture each.
  const never = { id: 'person/a-companion', label: 'A Companion', img: ['media/commons-8'], flags: ['no-depiction'] };
  const store = storeOf([PICTURE, { ...PICTURE, id: 'media/commons-8', file: { ...PICTURE.file!, base: 'commons/8' } }, shown, never]);
  assert.equal(thumb(store, { ...store.byId.get('person/a-painter')!, img: ['media/commons-8'] }), '', 'the picture of the Companion is no thumbnail of another record either');
  assert.match(html(thumb(store, store.byId.get('person/a-painter')!)), /\/media\/commons\/7-400\.avif/);
  assert.equal(thumb(store, store.byId.get('person/a-companion')!), '');
});

test('the page of a person who is never shown has no picture, even when the record names one', () => {
  const store = storeOf([
    PICTURE, { ...PICTURE, id: 'media/commons-8', file: { ...PICTURE.file!, base: 'commons/8' } }, { id: 'source/test', kind: 'document', label: 'A test source' },
    { id: 'person/a-painter', label: 'A painter', img: ['media/commons-7'] },
    { id: 'person/a-companion', label: 'A Companion', img: ['media/commons-8'], flags: ['no-depiction'] },
  ]);
  const shown = recordView(store, store.byId.get('person/a-painter')!);
  assert.equal(shown.pictures.lead, 'media/commons-7');
  assert.equal(shown.card, '/media/cards/person/a-painter.jpg');
  const never = recordView(store, store.byId.get('person/a-companion')!);
  assert.deepEqual([never.pictures.lead, never.pictures.more], [undefined, []]);
  assert.equal(never.card, undefined, 'the card of the museum stands, and no picture of the person');
});

test('a record under a caution shows its pictures and has no card, and its JSON-LD names no image', () => {
  const rec = (id: string, more: object = {}) => ({ id, label: id, img: ['media/commons-7'], ...more });
  const store = storeOf([PICTURE, { id: 'source/test', kind: 'document', label: 'A test source' }, rec('event/plain'), rec('event/contested', { flags: ['contested'] }), rec('event/framed', { x: { frame: 'a-test-frame' } })]);
  const of = (id: string) => recordView(store, store.byId.get(id)!);
  assert.match(String(of('event/plain').jsonLd.image), /\/media\/cards\/event\/plain\.jpg$/);
  for (const id of ['event/contested', 'event/framed']) {
    assert.equal(of(id).pictures.lead, 'media/commons-7', id);
    assert.equal(of(id).card, undefined, id);
    assert.ok(!('image' in of(id).jsonLd), id);
  }
});

// ── The caption, the notices and the small pictures ─────────────────────────────────────────────────────────
// A store with one media record is all that figure() asks for.
const SEEN = { x: { reviewed: { by: 'A reviewer', at: '2026-12-24' } } };
const oneStore = (m: Record<string, unknown>) => ({ byId: new Map([[m.id as string, m]]), schema: { licences: CLASSES } }) as unknown as Parameters<typeof figure>[0];
// A picture of an unknown kind that states no year waits for a look, like a photograph without a date (tests/picture-rulings.test.ts, ruling 3): this one is of 1890.
const picture = (more: Record<string, unknown> = {}) => ({
  id: 'media/met-1', kind: 'image', start: { y: 1890 }, label: 'Mummy of Nesiamun', desc: 'Mummy: Mummy of Nesiamun', lic: 'cc0',
  credit: 'The Metropolitan Museum of Art, New York', page: 'https://www.metmuseum.org/art/collection/search/1',
  file: { base: 'met/1', w: [400, 960, 1920], ow: 2000, oh: 1000, fmt: 'avif' },
  src: [{ id: 'source/met-open-access', url: 'https://images.metmuseum.org/CRDImages/eg/original/1.jpg' }], ...more,
});
const figHtml = (m: Record<string, unknown>): string => (figure(oneStore(m), m.id as string) as { s: string }).s;
/** A picture whose words ask for no flag. The words of `picture()` say "mummy": without the flag `human-remains` the rule of the pictures holds it back. */
const plainPicture = (more: Record<string, unknown> = {}) => picture({ label: 'Stela of Nesiamun', desc: 'Stela: Stela of Nesiamun', ...more });

test('a caption links to the page of the holder and gives the address of the original picture file', () => {
  const page = figHtml(plainPicture());
  assert.match(page, /<a href="https:\/\/www\.metmuseum\.org\/art\/collection\/search\/1" rel="external">The original at its holder<\/a>/);
  assert.match(page, /<a href="https:\/\/images\.metmuseum\.org\/CRDImages\/eg\/original\/1\.jpg" rel="external">The picture file at its source<\/a>/);
  // A record whose source address is the page of the holder has no second link.
  assert.doesNotMatch(figHtml(plainPicture({ src: [{ id: 'source/met-open-access', url: 'https://www.metmuseum.org/art/collection/search/1' }] })), /The picture file at its source/);
  assert.equal(originalFile({ page: 'https://example.org/1', src: [{ url: 'https://example.org/1.jpg' }] }), 'https://example.org/1.jpg');
  assert.equal(originalFile({ page: 'https://example.org/1', src: [{ url: 'https://example.org/1.jpg' }], flags: ['human-remains'] }), undefined);
  assert.equal(originalFile({ page: 'https://example.org/1', src: [{ url: 'https://example.org/1.jpg' }], flags: ['prophet-depiction'] }), undefined);
  assert.equal(originalFile({ page: 'https://example.org/1', src: [{}] }), undefined);
});

test('a veiled picture is not in the page before the visitor opens the notice, with scripts or without', () => {
  const page = figHtml(picture({ flags: ['human-remains'], ...SEEN }));
  // The only <img> is the blurred preview. The sharp picture is a link inside the closed notice: nothing can
  // fetch it before the visitor opens the notice and follows the link, or the script puts the picture there.
  const imgs = page.match(/<img\b[^>]*>/g) ?? [];
  assert.equal(imgs.length, 1);
  assert.match(imgs[0], /src="\/media\/met\/1-veil\.avif"/);
  assert.doesNotMatch(page, /srcset|<source\b|preload|background/);
  assert.match(page, /<details><summary>.*This picture shows human remains.*<\/summary><p class="m-veil-open"><a href="\/media\/met\/1-960\.avif" data-w="960" data-h="480" data-alt="Mummy: Mummy of Nesiamun">Show the picture<\/a><\/p><\/details>/);
  assert.doesNotMatch(page, /<details open/);
  assert.match(page, /never without this notice/);
  // The caption keeps the link to the holder and gives no direct address of the picture.
  assert.match(page, /The original at its holder/);
  assert.doesNotMatch(page, /images\.metmuseum\.org/);
});

test('a hidden picture gives the notice, and nothing of the picture: no file, and no link to the picture or to its page at the holder', () => {
  const page = figHtml(picture({ flags: ['prophet-depiction'], file: undefined, x: { base: 'met/1' } }));
  assert.match(page, /does not show pictures of prophets/);
  assert.doesNotMatch(page, /href|metmuseum\.org/);
  assert.doesNotMatch(page, /<img|\/media\/|images\.metmuseum\.org/);
  // The photograph of the modern dead has a notice of its own, and no link either.
  const dead = figHtml(picture({ flags: ['modern-dead'], file: undefined, x: { base: 'met/1' } }));
  assert.match(dead, /the dead, the wounded or the detained of the modern period/);
  assert.doesNotMatch(dead, /href|metmuseum\.org|<img|\/media\//);
});

test('a list shows the small picture of a record only when the picture is neither hidden nor veiled', () => {
  const plain = plainPicture();
  assert.ok(hasThumb(oneStore(plain), { id: 'object/a', img: ['media/met-1'] }));
  assert.ok(!hasThumb(oneStore(picture({ flags: ['human-remains'], ...SEEN })), { id: 'object/a', img: ['media/met-1'] }));
  assert.ok(!hasThumb(oneStore(plain), { id: 'object/a', img: [] }));
  assert.ok(!hasThumb(oneStore(plain), { id: 'object/a' }));
  // A picture whose words say "mummy" and that carries no flag is held back by the rule, and a list shows none of it.
  assert.ok(!hasThumb(oneStore(picture()), { id: 'object/a', img: ['media/met-1'] }));
});

test('human remains stand behind their notice only after somebody has looked; until then no picture is there', () => {
  const waits = figHtml(picture({ flags: ['human-remains'] }));
  assert.match(waits, /<aside class="m-notice">/);
  // A picture that waits has no link either: not to its file, and not to its page at the holder.
  assert.doesNotMatch(waits, /href|metmuseum\.org/);
  assert.doesNotMatch(waits, /<img|\/media\/|<details/);
  assert.match(figHtml(picture({ flags: ['human-remains'], ...SEEN })), /1-veil\.avif/);
});

test('a picture that islam.museum withholds waits too, on its own record and on the page of its subject', () => {
  assert.doesNotMatch(figHtml(plainPicture({ flags: ['image-withheld'] })), /<img|\/media\/|href/);
  assert.match(figHtml(plainPicture({ flags: ['image-withheld'], ...SEEN })), /<img src="\/media\/met\/1-960\.avif"/);
  const on = (of: object) => (figure(oneStore(plainPicture()), 'media/met-1', { of }) as { s: string }).s;
  assert.doesNotMatch(on({ flags: ['image-withheld'] }), /<img|\/media\//);
  assert.match(on({ flags: ['image-withheld'], ...SEEN }), /<img/);
});

test('no review mark opens the depiction of a holy figure, not even beside another flag', () => {
  for (const flags of [['prophet-depiction'], ['no-depiction'], ['human-remains', 'prophet-depiction'], ['image-withheld', 'prophet-depiction']]) {
    const page = figHtml(picture({ flags, ...SEEN }));
    assert.match(page, /m-notice/, flags.join());
    assert.doesNotMatch(page, /<img|\/media\//, flags.join());
  }
  assert.equal(figure(oneStore(plainPicture()), 'media/met-1', { of: { flags: ['no-depiction'], ...SEEN } }), '');
});

// ── The parts of a figure, which a museum lays out itself ─────────────────────────────────────────────────
import { figureParts, type FigureParts } from '../site/kit/parts.ts';
import { connections } from '../site/kit/views.ts';

test('a museum gets the picture, the caption, the credit and the licence as parts, and figure() is made of them', () => {
  const store = storeOf([PICTURE]);
  const p = figureParts(store, 'media/commons-7') as Extract<FigureParts, { state: 'shown' }>;
  assert.equal(p.state, 'shown');
  assert.match(p.image!.s, /^<img src="\/media\/commons\/7-960\.avif"/);
  assert.deepEqual([p.full, p.caption, p.alt, p.credit, p.licence?.label], ['/media/commons/7-960.avif', 'A portrait', 'A portrait of a man.', 'A painter, public domain, via Wikimedia Commons', 'Public domain']);
  const whole = html(figure(store, 'media/commons-7'));
  assert.ok(whole.includes(p.image!.s) && whole.includes(p.creditLine.s));
});

test('a withheld picture is never returned, in any part', () => {
  for (const flags of [['prophet-depiction'], ['no-depiction'], ['human-remains'], ['image-withheld']]) {
    const p = figureParts(storeOf([{ ...PICTURE, flags }]), 'media/commons-7')!;
    assert.deepEqual(Object.keys(p).sort(), ['notice', 'state'], flags[0]);
    assert.doesNotMatch(JSON.stringify(p), /commons\/7|<img/, flags[0]);
  }
  assert.equal(figureParts(storeOf([PICTURE]), 'media/commons-7', { of: { flags: ['no-depiction'] } }), undefined);
});

test('a picture behind a notice always carries its notice, and no part gives its sharp file alone', () => {
  const p = figureParts(storeOf([{ ...PICTURE, flags: ['human-remains'], x: { reviewed: { by: 'A reader', at: '2026-12-24' } } }]), 'media/commons-7')!;
  assert.equal(p.state, 'veiled');
  const { veil, ...rest } = p as Extract<FigureParts, { state: 'veiled' }>;
  for (const part of ['<details>', 'm-veil-note', '-veil.avif']) assert.ok(veil.s.includes(part), part);
  assert.doesNotMatch(JSON.stringify(rest), /\/media\//);
  assert.ok(!('image' in p) && !('full' in p) && !('original' in p));
});

test('the museum gives the order of the groups of connections; without one the order of its classes counts', () => {
  const store = storeOf([
    { id: 'place/a', kind: 'town', label: 'A' }, { id: 'person/b', kind: 'person', label: 'B', rel: [['born_in', 'place/a']] }, { id: 'person/c', kind: 'person', label: 'C', rel: [['died_in', 'place/a']] },
    { id: 'object/d', kind: 'object', label: 'D', rel: [['found_at', 'place/a']] }, { id: 'event/e', kind: 'battle', label: 'E', rel: [['occurred_at', 'place/a']] },
  ]);
  for (const r of store.byId.values()) for (const e of r.rel ?? []) store.byId.get(e[1])!.inb.push([e[0], r.id, e[2]]);
  const a = store.byId.get('place/a')!;
  const keys = (order?: string[]) => connections(store, a, order ? { order } : {}).map((g) => g.key);
  // Testland has no schema/classes.json: the order is that of the engine's file.
  assert.deepEqual(keys(), ['i-occurred_at-event', 'i-born_in-person', 'i-died_in-person', 'i-found_at-object']);
  assert.deepEqual(keys(['object', 'person', 'event']), ['i-found_at-object', 'i-born_in-person', 'i-died_in-person', 'i-occurred_at-event']);
  assert.deepEqual(keys(['i-died_in-person', 'event']), ['i-died_in-person', 'i-occurred_at-event', 'i-born_in-person', 'i-found_at-object']);
});
