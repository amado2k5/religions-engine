# Contract: library

Importer: `tools/ingest/library.ts`. In `ingest/order.json`: `{ "name": "library", "run": "library", "stage": "library" }`.

It makes the `source` records of a museum: books, volumes of documents, journals and articles that a page can cite. From three
open collections of texts it also makes `work` records, each with its text in a file of its own (section 3.8). It makes no other class
of record. It copies no scan, and no text of a book or an article.

The lead's rulings and the founder's decisions of 26 December 2026 are in the sections. Section 11 holds only what waits for somebody else.

All counts were measured on 26 December 2026 from the manifest lines, after the reader's rule (the latest line of a path wins,
a withdrawn line is not counted). The harvest was still growing. Sizes and hashes of the files were not checked.

**Words.** A *scan* is a book as pictures, mostly a PDF. A *leaf* is one picture of a scan, counted from 1. A *printed page* is the
number that stands on the paper. *OCR* is text that a machine read from the pictures. *TEI*, *MODS* and *MARC* are three
forms of library data in XML. *ACO* is Arabic Collections Online (New York University). *FRUS* is "Foreign Relations of the
United States", the printed diplomatic papers. *DOI* is the permanent number of an article.

## 1. The manifest lines that it reads

Live lines. "Made today" says whether the engine's licence reader lets the lines through today (`classOfLine`, run on all of them).

| `source` | `kind`s | Turkey | Iraq | Syria | Indonesia | What it is | Made today |
|---|---|---|---|---|---|---|---|
| `archive-org` | `metadata`, `pdf`, `ocr-text` | 6,699 (578 items) | 279 (87 items) | 0 | 0 | scans of the Internet Archive | yes: 6,273 and 279 lines. 426 Turkish lines are `read-only` |
| `aco` | `metadata`, `book-pdf`, `marcxml` | 1,205 (402 volumes) | 1,200 (400) | 1,189 (400) | 0 | scans of Arabic books | yes |
| `frus` | `file` | 874 (129 volumes) | 787 (42) | 776 (31) | 762 (17) | volumes as TEI; 744 tables of contents in each country | yes |
| `gutenberg` | `file` | 0 | 26 (13 books) | 0 | 1 | texts of Project Gutenberg | Indonesia yes. Iraq: 22 lines (11 books) yes; 4 (2 books) are `read-only`, because the author's year of death is not known |
| `iiif` | page images, one manifest | 0 | 0 | 629 (1 book) | 0 | Sbath, catalogue of manuscripts, University Library Bonn | yes |
| `pmc` | article files | 107 (36 articles) | 125 (42) | 75 (25) | 0 | articles of PubMed Central | yes: the lines name the version from the article's XML (Turkey 101 lines 4.0, 3 lines 3.0, 3 lines 2.5; Iraq 117 lines 4.0, 5 lines 3.0, 3 lines 2.0; Syria 75 lines 4.0) |
| `pmc-oa` | article files | 0 | 0 | 0 | 9 | the same | yes: CC BY 4.0 |
| `plos` | `file` | 0 | 14 | 4 | 0 | articles | yes |
| `mdpi` | `file` | 2 | 0 | 5 | 0 | articles | yes |
| `iraqi-journals` | `file` | 0 | 15 | 0 | 0 | articles | yes |
| `dergipark` | `file` | 6 | 0 | 0 | 0 | articles | yes |
| `brin`, `anu`, `article` | `file` | 0 | 0 | 0 | 15, 24, 17 | journals, books and articles | yes, but for one line of `article` (no version) |
| `acl-anthology`, `periodica-polytechnica` | `file` | 0 | 0 | 1 and 1 | 0 | articles | yes |
| `openarabicpe` | many | 0 | 10,710 | 7,538 | 0 | two Syrian journals and one Iraqi journal, as data | yes, all as `cc-by-sa` 4.0. Record and citation only: no text is quoted (section 3.6) |
| `wikisource` | html and wikitext | 960 (480 pages) | 106 (53) | 1,020 (510) | 370 (185) | pages of Wikisource, not scans | yes, all as `cc-by-sa` 4.0 |
| `id-wikisource` | `file` | 0 | 0 | 0 | 26 | founding texts | **no** for 24 lines: official text, held until the museum names its law, and the reader finds no word that it knows in the statement (section 3.9) |
| `sefaria` | version files | 14 (4 titles) | 202 (45) | 78 (39) | 0 | Jewish texts, in versions | in part: 12, 135 and 39 lines pass; 2, 67 and 39 are held, most of them because they name no version |
| `tbmm-acikerisim` | none given | 43 | 0 | 0 | 0 | minutes of the Ottoman parliament | the reader lets them pass ("public domain by age"). The importer still holds them: section 3.9 |
| `syriac-corpus` | `dataset-file` | 0 | 633 (632 texts) | 0 | 0 | Syriac authors, as TEI: works, section 3.8 | yes |
| `ebl` | `file` | 0 | 3 (23,289 fragments) | 0 | 0 | cuneiform fragments: works, section 3.8 | yes |
| `dharma`, folder `nusantara-philology` | `dataset-file` | 0 | 0 | 0 | 198 (102 editions, 95 plain texts, a README) | manuscripts of old texts: works, section 3.8 | yes |

`zenodo`, `figshare` and `ads` are mixed: they hold articles and data sets in one source. This importer reads only the records
that `ingest/library.json` names (section 8). The default is none.

### Sources with text that belong to another family, or to none

| `source` | Lines (Turkey / Iraq / Syria / Indonesia) | Belongs to |
|---|---|---|
| `govuk`, `tbmm`, `mevzuat`, `resmigazete`, `official-docs`, `constitutionnet`, `constituteproject`, `govinfo`, `un-treaties`, `un-digital-library`, `un`, `historyatstate`, `wipo-lex`, `wipolex`, `jdih-kemenkeu`, `uk-parliament`, `government.nl`, `world-bank`, `nara`, `ddi`, `eia`, `unstats`, `wikisource-ar` | fewer than 20 each | documents and laws of the modern country. The engine has a module for them (`lib/documents.ts`). They need a list written by a person (`schema/modern-documents.json`). Not here |
| `syriaca` | 9,340 / 735 / 679 / 0 | persons, places and works. Not a library: authority data |
| `edh`, `dharma` (folder `nusantara-epigraphy`), `oracc`, `calfa`, `iaph2007`, `oracc-ecut`, `cdli` | see `contracts/inscriptions.md` | inscriptions |
| `gertrude-bell` | 55 / 446 / 131 / 0 | photographs: media |
| `globalise` | 0 / 0 / 0 / 94 | tables about an archive, not its texts: none |
| `mendeley` | 1,554 / 3 / 4 / 4,126 | data sets: none |
| `beltim`, `rembang`, `edak` | 0/0/0/2, 0/0/0/1, 1/0/0/0 | single files that name no version or no page: none until a person lists them |

## 2. The shape of the files

Paths are inside `/Volumes/LaCie/<country>-museum-raw/`. Skip every file whose name begins with `._`.

### 2.1 Internet Archive: `books-public-domain/archive-org/<item>/`

Three kinds of file: `_meta.json` (`metadata`), `*.pdf` (`pdf`), `*_djvu.txt` (`ocr-text`). 100 Turkish and 20 Iraqi items have more than
one PDF; 2 and 1 have none. The manifest line has `label` and `lang`.

`_meta.json` has a block `metadata`. Every value is a string or a list of strings; a field that is not known is absent.

| Field | Example | Missing, list, other |
|---|---|---|
| `title` | "Samarra; aufnahmen und untersuchungen zur islamischen archaeologie" | list: take the first. Missing: the `label` of the line through `splitListLabel` |
| `creator` | "Herzfeld, Ernst, 1879-1948" | list: join with "; ". Missing: no author |
| `date` | "1907" | see section 3.2. `year` repeats it |
| `publisher` | "Berlin, Behrend & co." and "London Macmillan" | place and publisher stand in one string. Do not divide it |
| `language` | "ger", "eng" | three letters. `langCodes` turns it into "de", "en". Unknown code: no language |
| `contributor` | "Robarts - University of Toronto"; "unknown library" | the library whose copy was scanned |
| `call_number` | "AFK-9527" | mostly absent |
| `imagecount` | "124" | number of leaves |
| `identifier-ark`, `oclc-id`, `lccn` | "ark:/13960/t6ww7m449", "5464650", "08027174" | mostly absent |
| `possible-copyright-status` | "NOT_IN_COPYRIGHT" | not used: the licence is the manifest's |

**The page data** come as files of the kind `page-data` (`manifests/harvest_manifest-ia-page-data.jsonl`), beside the PDF: `<name>_scandata.xml` (or `scandata.zip`) and `<name>_page_numbers.json`. The harvest of them runs: on 26 December 2026, 36 files of 19 Turkish items were there. Some items will have none.

- `_scandata.xml`: one `page` for each picture, with `leafNum`, `pageType` ("Title", "Cover", "Normal", "Delete", "Color Card" …), `addToAccessFormats` and sometimes `pageNumber`. **A page with `addToAccessFormats` "false" is hidden**: `_page_numbers.json` leaves it out. 12 of the 13 files that were read mark one title page.
- `_page_numbers.json`: `confidence` for the whole file (0 to 100) and `pages[]` with `leafNum`, `pageNumber`, `confidence`. A machine read these numbers. In books with Arabic figures they are mostly wrong or empty: of 18 files one has the confidence 100, and the others 24 or less. A `pageNumber` whose own `confidence` is `null` was filled in by the machine and was not read.
- **`leafNum` is not our leaf.** It counts from 0 and counts the hidden pictures too. Our leaf is the place, from 1, among the pictures that are not hidden. E-10 checks this on one item: the PDF must have as many pages as there are pictures that are not hidden.

`*_djvu.txt` is OCR without a mark for a page. OCR of Arabic letters in these files is noise.

### 2.2 The page index: `index/books.sqlite`

Its manifest line (`manifests/harvest_manifest-index.jsonl`, kind `index`) is `read-only`: "a search index of the texts of read books; never republish". So the tools take numbers from it, and no text. Only Turkey has it: 255 volumes, 128,211 pages, 236 volumes `pd` and 19 `read-only`. Open it with `?mode=ro`.
`volumes(vol_id, book_id, folder, source_pdf, pages, stamp)`; `pages(vol_id, page, printed_page, text)`. `page` is the leaf, from 1.
`printed_page` is the printed number, or empty. Of the first 12 volumes, 6 have no printed page at all; the others have it on 46 of 434
leaves, 71 of 410, 250 of 254, 7 of 264, 23 of 686 and 51 of 910. `author` and `year` were empty in the rows that were read: do not use them.

### 2.3 ACO: `books-public-domain/aco/<volume>/`

`_record.json`, `<volume>_hi.pdf`, `<volume>_marcxml.xml` (missing for 1 Turkish and 11 Syrian volumes).

| Field of `_record.json` | Example | Missing, list, other |
|---|---|---|
| `bsn` | "b12790175" | the number of the book in its library. The volumes of one book share it |
| `volumes` | ["aub_aco001788", "aub_aco001789"] | always a list |
| `title` | "Rayy Sāmarrāʼ fī ʻahd al-Khilāfah al-ʻAbbāsīyah : yabḥathu … /" | romanised Arabic; ends with " /" |
| `authors` | ["Sousa, Ahmed,", "Jafet Memorial Library."] | the **last** entry is often the library that gave the copy, not an author |
| `place`, `publisher` | "Baghdād :", "Matbaʻat al-maʻārif," | signs at the end |
| `date` | "1948" | also "18uu", "195u", "1309 [1891]", "1299" |
| `date_statement` | "1948-1949." | also "1882 [1883]", "1360-1362 H. = 1941-1943 M.", "1321 H., [1903? M.]", "[1903?]", "1905 A.H." |
| `arabic` | a list: author, title, imprint, extent, subject | **no key says which is which**. Do not use it; use MARC |
| `volume` | "v.1", "v.1-2", "pt.3", "" | set in 131, 109 and 109 records |
| `handle`, `aco_url` | "http://hdl.handle.net/2333.1/v6wwq5sr", "https://aco.dlib.nyu.edu/book/aub_aco001788/1" | always there in the records that were read |
| `contributed` | "… contributed by American University of Beirut's Jafet Memorial Library." | the holder |
| `ocr` | "none published by ACO (its search covers metadata only)" | there is no OCR and no page map |

In MARC, field 245 is the title, 100 the author, 264 the imprint, 300 the extent ("online resource (90 pages)"). Field 880 repeats a field in
Arabic script; its `$6` begins with the number of the field that it repeats: "245-02" is the title, "100-01" the author.

### 2.4 FRUS: `modern/frus/volumes/<id>.xml`

`titleStmt/title[@type="complete"]`, `editor`, `publisher`, `pubPlace`, `date[@type="publication-date"]`, `idno[@type="frus"]`. Pages are marked
`<pb facs="0063" n="LX" xml:id="pg_LX"/>`: `n` is the **printed page**. A number in square brackets ("[II]") is not printed on the paper.
`modern/frus/toc/` and `_selection.json` are not read.

### 2.5 The Sbath catalogue: `books-public-domain/bonn-ulb/sbath-bibliotheque-de-manuscrits/`

`manifest.json` (IIIF) and `0001.jpg` onward. `metadata` is a list of `{ "label": "Titel" | "Verfasser" | "Erschienen", "value" }`. The label of a canvas is
"[1]": a leaf, not a printed page. The manifest states no licence; the manifest line does. Number: urn:nbn:de:hbz:5:1-149523.

### 2.6 Articles

- `articles/pmc/<PMCID>/<PMCID>.<n>.json`: `pmcid`, `doi`, `title`, `citation` ("PLoS One. 2018 Aug 22;13(8):e0201749. doi: …"), `license_code` "CC BY",
  `is_retracted`. The `.xml` beside it has the authors (`surname`, `given-names`).
- All others are one PDF with **no title in the manifest line**: `title` and `label` are absent in every line of `plos`, `mdpi`, `brin`, `anu`,
  `article`, `iraqi-journals`, `dergipark`. The file name is no title ("aceh-pocut-manuscript.pdf").

### 2.7 OpenArabicPE

`texts/openarabicpe/lughat-al-arab/` (Iraq), `al-muqtabas/` and `al-haqaiq/` (Syria): for each article a `.MODS.xml` and a `.bib`, for each issue a
`.TEIP5.xml`. The TEI has `<pb ed="print" n="1">`: the printed page. MODS has title, journal, volume, issue, pages and the place
with a GeoNames number. MODS and `.bib` can differ on the day (1911-07-01 and 28 June 1911 for one article).

### 2.8 Sefaria, Gutenberg, Wikisource

- Sefaria: `texts/sefaria/<Title>/<Hebrew|English>/<version>.json`: `title`, `heTitle`, `versionTitle`, `versionSource`, `license`, `text` (lists in lists, with empty strings).
- Gutenberg: `texts/gutenberg/<n>/<n>-0.txt`: a head with "Title:", "Author:", "Language:", then the text. It has no pages.
- Wikisource: `texts/wikisource/<language>/<Page>/<Page>.wiki`; the head of the text has the author in a template (`مؤلف=المتنبي`).

## 3. From a field to a record

### 3.1 The record

| Key | From | When it is missing |
|---|---|---|
| `id` | `source/<slug>`, section 4 | – |
| `kind` | section 4 | – |
| `label` | `mainTitle(cleanTitle(title))`, as the title page's language gives it. Never translated | no title: no record; listed |
| `names[]` | ACO: MARC 880 of field 245, `{ "t", "lang": "ar", "s": 0 }`. Internet Archive: the Arabic half that `splitScripts` finds | none |
| `desc` | nothing | counted, for a writer |
| `start`, `end` | the year or the years of printing, section 3.2 | no date; counted |
| `facts` | `author`, `full title` (when `label` is shorter), `publisher`, `place of printing`, `language`, `held by`, `shelf mark`, `volumes`, `series`. Only what the file says | the fact is absent; counted for author, publisher, language |
| `ext` | section 5 | – |
| `page` | the public address of the item | no `http` address and no holder with a shelf mark: no record; listed |
| `lic` | the class that the engine reads in the line | – |
| `src` | one row: `{ "id": <the record itself>, "url": <page>, "at": gate.dayOf(path) }`; `lines` of that row: the metadata line and the lines of the scans | – |
| `x.vols` | one row a volume: `{ "v": "1", "ia": "<item>", "file": "<name>.pdf" }`; `file` only when the item has several PDFs. ACO: `{ "v", "aco": "<volume>" }` | – |
| `x.indexed`, `x.vols[].n`, `x.vols[].printed` | from the page index: the leaves with text, and the leaves with a printed number | `indexed: false` |
| `x.title_page` | section 3.3 | counted and listed |
| `x.locator` | the sentence of section 3.4 | – |
| `x.basis` | the licence statement of the line, word for word | – |
| `x.title_from` | articles: "metadata" or "first page", section 3.10 | a title from a catalogue or a TEI head needs none |
| `x.limits` | ACO from 1931 on, section 3.6 | absent: no special limit |
| `rel` | `["edition_of", "work/…", { "s": 0 }]`, section 3.5 | no edge |
| `imp` | 3 | – |

`cleanCreator` cleans the author. It keeps the years of the life ("Herzfeld, Ernst, 1879-1948"). For ACO, take MARC 100, then 700. Without MARC, take
`authors` and drop an entry that names a library (`/\b(?:library|libraries|university)\b/i`).

**An author is a fact, not an edge.** A line of the museum's own file `schema/book-authors.json` can add `author_of` later. A name and two years do not
join a person.

### 3.2 Dates

Take the first rule that fits. `parseDateText` of `lib/object-date.ts` must **not** be used for these: it reads "1353-1379 H. [1935-1959]" as the years 1353 to 1379.

| The text | The date |
|---|---|
| "1907", "1939.", "c1914" | `parseYear`: `{ "y": 1907, "p": "year" }` |
| "1948-1949." (two years, both 1450 or later, no "H.") | `start` 1948, `end` 1949 |
| a year or a span in square brackets, or after "=", with "M." or without a letter, 1450 or later: "1309 [1891]", "1360-1362 H. = 1941-1943 M." | the bracket's years; the whole text goes into `note` |
| "[1903?]", "ca. 1903" | `{ "y": 1903, "p": "circa" }` |
| "18uu", "195u", "19uu" | no date. A fact `date in the catalogue` with the text |
| one year below 1450 with "H." or "A.H.", nothing else: "1299 H." | `dateFromHijriYear(1299)`; its note gives both years |
| one year below 1450 with no letter and no bracket: "1299" | no date; the fact; listed |
| "1905 A.H." | a contradiction (1905 is no Hijri year of printing). No date; the fact; listed |

ACO: read `date_statement` first, `date` only when the statement gives nothing.
A date after the year of the import is refused. A manuscript or an inscription has no date from here.

### 3.3 The title page

The law of the museums: a source record has the picture or the text of its title page. Only the page data of the Internet Archive mark one, and only for a part of the items. The
importer does not guess a leaf.

0. When `_scandata.xml` marks a page as "Title", its leaf (counted as in section 2.1) is the proposal that a person looks at first. An item without page data, or without that mark, gets no proposal: the person looks at the first leaves of the scan. The record is written in both cases.
1. `ingest/title-pages.jsonl` of the museum has one line for each volume that somebody looked at:
   `{ "scan": "ia:samarraaufnahme00herzgoog", "file": "….pdf", "leaf": 7, "text": "…", "by": "…", "on": "2026-12-27" }`. `leaf` is the leaf; `text` is what stands on it, in its own script.
2. A record whose volume has such a line gets `x.title_page: { "v", "leaf", "text", "by" }`. The importer compares the title in `text` with `label` (`titleKey`: one holds the other, or half of the words are the same). When they differ it leaves the line out and lists it.
3. A record without it is still made. It is counted as "without a title page" and listed. Its `label` rests on the catalogue, and `x.basis_title` says "catalogue".
4. FRUS: the title is in the TEI head. `x.title_page.text` is `title[@type="complete"]`. Articles of PubMed Central: the title in the JSON.

**A citation of a scan whose title-page leaf is not confirmed waits.** A writer may use it. `museum check` stays green and counts it as "waits for a title page";
`museum check:launch` fails while one is left, and names the source and the pages. "Confirmed" means `x.title_page.leaf` is set. A leaf that `_scandata.xml` marks
as the title page is a proposal: somebody looks at it and writes the line. The same holds for a citation of a scan without a page index: no tool can compare its words, so it waits.
FRUS and articles need no leaf: their title is in the file.

### 3.4 A printed page and a leaf

**The marker keeps the leaf, because the leaf opens the scan.** `{cite:slug v.1 p.121}` is leaf 121, for the writer, the tools and the address. **The reader sees the printed page** where
the page data gives it, and otherwise the words "leaf n of the scan". A printed page is never guessed.

| The page data say | The note on the page |
|---|---|
| leaf 121 has the printed number 97 | "volume 1, page 97" (the link opens leaf 121) |
| nothing for leaf 121 | "volume 1, leaf 121 of the scan" |

A number counts as given by the page data in this order: 1. `printed_page` of the page index; 2. `pageNumber` of `_scandata.xml` on that very leaf; 3. `pageNumber` of `_page_numbers.json`, only when the file **and** the leaf have a `confidence` of 90 or more. In every other case, and for an item without page data, the reader sees "leaf n of the scan".
 `tools/cite/leaves.ts` reads them for the leaves that the museum's texts cite, and only for those, and writes
`derived/leaves.json`: `{ "source/<slug>": { "1": { "121": "97" } } }`. The build reads this file and never the harvest. What each source can give:

| Source | What it can give | `x.locator` |
|---|---|---|
| FRUS | the printed page, from `<pb n>` | "the printed page of the volume" |
| OpenArabicPE | the printed page, from `<pb ed="print">` | "the printed page of the journal" |
| Internet Archive with a page index | the printed page where `printed_page` is set; else the leaf | "the leaf of the scan, counted from 1; the printed page where the page data have it" |
| Internet Archive without an index (all of Iraq, and every Turkish item that is not among the 255 volumes) | the leaf | "the leaf of the scan, counted from 1" |
| ACO, Sbath | the leaf | the same |
| Gutenberg, Sefaria, Wikisource | no page: a chapter, or a chapter and verse | "the chapter" |
| articles | the page of the PDF, counted from 1 | `LOCATOR.pdf` |

The importer never computes a printed page from a leaf (for example "leaf minus 12"): unnumbered plates break it. `x.vols[].printed` says how many leaves have a printed number.
A table of contents gives printed pages. It is not used to compute leaves.

### 3.5 A work and a source

A `source` is a printed edition or one scan of it. A `work` is what the author wrote. Ibn Bibi's chronicle is a work; Houtsma's volume of 1902 is a source.
The importer makes no `work` out of a book. Works come from `contracts/wikidata.md`, from a person's list, or from section 3.8. `ingest/library.json` can name pairs (`"works": { "source/…": "work/…" }`); the
importer writes the edge `edition_of` from the source to the work when both records exist, and lists the pair when one does not. **`edition_of` is a new predicate** of the engine (E-10):
`{ "out": "Edition of", "in": "Editions" }`. A tool never proposes a pair by title alone.

### 3.6 What may be made from the text of a book

| Class of the line | A record of the source | An index for search and for checking a citation | Text on a page |
|---|---|---|---|
| `pd`, `cc0`, `us-gov` | yes | yes | a quotation that a writer chose, with its page. Never whole chapters |
| `cc-by` | yes | yes | the same, with the credit |
| `cc-by-sa` (Wikisource; OpenArabicPE with the limit below) | yes | yes | the same, with the credit and the licence beside it. A longer text stands only in a file of its own under CC BY-SA, never in the pack under the museum's licence. The rule is built in E-11, step 1 |
| `official` | yes, when the museum names the law | the same | the same |
| `odbl`, `copernicus` | does not occur here | – | – |
| `read-only`, `unknown` | **no record by this importer** (the gate refuses it) | the ground work's index may hold it to check a fact | only a fact in the museum's own words, with the page |

The importer itself makes nothing from OCR text: no fact, no name, no date, no summary. OCR is wrong too often.

**ACO books printed in 1931 or later** (161 volumes in Turkey, 308 in Iraq, 180 in Syria). *Decided by the founder on 26 December 2026.* Their only reason for the public domain is ACO's own statement. So: the source record and citations by page, **yes**
(by the leaf of the scan where the printed page is not known, section 3.4); a page index, text in the search, a quotation of more than 40 words, and a picture of a page, **no**. The record carries `x.limits`: `{ "index": false, "search": false, "quote_words": 40, "page_pictures": false }`. The tools that make the index and the search
leave such a source out, and `museum check` fails on a longer quotation from it and on a `media` record that shows one of its pages. The year is the last year of section 3.2. A volume whose year is not known has the same limits and is listed.
The report counts these volumes. Nobody has to decide on them again.

**OpenArabicPE.** The TEI names المكتبة الشاملة (al-Maktaba al-Shamela) as the maker of the transcription. *Decided by the founder on 26 December 2026:* each journal and each article has its record and is cited by the printed page; no text of the transcription is quoted. Only a clear statement of rights for the transcription itself, from who made it, would change this.

### 3.7 Scripture

Text of the Qur'an comes only from the engine's frozen source (`source/quran`, `{cite:quran 2:255}`). When a line's title is that of a Qur'an or of a translation of it, the
importer makes the record of the book, sets `x.scripture: true`, and lists it: no quotation may be taken from it. Hebrew and Christian scripture in Sefaria is a normal
source with its version named; it is cited by chapter and verse.

### 3.8 Works with a text

Three open collections hold texts, not books. Each text becomes one `work` record, and the text itself stands in a file of its own under its own licence.

| | Syriac corpus | eBL fragments | DHARMA philology |
|---|---|---|---|
| Country | Iraq | Iraq | Indonesia |
| Files | `texts/syriac-corpus/data/tei/<n>.xml`, 632 | `texts/ebl/fragments.json`, one list of 23,289 entries (73.9 MB) | `texts/dharma/nusantara-philology/editions/*.xml`, 102; `plain/<name>.xml.txt`, 95 |
| Licence, as each file states it | CC BY 4.0 (all 140 files that were read) | CC BY 4.0 (the Zenodo record) | CC BY 4.0 (all 102) |
| Which entries become works | all | those with a genre that begins "CANONICAL", not marked `uncertain`, from a site in Iraq: **7,262** | all |
| `label` | `titleStmt/title[@level="a"]`, without its `foreign` part: "Demonstration 1: On Faith". Without that level: the first title that is not "Digital Syriac Corpus" | `Fragment <_id>: <last genre word>`: "Fragment K.12939: Therapeutic". A genre of one word only: "Fragment <_id>" | `titleStmt/title[@type="editorial"]`, up to its first ":" |
| `names` | the `foreign` part, `lang` "syr" | – | – |
| Author | `titleStmt/author`; its `ref` is an address of syriaca.org | none | none in the head: `respStmt` names the editors |
| Date | the `date` in `publicationStmt` whose text ends with "CE" ("337 CE"): circa. Else none. 3 of 140 files have one of this form | none; fact `period` from `script.period`; "None" gives no fact | none |
| Edition | `sourceDesc//monogr`: editor, title, year, as the fact `edition` | `publication`, as the fact `edition` | the editors of `respStmt`, as the fact `edition` |
| `ext` | `syriac-corpus` "1"; `syriaca-work` "8503" from the title's `ref` | `ebl` "K.12939"; `cdli` "P400146" | `dharma` "CritEdAstadasaVyavahara" |
| Slug | `slugify(label)`; with "-<n>" when it is taken | `ebl-k-12939` | `dharma-` and `slugify` of the file name without "DHARMA_" and ".xml" |
| Text | `text/body`, by the text rules of `contracts/inscriptions.md`, section 3.5; one part for each `div` with its `n` | `atf`, unchanged | the plain file; without one, the `text` of the XML by the same rules |
| Language | `text/@xml:lang` or that of the first `div`; none: "syr" | "akk"; "sux" when a line begins "%sux"; the text is a transliteration | `text/@xml:lang`; none: no language, listed |

- Class `work`, kind `text`, `imp` 3. `src[0]` is the data set: `source/syriac-corpus`, `source/ebl-fragments`, `source/dharma-nusantara-philology`, from the museum's `schema/sources.json`. `loc` is the number.
- **The author is joined by an identifier only**: `written_by` when the museum has a person with `ext.syriaca` equal to the number in `ref`. In every other case the name is a fact. In the first 140 files 43 have such a number, for 7 persons; 97 have only a name.
- **One file, one work.** Two files with the same `ext.syriaca-work` are listed as "perhaps the same work" and stay two (in the 140 files one number stands twice). So are DHARMA files whose names begin alike ("DiplEdCand…", five files).
- **eBL.** 7,521 entries have a certain genre that begins "CANONICAL". Of these, 7,262 come from Kuyunjik, Babylon, Nippur, Sippar, Uruk, Kalhu, Assur, Lagaš or Sippar-Amnanum. Left out and counted: 224 without a collection, 32 from Huzirina (in Turkey), 2 with "?" and 1 "uncertain". The words "Letter", "Administrative" and the like are documents, not works: they are counted. `K.5808` stands twice: take the first and list it. A fragment that Oracc also has carries the same `cdli` number: the two are linked by `related_to`, and are never one record, because one is a text and the other a tablet.
- **The text file:** `texts/work/<slug>.<lang>.json`, published at the same address. `{ "v": 1, "work", "lang", "form": "text" | "transliteration", "licence", "credit", "url", "parts": [{ "n", "t" }] }`. A file without `licence` or `credit` stops the step. A file never holds texts of two licences. The record has `x.texts`: `[{ "file", "lang", "form", "licence", "s": 0 }]`, and the page of the work shows the link, the credit and the licence.
- Nothing is translated, corrected, joined or completed. An empty text gives a record without a file; it is counted.
- Scripture (a Syriac psalter, a gospel) is marked `x.scripture: true` and listed for a person, as in section 3.7.

### 3.9 Official texts

A text of the state is free only by an article of that state's own law. **Each museum's first work order names it** in `schema/official-law.json`, from the law's own published text:

```json
{ "v": 1, "law": "<name and number of the law>", "article": "<number>", "says": "<the sentence, in its own language>", "source": "source/<slug>", "page": "<one cited page>", "url": "https://…" }
```

The licence reader takes the law from this file. Until the file is there and complete, every line of the class `official` is **held**: 24 lines of `id-wikisource`, and the texts of the family of documents. `tbmm-acikerisim` (43 lines) is the same case: its lines have the class `pd` and pass the reader, but "by age" is no article of a law, so the importer holds them until the file names the law.
**The text of a law itself** has a class of its own, `law-text`. A statement that says "Official text of a law" (a law, a decree, a constitution, a treaty) gives it, in a line of the class `official`; the same file of the museum names the law that leaves it free. It holds only for the text as a state published it, so the statement must be that phrase and nothing else, with the number, the state and the day of the law or its gazette: a version, a rendering, an edition, a denial or the name of a person beside it reads as `unknown`, and is not copied. A translation has it when the state made the translation; the translation of a private person has a licence of its own and is not copied.
The 24 lines of Indonesia need one thing more. Their statement ("Official text: no copyright under Law No. 28 of 2014 …") has no word that the reader knows for official works, so it reads "unknown". It knows "official document" and "excluded by law" (section 11).
Nobody writes an article from memory.

### 3.10 Articles without a title

104 files have no title in the manifest: `iraqi-journals` 15, `plos` 14 and 4, `mdpi` 2 and 5, `dergipark` 6, `brin` 15, `anu` 24, `article` 17, two others 1 each. Their titles come from `ingest/article-titles.jsonl` of the museum, one line for each file:

```json
{ "path": "articles/…/x.pdf", "title": "…", "authors": ["…"], "year": 2019, "journal": "…", "title_from": "first page", "first_page": "<the first 600 letters of that page>", "by": "…", "on": "2026-12-27" }
```

1. `tools/library/first-pages.py` reads the title, the author and the first page of each PDF and writes them as a proposal. It reads nothing else of the file.
2. `title_from` is "metadata" when the title in the file's own data also stands on its first page, letter for letter but for capitals and spaces. In every other case somebody reads the first page and copies the title from it: "first page".
3. The importer checks that the title stands in `first_page`. When it does not, the file gets no record and is listed. A file name is never a title.
4. Every such record has `x.title_from` and is listed. A second reader checks a sample of 30 against the PDFs.
5. A first page without letters (a picture) is listed; it waits for OCR.
6. `first_page` may be cut to the lines that hold the title and the authors, and it must be cut so when the hard block refuses the full text. This is the case of the three articles of `brin` whose journal has the letters of entry 33 as its code: the founder freed the code on that host only, in the address, the file name and the identifier (26 December 2026), and the code in capitals on a first page stays caught. Rule 3 holds for the cut text too.

## 4. Class, kind and slug

Class: `source`; for section 3.8 `work`. Kind of a source, first rule that fits:

| Rule | `kind` |
|---|---|
| `frus` | `book` |
| `pmc`, `pmc-oa`, `plos`, `mdpi`, `dergipark`, `iraqi-journals`, `acl-anthology`, `periodica-polytechnica` | `article` |
| `openarabicpe`: one record for a journal, not for an article | `journal` |
| `isPeriodical(title)` | `journal` |
| `splitListLabel` says it is a map | `map` |
| `sefaria` | `scripture` when its category is "Tanakh"; else `book` |
| everything else | `book` |

Several volumes are one record: ACO by the library and `bsn` (`aub:b12790175`; without a `bsn`, the volume's own number); Internet Archive by equal `titleKey` and
`creatorKey` **and** different volume numbers (`parseVolume`, `volumeInTitle`). Two scans of the same volume stay in one record as two rows of `x.vols` with the same `v`.
When the volume numbers are the same or missing and the years differ, they are two editions and two records.

Slug: `gate.registry.mint("source", candidates, keys)`. Candidates in this order: `slugify(label, 80)`; the same with the year; the same with the first item's name. `keys` are the
identifiers of section 5. An id that exists keeps its slug when the title changes.

## 5. Identifiers and joins

| Source | `ext` key | Example |
|---|---|---|
| Internet Archive | `ia` (the first volume's item) | "samarraaufnahme00herzgoog" |
| ACO | `aco` (library and `bsn`) | "aub:b12790175" |
| FRUS | `frus` | the `idno` |
| articles | `doi`; without one `pmcid` | "10.1371/journal.pone.0201749" |
| Sbath | `urn` | "urn:nbn:de:hbz:5:1-149523" |
| Gutenberg | `gutenberg` | "11000" |
| Sefaria | `sefaria` (title, language, version) | "Amos/Hebrew/Miqra according to the Masorah" |

Two harvests are one source when they share one of these. The same DOI in `pmc` and `plos` is one article (PMC6104971 and `journal.pone.0201749` in Iraq): the JSON of `pmc` gives the
title, `plos` the open file. The DOI of a PLOS file is "10.1371/" and the file name without ".pdf". No other DOI is computed.

A join is refused: the same title with two authors; the same title and author with two years; an ACO book and a scan of the Internet Archive (they are listed as "perhaps the same").

## 6. What is left out, and why

- Withdrawn lines, lines without a finished file, lines whose class the gate does not copy.
- A line that the **hard block** refuses. The block reads titles, authors, publishers and addresses, **at the door**. A test over all lines found one line of Turkey (`aco`, `book-pdf`) and three of Indonesia (`brin`, `file`). Both were false matches, and the founder freed them on 26 December 2026 (entries 72 and 33, each a narrow exception in `tools/safety/blocked.ts`). The reader after that finds no entry in any manifest of Turkey or of Indonesia (53 files of Turkey and 31 of Indonesia, read on that day). The importer also gives the gate the author, the publisher and the place from the *file* before it makes a record. A report says "an entry of the list" and its number, never the name.
- Scans and their pages: never copied. The record leads to the holder.
- Portraits and plates in the books. They belong to `media`, with a review.
- Tables of contents of FRUS, `_selection*.json`, `.bib` files, README files.
- The words "gift", "purchase" and "find" in a catalogue note about the copy.
- Articles whose title is not in `ingest/article-titles.jsonl` (section 3.10).
- Two Gutenberg books of Iraq (41213 and 45229), `read-only`.

## 7. Worked examples

### 7.1 Samarra (Iraq), a scan of the Internet Archive

Manifest, three lines of `manifests/harvest_manifest-books.jsonl` (one is shown whole):

```json
{"source":"archive-org","source_id":"samarraaufnahme00herzgoog","local_path":"books-public-domain/archive-org/samarraaufnahme00herzgoog/samarraaufnahme00herzgoog.pdf","source_url":"https://archive.org/download/samarraaufnahme00herzgoog/samarraaufnahme00herzgoog.pdf","license":"Public domain (published before 1931; US)","license_class":"pd","sha256":"c32df1981daedda0348dbe4368cbef2897dcf4e47717d5228d46bf3dc7a97b87","file_size_bytes":3362087,"timestamp_utc":"2026-12-26T16:56:27Z","kind":"pdf","label":"E. Herzfeld, Samarra: Aufnahmen und Untersuchungen (1907)","lang":"de","ia_sha1":"236faab26cb84da7951c0fef2dfbd744b63b7d2f","rights":null}
```

The other two are `_meta.json` (`metadata`) and `samarraaufnahme00herzgoog_djvu.txt` (`ocr-text`). From `_meta.json`:

```json
{"title":"Samarra; aufnahmen und untersuchungen zur islamischen archaeologie","creator":"Herzfeld, Ernst, 1879-1948","publisher":"Berlin, Behrend & co.","date":"1907","language":"ger","contributor":"unknown library","imagecount":"124","oclc-id":"5464650","identifier":"samarraaufnahme00herzgoog"}
```

The record. Nobody has looked at its title page, so it has no `x.title_page` and is listed. "unknown library" is no holder and gives no fact.

```json
{"id":"source/samarra-aufnahmen-und-untersuchungen-zur-islamischen-archaeologie","kind":"book",
 "label":"Samarra; aufnahmen und untersuchungen zur islamischen archaeologie",
 "start":{"y":1907,"p":"year","s":0},
 "facts":[{"k":"author","v":"Herzfeld, Ernst, 1879-1948","s":0},{"k":"publisher","v":"Berlin, Behrend & co.","s":0},{"k":"language","v":"de","s":0}],
 "ext":{"ia":"samarraaufnahme00herzgoog"},
 "lic":"pd","page":"https://archive.org/details/samarraaufnahme00herzgoog",
 "src":[{"id":"source/samarra-aufnahmen-und-untersuchungen-zur-islamischen-archaeologie","url":"https://archive.org/details/samarraaufnahme00herzgoog","at":"2026-12-26"}],
 "prov":{"by":"ingest/library","v":1},"imp":3,
 "x":{"vols":[{"v":"1","ia":"samarraaufnahme00herzgoog","leaves":124}],"indexed":false,
      "locator":"the leaf of the scan, counted from 1","basis":"Public domain (published before 1931; US)","basis_title":"catalogue"}}
```

### 7.2 Samarra again: an ACO book in two volumes

Lines `books-public-domain/aco/aub_aco001788/_record.json`, `…_hi.pdf`, `…_marcxml.xml`, and the same three for `aub_aco001789`. The fields stand in section 2.3.

```json
{"id":"source/rayy-samarra-fi-ahd-al-khilafah-al-abbasiyah","kind":"book",
 "label":"Rayy Sāmarrāʼ fī ʻahd al-Khilāfah al-ʻAbbāsīyah",
 "names":[{"t":"ري سامراء في عهد الخلافة العباسية","lang":"ar","s":0}],
 "start":{"y":1948,"p":"year","s":0},"end":{"y":1949,"p":"year","s":0},
 "facts":[{"k":"author","v":"Sousa, Ahmed","s":0},
          {"k":"full title","v":"Rayy Sāmarrāʼ fī ʻahd al-Khilāfah al-ʻAbbāsīyah : yabḥathu hādhā al-kitāb fī tārīkh Sāmarrāʼ wa-fī anhur al-Nahrawān wa-al-Jaʻfarī wa-fī Qanāt Sāmarrāʼ wa-ṣayd al-Mutawakkil lil-wuḥūsh wa-Birkat al-Buḥturī wa-fī kull mā yataʻallaqu bi-mashārīʻ al-rayy al-qadīmah fī minṭaqat Sāmarrāʼ fī ʻahd al-Khilāfah al-ʻAbbāsīyah","s":0},
          {"k":"place of printing","v":"Baghdād","s":0},{"k":"publisher","v":"Matbaʻat al-maʻārif","s":0},{"k":"language","v":"ar","s":0},
          {"k":"held by","v":"American University of Beirut, Jafet Memorial Library","s":0},{"k":"volumes","v":2,"s":0}],
 "ext":{"aco":"aub:b12790175"},"lic":"pd","page":"https://aco.dlib.nyu.edu/book/aub_aco001788/1",
 "src":[{"id":"source/rayy-samarra-fi-ahd-al-khilafah-al-abbasiyah","url":"https://aco.dlib.nyu.edu/book/aub_aco001788/1","at":"2026-12-26"}],
 "prov":{"by":"ingest/library","v":1},"imp":3,
 "x":{"vols":[{"v":"1","aco":"aub_aco001788"},{"v":"2","aco":"aub_aco001789"}],"indexed":false,"limits":{"index":false,"search":false,"quote_words":40,"page_pictures":false},
      "locator":"the leaf of the scan, counted from 1","basis":"Public domain (Arabic Collections Online statement, https://aco.dlib.nyu.edu/about: 'NYU has researched copyright requirements and restrictions for each of the countries of publication and believes the materials displayed on this site are all in the public domain'; all out-of-copyright books selected)","basis_title":"catalogue"}}
```

The Arabic title is field 880 of the MARC file with `$6` "245-02", subfield `a`, without its last " :". This book is from 1948, so it has `x.limits` (section 3.6).

### 7.3 Aphrahat's first Demonstration (Iraq): a work with a text

File `texts/syriac-corpus/data/tei/1.xml`, class `cc-by`, licence in the file CC BY 4.0. `titleStmt` has the title with `ref` `http://syriaca.org/work/8503`, the author Aphrahat with `ref` `http://syriaca.org/person/10`, and `date when="0337"` "337 CE". `sourceDesc` names Parisot's edition, Paris 1894.

```json
{"id":"work/demonstration-1-on-faith","kind":"text","label":"Demonstration 1: On Faith",
 "names":[{"t":"ܬܚܘܝܬܐ ܕܗܝܡܢܘܬܐ","lang":"syr","s":0}],
 "start":{"y":337,"p":"circa","s":0},
 "facts":[{"k":"author","v":"Aphrahat","s":0},{"k":"language","v":"syr","s":0},{"k":"edition","v":"Jean Parisot, Aphraatis Sapientis Persae Demonstrationes, Paris, Firmin-Didot, 1894","s":0}],
 "ext":{"syriac-corpus":"1","syriaca-work":"8503"},
 "src":[{"id":"source/syriac-corpus","loc":"1","url":"https://syriaccorpus.org/1","at":"2026-12-26"}],
 "prov":{"by":"ingest/library","v":1},"imp":3,
 "x":{"texts":[{"file":"texts/work/demonstration-1-on-faith.syr.json","lang":"syr","form":"text","licence":"CC BY 4.0","s":0}]}}
```

When the museum has a person with `ext.syriaca` "10", the record also has `["written_by","person/…",{"s":0}]`, and the fact `author` stays.

## 8. Settings: `ingest/library.json`

```json
{ "v": 1, "off": [], "datasets": [], "works": {} }
```

| Key | Default | Meaning |
|---|---|---|
| `off` | `[]` | sources that are not read |
| `datasets` | `[]` | `source_id` prefixes of `zenodo`, `figshare`, `ads` that are articles |
| `works` | `{}` | pairs of a source and its work |

Without the file the defaults hold. An unknown key stops the step.

## 9. Its report

Counted for each `source`: lines read; records made; volumes; without an author, a year, a publisher, a language, a title page, a page index, a printed page; dates by rule of section 3.2; ACO volumes from 1931 or later; works, texts and authors joined, by collection.
Listed for a person: no title; a date that contradicts itself; perhaps the same book; a title page that does not fit; scripture; every record with `x.title_from`; perhaps the same work; every line that the licence reader holds, **grouped by its sentence** (9,598 rows of one sentence are one row with a count and one example).

## 10. What differs

| | Internet Archive | ACO | FRUS | Articles | Sbath |
|---|---|---|---|---|---|
| Countries | Turkey, Iraq | Turkey, Iraq, Syria | all four | all four | Syria |
| Title from | `_meta.json`, then `label` | MARC, then `_record.json` | TEI head | JSON of `pmc`, else the settings | IIIF `Titel` |
| One record is | a book with its volumes | a `bsn` with its volumes | a volume | an article | the book |
| Holder | `contributor` | `contributed` | the Office of the Historian | the journal | University Library Bonn |
| Address | `archive.org/details/<item>` | `aco_url` | `history.state.gov/historicaldocuments/<id>` | `https://doi.org/<doi>` | the manifest line |
| Cited by | leaf | leaf | printed page | page of the PDF | leaf |
| OCR | English and other Latin letters: fair. Arabic letters: noise | none | clean text | clean text | none |

Indonesia has no scans of books yet: its library is FRUS, articles, Wikisource and the 102 editions of section 3.8.

## 11. Open points

Only what waits for somebody else. Everything else is decided above.

1. **Waits for the ground work: the page data of the Internet Archive.** The harvest runs (section 2.1): 19 of 665 items on 26 December 2026. An item without them stays as section 3.3 and 3.4 say.
2. **Waits for the ground work: the statement of `id-wikisource`** (24 lines): the words "official document" in it, so that the reader knows the class (section 3.9).
3. **Waits for the ground work: a page index** for Iraq, Syria and Indonesia. Until then the citations there wait (section 3.3).
