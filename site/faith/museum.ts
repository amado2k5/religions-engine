// The pages of the first small pieces of our four museums. The structure is the plain one of the reference theme; the colours, the header and the files of site/ are the
// museum's own. It is a scaffold: the layouts that each design draws (columns, facing pages, leaves) are built in the museum's own site/, and until then the check
// `own-layout` of the launch says that they are missing (docs/decisions.md, S49).
import { join } from 'node:path';
import { museumSchema } from '../../tools/lib/schema.ts';
import type { Ctx, Museum } from '../kit/museum.ts';
import { axisPages } from '../reference/axes.ts';
import { classIndex, CLASSES, writeIndexes } from '../reference/lists.ts';
import { aboutPages, homePage, notFound, searchPage, storyPages } from '../reference/pages.ts';
import { recordPage } from '../reference/record.ts';
import { useLook, type Look } from '../reference/shell.ts';

export type FaithLook = Look & { /** The folder site/ of the museum: `import.meta.dirname`. */ site: string; /** The stylesheets of site/styles/, in their order. */ sheet: readonly string[] };

/** The list page of each class. A museum without chapters or areas has no page of them, so no address may lead there. */
function lists(): Record<string, string> {
  const index = classIndex();
  if (!museumSchema<{ chapters: unknown[] }>('periods', { chapters: [] }).chapters.length) delete index.period;
  if (!museumSchema<{ areas: unknown[] }>('areas', { areas: [] }).areas.length) delete index.area;
  return index;
}

export function firstPiece(o: FaithLook): Museum {
  useLook(o);
  return {
    styles: { sheet: o.sheet }, firstFonts: o.firstFonts, themeColour: o.themeColour,
    engineScripts: ['search-keys.js', 'search-text.js', 'search-lines.js', 'theme.js', 'fold.js'],
    sharedScripts: join(import.meta.dirname, '..', 'reference', 'scripts'), site: o.site, classIndex: lists(),
    pages(ctx: Ctx) {
      homePage(ctx);
      for (const cls of CLASSES) for (const r of ctx.records(cls)) recordPage(ctx, r);
      axisPages(ctx);
      writeIndexes(ctx);
      storyPages(ctx);
      aboutPages(ctx);
      searchPage(ctx);
      notFound(ctx);
    },
  };
}
