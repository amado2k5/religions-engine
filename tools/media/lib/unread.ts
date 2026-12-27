// The media records whose files may leave the museum now. A picture that only pages waiting for their second reader use is not made, not packed and not
// uploaded: `leaveOutUnread` (site/lib/frames.ts) says which, as it does for the site and the graph database.
import { leaveOutUnread } from '../../../site/lib/frames.ts';
import { loadStories, storyPictures, storyRecord } from '../../../site/lib/story.ts';
import { records } from '../../check/lib.ts';
import { readLinks } from '../../ingest/lib/pictures.ts';
import type { Rec } from '../../ingest/lib/types.ts';

/** Every record that is left out today, by id: the framed pages, and the pictures that only they use. */
export function unreadRecords(): Map<string, Rec> {
  const byId = new Map<string, Rec>();
  for (const { rec } of records()) byId.set(rec.id, rec);
  const stories = loadStories();
  for (const s of stories) { const r = storyRecord(s, () => true) as unknown as Rec; byId.set(r.id, r); }
  return leaveOutUnread(byId, () => [...readLinks(), ...storyPictures(stories)]);
}

/** The media records from which the files are made and packed. */
export function* openMedia(): Generator<Rec> {
  const unread = unreadRecords();
  for (const { rec } of records(['media'])) if (!unread.has(rec.id)) yield rec;
}
