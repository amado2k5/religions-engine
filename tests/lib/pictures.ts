// The questions that the older tests asked of the flags of one record, asked of the rule of the pictures (tools/safety/pictures/rule.ts): there is one
// function that says whether a picture is shown, and a test asks it as every tool does.
import type { Rec } from '../../tools/ingest/lib/types.ts';
import { publishedKeys as keys } from '../../tools/media/lib/published.ts';
import { pictureRule, type Context } from '../../tools/safety/pictures/rule.ts';

type Lead = Partial<Pick<Rec, 'file' | 'flags' | 'x' | 'kind' | 'start' | 'end' | 'play' | 'label'>>;
/** The keys of the files that one media record publishes, alone in a museum. */
export const publishedKeys = (rec: Lead, ctx: Context = {}): string[] => keys(rec, pictureRule([{ id: 'media/the-one', ...rec }], ctx).of('media/the-one'));
/** The key of the preview card of a record whose first picture is `lead`. */
export function cardKey(rec: Pick<Rec, 'id'> & Partial<Pick<Rec, 'flags' | 'x'>> & { img?: string[] }, lead: Lead | undefined, ctx: Context = {}): string | undefined {
  const id = rec.img?.[0] ?? 'media/the-lead';
  const with_ = { ...rec, img: lead ? [id] : [] };
  return pictureRule([with_, ...(lead ? [{ id, ...lead }] : [])], ctx).card(with_);
}
