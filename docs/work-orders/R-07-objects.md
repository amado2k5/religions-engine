# R-07 · Objects and pictures

**Input.** `museums/candidates-{met,cleveland,walters,artic,nga}.jsonl` of each raw folder; the full tables in `/Volumes/LaCie/religion-museums/datasets/museums/`. They were screened by words only, so many lines are wrong: a bust of Lincoln stands in Judaism's list.
Pictures of Christianity: **only** `/Volumes/LaCie/religion-museums/sources/pictures-christianity-review.jsonl`, verdict `keep` (1,338). Take `marks`, `flags` and `no_preview` from it and not from `pictures-christianity.jsonl`. On hold, never to be used: National Gallery of Art 53821 and 75447, Cleveland 1923.237.

**Steps.**
1. Choose from the title, department, date and place of the full record, 100 objects for each museum: every century and region that the list has, at most 15 from one region, objects of women's and children's life among them. `candidates-jain.jsonl` is not ours.
2. `ingest/selected/objects.json` in the form of `object/processional-cross-walters-54-2894`: number, date as the holder states it, material, size, origin, holder, provenance as stated, and a `tie` from the holder's record. A question mark in the holder's words stays.
3. The three museums without a review: write a request to `religions-ground-work` by `mail.py` with the chosen numbers, so that it fetches and reviews the pictures. Do not fetch them yourself.
4. Media records from the review: maker, holder, licence, address, words for people who cannot see it (from looking at the picture), `looked_by` and that no person has checked.
5. `tools/media/pack.ts` makes the packs. The founder runs the upload.

**Rules for pictures.**
- Rule S57 (`docs/decisions.md`): Christ, Mary, saints, prophets of the Bible, deities, Buddhas and teachers may be shown. Muhammad and his Companions never.
- **First step of this order, before any picture:** the copied engine still withholds every prophet of Islam, so also Jesus, Moses and Abraham (`schema/no-depiction.json`, flags `prophet-depiction` and `no-depiction`, `tools/safety/pictures/`, `tools/check/depiction*.ts`). Narrow it for our four museums to Muhammad, his household and his Companions, with tests both ways: an icon of Christ passes, a miniature with Muhammad or a Companion is refused, a doubt between the two is refused.
- `no_preview`, `violent`, `nude`, `passion`, `antijewish`, `children`, `victims`, `relic`, `human-remains`: never on a link preview or a first screen. `antijewish` and `passion` also need a note that says what the picture does and to whom.
- `titlemismatch`: not used.
- Relics, human remains, and things shown to initiates only: no picture. Say why.
- How an object left its place is told as the holder states it. Where it is silent, the page says so.

**Checks.** `media`, `depiction`, `never-shown`, `human remains`. Then look at every picture at least once at 400 pixels beside its title.
