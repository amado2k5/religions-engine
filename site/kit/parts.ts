// The parts in which a rule of the museum family lives. They return markup, so that the rule is written once: a museum
// styles their classes (`m-…`) in its own way and does not write them again.
import { bounded, date } from '../lib/dates.ts';
import { esc, h, isolate, raw, tagRun, type Raw } from '../lib/html.ts';
import { honorify, newHonState, type HonState } from '../lib/honorific.ts';
import { waitsForReview } from '../../tools/media/lib/published.ts';
import { NEVER_FLAGS } from '../../tools/safety/pictures/closed.ts';
import { ruleOf } from '../lib/rule.ts';
import { altOf, guarded, hasThumb, markOf, picturesOf } from '../lib/labels.ts';
import { scriptById } from '../lib/scripts.ts';
import type { R, Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import type { DateV } from '../../tools/ingest/lib/types.ts';
import { hijriOf, type RecordView, type SourceRow } from './views.ts';

/**
 * A string in another script or language, marked with its language and isolated, so that a screen reader changes its
 * voice and the brackets beside it stay in place. The letters decide the direction, not the tag alone.
 */
export function name(text: string, lang?: string): Raw {
  const m = markOf(text, lang);
  const words = isolate(text);
  if (m.dir) return raw(tagRun(scriptById(m.script!)!, esc(words), m.lang));
  return /-Latn\b/i.test(m.lang) ? h`<i lang="${m.lang}">${words}</i>` : h`<span lang="${m.lang}">${words}</span>`;
}

/** The numbers of the notes that prove a statement, each a link to its row in the list of sources of the page. */
export function cites(...notes: (number | undefined)[]): Raw | '' {
  const list = [...new Set(notes.filter((n): n is number => n !== undefined))];
  return list.length ? h`${list.map((n) => h`<sup class="m-cite"><a href="#src-${n}" aria-label="${t('src.number', n)}">${n}</a></sup>`)}` : '';
}

/** One row of the list of sources: the name, the place in it, the way to the scanned page or the entry, and the day on which it was read. */
export function sourceLine(s: SourceRow): Raw {
  return h`<li id="src-${s.n}" class="m-source">${s.url ? h`<a href="${s.url}">${s.label}</a>` : s.label}${s.loc ? h`, <span class="m-loc">${s.loc}</span>` : ''}${s.note ? h`. ${s.note}` : ''}${
    s.href ? h`. <a href="${s.href}" rel="external">${t('src.see')}</a>` : ''}${s.read ? h` <span class="m-derived">(${s.read})</span>` : ''}</li>`;
}

/** Text of a page with its honorifics: the sign after the first mention of the Prophet Muhammad, the formula after that of each Companion. `state` belongs to the page. */
export function honorific(html: Raw | string, state: HonState = newHonState()): Raw {
  return raw(honorify(typeof html === 'string' ? h`${html}`.s : html.s, state));
}

/** A date with the Hijri year or years beside it, from 622 CE on. The year is computed by the tabular calendar, and the words say so. */
export function hijri(d: DateV): Raw {
  const ah = hijriOf(d);
  return h`${bounded(date(d), d.note)}${ah ? h` <span class="m-derived">${t('rec.hijri', ah)}</span>` : ''}`;
}

/** The small picture of a record for a list, or nothing: a hidden or a veiled picture never stands in a list. */
export function thumb(store: Pick<Store, 'byId'>, r: Pick<R, 'id' | 'flags' | 'img' | 'x'>, width = 400): Raw | '' {
  const f = hasThumb(store, r) ? store.byId.get(picturesOf(store, r)[0]!)?.file : undefined;
  if (!f) return '';
  const w = f.w.find((x) => x >= width) ?? f.w.at(-1)!;
  return h`<img class="m-thumb" src="/media/${f.base}-${w}.${f.fmt}" width="${w}" height="${Math.round(w * (f.ow && f.oh ? f.oh / f.ow : 1))}" alt="" loading="lazy" decoding="async">`;
}

type Licences = Store['schema']['licences'];
/**
 * The licence of a picture for its caption: the exact name that the source gives (the fact `licence`: "CC BY-SA 2.0"),
 * else the name of the class. CC BY and CC BY-SA have several versions, each with its own text, so the link goes only to
 * the address that the record itself holds (`x.licence_url`), never to a version that the museum chose.
 */
export function captionLicence(m: { lic?: string; facts?: { k: string; v: unknown }[]; x?: Record<string, unknown> }, classes: Licences | Record<string, { label: string; url?: string }>): { label: string; url?: string } | undefined {
  const cls = m.lic ? classes[m.lic] : undefined;
  const exact = m.facts?.find((x) => x.k === 'licence')?.v;
  if (!cls && !exact) return undefined;
  // Only an address of Creative Commons is taken as the address of a licence; an older "http:" form is the same page.
  const stated = typeof m.x?.licence_url === 'string' ? m.x.licence_url.replace(/^http:\/\//, 'https://') : '';
  const given = /^https:\/\/creativecommons\.org\//.test(stated) ? stated : undefined;
  const url = given ?? (m.lic === 'cc-by' || m.lic === 'cc-by-sa' ? undefined : cls?.url);
  return { label: exact ? String(exact) : cls!.label, ...(url ? { url } : {}) };
}

/**
 * The address of the original picture file at its source, when the record has one that is not the page of the holder. A
 * picture behind a notice has none here: the link would pass by the notice.
 */
export function originalFile(m: { page?: string; src?: { url?: string }[]; flags?: string[] }): string | undefined {
  if (guarded(m)) return undefined;
  const url = m.src?.[0]?.url;
  return url && /^https?:\/\//.test(url) && url !== m.page ? url : undefined;
}

/** The credit of a picture: its maker or holder, its licence, the page of the original and the file at its source. */
export function credit(store: Pick<Store, 'schema'>, m: R): Raw {
  const lic = captionLicence(m, store.schema.licences);
  const original = originalFile(m);
  return h`<span class="m-credit">${t('fig.credit')}: ${m.credit ?? ''}. ${t('fig.licence')}: ${lic?.url ? h`<a href="${lic.url}" rel="license external">${lic.label}</a>` : lic?.label ?? ''}.${
    m.page ? h` <a href="${m.page}" rel="external">${t('fig.original')}</a>.` : ''}${original ? h` <a href="${original}" rel="external">${t('fig.file')}</a>.` : ''}</span>`;
}

/**
 * The notice that stands in the place of a picture that the museum does not show. It holds no link: a picture that is never shown or that waits has
 * no address here, neither of its file nor of its page at the holder. The record keeps its words, and its holder stands among its facts.
 */
export const withheld = (words: 'notHere.prophet' | 'notHere.review' | 'notHere.modern' | 'notHere.remains' = 'notHere.prophet'): Raw => h`<aside class="m-notice"><p>${t(words)}</p></aside>`;

/** The film, the sound or the model of a record. It is asked for only when the visitor starts it. */
function player(m: R, poster: string | undefined, ratio: number): Raw | '' {
  const p = m.play;
  if (!p) return '';
  const src = `/media/${p.key}`;
  const tracks = (p.captions ?? []).map((l, i) => h`<track kind="captions" srclang="${l}" src="/media/${p.key.replace(/\.[a-z0-9]+$/, '')}.${l}.vtt"${i ? '' : raw(' default')}>`);
  if (m.kind === 'film') return h`<video class="m-film" controls preload="none"${poster ? h` poster="${poster}"` : ''} width="${p.w ?? 960}" height="${p.h ?? Math.round(960 * ratio)}" src="${src}">${tracks}${t('fig.play.film')}</video>`;
  if (m.kind === 'sound') return h`<audio class="m-sound" controls preload="none" src="${src}">${tracks}${t('fig.play.sound')}</audio>`;
  return h`<p class="m-model"><a href="${src}" data-model>${t('fig.play.model')}</a></p>`;
}

export type FigureOpts = {
  /** The record on whose page the picture stands. A picture is never shown as the picture of a record that is never shown. */
  of?: Pick<R, 'flags' | 'x'> & { id?: string };
  /** The first picture of a page: the browser asks for it early. */
  lead?: boolean;
  /** How wide the picture stands, for the browser's choice of a file. */
  sizes?: string;
  /** A caption and an alt text written by hand. */
  words?: { says: string; alt: string };
};

/**
 * What a museum lays out as a figure. Three states, and a museum must handle each:
 * - `shown`: `image` is the picture alone and `full` the address of its largest file; `player` is the film, the sound or the
 *   model (a film brings its first picture with it, so it has no `image`);
 * - `veiled`: the picture stands behind a notice. `veil` is the notice, the blurred preview and the way to the picture in one
 *   piece, because none of them may stand without the others;
 * - `withheld`: there is no picture, no caption, no address of a file and no link to the picture or to its page at the holder. `notice` stands in its place.
 */
export type FigureParts =
  | ({ state: 'shown'; image?: Raw; full?: string; player?: Raw } & Caption)
  | ({ state: 'veiled'; veil: Raw } & Omit<Caption, 'original'>)
  | { state: 'withheld'; notice: Raw };
type Caption = {
  caption: string; alt: string;
  /** Who made the picture and who holds it. A page that shows the picture must show this and the licence. */
  credit: string;
  licence?: { label: string; url?: string };
  /** The page of the picture at its holder. */
  page?: string;
  /** The original file. */
  original?: string;
  /** The credit, the licence and the two addresses as one line, as `credit()` writes it. */
  creditLine: Raw;
};

/**
 * The parts of a figure. Two rules live here and in no template:
 * - a depiction of a prophet or of a Companion is never returned. The notice stands in its place, whatever else the record
 *   says; on the page of a person who is never shown there is no picture at all;
 * - human remains stand behind a notice and a blurred preview of 64 pixels. The visitor opens the notice (`<details>`,
 *   so it works without a script) and then asks for the sharp picture. The sharp picture is a link and not an `<img>`:
 *   a browser fetches an `<img>` inside a closed `<details>` when scripts are off.
 */
export function figureParts(store: Pick<Store, 'byId' | 'schema'>, mediaId: string, o: FigureOpts = {}): FigureParts | undefined {
  // The rule of the pictures decides (tools/safety/pictures/rule.ts): the flags of the picture are one of its reasons, and not the only one.
  const rule = ruleOf(store);
  const closed = o.of?.id === undefined ? undefined : rule.closed(o.of.id);
  // A record that is never shown itself: no picture and no notice, whatever the record names.
  if (o.of && (o.of.flags?.includes('no-depiction') || closed?.quiet)) return undefined;
  // A record that bears a picture which is never shown (an object with `prophet-depiction`): every picture of it gives the notice, whatever the picture's own flags say.
  if (o.of && (closed || NEVER_FLAGS.some((f) => o.of!.flags?.includes(f)))) return { state: 'withheld', notice: withheld(o.of.flags?.includes('modern-dead') ? 'notHere.modern' : 'notHere.prophet') };
  // islam.museum withholds the pictures of this record, and nobody has looked yet.
  if (o.of && ((o.of.flags?.includes('image-withheld') && waitsForReview(o.of)) || (o.of.id !== undefined && rule.shut(o.of.id)))) return { state: 'withheld', notice: withheld('notHere.review') };
  const m = store.byId.get(mediaId);
  if (!m) return undefined;
  // This test comes before every other, so that a record with a file by mistake shows nothing either.
  const verdict = rule.of(mediaId);
  if (verdict.state === 'never') return { state: 'withheld', notice: withheld(m.flags?.includes('modern-dead') || verdict.owes === 'modern-dead' ? 'notHere.modern' : 'notHere.prophet') };
  // Human remains wait for their review mark, a photograph of 1900 or later and a work of art with a name of the lists for a look.
  if (verdict.state === 'waiting') return { state: 'withheld', notice: withheld('notHere.review') };
  // A museum that shows no human remains at all (`pictures.human_remains` of museum.json).
  if (verdict.state === 'none') return { state: 'withheld', notice: withheld('notHere.remains') };
  // A class of licence that the museum may not copy gives no picture: the check `licences` reports the record.
  if (m.lic && store.schema.licences[m.lic]?.copy === false) return undefined;
  const f = m.file;
  // The museum's own words for who does not see the picture (ingest/alt.json) stand before those of the holder.
  const alt = o.words?.alt ?? altOf(m);
  const licence = captionLicence(m, store.schema.licences);
  const original = originalFile(m);
  const caption: Caption = {
    caption: o.words?.says ?? m.label, alt, credit: m.credit ?? '', ...(licence ? { licence } : {}), ...(m.page ? { page: m.page } : {}),
    ...(original ? { original } : {}), creditLine: credit(store, m),
  };
  const remains = m.flags?.includes('human-remains');
  if (!f) { const p = remains ? '' : player(m, undefined, 0.5625); return p ? { state: 'shown', player: p, ...caption } : undefined; }
  const ratio = f.ow && f.oh ? f.oh / f.ow : 0.75;
  const src = (w: number) => `/media/${f.base}-${w}.${f.fmt}`;
  const mid = f.w.find((w) => w >= 960) ?? f.w.at(-1)!;
  const high = Math.round(mid * ratio);
  if (remains) {
    // The address of the original is no field here: a template cannot show the picture without its notice by mistake.
    const { original: _sharp, ...rest } = caption;
    return { state: 'veiled', veil: h`<details><summary><img class="m-veil-img" src="/media/${f.base}-veil.${f.fmt}" width="64" height="${Math.round(64 * ratio)}" alt=""> <span>${t('veil.summary')}</span></summary><p class="m-veil-open"><a href="${src(mid)}" data-w="${mid}" data-h="${high}" data-alt="${alt}">${t('veil.open')}</a></p></details><p class="m-veil-note">${t('veil.note')}</p>`, ...rest };
  }
  const play = player(m, src(mid), ratio);
  if (m.kind === 'film' && play) return { state: 'shown', player: play, ...caption };
  const image = h`<img src="${src(mid)}" srcset="${f.w.map((w) => `${src(w)} ${w}w`).join(', ')}" sizes="${o.sizes ?? '(min-width: 60em) 46rem, 100vw'}" width="${mid}" height="${high}" alt="${alt}"${raw(o.lead ? ' fetchpriority="high"' : ' loading="lazy"')} decoding="async">`;
  return { state: 'shown', image, full: src(f.w.at(-1)!), ...(play ? { player: play } : {}), ...caption };
}

/** The texts of an inscription, each with its credit and the licence of its edition beside it, as CC BY and CC BY-SA ask. */
export function textsOfStone(texts: RecordView['texts']): Raw | '' {
  if (!texts.length) return '';
  return h`${texts.map((x) => h`<figure class="m-text"><p class="m-text-role">${x.title}</p><blockquote>${x.text.split('\n').map((l) => h`<p>${name(l, x.lang)}</p>`)}</blockquote><figcaption class="credit">${t('rec.text.by', x.credit)}${x.licence ? h`, ${x.licence.url ? h`<a href="${x.licence.url}" rel="external license">${x.licence.label}</a>` : x.licence.label}` : ''}${cites(x.note)}</figcaption></figure>`)}`;
}

/**
 * What the museum says of an administrative unit in every age (`lines` of the view), as a list of terms: the age with its years, and the line with its source, or the
 * sentence that the museum holds nothing for it yet. Every museum prints it through this part: the check `written` asks for the mark of each age.
 */
export function agesOfPlace(store: Pick<Store, 'byId'>, lines: RecordView['lines']): Raw | '' {
  if (!lines.length) return '';
  return h`<dl class="m-ages">${lines.map((l) => {
    const page = store.byId.get(l.chapter.id);
    return h`<div data-age="${l.chapter.id}"><dt>${page ? h`<a href="${page.url}">${l.chapter.label}</a>` : l.chapter.label} <span class="meta">${l.years}</span></dt><dd${raw(l.none ? ' class="m-derived"' : '')}>${l.text}${cites(l.note)}</dd></div>`;
  })}</dl>`;
}

/** The parts of a figure in the plain markup of the reference theme, for a museum that has no layout of its own for them. */
export function figure(store: Pick<Store, 'byId' | 'schema'>, mediaId: string, o: FigureOpts = {}): Raw | '' {
  const p = figureParts(store, mediaId, o);
  if (!p) return '';
  if (p.state === 'withheld') return p.notice;
  const caption = h`<figcaption><span class="m-cap">${p.caption}</span> ${p.creditLine}</figcaption>`;
  if (p.state === 'veiled') return h`<figure class="m-fig m-veil">${p.veil}${caption}</figure>`;
  const lead = o.lead && store.byId.get(mediaId)?.file ? ' m-lead' : '';
  return h`<figure class="m-fig${lead}">${p.image ? h`<a href="${p.full!}">${p.image}</a>` : ''}${p.player ?? ''}${caption}</figure>`;
}
