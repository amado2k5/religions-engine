// The preview cards that the museum has, by their keys. A card belongs to a record and not to a picture: the rule of the pictures says which record has one
// (`card` in tools/safety/pictures/rule.ts). The check `licences` asks for these cards in the pack index, tools/media/share.ts makes them, and
// tools/media/pack.ts packs them.
import { loadStories, storyRecord } from '../../../site/lib/story.ts';
import { museumRule, type Museum } from '../../safety/pictures/read.ts';
import type { One } from '../../safety/pictures/rule.ts';

/** The records of data/ with their picture links, and the stories, which are files of content/ and have a card too. */
export function cardKeys({ rule, recs }: Pick<Museum, 'rule' | 'recs'> = museumRule(), stories: readonly One[] = loadStories().map((s) => storyRecord(s, () => true) as unknown as One)): Set<string> {
  return new Set([...recs, ...stories].flatMap((r) => (r.img?.length ? rule.card(r) ?? [] : [])));
}
