// The chapters, the areas, their crossings and the timeline.
import type { Ctx } from '../kit/museum.ts';
import { areaView, chapterView, crossingView, timelineView, type ClassGroup } from '../kit/views.ts';
import { h, num, type Raw } from '../lib/html.ts';
import { addressOf } from '../lib/address.ts';
import type { Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { rows } from './lists.ts';
import { facts, framed, sourcesSection, wayOut } from './record.ts';
import { crumbs, frame } from './shell.ts';

const slug = (id: string) => id.slice(id.indexOf('/') + 1);
export const crossingUrl = (area: string, chapter: string): string => `/at/${slug(area)}/${slug(chapter)}/`;
const groups = (store: Store, list: ClassGroup[]): Raw => h`${list.map((g) => h`<section><h2>${g.label} <span class="count">${num(g.list.length)}</span></h2>${rows(store, g.rows)}</section>`)}`;

export function axisPages(ctx: Ctx): void {
  const { store } = ctx;
  if (store.chapters.length) ctx.page('/chapters/', frame(store, { url: '/chapters/', title: t('nav.chapters') }, h`${crumbs([])}<h1>${t('nav.chapters')}</h1><ol>${store.chapters.map((c) => h`<li><a href="${addressOf(c.id)}">${c.label}</a></li>`)}</ol>`), { family: 'axis' });
  if (store.areas.length) ctx.page('/areas/', frame(store, { url: '/areas/', title: t('nav.areas') }, h`${crumbs([])}<h1>${t('nav.areas')}</h1><ul>${store.areas.map((a) => h`<li><a href="${addressOf(a.id)}">${a.label}</a></li>`)}</ul>`), { family: 'axis' });
  for (const c of store.chapters) {
    const v = chapterView(store, c);
    const url = addressOf(c.id);
    ctx.page(url, frame(store, { url, title: c.label, ...(v.record ? { desc: v.record.description, jsonLd: v.record.jsonLd } : {}) }, h`${crumbs([['/chapters/', t('nav.chapters')]])}
<h1>${c.label}</h1><p>${v.years}</p>${v.record?.desc ? h`<p class="lede">${v.record.desc}</p>` : ''}${v.record?.account ?? ''}${v.record ? framed(v.record) : ''}${v.record ? facts(store, v.record) : ''}
<section aria-labelledby="h-areas"><h2 id="h-areas">${t('chapter.areas')}</h2><ul>${v.areas.map((a) => h`<li><a href="${crossingUrl(a.area.id, c.id)}">${a.area.label}</a> <span class="count">${num(a.count)}</span></li>`)}</ul></section>
${v.total ? groups(store, v.groups) : h`<p>${t('chapter.none')}</p>`}
<nav aria-label="${t('compass.label')}"><ul>${v.earlier ? h`<li>${t('compass.earlier')}: <a href="${addressOf(v.earlier.id)}">${v.earlier.label}</a></li>` : ''}${v.later ? h`<li>${t('compass.later')}: <a href="${addressOf(v.later.id)}">${v.later.label}</a></li>` : ''}</ul></nav>
${v.record ? h`${sourcesSection(v.record.sources, v.record.citeName, url)}${wayOut(v.record.quiet)}` : ''}`), { family: 'chapter' });
  }
  for (const a of store.areas) {
    const v = areaView(store, a);
    const url = addressOf(a.id);
    ctx.page(url, frame(store, { url, title: a.label, ...(v.record ? { desc: v.record.description, jsonLd: v.record.jsonLd } : {}) }, h`${crumbs([['/areas/', t('nav.areas')]])}
<h1>${a.label}</h1>${v.record?.desc ? h`<p class="lede">${v.record.desc}</p>` : ''}${v.record?.account ?? ''}${v.record ? framed(v.record) : ''}${v.record ? facts(store, v.record) : ''}
<section aria-labelledby="h-chapters"><h2 id="h-chapters">${t('area.chapters')}</h2><ol>${v.chapters.map((c) => h`<li><a href="${crossingUrl(a.id, c.chapter.id)}">${c.chapter.label}</a> ${c.years} <span class="count">${num(c.count)}</span></li>`)}</ol></section>
${v.units.length ? h`<section><h2>${t('area.units')}</h2>${rows(store, v.units)}</section>` : ''}${v.total ? groups(store, v.groups) : h`<p>${t('area.none')}</p>`}
${v.record ? h`${sourcesSection(v.record.sources, v.record.citeName, url)}${wayOut(v.record.quiet)}` : ''}`), { family: 'area' });
  }
  for (const a of store.areas) for (const c of store.chapters) {
    const v = crossingView(store, a, c);
    const url = crossingUrl(a.id, c.id);
    ctx.page(url, frame(store, { url, title: t('cross.title', a.label, c.label) }, h`${crumbs([[addressOf(a.id), a.label], [addressOf(c.id), c.label]])}
<h1>${t('cross.title', a.label, c.label)}</h1><p>${v.years}</p>${v.total ? groups(store, v.groups) : h`<p>${t('cross.none')}</p>`}`), { family: 'crossing' });
  }
  ctx.page('/time/', frame(store, { url: '/time/', title: t('time.title'), desc: t('time.lede') }, h`${crumbs([])}<h1>${t('time.title')}</h1><p class="lede">${t('time.lede')}</p>
${timelineView(store).map((x) => h`<section><h2><a href="${addressOf(x.chapter.id)}">${x.chapter.label}</a></h2><p>${x.years}</p>${rows(store, x.rows)}${x.rest ? h`<p>${t('list.count', num(x.rest))}</p>` : ''}</section>`)}`), { family: 'timeline' });
}
