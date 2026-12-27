// The frame of a page of the reference theme. It shows how the kit is used and has no look of its own: no museum may
// import it or ship a file of it (the check `own-design`).
import { config, family } from '../../tools/lib/config.mjs';
import { h, raw, type Raw } from '../lib/html.ts';
import { dataTermsLine, textLicence } from '../lib/licence.ts';
import type { Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { head, type HeadOpts } from '../kit/head.ts';
import { repositoryUrl } from '../kit/views.ts';

export const LOOK = { firstFonts: [], themeColour: { dark: '#16181c', light: '#ffffff' } } as const;
const ABOUT = ['method', 'sources', 'licences', 'privacy'] as const;

export type FrameOpts = HeadOpts & { scripts?: readonly string[] };

const crumbList = (items: readonly (readonly [string, string])[]): Raw => h`<nav class="crumbs" aria-label="${t('crumb.label')}"><ol><li><a href="/">${t('crumb.home')}</a></li>${items.map(([href, label]) => h`<li><a href="${href}">${label}</a></li>`)}</ol></nav>`;
export { crumbList as crumbs };

/** A whole page around the content of `<main>`. */
export function frame(store: Store, o: FrameOpts, body: Raw): string {
  const { title, lang } = config();
  const { parent, sisters } = family();
  const nav = [['/chapters/', 'nav.chapters'], ['/areas/', 'nav.areas'], ['/time/', 'nav.time'], ['/all/', 'nav.records'], ['/stories/', 'nav.stories'], ['/search/', 'nav.search']] as const;
  return h`<!doctype html>
<html lang="${lang}" dir="ltr">
<head>
${head(LOOK, { early: ['/assets/theme.js'], ...o })}
</head>
<body>
<a class="skip" href="#main">${t('site.skip')}</a>
<header class="site-head"><a class="home" href="/" aria-label="${t('site.home', title)}">${title}</a>
<nav aria-label="${t('nav.label')}"><ul>${nav.map(([href, key]) => h`<li><a href="${href}"${o.url === href ? raw(' aria-current="page"') : ''}>${t(key)}</a></li>`)}</ul></nav>
<button type="button" class="switch" data-switch="theme" data-dark="${t('switch.theme.dark')}" data-light="${t('switch.theme.light')}" hidden>${t('switch.theme')}</button></header>
<main id="main" tabindex="-1">
${body}
</main>
<footer class="site-foot"><nav aria-label="${t('foot.museum')}"><h2>${t('foot.museum')}</h2><ul><li><a href="/about/">${t('about.title')}</a></li>${ABOUT.map((k) => h`<li><a href="/about/${k}/">${t(`about.${k}.title`)}</a></li>`)}<li><a href="${repositoryUrl()}" rel="external">${t('foot.code')}</a></li></ul></nav>
<nav aria-label="${t('foot.family')}"><h2>${t('foot.family')}</h2><ul><li><a href="${parent.url}" rel="external">${parent.name}</a></li>${sisters.map((s) => h`<li><a href="${s.url}" rel="external">${s.name}</a></li>`)}</ul></nav>
<p>${t('site.unchecked')}</p><p>${t('foot.line', textLicence(), dataTermsLine(store))}</p></footer>
${['/assets/site.js', ...(o.scripts ?? [])].map((s) => h`<script type="module" src="${s}"></script>`)}
</body>
</html>
`.s;
}
