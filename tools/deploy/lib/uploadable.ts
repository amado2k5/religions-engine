// The records of the museum, for the question which media files may go to the bucket (tools/media/lib/withheld.ts, `uploadRule`). The checks ask the same before;
// this is the last look, at the moment of the upload, and it does not trust that a check ran. It reads the rule of the pictures as every other tool does
// (tools/safety/pictures/read.ts): data/, derived/pictures/, the lines of the readers and the pack index; and the stories, which have a preview card.
import { loadStories, storyPictures, storyRecord } from '../../../site/lib/story.ts';
import { schema } from '../../lib/schema.ts';
import { unreadRecords } from '../../media/lib/unread.ts';
import { uploadRule } from '../../media/lib/withheld.ts';
import { mustRead, readContext, readRecords } from '../../safety/pictures/read.ts';
import type { One } from '../../safety/pictures/rule.ts';

/** Returns the reason why a key of the media index may not be uploaded, or nothing. */
export function readUploadRule(): (key: string) => string | undefined {
  const all = readRecords();
  const stories = loadStories();
  const named = new Map(storyPictures(stories).map((l) => [l.id, l.img]));
  // The first picture of a story leads its card; the rule also knows every other picture that the story names.
  for (const s of stories) { const r = storyRecord(s, () => true) as unknown as One; all.push({ ...r, img: [...new Set([...(r.img ?? []), ...(named.get(r.id) ?? [])])] }); }
  return uploadRule(all, schema('licences').classes as Record<string, { copy?: boolean }>, mustRead(readContext(all)), unreadRecords());
}
