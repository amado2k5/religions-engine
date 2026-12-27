// The home page, the stories, the pages about the museum, the search and the page for a wrong address.
import { apiPage } from '../kit/api-page.ts';
import { existsSync, readFileSync } from 'node:fs';
import { join as path } from 'node:path';
import { config, family } from '../../tools/lib/config.mjs';
import { ENGINE, ROOT } from '../../tools/lib/paths.ts';
import type { Ctx } from '../kit/museum.ts';
import { cites, figure } from '../kit/parts.ts';
import { frameView, quietNotice, tensionView } from '../kit/frames.ts';
import { sourceRows } from '../kit/views.ts';
import { hasApi } from '../lib/api-address.ts';
import { addressOf } from '../lib/address.ts';
import { typefaceCredits } from '../lib/assets.ts';
import { cardOf } from '../lib/cards.ts';
import { date } from '../lib/dates.ts';
import { hasPage } from '../lib/floor.ts';
import { h, num, raw, type Raw } from '../lib/html.ts';
import { capital, kindLabel } from '../lib/labels.ts';
import { dataFiles, dataTermsLine, licenceName, textLicence } from '../lib/licence.ts';
import { openTensions } from '../lib/frames.ts';
import { leavesOf, Notes, prose } from '../lib/prose.ts';
import type { R, Store } from '../lib/store.ts';
import type { Story } from '../lib/story.ts';
import { t } from '../lib/strings.ts';
import { classLinks } from './lists.ts';
import { sourcesSection, wayOut } from './record.ts';
import { crumbs, frame, theLook } from './shell.ts';

const storyList = (): readonly [string, string] => theLook().stories ?? ['/stories/', t('nav.stories')];

export function homePage(ctx: Ctx): void {
  const { store } = ctx;
  const { title, tagline } = config();
  ctx.page('/', frame(store, { url: '/', title }, h`<h1>${title}</h1><p class="lede">${tagline}</p>
${store.chapters.length ? h`<section aria-labelledby="h-c"><h2 id="h-c">${t('home.chapters')}</h2><ol>${store.chapters.map((c) => h`<li><a href="${addressOf(c.id)}">${c.label}</a></li>`)}</ol></section>` : ''}
${store.areas.length ? h`<section aria-labelledby="h-a"><h2 id="h-a">${t('home.areas')}</h2><ul>${store.areas.map((a) => h`<li><a href="${addressOf(a.id)}">${a.label}</a></li>`)}</ul></section>` : ''}
<section aria-labelledby="h-r"><h2 id="h-r">${t('home.records')}</h2>${classLinks(store)}</section>`), { family: 'home' });
}

const linked = (store: Store, r: R): Raw => (hasPage(store, r) ? h`<a href="${r.url}">${r.label}</a>` : h`${r.label}`);

function storyPage(ctx: Ctx, story: Story, r: R): void {
  const { store } = ctx;
  const notes = new Notes();
  const file = path(ROOT, story.file.replace(/\.md$/, '.cites.json'));
  const leaves = leavesOf(existsSync(file) ? readFileSync(file, 'utf8') : null);
  const quiet = quietNotice(store, r.id);
  const intro = prose(story.intro, notes, 1, leaves);
  const texts = [{ id: '', heading: '', html: intro.s }];
  const parts = story.parts.map((p) => {
    const f = quiet && p.views.length ? frameView(r.id, p, notes, leaves) : undefined;
    const text = f && quiet ? h`${f.core.text}<p class="m-derived">${quiet.order}</p>${f.accounts.list.map((a) => h`<section><h3>${a.label}</h3>${a.text}</section>`)}${f.after ?? ''}` : h`${p.text ? prose(p.text, notes, 1, leaves) : ''}${p.views.map((v) => h`<section><h3>${v.label}</h3>${prose(v.text, notes, 2, leaves)}</section>`)}${p.views.length ? h`<p class="m-derived">${t('story.views.note')}</p>` : ''}${p.after ? prose(p.after, notes, 1, leaves) : ''}`;
    texts.push({ id: `s-${p.n}`, heading: p.title, html: text.s });
    const when = p.period ? store.byId.get(p.period) : undefined;
    const place = p.place ? store.byId.get(p.place) : undefined;
    const see = p.see.map((id) => store.byId.get(id)).filter((x): x is R => Boolean(x));
    return h`<section id="s-${p.n}"><h2>${p.title}</h2>${when ? h`<p>${t('story.when')}: ${linked(store, when)}</p>` : ''}${place ? h`<p>${t('story.where')}: ${linked(store, place)}</p>` : ''}${p.picture ? figure(store, p.picture) : ''}${text}${see.length ? h`<p>${t('story.see')}: ${see.map((x, i) => h`${i ? ' · ' : ''}${linked(store, x)}`)}</p>` : ''}</section>`;
  });
  const kind = capital(kindLabel(store, r));
  const card = cardOf(store, r);
  ctx.page(r.url, frame(store, { url: r.url, title: story.title, desc: story.line, ...(card ? { card } : {}) }, h`<article${quiet ? raw(` data-tone="${quiet.tone}"`) : ''}>${crumbs([[...storyList()]])}<p class="kicker">${kind}</p>
<h1>${story.title}</h1><p class="lede">${story.line}</p>${intro}${parts}<p class="m-written">${t('story.written', story.front.by, date(story.front.written))}</p>${sourcesSection(sourceRows(store, notes), story.title, r.url)}${wayOut(quiet)}</article>`),
  { family: 'story', text: { title: story.title, kind, parts: texts } });
}

export function storyPages(ctx: Ctx): void {
  const { store } = ctx;
  const list = store.byClass.get('story') ?? [];
  const [url, words] = storyList();
  ctx.page(url, frame(store, { url, title: words }, h`${crumbs([])}<h1>${words}</h1>${list.length ? h`<ul>${list.map((r) => h`<li><a href="${r.url}">${r.label}</a> ${r.desc}</li>`)}</ul>` : h`<p>${t('list.empty')}</p>`}${openTensions().size ? h`<p><a href="/tensions/">${t('tension.title')}</a></p>` : ''}`), { family: 'stories' });
  for (const r of list) storyPage(ctx, store.stories.get(r.slug)!, r);
  tensionPage(ctx);
}

/** The tension cards of the museum on one page. A museum sets a card where its story is told. */
function tensionPage(ctx: Ctx): void {
  const { store } = ctx;
  const notes = new Notes();
  const list = [...openTensions().keys()].flatMap((slug) => tensionView(slug, notes) ?? []);
  if (!list.length) return;
  const [url, title] = ['/tensions/', t('tension.title')];
  const cards = list.map((c) => h`<section id="t-${c.slug}"><h2>${c.question}</h2><p>${c.agreed.title}: ${c.agreed.text}</p><p>${c.open.title}: ${c.open.text}</p><h3>${c.readings.title}</h3><ul>${c.readings.list.map((x) => h`<li><h4>${x.label}</h4><p>${x.says}${cites(...x.notes)}</p></li>`)}</ul></section>`);
  ctx.page(url, frame(store, { url, title }, h`${crumbs([[...storyList()]])}<h1>${title}</h1>${cards}<p class="m-derived">${t('story.views.note')}</p>${sourcesSection(sourceRows(store, notes), title, url)}`),
    { family: 'tensions', text: { title, kind: t('nav.stories'), parts: list.map((c, i) => ({ id: `t-${c.slug}`, heading: c.question, html: cards[i]!.s })) } });
}

// The field has no `name`: without scripts the form then sends no words to the host, and leads to the lists on this page.
export function searchPage(ctx: Ctx): void {
  const { store } = ctx;
  const words = Object.fromEntries(['title', 'one', 'many', 'none', 'noneHelp', 'inUnit', 'untitled', 'short', 'failed', 'more', 'moreLetters', 'similar', 'similarOnly', 'similarHelp', 'texts', 'textsHelp', 'textsSome', 'textsOnly', 'lines', 'linesOne', 'linesOnly', 'linesAsk', 'linesHelp', 'linesNone', 'linesFailed', 'linesMore', 'scope', 'scopeAll', 'scopeNone', 'scopeMany', 'scopeOne'].flatMap((k) => {
    try { return [[k, t(`search.${k}`)]]; } catch { return []; }
  }));
  ctx.page('/search/', frame(store, { url: '/search/', title: t('search.title'), scripts: ['/assets/search.js'] }, h`${crumbs([])}<h1>${t('search.title')}</h1><p class="lede">${t('search.page.lede')}</p>
<form action="/search/" role="search"><label for="q">${t('search.title')}</label> <input id="q" type="search" autocomplete="off" spellcheck="false"> <button type="submit">${t('find.button')}</button></form>
<noscript><p class="m-notice">${t('search.page.noscript')}</p></noscript>
<p id="find-status" class="status" data-fills="search" role="status"></p><div id="results" data-fills="search" data-strings="${JSON.stringify(words)}"></div>
<section aria-labelledby="h-az"><h2 id="h-az">${t('search.page.az')}</h2><p>${t('search.page.az.lede')}</p>${classLinks(store)}</section>`), { family: 'search' });
}

/** The donation channels of islam.museum, which every museum of ours shows (registry/support.json). */
const SUPPORT = JSON.parse(readFileSync(path(ENGINE, 'registry', 'support.json'), 'utf8')) as { channels: { name: string; url: string; how: string }[]; shop: { name: string; url: string }; volunteer: { areas: { name: string; what: string }[] } };

export function aboutPages(ctx: Ctx): void {
  const { store } = ctx;
  const { title, tagline, email, support } = config();
  const { parent } = family();
  const sources = (store.byClass.get('source') ?? []).filter((s) => ['dataset', 'museum-collection'].includes(s.kind));
  const page = (key: string, body: Raw, family = 'about') => {
    const url = key ? `/about/${key}/` : '/about/';
    const name = key ? t(`about.${key}.title`) : t('about.title');
    ctx.page(url, frame(store, { url, title: name }, h`${crumbs(key ? [['/about/', t('about.title')]] : [])}<h1>${name}</h1>${body}`), { family });
  };
  const total = [...store.byClass].filter(([c]) => c !== 'media').reduce((n, [, l]) => n + l.length, 0);
  const list = ['method', 'sources', 'licences', 'privacy', ...(hasApi() ? ['api'] : []), ...(support ? ['volunteer', 'support'] : [])];
  page('', h`<p class="lede">${tagline}</p><p>${title} is a museum of the family of <a href="${parent.url}" rel="external">${parent.name}</a>. It holds <span data-claim="records">${num(total)}</span> records. It is free, and it has no accounts and no advertisements.</p>${support ? h`<h2>Who made it</h2><p>The founder of ${parent.name} started it and decides what it shows. AI agents did the work: they collected the records from open data and books, wrote the texts and wrote the programs. <a href="/about/method/">How it was made</a> says more.</p><h2>What is not checked</h2><p>${t('site.unchecked')} Every statement names its source by a number, so that you can check it yourself. If something is wrong, or is told in a way in which a community would not tell it, please write to us.</p><h2>What you may take</h2><p>The texts are under ${textLicence()}. ${dataTermsLine(store)} Each picture keeps the licence that stands beside it. <a href="/about/licences/">Licences and credits</a> has the whole list.</p><h2>More</h2>` : ''}<ul>${list.map((k) => h`<li><a href="/about/${k}/">${t(`about.${k}.title`)}</a></li>`)}${support ? h`<li><a href="${SUPPORT.shop.url}" rel="external">${SUPPORT.shop.name}</a></li>` : ''}</ul>${email ? h`<h2>${t('about.contact')}</h2><p><a href="mailto:${email}">${email}</a></p>` : ''}`);
  if (support) page('volunteer', h`<p class="lede">This museum is open to help from anyone, wherever you are.</p><p>Every kind of help below is voluntary and unpaid, in your own time: an hour a month or a day a week. It brings credit and thanks, and no share of control: the founder decides what the museum shows. You need not belong to the religion that this museum is about, nor to any other.</p>${SUPPORT.volunteer.areas.map((x) => h`<h2>${x.name}</h2><p>${x.what}</p>`)}${email ? h`<h2>How to begin</h2><p>Write to <a href="mailto:${email}">${email}</a>. Say which of these you would like to do, what you know or can do, and about how much time you have. Send no more about yourself than you wish: we need no proof of faith, age or origin.</p>` : ''}`);
  // The channels are those of the parent museum, and the page says so: a giver must know where the money goes.
  if (support) page('support', h`<p>This museum is free. It has no accounts and no advertisements. It belongs to the family of <a href="${parent.url}" rel="external">${parent.name}</a>, and the channels below are those of ${parent.name}: what you give goes there.</p><ul>${SUPPORT.channels.map((c) => h`<li><a href="${c.url}" rel="external">${c.name}</a>: ${c.how}</li>`)}</ul><p>Giving is your choice. It gives no say over what the museum shows.</p>`);
  page('method', h`<p>Every record names its sources, and every statement points to one of them by a number. AI agents built this museum: they wrote its programs, which collect the records from open data and books, and they wrote its texts. Each text names who wrote it and on which day. A person can read every record and every program in the open repository of the museum.</p>`, 'method');
  page('sources', h`<p>The museum takes data from <span data-claim="data-sources">${num(sources.length)}</span> open collections of data.</p><ul>${sources.map((s) => h`<li><a href="${s.url}">${s.label}</a>${licenceName(store, s) ? `: ${licenceName(store, s)}` : ''}</li>`)}</ul>`);
  const shared = dataFiles(store).filter((f) => f.terms === 'by-sa');
  const faces = typefaceCredits();
  page('licences', h`<p>The texts are under ${textLicence()}. ${dataTermsLine(store)}</p><p>Each picture keeps the licence that stands beside it, with the name of its maker or holder.</p>${faces.length ? h`<h2>${t('about.licences.faces')}</h2><ul>${faces.map((f) => h`<li>${f.cutFrom}${f.family === f.cutFrom ? '' : `, served as ${f.family}`}. ${f.copyright}${f.licence ? h` <a href="${f.licence}">${t('about.licences.face-licence')}</a>` : ''}</li>`)}</ul>` : ''}${shared.length ? h`<p>${t('about.licences.by-sa')}</p><ul>${shared.map((f) => h`<li><a href="/data/${f.name}">${f.name}</a>: ${f.licence}. ${f.credit.map((c) => c.source.label).join(', ')}</li>`)}</ul>` : ''}`);
  page('privacy', h`<p>The museum sets no cookies and has no accounts. The search runs in the browser: what is typed is sent neither to the museum nor to its host. In the address of a search the words stand behind the sign #, and a browser keeps that part to itself. The page asks the host for small files of names and of words, and each file is named after the first letters of a word or after a number. The browser stores the choice of the theme on the device alone.</p><p>The host of the site, Cloudflare, adds one script to each page (<code>/.webmcp/bridge.js</code>), which lets a program that a visitor uses ask for the tools of the page.</p>`);
  // The open API. The engine writes the content, and each museum places it like this.
  if (!hasApi()) return;
  const api = apiPage(store);
  page('api', h`<p class="lede">${api.line}</p>${api.body}`);
}

export function notFound(ctx: Ctx): void {
  ctx.notFound(frame(ctx.store, { url: '/404.html', title: t('notfound.title'), index: false }, h`<h1>${t('notfound.title')}</h1><p>${t('notfound.text')}</p><p><a href="/search/">${t('search.title')}</a> · ${theLook().links ? '' : h`<a href="/all/">${t('nav.records')}</a>`}</p>${theLook().links ? classLinks(ctx.store) : ''}`));
}
