# Contract: Wikimedia Commons and other pictures

Importer: `tools/ingest/commons.ts`. In `ingest/order.json`: `{ "name": "commons", "run": "commons", "stage": "media" }`.
It needs one new row in `ENGINE_IMPORTERS` of `tools/ingest/run.ts`: `commons: 'commons.ts'`. The linker is a second tool, `tools/ingest/pictures.ts` (section 6).

It turns pictures that have no object record behind them into records of the class `media`. Most come from Wikimedia Commons ("Commons"), the free picture store of
the Wikipedia projects. It decides nothing about a licence that the source does not say, and it lets no picture with a doubt through: a doubt goes into a list for a person.

**The importer needs a manifest line for each sidecar, and stops with a message when one is missing** (section 4). What the drive holds, read on 26 December 2026 at 15:07:

| Museum | Picture lines of Commons | Lines for sidecars |
|---|---|---|
| Turkey | 17,685 (15,798 files) | 15,930 in `manifests/harvest_manifest-commons-sidecars.jsonl`; 1,758 pictures have none yet, because the harvest goes on |
| Iraq | 0 | 0: no such file |
| Syria | 0 | 0: no such file |
| Indonesia | 0 | 0: no such file |

All counts are of **26 December 2026**. The harvest grows: count again before you start. A "line" is one line of a manifest. A "sidecar" is the small JSON file that the
harvest wrote beside a picture. All paths are relative to `/Volumes/LaCie/<country>-museum-raw/`.

## 1. What it reads

| `source` | Kinds of line | Turkey | Iraq | Syria | Indonesia |
|---|---|---|---|---|---|
| `wikimedia-commons` | `image` | 15,379 (13,605 different files, 88 sets) | 0 | 0 | 0 |
| `nasa` | `image`, `image-metadata`, `caption` | 78, 156, 71 | 56, 112, 210 | 41, 82, 80 | 0 |
| `esa` | `image`, `image-metadata` | 9, 9 | 4, 4 | 5, 5 | 0 |
| `dvids` | `image`, `image-metadata` | 20, 20 | 35, 35 | 0 | 0 |
| `gertrude-bell` | `image`, `metadata`; in Turkey `file` | 55 `file`, no metadata | 223, 223 | 65, 66 | 0 |
| `awm` | `file` | 0 | 2 | 0 | 1 |

`nasa` and `esa` are the space agencies of the United States and of Europe, `dvids` the picture service of the United States armed forces, `gertrude-bell` the photographs of
Gertrude Bell at Newcastle University, `awm` the Australian War Memorial.

The lines of Commons by the class that the ground work gave them:

| Class of the line | Lines | Different files | What the gate does today |
|---|---|---|---|
| `pd` (public domain) | 9,781 | 8,410 | refuses all: "the statement does not name the reason". With the reader of section 4, rule 2: copies 4,451 |
| `cc-by-sa` | 3,371 | 3,212 | copies |
| `cc0` | 828 | 702 | copies |
| `cc-by` | 815 | 776 | copies 769, refuses 46 with the statement "Licence Ouverte" |
| `unknown` and `nkcr` ("No restrictions") | 495 and 89 | 505 together | refuses all. With section 4, rule 4 (the founder, 26 December 2026): copies 117 lines, 101 files |

So 4,968 lines can be copied today, and 9,419 with rule 2. In the raw manifest files the lines with the bare words "Public domain" are 11,027, because a path can stand in two files; the reader keeps one line for each path.

No picture of a holder on the list `no_pictures_from` is copied (`contracts/objects.md`, section 7; `pictureBarred` of `tools/ingest/lib/picture.ts`). None of the six sources here is on it. A copy on Commons of a picture of such a holder is allowed.

The maps of `icgc` belong to the family `maps`. Pictures of museum objects belong to the family `objects`.

## 2. Input files and their shape

### Commons: `images/commons/<set>/<pageid>.<ending>` and beside it `images/commons/<set>/<pageid>.json`

`<set>` is the Commons category that the harvest asked for (`ceramics-sultanate-of-rum`). `<pageid>` is the number of the file page on Commons: it stays when the file is renamed.

The manifest line has `source_id` (the page number), `title`, `artist`, `set`, `license`, `license_class`, `source_url`. It has no `credit`.

The sidecar. Every value is text. Missing is `""`. All 15,379 have one.

| Field | Example | Missing on |
|---|---|---|
| `title` | `"File:Konya Karatay Ceramics Museum 2310.jpg"` | 0 |
| `pageid` | `"77538353"` | 0 |
| `file_url` | `"https://upload.wikimedia.org/wikipedia/commons/f/f8/…jpg?utm_source=…"` | 0. Cut the part from `?` |
| `description_url` | `"https://commons.wikimedia.org/wiki/File:Konya_Karatay_…"` | 0 |
| `license` | `"CC BY-SA 4.0"`, `"Public domain"`, `"No restrictions"`, `"Licence Ouverte"` | 0; always the same as in the line |
| `license_url` | `"https://creativecommons.org/licenses/by-sa/4.0"` | on **every** line of the class `pd` |
| `artist` | `"Dosseman"`; also HTML; also `"Unknown authorUnknown author"` | 797 |
| `credit` | `"Own work"` | 150 |
| `date` | `"2019-03-24 13:43:34"`; also `"1220sdate QS:P,+1220-00-00T00:00:00Z/8"` | 823. Cut the part from `date QS:` |
| `description` | text, also in Turkish, Arabic, Armenian, French | 854; 727 are not in Latin letters |
| `categories` | `"Self-published work\|Karatay Ceramics Museum vessels\|…"`, joined with `\|` | 5 |

**`date` is the day of the photograph or the date of the work, and nothing says which.** A photograph of 2019 can show a bowl of 1200. So it becomes a fact, never `start` or `end`.
The rule of the pictures (`tools/safety/pictures/rule.ts`) reads the year of that fact: a record of the kind `image` with a year of 1900 or later counts as a photograph of that year, and waits for a look (section 8). A fact makes a picture modern, and never old. A picture with no year at all (no fact `date`, no `start`, no `end`) waits for a look too, like a photograph without a date: about 4 in 100 sidecars have no `date`, and such a file may be a photograph of today.

Endings: 13,820 `jpg`/`jpeg`, 1,013 `png`, 190 `tif`/`tiff`, 168 `svg`, 113 `pdf`, 22 sound or film (`ogg`, `ogv`, `wav`), 17 `webm`, 14 `gif`, 12 `djvu`, 10 `webp`.
Read `jpg`, `jpeg`, `png`, `tif`, `tiff`, `webp`, `gif`. Count the others (311 files after joining the sets) and leave them out: an `svg` here is a modern drawing or flag, a `pdf` or `djvu` is a book.

### NASA: `images/nasa/library/<id>/<id>.json` with a picture `<id>~orig.jpg` (or `~large.jpg`); `images/nasa/captions/<id>.json`

`title`, `credit` (`"NASA/Tony Landis"`), `licence`, `date` (`"2001-06-19T00:00:00Z"`), `description`, `keywords`, `center`, `nasa_id`. A record often has no picture: 156 records and 78 pictures in Turkey.
Match by the folder name. A record without a picture gives nothing. A file `captions/` holds a text with no picture: never read here.

### ESA: `images/esa/<name>.jpg` and `<name>.json`

`title`, `credit` `"ESA"`, `licence` `"CC BY-SA 3.0 IGO"`, `date` `"26 Sep. 2008"`, `description`, `source_page`, `image_url`, `mediaId`.

### DVIDS: `images/dvids/<number>.jpg` and `<number>.json`

`title`, `credit` `"MSgt Christopher Marasky, 332AEW via DVIDS"`, `author`, `date` `"02.09.2009"` (month, day, year), `location` `"AN NASIRIYAH, IQ"`, `description`, `source_page`, `photo_id`, and `caution` (`"Identifiable people, including children: review…"`).

### Gertrude Bell: `images/gertrude-bell/<album>/<number>.jpg` and `<number>.json`

`record.title` `"Page 1. Photographs of the Taq-i Kisra Palace, Ctesiphon, Iraq."`, `record.creato` `"Bell, Gertrude"`, `record.date` `"1909"`, `record.descri`, `record.licens`, `item_url`. An empty value is `{}`, not `""`.
In Turkey: 55 files `album-turkey-1909/NNN-<number>-page-N.jpg` with the kind `file`, without a title and without a record file.

### Australian War Memorial: `images/awm/P00562.068.jpg` (Iraq), `images/res/awm-proclamation-1945.jpg` (Indonesia)

No record file and no title on the line: a person writes the label (`label` in the settings, below). One line of Iraq is a web page (`P00562.068-record.html`), not a picture. Leave out every path that does not end like a picture.

## 3. The records: which field becomes what

For Commons the engine has the function: `commonsMediaRecord(sidecar, picture, at, look)` in `tools/ingest/lib/commons-media.ts`. Use it. Do not write a second one.
For the other sources write one function in the same form, `otherMediaRecord`, in `tools/ingest/commons.ts`.

| Key | Commons | The other sources | When it is missing |
|---|---|---|---|
| `id` | `media/commons-<pageid>` | `media/nasa-<id>`, `media/esa-<mediaId>`, `media/dvids-<photo_id>`, `media/bell-<number>`, `media/awm-<number>`, each through `slugify` | no record; counted |
| `kind` | `image`. The rule of the pictures takes it as a kind that is not known: with a year of 1900 or later, or with no year at all, the record is a photograph and waits for a look; with years before 1900 alone it is none | `image`; `photograph` for `gertrude-bell` and `dvids` | – |
| `label` | the file name without `File:` and ending, cut to 90 letters | `title`, cut to 90 | no record |
| `desc` | the description when it is in Latin letters, cut to 240; else the label | `description`, cut to 240; for `gertrude-bell` the title | the label |
| `facts` | `author`, `licence` with its version (for the public domain with its reason, word for word: section 4, rule 2), `date` in the source's words, `origin` | the same | no fact |
| `credit` | `creditLine(sidecar)` | the `credit` of the record file, word for word; `gertrude-bell`: `Gertrude Bell Archive, Newcastle University` | the gate refuses the picture |
| `lic` | set by the gate | set by the gate | – |
| `page` | `description_url` | `source_page`; `gertrude-bell`: `item_url`; `nasa`: the `page` of the manifest line | `source_url` of the line |
| `file` | base `commons/<pageid>`, widths, size | base by `baseOfMediaId(id)` | no record |
| `x` | `set`, `licence_url`, `categories`, `original` (the manifest path of the picture) | `set`: the name of the source; `original` | – |
| `src[0]` | `source/wikimedia-commons`, `loc` the title with `File:`, `url` the address of the file | `source/<name>`, `loc` the number, `url` the page | – |
| `start`, `end`, `geo` | **never** | **never** | – |
| `rel` | **none**: the linker does it (section 6) | `depicts`, only by the hand table of section 6 | no edge |

**Credit line, word for word.** `creditLine` gives "author, licence, via Wikimedia Commons": `Dosseman, CC BY-SA 4.0, via Wikimedia Commons`. The author stands as Commons writes it, without HTML.
An unknown author is `Unknown author`. When the licence asks for a name and the author is unknown, the credit of the sidecar is added. Never shorten, translate or tidy it further.
When a manifest line has a `credit`, the gate demands the same text, letter for letter.

**Text for people who do not see the picture (`desc`).** The importer writes what the source says and nothing else. It never guesses what a picture shows.
A person must write the sentence for: 1,487 lines without a usable description; every description that is only a file name; every description that is not in English. The report lists them, the linked ones first.
`schema/english-titles.json` of the museum takes the English titles (`englishTitle(rec)` puts them in).

## 4. The licence gate

**First the sidecar must have a manifest line.** The importer asks for it with `gate.want`, like any file. When a path of a sidecar is in `nowhere` of the answer, the importer **stops the whole run** with this message, and writes nothing:

> `commons: <number> sidecars of Wikimedia Commons have no manifest line, for example <path>. They were asked of the ground work on 26 December 2026: "manifest lines for the Commons sidecars". Run again when they are there, or take "wikimedia-commons" out of "sources" in ingest/commons.json.`

It never reads a sidecar around the gate.

There are two readings, and **both must agree**.

1. **The gate** (`gate.licence(path, 'picture')`) compares the class of the line with its own reading of the statement in the line. For the class `pd` it also gets the reason from the sidecar (rule 2).
2. **The sidecar** (`commonsLicence(sidecar)`) is read a second time by the engine's Commons reader. This reading can only refuse, never allow.

Which field carries what: the licence is in `license`, with the version; its address in `license_url`; the author in `artist`; the origin in `credit`; **the reason of a public domain only in `categories`**.

### Rule 1. A Creative Commons licence

Copy when the gate says yes and the statement names a version. The statement "Licence Ouverte" (46 lines, 46 of the class `cc-by`) is the open licence of the French state. The engine does not know it. Not copied; it waits for the founder: section 13.

### Rule 2. A bare "Public domain"

All 9,781 lines carry these two words and no more, and `license_url` is empty on all of them. The sidecar has no field for the licence template. **The reason stands only in `categories`.**

The gate copies such a picture as `pd` only when a category of its sidecar names a reason of the closed list below. There are four reasons:

1. the author died more than 100 years ago;
2. the work is older than a stated age **and** Commons also marks it free in the United States: one category says both (`…-expired`, `…-1996`), or the file has one of `age` and one of `us`;
3. its author released it, or it was dedicated with CC0;
4. it is a work of a government whose works are free by law, and the government is named. Today that is the United States alone.

The list goes into the engine as `schema/pd-reasons.json`. A museum has no file of this name. A category counts only when it is **equal to an entry, letter for letter, capitals too**. Read the categories with `rawCategories(sidecar)`.

```json
{
 "died_100": [
  "PD-old-100", "PD-old-100-expired", "PD-old-100-1996", "PD-Art (PD-old-100)",
  "PD-Art (PD-old-100-expired)", "PD-Art (PD-old-100-1996)", "PD-scan (PD-old-100)", "PD-scan (PD-old-100-expired)",
  "PD-scan (PD-old-100-1996)", "Author died more than 100 years ago public domain images"
 ],
 "age_and_us": [
  "PD-old-70-expired", "PD-old-70-1996", "PD-old-75-expired", "PD-old-75-1996",
  "PD-old-80-expired", "PD-old-80-1996", "PD-old-90-expired", "PD-old-90-1996",
  "PD-old-95-expired", "PD-old-95-1996", "PD-Art (PD-old-70-expired)", "PD-Art (PD-old-70-1996)",
  "PD-Art (PD-old-75-expired)", "PD-Art (PD-old-75-1996)", "PD-Art (PD-old-80-expired)", "PD-Art (PD-old-80-1996)",
  "PD-Art (PD-old-90-expired)", "PD-Art (PD-old-90-1996)", "PD-Art (PD-old-95-expired)", "PD-Art (PD-old-95-1996)",
  "PD-scan (PD-old-70-expired)", "PD-scan (PD-old-70-1996)", "PD-scan (PD-old-75-expired)", "PD-scan (PD-old-75-1996)",
  "PD-scan (PD-old-80-expired)", "PD-scan (PD-old-80-1996)", "PD-scan (PD-old-90-expired)", "PD-scan (PD-old-90-1996)",
  "PD-scan (PD-old-95-expired)", "PD-scan (PD-old-95-1996)"
 ],
 "age": [
  "PD-old-70", "PD-old-75", "PD-old-80", "PD-old-90",
  "PD-old-95", "PD-Art (PD-old-70)", "PD-Art (PD-old-75)", "PD-Art (PD-old-80)",
  "PD-Art (PD-old-90)", "PD-Art (PD-old-95)", "PD-scan (PD-old-70)", "PD-scan (PD-old-75)",
  "PD-scan (PD-old-80)", "PD-scan (PD-old-90)", "PD-scan (PD-old-95)", "Author died more than 70 years ago public domain images",
  "Author died more than 75 years ago public domain images", "Author died more than 80 years ago public domain images", "Author died more than 90 years ago public domain images", "Author died more than 95 years ago public domain images"
 ],
 "us": [
  "PD US expired", "PD-1996", "PD-Art (PD-US-expired)", "PD-scan (PD-US-expired)",
  "PD US no notice", "PD US not renewed"
 ],
 "released": [
  "CC-Zero", "PD-self", "PD-user", "PD-author",
  "PD-copyright holder"
 ],
 "government": {
  "name": "the government of the United States",
  "categories": [
  "PD US Government", "PD US Army", "PD US Marines", "PD US Navy",
  "PD US Military", "PD CIA", "PD WH", "PD VOA",
  "PD US USIA", "PD US Congress", "PD US FSA/OWI", "PD NASA",
  "PD USGS"
 ]
 }
}
```

**The 9,781 lines, each counted once, in the first row that fits:**

| What the categories say | Lines | Files | What happens |
|---|---|---|---|
| 1. `died_100` | 2,903 | 2,480 | copied |
| 2. one of `age_and_us` | 1,123 | 964 | copied |
| 2. one of `age` and one of `us` | 116 | 95 | copied |
| 3. `released` | 158 | 146 | copied |
| 4. `government` | 151 | 143 | copied |
| **Copied, together** | **4,451** | **3,828** | |
| `age` alone ("more than 70 years ago") | 396 | 330 | held |
| `us` alone (`PD US expired`) | 1,341 | 1,201 | held |
| Only "old", without a stated age: `PD Old`, `PD-Art (PD-old)`, `PD-Art (PD-old-auto-expired)`, … | 792 | 634 | held |
| The law of one country, or another category: `PD-Ottoman`, `PD US`, `PD Tr`, `PD-anon-70-EU`, `PD France`, `PD-author-FlickrPDM`, … | 2,743 | 2,363 | held |
| No category of the public domain | 58 | 54 | held |
| **Held, together** | **5,330** | **4,582** | |

With the 4,968 lines of rule 1 and of `cc0`, 9,419 lines pass (8,472 files). Rule 4 adds 117 lines (101 files).

**How the gate learns the reason.** Order E-14 adds this to the engine's reader, and nothing else:

- `tools/ingest/lib/pd-reason.ts`: `pdReason(categories: string[]): { reason: 'died_100' | 'age_and_us' | 'released' | 'government', words: string[] } | undefined`. `words` are all the categories of the file that belong to the reason, in the order of the sidecar. For the pair they are those of `age` and of `us`.
- `classOfLine(line, read, law, reason?)` in `licence-class.ts`: when `reason` is given and the class of the line is `pd`, the test "the statement does not name the reason" (`row.names`) is passed. **Every other test of the function stays.**
- `gate.reason(picture, sidecar)` in `gate.ts`, called before `gate.licence`. It reads the sidecar with `look`; it stops with an error when `pageid` is not the `source_id` of the line; it does nothing when the class is not `pd`, when the statement is not "Public domain", or when `license` of the sidecar differs from the statement.
  Otherwise it calls `pdReason` and keeps the verdict of `classOfLine` for the picture, and for the line of the sidecar when that line has the same class and statement. It gives back `words`.

**The reason is kept word for word.** The fact `licence` of the record is `Public domain; Commons category: ` and then `words`, joined with `; `. `lic` is `pd`. The credit line does not change.

**What is not copied stays held** (the founder, 26 December 2026): 5,330 lines, 4,582 files. Phase B looks up the Commons template of each file by program. It files each one under the closed list above, or leaves it out. No person clears them one by one.

The sidecars on the drive do not hold the names of the templates. Their thirteen fields are `title`, `pageid`, `file_url`, `downloaded_url`, `description_url`, `license`, `license_url`, `artist`, `credit`, `date`, `description`, `categories` and `set`. `categories` holds only the categories that some templates add, and those are used above already.
**So the templates are a request to `ground-work`, and never a fetch by the importer.** The ground work answered on 26 December 2026 and writes a field `templates`: a JSON list of the names of **every** template of the file page, without `Template:`. It stands in the sidecar and on a manifest line, in one of two places: for Turkey and Morocco on a new line of `manifests/harvest_manifest-commons-sidecars.jsonl` with a later time; for Iraq, Syria and Indonesia on the picture's own line of `manifests/harvest_manifest-commons.jsonl`, written while the picture is downloaded. On that day 129 lines of Turkey had it (100 file pages; one page can stand in several sets); the full run for Turkey follows its picture run.
**How the list is read.** It holds layout helpers and sub-pages too (360 different names in the 129 lines; `Box-shadow`, `PD-Layout`, `PD-old-100/en`). So: a name with a `/` is dropped; each other name is compared whole with the closed list above, after the first letter is made a capital and `_` is read as a space; a name that is on no list opens nothing. Only a name on no list that begins with `PD-` or `PD ` and does not end in `-text`, `-Layout` or `-layout` is counted by its name in the report, because it may be a reason that the list lacks; every other unknown name is a helper and is not counted. A field that is a string is split at `|` and read the same way.
**The signal.** `HARVEST-STATUS.md` (`/Volumes/LaCie/country-museums/`) shows that the harvest of the country has started, and the file's line in force has the key `templates`: its line of `manifests/harvest_manifest-commons-sidecars.jsonl`, or the picture's own line of `manifests/harvest_manifest-commons.jsonl`. Without both, this step does not start for that file: it stays held and is counted.
When the field is there, `pdReason` reads its names together with the categories, against the same closed list, letter for letter. A name that is on no list opens nothing; the report lists these names with their counts. While the field is missing, the file stays held.

The held files are listed, all of them, in `ingest/reports/commons-licence.jsonl`: `{ "id", "group", "categories", "title", "page", "original", "set" }`, with `group` one of `age`, `us`, `old`, `one-law`, `none`. The importer makes no record of them.

A warning: `commonsLicence` alone lets 8,700 of these lines through, also those with no ground at all. **Never use it in place of the gate.** It runs after the gate as a second reader: of the 3,828 files it stops none.

### Rule 3. A picture made or changed by a tool of artificial intelligence

`aiMade(sidecar)` finds 14 lines. Not imported; listed.

### Rule 4. "No restrictions", "no known copyright restrictions"

**The founder decided on 26 December 2026: such a file is accepted as public domain, with the holder's own statement as the reason, when both of these hold.** Every other such file stays out: it is counted in the report and not copied.

- (a) A named public institution (a library, an archive, a museum, a public agency that a public body owns or funds as its own) makes the statement about a file of its own collection, and the sidecar names it.
- (b) The sidecar dates the work before 1930.

In all 584 lines `license` is `No restrictions`. The class of the line is `unknown` or `nkcr`; the class decides nothing here.

**How (a) is proved.** By the list below, which goes into the engine as `schema/commons-institutions.json`. A museum has no file of this name. Every value is compared letter for letter. Cut blanks from both ends of a value first. Test in this order:

1. `license_url` is `https://www.flickr.com/commons/usage/` **and** `categories` holds `Files from Flickr's 'The Commons'`. That is the programme of Flickr in which institutions make this statement about their own collections. Then:
   - when `credit` begins with `https://www.flickr.com/photos/<account>/` (or `http://`), `<account>` must be in `flickr` of a row of `public`. When it is not, (a) fails; `artist` is not asked;
   - else `artist` must equal a text in `artist` of a row of `public`.
2. Else: `categories` holds the `category` of a row of `public`, **and** `credit` holds its `credit_holds`.
3. Else (a) fails.

```json
{
 "public": [
  {"name": "the British Library", "flickr": [], "artist": ["The British Library"]},
  {"name": "the Library of Congress", "flickr": ["library_of_congress"], "artist": ["The Library of Congress", "The Library of Congress from Washington, DC, United States"]},
  {"name": "the National Archives of the United Kingdom", "flickr": [], "artist": ["The National Archives UK"]},
  {"name": "the Tasmanian Archive and Heritage Office", "flickr": ["107895189@N03"], "artist": ["Tasmanian Archive and Heritage Office Commons"]},
  {"name": "the National Library of New Zealand", "flickr": ["nationallibrarynz_commons"], "artist": ["National Library NZ on The Commons"]},
  {"name": "the Directorate General of Press and Information of Turkey", "flickr": ["128445772@N04"], "artist": ["Directorate General of Press and Information", "Turkey in Photographs, DGPI Archive from Ankara, TURKEY"]},
  {"name": "the State Library of New South Wales", "flickr": ["statelibraryofnsw"], "artist": ["State Library of New South Wales collection"]},
  {"name": "the State Library of Queensland", "flickr": ["statelibraryqueensland"], "artist": ["State Library of Queensland, Australia"]},
  {"name": "the Australian War Memorial", "flickr": ["australian-war-memorial"], "artist": ["Australian War Memorial collection"]},
  {"name": "the National Library of Australia", "flickr": ["national_library_of_australia_commons"], "artist": ["National Library of Australia"]},
  {"name": "the Nationaal Archief of the Netherlands", "flickr": ["nationaalarchief"], "artist": ["Nationaal Archief"]}
 ],
 "private": [
  {"name": "SALT Research, Istanbul", "flickr": ["saltonline"], "artist": ["SALTOnline", "SALTOnline from Istanbul, Turkey", "Salt Research"]},
  {"name": "the Mennonite Church USA Archives", "flickr": ["mennonitechurchusa-archives"], "artist": ["Mennonite Church USA Archives"]},
  {"name": "Cornell University Library", "flickr": ["cornelluniversitylibrary"], "artist": ["Cornell University Library"]},
  {"name": "Southern Methodist University Libraries", "flickr": ["smu_cul_digitalcollections"], "artist": ["SMU Central University Libraries"]},
  {"name": "the New York Public Library", "flickr": [], "artist": ["New York Public Library"]},
  {"name": "the Brooklyn Museum", "category": "Media contributed by the Brooklyn Museum", "credit_holds": "Brooklyn Museum"}
 ]
}
```

A row has either `flickr` and `artist` (test 1) or `category` and `credit_holds` (test 2). **Only a row of `public` proves (a).** A file of a row of `private` stays out and is counted under its own reason: `a private institution: the founder may widen the rule`.

**The two groups.** The founder's words are "a named public institution", and they are read strictly. `public`: a state, a city or another public body owns the institution or funds it as its own. `private`: a private body runs it, or its own page does not say which it is. The pages were read on 26 December 2026.

| Institution | Lines | Files | Of these before 1930: lines | Files | What its own site says |
|---|---|---|---|---|---|
| **Public** | **211** | **187** | **117** | **101** | |
| Tasmanian Archive and Heritage Office | 40 | 40 | 40 | 40 | part of a department of the Tasmanian Government (`libraries.tas.gov.au`) |
| Library of Congress | 39 | 25 | 39 | 25 | an agency of the legislative branch of the United States government (`loc.gov`) |
| National Library of New Zealand | 24 | 24 | 22 | 22 | part of the Department of Internal Affairs (`natlib.govt.nz`) |
| State Library of New South Wales | 7 | 6 | 6 | 5 | governed by a statutory body under the Library Act 1939 (`sl.nsw.gov.au`) |
| State Library of Queensland | 6 | 6 | 5 | 5 | governed by the Library Board under the Libraries Act 1988 (`slq.qld.gov.au`) |
| Australian War Memorial | 3 | 3 | 3 | 3 | a statutory authority of the government (`awm.gov.au`) |
| National Library of Australia | 2 | 1 | 2 | 1 | an agency in a department of the government (`library.gov.au`) |
| British Library | 58 | 50 | 0 | 0 | a non-departmental public body (`bl.uk`) |
| National Archives of the United Kingdom | 10 | 10 | 0 | 0 | a non-ministerial department (`nationalarchives.gov.uk`) |
| Directorate General of Press and Information of Turkey | 21 | 21 | 0 | 0 | a state body; the Directorate of Communications of the Presidency took over its work (`iletisim.gov.tr`) |
| Nationaal Archief of the Netherlands | 1 | 1 | 0 | 0 | an agency of a ministry (`nationaalarchief.nl`) |
| **Private** | **161** | **138** | **23** | **20** | |
| Brooklyn Museum | 48 | 29 | 8 | 7 | a private, nonprofit institution; the city owns the building and pays a large part (`brooklynmuseum.org`) |
| Cornell University Library | 8 | 8 | 8 | 8 | a private university with a public mission (`cornell.edu`) |
| Southern Methodist University Libraries | 6 | 5 | 4 | 3 | a private university (`smu.edu`) |
| SALT Research | 88 | 85 | 3 | 2 | founded and supported by a bank, Garanti BBVA (`saltonline.org`) |
| Mennonite Church USA Archives | 10 | 10 | 0 | 0 | the archive of a church (`mennoniteusa.org`) |
| New York Public Library | 1 | 1 | 0 | 0 | a private, not-for-profit corporation (`nypl.org`) |

The founder can widen the rule with one sentence that names a row, or the whole second group. The row then moves to `public`; the whole group would add 23 lines (20 files).

The account `internetarchivebookimages` is **not** on the list, on purpose. The Internet Archive makes the statement there about books of other libraries ("Contributing Library: Tisch Library"): the statement is not by the holder of the book. This was confirmed on 26 December 2026. That keeps out 203 lines (173 files), all dated before 1930.

**How (b) is proved.** By the field `date` alone. Cut the text from `date QS:` on, and the blanks. Then the whole text must have one of these forms:

| Form | Example | The year that counts |
|---|---|---|
| `YYYY`, `YYYY-MM`, `YYYY-MM-DD`, each date also with a time | `1915`, `1915-05`, `1890-01-01 00:00` | `YYYY` |
| `between YYYY and YYYY`, each year also with `circa` before it | `between circa 1860 and circa 1880` | the second |

The year that counts must be 1929 or earlier. Any other form, and an empty field, fails. Do not look for a year in the description, the title or the categories.
Many dates are the day of the scan (`2014-02-25 10:00:54`) of an old photograph. Such a file stays out, also when a category says "1903 in Istanbul" (47 lines of the institutions of both groups have such a category).

**What passes, of the 584 lines (505 files), all of Turkey; none of the other seven new museums has lines of Commons yet:**

| | Lines | Files |
|---|---|---|
| (a) fails: Internet Archive | 203 | 173 |
| (a) fails: another account, or no proof | 9 | 7 |
| (a) fails: a private institution (23 lines, 20 files of them are dated before 1930) | 161 | 138 |
| (a) holds, (b) fails | 94 | 86 |
| **Both hold: copied** | **117** | **101** |

The harvest was still running: later that day it had 636 such lines (547 files), and the same 117 lines passed.

Three examples: `images/commons/history-of-istanbul/66462750.jpg` passes (Library of Congress, `1890-01-01 00:00`). `images/commons/battle-of-gallipoli/45237195.jpg` stays out (National Library of New Zealand, but the date is `2005-02-26 15:16:51`). `images/commons/abdul-hamid-ii/43574286.jpg` stays out (Internet Archive).

**What the record says.** `lic` is `pd`. The fact `licence` is `No known copyright restrictions, by the statement of <name>`. The credit line has the same words in the place of the licence:
`The Library of Congress from Washington, DC, United States, No known copyright restrictions, by the statement of the Library of Congress, via Wikimedia Commons`.

**How the gate learns it.** `institutionReason(sidecar): { name } | { out: 'institution' | 'private' | 'date' }` stands in `tools/ingest/lib/pd-reason.ts`. `gate.reason` calls it when the statement of the line and `license` of the sidecar are both `No restrictions`. With a `name`, the verdict of the picture is `{ cls: 'pd', copied: 'yes' }`; without one the gate refuses as before.
`commonsLicence`, `creditLine` and `commonsMediaRecord` of `commons-media.ts` get the name as a last argument, and without it they do what they do today. A file that passes still goes through rule 3 and the queue of section 8.

## 5. One file, one record

- **1,568 files stand in two or more sets** (1,377 in two, 177 in three, 14 in more). They have the same bytes. They give **one record**: that of the first path in the alphabet. Pass only this path in `gate.want`, and count the others.
- The id comes from the page number alone, so a second run and a renamed file give the same id. For 38 files the lines disagree about the class (`nkcr` and `unknown`): rule 4 treats both alike. If one line is copied and another refused, hold the picture.
- A picture of Commons and a picture of a museum's own site can show one thing. **They are not joined.** 72 files of Commons name a holder of the family `objects`, and 68 name an inventory number. A number in a text is no proof. The report lists them.

## 6. To which record a picture belongs

**Only by an identifier that says so, or by a person. Never by a file name that looks like the subject.** Example: `60330966`, "File:Kayqubad I.jpg", is a tile from Kubadabad. It is no portrait of the sultan.

A record gets two identifiers from the family `wikidata`: `x.p18`, the Commons file that the item's image statement (P18) names, and `x.commonscat`, its Commons category (P373). They are identifiers only. A picture belongs to a record in these cases and in no other:

| Rule (`by`) | What must be equal |
|---|---|
| `p18` | the file name of the picture (`title` of the sidecar without `File:`) and `x.p18` of the record. Compare whole names, with `_` read as a space and the first letter as a capital; every other letter must be the same |
| `depicts` | an item number in the sidecar's own structured statement "depicts" (Wikidata property P180) and `ext.wikidata` of the record |
| `hand` | a person's row in `add` of `schema/picture-links.json` of the museum, with its reason |

- **No sidecar has a "depicts" statement today**: the harvest did not ask for it (section 13). The field to read is `depicts`, a text of item numbers joined with `|` (`"Q12506|Q406"`). When it is missing, the rule gives nothing. The importer keeps it in `x.depicts`, as a list.
- **A picture found only through a category is attached to nothing.** When one of its `categories` equals `x.commonscat` of a record, it is listed for a person in `ingest/reports/commons-category.jsonl`: `{ "id", "category", "record", "title", "page" }`. The person may write a `hand` row.
- A picture that no rule reaches stays in the museum's media list and leads no page.

**The tool.** `linkPictures(…)` in `tools/ingest/lib/pictures.ts` and `loadTargets(…)` in `tools/ingest/lib/picture-targets.ts` are there. The tool that calls them, `tools/ingest/pictures.ts`, is not: order E-14 writes it. It runs after the import, reads `data/`, and writes
`derived/pictures/<class>.jsonl`, one line for each record: `{ "id", "img": […], "by": […] }`. It writes nothing into `data/`.

`linkPictures` also knows the rules `category` and `plate`. **They stay unused:** the tool takes `commonscat` out of every target before the call, passes no plates, and uses the category only for the list above. `depicts` is a new rule beside `p18` in `linkPictures`, and a new word in `Rule` and `RULES`.
The engine gives a deity, a group, an object and a topic pictures only by hand (`HAND_ONLY`). That stays, also for the two new identifiers.

At most twelve pictures for one record. One picture leads one page only. The linker asks the rule of the pictures: a picture that is never shown (by a flag, by a record, by its words or by a refusal) is never linked, a record that the rule closes gets no picture, and a picture with `human-remains` never leads.
The gate asks the rule of the pictures for every picture and every edge: a picture that `depicts` a record that is never shown (a person, or a record of any class with `no-depiction`, `prophet-depiction` or `modern-dead`), or an object or a work that itself `depicts` or `features` one (or is `part_of`, `same_as` or `example_of` one that does), is not written with a file; nor is the picture of a painting, a print, a leaf or a textile that shows an event in which such a person took part. One that `depicts` such an event itself, or a record which is only `about` such a record, is written, and waits for one reader (`no-figure`).

For `nasa`, `esa`, `dvids`, `gertrude-bell` and `awm` there is no such identifier. A person writes the rows of `depicts` in the settings: `{ "id": "media/bell-11590", "to": "monument/…", "why": "…" }`. An edge to a record that is not there waits for it, and the engine lists it.

## 7. Sizes, and how the derive tool finds an original

`file.w` comes from `widthsFor(width)`: for the example below 400, 960 and 1920. The originals never go into git. `tools/media/derive.ts` makes the small files later.

1. Read the bytes with `gate.look(path)`: it compares them with the SHA-256 of the line. Read the size with `sharp`; swap width and height when the orientation is 5 or more; the longer side needs 200 pixels.
2. Use `tools/ingest/lib/picture.ts` of the order E-13. When the line is in `same` of the answer of `gate.want`, take the `file` of the record that is there.
3. `x.original` is the manifest path. Always.

**The gap, and its repair.** Before pull request 16 the derive tool could not find an original by its manifest path:

- `tools/ingest/selected.ts` line 152 (then 179) writes the path into `x.original`, for example `met-open-access/images/546454.jpg`;
- `originalOf(rec)` in `tools/media/lib/published.ts` (lines 33 to 36) gives this text back;
- `tools/media/derive.ts` line 84 looked it up in the probe index, `probe.get(originalOf(rec)!)`, and line 85 failed with "the original is not in the probe index";
- `loadProbe` in `tools/media/lib/probe.ts` (lines 23 to 27) keys that index by the base, `met/546454`, never by a path;
- `tools/media/lib/originals.ts` (lines 40 to 48) fills the index from fixed folders. It has no folder for the Rijksmuseum, Princeton, Berlin, Washington, Gertrude Bell, NASA, ESA or DVIDS.

The repair is committed on the ingest branch (commit `4820159`, pull request 16): `ledgerOriginals()` in `tools/media/lib/ledger-originals.ts` gives the path and the hash from the import ledger, `readOriginal()` in the same file reads the bytes and checks them, and `tools/media/derive.ts` asks `ledgerOriginals()` first and the probe index second.
**So this order does not write the repair. It proves that it is on `main`** (E-14, step 2). If it is not, stop and ask.
A plan writes no ledger, so the derive tool can be tried only after a real import: in the test museum.

## 8. The review queue: what a person must see before a picture is made

The look is the work of **each museum's own picture review order**, not of the importer and not of E-14. The importer only marks the pictures and writes the queue. It never decides.

**What the importer does with a picture of the queue.** Only a picture whose licence passed section 4 comes here.

1. It gets **no record**: no id in `data/`, no file, no link.
2. It gets one line in `ingest/reports/commons-queue.jsonl` (the form is below), with every group that it is in and the word that put it there.
3. `gate.hold` gets one row for each set, not for each picture: ``set `<set>` `` and `<number> pictures wait for the picture review of the museum (ingest/reports/commons-queue.jsonl)`.
4. The next run reads the review lists first. A picture in `drop` stays out and leaves the queue. A picture leaves the queue and gets its record when **every** group that it is in has the decision that the second table below asks for. The file is written new at each run, in the order of the ids, so it always holds what still waits.

Test the text `file name | description | categories` (the output of `fileTitle`, `plain` and `categoriesOf`). "Modern" means: the year of `date` is 1900 or later, **or there is no year that can be read**.

| Group | How it is found | Files whose licence passes, of 8,269 | All files, of 13,100 |
|---|---|---|---|
| A. Modern dead, wounded or detained | modern, and `modernDeadWord(text)` of `tools/check/depiction-modern.ts` | 86 | 225 |
| B. Human remains | `commonsFlagWords(sidecar)` gives `human-remains` | 5 | 16 |
| C. A prophet or a Companion | `commonsFlagWords(sidecar)` gives `prophet-depiction` | 134 | 171 |
| D. A religious subject that can hold a figure | a word of the list `holy` | 843 | 1,149 |
| E. People, from 1900 or without a year | modern, and a word of the list `people` | 758 | 1,405 |
| **Any of them** | | **1,598** | **2,589** |

The 8,269 are the raster pictures that pass section 4 and are not made by artificial intelligence. The queue of the first run has the 1,598. The 13,100 are all files but those of rule 4: the other 991 come into the queue only if a person ever frees their licence. 6,671 files wait for no look of their own, but for the look over their set.

- `holy`: christ, jesus, virgin, mary, madonna, theotokos, saint(s), st., apostle(s), angel(s), gabriel, deesis, nativity, anastasis, prophet(s), muhammad, mohammed, mahomet, mi'raj, siyer, ali, fatima, hasan, husayn, hussein, abraham, moses, noah, adam, solomon, joseph, jonah, icon(s), fresco(es), mosaic(s) of, miniature(s), dervish*.
- `people`: portrait(s), group(s), people, person(s), man, men, woman, women, boy(s), girl(s), child, children, soldier(s), troops, officer(s), crowd(s), refugee(s), family, families, orphan(s), dervish*, lady, ladies, sultan(s), pasha, king(s), queen(s), president(s), minister(s), delegat*, student(s), worker(s), prisoner(s), sailor(s), general, marshal, insan*, kadın*, çocuk*, asker*, femme(s), homme(s), enfant(s), soldat(s), soldaten, personen, frauen, männer, kinder.

The lists find too much on purpose ("Ali" in a sultan's name, a page of a book by Spry with the word "prophet"). They also miss: a picture of a street with people has no word for it, and 727 descriptions are not in Latin letters.
So a line of `looked` for each set in `schema/media-review/commons.json` says that a person has looked over **the whole set**, not only at the queue.
The count stays, and the rule of the pictures no longer rests on it: every photograph of 1900 or later, or without a year, and every work of art whose words hold a name of the engine's lists **waits** in the museum until its own line stands in `content/reviews/media.json`, whatever the words found or missed.

What happens after the look:

| Group | Decision | Where it is written |
|---|---|---|
| A | **never imported**: a photograph of a dead, wounded or detained person of the modern time. Only when the picture shows none (a monument, a book cover, a cemetery) may two readers let it through. A reader who refuses a picture that is in the museum sets `modern-dead` | `drop` in `schema/media-review/commons.json`, or a line of two readers in `content/reviews/media.json` (`"answer": "no-people"` or `"people-alive-and-free"`) |
| B | ancient remains: may stay, with the flag, behind the notice. **Human remains are judged by the date of the remains, not of the photograph.** A picture that depicts an object or a person of 1900 or later is never shown, also not behind the notice: it gets `modern-dead` and no file. One that depicts an object or a person dated before 1900 stands behind the notice after its mark, also when the photograph is of 2015. A photograph of 1900 or later that depicts neither (most Commons files: a place dates nothing) waits for a line of two readers with a reason that names the source of the date. A museum whose `pictures.human_remains` is `"none"` shows none | `seen`; and where nothing dates the remains, a line of two readers in `content/reviews/media.json` (`"answer": "remains-before-1900"`) |
| C | no file, in the art of any tradition. The record with its text stays. A wrong hit is cleared by two readers | nothing, or `clear` |
| D | no prophet and no Companion, by two readers | a line of two readers in `content/reviews/media.json` (`"answer": "no-figure"`) |
| E | nobody is shown in distress or without dignity; no child who can be known; no private person who may be alive | a line in `content/reviews/media.json` (`"answer": "people-alive-and-free"`, or `"no-people"`), or `drop` |
| Every other photograph of 1900 or later, or without a year | it waits in the museum until one reader who is not the importer has looked | a line in `content/reviews/media.json` (`"answer": "no-people"`, `"people-alive-and-free"` or `"refuse"`) |
| A work of art whose words hold a name of the engine's lists (the wide net) | it waits in the museum until one reader who is not the importer has looked | a line in `content/reviews/media.json` (`"answer": "no-figure"` or `"refuse"`) |

**What the rule of the pictures asks after an import** (`tools/safety/pictures/rule.ts`; `docs/engineering/02-architecture.md`, section 5f; `docs/runbook.md`, "Review the pictures"). The importer decides none of it: it writes the kind, the dates, the flags, the `depicts` edges and `prov`, and the rule reads them.

- **The look for people.** Every photograph of 1900 or later, or without a date, waits in the museum (no file made, shown or uploaded) until a line for that picture stands in `content/reviews/media.json`: `{ "id", "reader", "date", "answer", "saw" }`, with `saw` as the SHA-256 of a derived file of the picture.
- **The answers.** `no-people`, `people-alive-and-free`, `no-figure` (for the nets), `remains-before-1900` (human remains that nothing dates), `refuse` (then the record must carry `modern-dead` or `prophet-depiction`).
- **The reader** is a person or a model with its version, with a role behind a comma ("Claude Opus 5.6, reader A"), and never the importer of the record (`prov.by`: here `ingest/commons-<source>`). The importer writes no line. A line without a readable answer, or a list that is no JSON, stops the build, the pack and the upload.
- **Two readers**, who are two only when neither name with its role holds the other ("reader A" and "reader B" of one model are two; a person is one reader under every role), with a `reason` and a `second`: for what the narrow net, the word list of the modern dead or a record that is never shown holds back, and for `remains-before-1900`, whose reason names the source of the date. The review mark of human remains (`seen`) and the removal of a protective flag (`content/reviews/flags.json`) ask for two readers too.
- **Human remains are judged by the date of the remains, not of the photograph.** A picture that carries `human-remains` and depicts an object or a person of 1900 or later gets `modern-dead` and no file. One that depicts an object or a person dated before 1900 goes to the review mark and the veil, whatever the year of the photograph. A photograph of 1900 or later, or without a date, that depicts neither waits for the two readers of `remains-before-1900`; a place, a building or an event dates nothing.
- **The lock.** After each import: `museum flags:lock`, and commit `schema/flags.lock.json`.
- **No Commons picture is exempt from the look for people.** The rule exempts one kind of picture alone: a holder's own picture of its own object, made by the objects importer (`contracts/objects.md`, section 8). A Commons photograph of an object in the hall of a museum can show visitors: it waits like every other photograph.

All 20 DVIDS pictures of Turkey and all 35 of Iraq are in group E: their record files say `caution`. The set `armenian-genocide` is in group A as a whole, whatever the words say. NASA pictures with a person as the subject (example: `EC01-0189-1`, a portrait of a pilot) are in group E.

**The queue file**, `ingest/reports/commons-queue.jsonl`, has one line for each picture, for the second reader:

```json
{"id":"media/commons-60330966","group":["D"],"word":"…","title":"…","date":"…","description":"…","categories":["…"],"page":"https://commons.wikimedia.org/…","original":"images/commons/…/….jpg","sha256":"…","class":"…","set":"…","licence":"…"}
```

`group` holds all the letters, `word` the words that were found, `original` the manifest path, `sha256` that of the original, `licence` the words of the fact `licence`. The tool of E-14, step 8, adds `saw`. It goes through the hard block like every report. The line of a reader has the form of the engine (`tools/safety/pictures/lines.ts`): `{ "id", "reader", "date", "answer", "saw" }`, and for what is never shown also `"reason"` and `"second": { "reader", "date" }`. `answer` is `no-figure`, `no-people`, `people-alive-and-free`, `remains-before-1900` (two readers, with the source of the date in the reason) or `refuse`; `reason` says in at least 30 letters and five words what the picture shows. The reader is never the importer of the record.
`saw` is the SHA-256 of a **derived** file, not of the original. So the queue needs looking copies: E-14, step 8.

## 9. What else is left out

| What | How many |
|---|---|
| Withdrawn lines | the reader never gives them |
| Lines and records with an entry of the hard-block list (title, description, categories, address) | the gate refuses them; none in the lines of these sources on 26 December. The sidecar's texts reach the gate through `words` and the record, so they are tested too. Never write the name of an entry |
| Files that are no pictures | 311 |
| Pictures whose longer side is under 200 pixels | counted at the run |
| False matches of the harvest: `Pristine Dust Deposits in Syria Planum` (NASA; a plain on Mars) | the list `not_the_country` of the settings |
| A sidecar whose `license` is not the statement of the line | 0 today; hold it |
| Words about how a thing was acquired | the importer writes none. What stands in a description stands in the source's words |

## 10. A worked example

The Seljuks of Rum, in the set `ceramics-sultanate-of-rum`. The records of 10.1 and 10.2 came out of the engine's own gate on 26 December 2026, in a scratch copy of the test museum.

### 10.1 A picture that passes

The line:

```json
{"source":"wikimedia-commons","source_id":"77538353","local_path":"images/commons/ceramics-sultanate-of-rum/77538353.jpg","source_url":"https://upload.wikimedia.org/wikipedia/commons/f/f8/Konya_Karatay_Ceramics_Museum_2310.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","license_class":"cc-by-sa","sha256":"2663a0fde8bf01e1efbed412ab1bc08fe3582a6210ba8b915acd3aa3c95bff65","file_size_bytes":2495543,"timestamp_utc":"2026-12-26T12:35:06Z","kind":"image","set":"ceramics-sultanate-of-rum","title":"File:Konya Karatay Ceramics Museum 2310.jpg","artist":"Dosseman"}
```

The sidecar `77538353.json` (shortened): `"license_url": "https://creativecommons.org/licenses/by-sa/4.0"`, `"credit": "Own work"`, `"date": "2019-03-24 13:43:34"`,
`"description": "Seljuk vessel(s) from the 12-13th century. Produced with the so-called ‘Minai technique’, …"`, `"categories": "Self-published work|Karatay Ceramics Museum vessels|Ceramics of the Sultanate of Rûm"`. The picture has 2067 × 1416 pixels.

The record:

```json
{"id": "media/commons-77538353",
 "kind": "image",
 "label": "Konya Karatay Ceramics Museum 2310",
 "desc": "Seljuk vessel(s) from the 12-13th century. Produced with the so-called ‘Minai technique’, involving the use of colors that have to be fired at different temperatures. First blue, green and turquoise were applied on an underglaze and…",
 "facts": [{"k": "author", "v": "Dosseman", "s": 0}, {"k": "licence", "v": "CC BY-SA 4.0", "s": 0}, {"k": "date", "v": "2019-03-24 13:43:34", "s": 0}],
 "file": {"base": "commons/77538353", "w": [400, 960, 1920], "ow": 2067, "oh": 1416},
 "lic": "cc-by-sa",
 "credit": "Dosseman, CC BY-SA 4.0, via Wikimedia Commons",
 "page": "https://commons.wikimedia.org/wiki/File:Konya_Karatay_Ceramics_Museum_2310.jpg",
 "x": {"set": "ceramics-sultanate-of-rum", "licence_url": "https://creativecommons.org/licenses/by-sa/4.0", "categories": ["Karatay Ceramics Museum vessels", "Ceramics of the Sultanate of Rûm"], "original": "images/commons/ceramics-sultanate-of-rum/77538353.jpg"},
 "src": [{"id": "source/wikimedia-commons", "loc": "File:Konya Karatay Ceramics Museum 2310.jpg", "url": "https://upload.wikimedia.org/wikipedia/commons/f/f8/Konya_Karatay_Ceramics_Museum_2310.jpg", "at": "2026-12-26"}],
 "prov": {"by": "ingest/commons-wikimedia-commons", "v": 1}}
```

The bowl's own date (12th to 13th century) stays in the description. The year 2019 is a fact and no date of the record. The category "Ceramics of the Sultanate of Rûm" makes no link: the picture is listed with it for a person (section 6).

### 10.2 A picture of the public domain that passes by its reason

`images/commons/ceramics-sultanate-of-rum/166204942.jpg`, class `pd`, statement `"Public domain"`, `license_url` empty. Its categories hold `PD-old-100-expired` and `PD-Art (PD-old-100-expired)`: both are in `died_100`. (`CC-PD-Mark`, also there, is on no list.) It is in no group of the queue. The picture has 2484 × 2516 pixels.

The new reader does not exist yet. So for this trial a made-up manifest line carried the reason in its statement, and a made-up line stood for the sidecar. The record:

```json
{"id": "media/commons-166204942",
 "kind": "image",
 "label": "Double-headed eagle, with al-Sultan inscription on the chest. Kubadabad, 1220s",
 "desc": "Double-headed eagle, with al-Sultan inscription on the chest. Kubadabad, 1220s p.231 Fig.10",
 "facts": [{"k": "author", "v": "1220's artist", "s": 0}, {"k": "licence", "v": "Public domain; Commons category: PD-old-100-expired; PD-Art (PD-old-100-expired)", "s": 0}, {"k": "date", "v": "1220s", "s": 0}, {"k": "origin", "v": "This image has been extracted from another file", "s": 0}],
 "file": {"base": "commons/166204942", "w": [400, 960, 1920], "ow": 2484, "oh": 2516},
 "lic": "pd",
 "credit": "1220's artist, public domain, via Wikimedia Commons",
 "page": "https://commons.wikimedia.org/wiki/File:Double-headed_eagle,_with_al-Sultan_inscription_on_the_chest._Kubadabad,_1220s.jpg",
 "x": {"set": "ceramics-sultanate-of-rum", "categories": ["Sultanate of Rûm", "Double-headed eagles", "Kubadabad Palace", "Ceramics of the Sultanate of Rûm"], "original": "images/commons/ceramics-sultanate-of-rum/166204942.jpg"},
 "src": [{"id": "source/wikimedia-commons", "loc": "File:Double-headed eagle, with al-Sultan inscription on the chest. Kubadabad, 1220s.jpg", "url": "https://upload.wikimedia.org/wikipedia/commons/2/26/Double-headed_eagle%2C_with_al-Sultan_inscription_on_the_chest._Kubadabad%2C_1220s.jpg", "at": "2026-12-26"}],
 "prov": {"by": "ingest/commons-wikimedia-commons", "v": 1}}
```

### 10.3 A picture that is held

The page number `94494585`, "File:Ahmet Resat.jpg", set `ottoman-empire-1870s`, class `pd`. Its categories hold `PD Old` and `CC-PD-Mark`: no stated age. No record; one line in `commons-licence.jsonl` with `"group": "old"`.

### 10.4 The sidecars today

`images/commons/ceramics-sultanate-of-rum/77538353.json` has a manifest line now: the kind `image-metadata`, the class `cc-by-sa`, the statement "CC BY-SA 4.0 (the text of Commons' file pages; the picture has its own line and licence)". The gate lets its words be used.
When the example 10.1 was made, the line was not there, and the sidecar was read around the gate. The importer must not do that. `images/commons/basilica-cistern/176882440.jpg` still has no line for its sidecar: for such a picture `gate.want` puts the sidecar into `nowhere`, and the importer stops with the message of section 4.

## 11. Settings: `ingest/commons.json` of the museum

```json
{
 "v": 1,
 "sources": ["wikimedia-commons", "nasa", "esa", "dvids", "gertrude-bell", "awm"],
 "leave_out_sets": [],
 "group_a_sets": ["armenian-genocide"],
 "not_the_country": ["syria planum"],
 "depicts": [],
 "labels": []
}
```

| Key | Default when missing | Meaning |
|---|---|---|
| `sources` | `["wikimedia-commons", "nasa", "esa", "gertrude-bell", "awm"]` | `dvids` is on only when the museum names it. Syria's decision 11 refuses it |
| `leave_out_sets` | `[]` | sets of Commons that are not read |
| `group_a_sets` | `[]` | sets that are in group A as a whole |
| `not_the_country` | `[]` | phrases, in small letters, that make a false match |
| `depicts` | `[]` | the hand rows of section 6, for the sources that are not Commons |
| `labels` | `[]` | `{ "path", "label", "credit" }`: a label, and a credit where the line and the file give none. A picture of `awm`, and of `gertrude-bell` in Turkey, without a row here is held |

**A better text for people who do not see the picture** is not a setting of this importer. It stands in `ingest/alt.json` of the museum, for the pictures of every importer, and the gate puts it on the
record (`docs/engineering/03-data-and-ingest.md`, section 7a). The importer writes `desc` as section 3 says and never `x.alt`: the gate refuses it.

## 12. How it runs, and its report

One gate for each source: `new Gate(run, { by: 'ingest/commons-<source>', v, step: step.name, shard: 'commons-<source>', whole: true })`. Each needs its own `by`. `inputs` gives the settings, the reviews and the lines, as `tools/ingest/selected.ts` does.

```
museum ingest --plan --quick --raw /Volumes/LaCie/turkey-museum-raw base commons
```

Beside the engine's reports it writes `ingest/reports/commons.md` with `run.report(…)`, the queue of section 8 (`commons-queue.jsonl`), and the licence list of section 4 (`commons-licence.jsonl`).

- **Counts** for each source: lines; files; second sets of a file; no picture; refused by the gate, by its reason; the ten rows of the table of rule 2; the five rows of the table of rule 4, and its files by institution, the private ones under their own reason; made or changed by artificial intelligence; each group of the queue; records made.
- **Lists for a person** (at most 50 rows, with the number of all): the names of templates that are on no list; the five groups of `commons-licence.jsonl`; "Licence Ouverte"; pictures without a usable description, the linked ones first; authors unknown; files that name a holder of the family `objects`.

What differs, in one table:

| Source | Has a record file with a manifest line | Has a credit | People in the pictures | Special |
|---|---|---|---|---|
| Commons | yes, but for the newest pictures | built from author and licence | many | sets, grounds of the public domain |
| NASA | yes | yes | some | many records without a picture |
| ESA | yes | yes, `ESA` | no | licence version 3.0 IGO |
| DVIDS | yes | yes | nearly all | off by default; date is month.day.year |
| Gertrude Bell | yes; Turkey: no | fixed text | some, before 1926 | Turkey: kind `file`, no title |
| War Memorial | no | none in the line | yes | one line is a web page |

Between the countries only the settings differ. Iraq, Syria and Indonesia have no lines of Commons yet: the step then makes nothing and does not fail.

## 13. Open points

Only what waits for someone else. Everything else is decided above.

1. **Waits for the ground work:** the lines for the sidecars that are still missing: 1,758 pictures of Turkey, and each new picture of the other museums. The form is settled: the kind `image-metadata`, the class `cc-by-sa`.
2. **Waits for the ground work:** the statement "depicts" (P180) of each Commons file, as the field `depicts` of the sidecar (section 6). Without it only P18 and a person's hand give links.
3. **Waits for the ground work:** Gertrude Bell in Turkey, 55 pictures without a title, a date or a text. Iraq and Syria have the records. Until then each needs a row in `labels`.
4. **Waits for the ground work:** Iraq, Syria and Indonesia have no lines of Commons at all.
5. **Waits for the ground work's full run:** the field `templates` for the 4,582 files that say "Public domain" without an accepted reason (section 4, rule 2). The tool is ready and 129 lines of Turkey have the field (26 December 2026); the full run for Turkey follows its picture run. Until a file has the field, it stays held.
6. **Waits for the founder:** "Licence Ouverte", 46 lines. It asks for the source and a date. Shall the engine learn it? None is copied.
7. **Waits for the founder:** DVIDS. Syria refuses it; Turkey and Iraq have 55 pictures with people who can be known. It is off by default until there is one rule for all museums.
