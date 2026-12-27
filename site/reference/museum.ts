// The reference theme: a plain page for every page type of the kit. The test museum (fixture/) uses it. It is not a
// starting look: a museum has a design of its own, and the check `own-design` refuses an import from here.
import type { Museum } from '../kit/museum.ts';
import { axisPages } from './axes.ts';
import { classIndex, writeIndexes, writeList } from './lists.ts';
import { aboutPages, homePage, notFound, searchPage, storyPages } from './pages.ts';
import { recordPage } from './record.ts';
import { LOOK } from './shell.ts';
import { nameGroups } from '../lib/search.ts';
import { CLASSES } from './lists.ts';

const NAMED = '/all/named/';

export default {
  styles: { sheet: ['base.css'] },
  ...LOOK,
  engineScripts: ['search-keys.js', 'search-text.js', 'search-lines.js', 'theme.js', 'fold.js'],
  site: import.meta.dirname,
  classIndex: classIndex(),
  sharedNames: NAMED,
  longView: { max_share: 0.5, min_chapters: 2 },
  pages(ctx) {
    homePage(ctx);
    for (const cls of CLASSES) for (const r of ctx.records(cls)) recordPage(ctx, r);
    axisPages(ctx);
    writeIndexes(ctx);
    for (const g of nameGroups(ctx.store.byClass.get('object') ?? [], NAMED).values()) {
      writeList(ctx, { family: 'named', base: g.url, title: `“${g.name}”`, items: g.ids.map((id) => ctx.store.byId.get(id)!), crumbs: [['/all/', 'Records']] });
    }
    storyPages(ctx);
    aboutPages(ctx);
    searchPage(ctx);
    notFound(ctx);
  },
} satisfies Museum;
