# What the four designs ask of a framework

For `religions-ground-work`, whose framework study can use it, and for step 2. It says what the designs need, not how to build it. It is
written from the four prototypes of 26 December 2026. Nothing of step 2 has been begun.

## 1. Records

Every record, of any museum, needs these fields. A field in **bold** is one that a country museum did not need in this form.

| Field | Why |
|---|---|
| `id`, `slug`, `kind` | the address; kinds below |
| **`names[]`: text, language, script, role, source** | role: own name, name in English, historical name, name given by others, spelling for search. A record can have several own names. No name without a source. |
| `text blocks[]`: words, **kind**, **owner**, sources[] | kind: *teaching* or *tradition*, *finding*, *view*, *record*, *what a text tells*. Owner: the church, school, scholar or body that says it. A block without an owner cannot be drawn. |
| `sources[]`: title, author, place in the work, address, licence, opened on, **checked by** (which program or model, when, with what result) | shown under each block |
| **`gaps[]`: what is missing, why** | drawn as a placeholder; counted for the report |
| `dates[]`: value, precision, calendar as stated, **stated in**, disputed with whom | one record can have two dates that disagree |
| `points[]`: latitude, longitude, precision, **stated in**, name by whom | a place with several claims has several points or none |
| **`care[]`**: the nine flags, with a sentence for each | decides what is shown, what stands behind a choice, and what never appears in a preview |
| **`membership`**: undisputed or disputed, how they see themselves, who disagrees | decision 17 |
| `pictures[]`: file, size, words for those who cannot see it, holder, maker, licence, address, looked at by, care | never in git |
| `no person has checked this` | once at the foot of every page, not beside each source |

**Kinds of records.** Shared: community, text, person, place, object, festival or practice, shared subject, hard page. Each museum maps them to its own
addresses (`standsFor` in its `design.json`), so the kind is never read from the address.

## 2. Relations

| Relation | Asked by | Note |
|---|---|---|
| is about the same question as | Christianity, "Set beside" | needs a list of questions and one cell for each church: words, or the reason for its absence |
| same community, next question | Christianity, "Stay with" | order of questions is fixed for all churches |
| is read or kept on | Judaism, "To its day" | to a day of a calendar with its rule, and to the communities that keep it |
| another telling of | Hinduism | symmetrical; no telling is the parent |
| way on, by kind | Hinduism, "Ways on" | place, telling, tradition, season, person; at least three of two kinds, or the page is thin |
| stage of a circuit, with the tradition that defines it | Hinduism | an order that belongs to one source |
| received from, passed to | Buddhism | with **basis**: told by whom, or shown by which evidence |
| translation of; parallel of | Buddhism, all readers | two different relations; a parallel is never aligned line by line |
| tells the rest | all | to a sister museum or islam.museum, by address, no copy |

Every relation carries a source. A relation that a machine guessed is not shown.

## 3. Texts

- Editions with language, script, direction, editor, translator, licence of **each layer**, address and version.
- Segments with a reference in the text's own system (chapter and verse; hymn and stanza; discourse and segment; folio and line). A page number is its own field, and
  is never shown as a verse.
- Alignment is stated, never inferred. Three states: aligned, parallel, not compared.
- Several written forms of one text (Hebrew with and without points and accents; Sanskrit in several scripts). Which forms are made by a program must be said.
- **Divine name:** a mark on the word in the data, so that display, print, sound and search can each follow their rule. The letters are never changed in the data.
- Notes of an edition, kept with their edition.
- Large texts in pieces of about one screen, so that a page stays under 100 KB.

## 4. Pages

- Plain HTML from the server that is complete without scripts. The prototypes prove it for every page type.
- The page types of each `03-structure.md`. A page is made only above a stated threshold of material; below it, the record is a row in a list.
- A language attribute and direction on every run of text in another language.
- A fixed address for each choice (columns, versions, scripts, print), so that a teacher can hand it out.
- Links to sister museums only to pages that exist. A build must fail on a dead link inside, and list the doubtful ones outside.
- Link previews never carry a picture with `holy-figure`, `divine-name`, `relic`, `victims`, `human-remains` or `no_preview`.

## 5. Search

- By names in every script; without accents, points or vowel signs; in several spellings; with the matching name shown.
- Four visible states: results, one result, nothing found (with hints from near spellings), service away (the list by name still works).
- The prototypes search a small file on the visitor's own device: about 50 records each. For the full museums a server search is needed. The words of a query are not stored.
- An opponent's name for a community finds the community, and the page explains the word.

## 6. Map

- Land from Natural Earth, no request to a map server, no borders of states, no areas of a religion.
- A projection for each museum (Equal Earth, Miller, plate carrée, Natural Earth). One drawing for each museum is made when it is built.
- Below the map the same places as a list. Without scripts the list is the page.
- For step 2: a closer map for cities and pilgrim regions. Open question: which open data, under whose rules. OpenStreetMap servers are not used.

## 7. Calendars

- Tested tables or rules, with their source, for: the Hebrew calendar and the weekly readings (yearly and three-year); Easter in both reckonings and the feasts that depend on
  it; the Coptic, Ethiopian and Armenian years; the regional Indian calendars with both ways to begin a month; the Buddhist days of several lands.
- Until then: only what the browser computes, with a line that says so. **No date of a feast is computed by our own code today.**

## 8. Graph

The four need relations with sources far more than a picture of a graph. A page asks for: ways on from one record; the path of transmission through one record, in both
directions; every community on one question. Two or three steps are enough. If the graph is away, the page still stands: the relations of a record are written into its page.

## 9. The one Worker

- Serves four hosts from one code, each with its own look, words and addresses; nothing of one museum may leak into another (search, sitemap, not-found page, preview).
- Read-only for visitors. Nothing a visitor does calls an AI model.
- Fonts and scripts from the same host. Font files by script, cached long. The prototypes ask no other host for anything.
- States when a part is away: search, map file, pictures, sound. Each page says it in words.

## 10. Checks that a build must run

**Three come first (S24):** every sentence has a source that was opened; every quotation equals its edition letter by letter; a second model reads the page against its
sources. A page without a source from inside its community carries `noindex` (S25).

Then: the hard block on every file and message; held ids; dead links; every image with words, holder and licence; every text with an edition; every placeholder listed; no
picture with a care flag in a preview; contrast in both themes; bytes for scripts, styles, fonts and pages; words between neighbouring elements separated by a space.

## 11. Material that the designs wait for

In the order in which it would change the pages most:

1. Each community's own words about itself, with an open licence or as a short quotation from a public page.
2. The calendar tables of section 7.
3. Open translations beside originals: Chinese and Tibetan parallels of SN 56.11; Perpetua's diary; the Tevaram; a Jewish commentary.
4. Voices for the hard pages: testimony in public archives.
5. Documents behind the hard pages whose hosts refuse our client: another host may publish the same document openly, as with the judgment on Myanmar.
6. Sound whose makers clearly agreed to an open licence, with the names of those who recite.
7. Points for Jewish centres outside the window from Rome to Babylon, and for Hindu and Buddhist places in the diaspora.
