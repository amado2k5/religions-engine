# The interface parts that all four museums use

What each part does, the data it needs, its states, how it behaves for keyboard and screen reader, and what a museum may change. The parts
are in `ui/`: small plain modules, 27,184 bytes in all (budget 35,000), without colour, typeface, layout or visible words of their own.

**Three rules for all of them**

1. The page is complete without scripts. A part only adds to it.
2. Every word that a visitor reads comes from the page, so each museum speaks in its own voice.
3. If sharing a part would make two museums look alike, only its behaviour is shared. The time pages and the drawings are not shared at all.

## 1. The text reader: `reader.js`

| | |
|---|---|
| Does | Go to a reference, light the same passage in every *aligned* version, copy a citation, link to a passage |
| Data | text: title, reference system. Version: language, script, direction, edition, editor or translator, licence, address, alignment (`ref` or `none`). Segment: reference, words. Page number apart from the reference |
| States | several versions; one version (says so); a version without this passage (says so); parallels (never lit together) |
| Keyboard, screen reader | Every reference is a link. The place reached is said once in a live region: "At Genesis 1:3". Each run of text carries its language |
| A museum may change | columns, facing pages, script first, or one under the other; the words; where the edition stands. Not: hiding the edition, the translator or the licence |

Used as: columns (Christianity), facing pages (Judaism), a script chooser over each verse (Hinduism), leaves side by side (Buddhism).

## 2. Parallel versions and choices: `choose.js`

| | |
|---|---|
| Does | Shows and hides versions, columns or kinds of sentence. At least `min` stay on. The choice is in the address |
| Data | group, value and label of each choice; which parts belong to it |
| States | all shown (also without scripts); some; the least allowed (the last box cannot be cleared, and a line says why) |
| Keyboard, screen reader | Real checkboxes in a fieldset with a legend; the number shown is announced |
| A museum may change | the look, the group, the least number |

## 3. Calendars: `calendars.js`

| | |
|---|---|
| Does | Writes one day in several named calendars |
| Data | the day, or the visitor's own day; the list of calendars |
| States | computed by the browser and unchecked (a line says so, always); not known to this browser; without scripts: the words of the page |
| Keyboard, screen reader | Plain text, no control |
| A museum may change | which calendars, their names, their order. Not: leaving out who computed the date |
| Not solved | feasts, readings, regional calendars. No tested table is there yet. Nothing here computes a feast |

## 4. Branches and lineage: `relations.js`

| | |
|---|---|
| Does | "Trace" lights what one node received from and passed to |
| Data | node: id, name, kind; relation: from, to, kind, basis (told or evidence), source |
| States | nothing traced; one traced; a node without a known origin (says "not known") |
| Keyboard, screen reader | A button that tells whether it is pressed; Escape clears; the relations stand as text beside the drawing |
| A museum may change | the whole drawing: a table, a list, a thread. Not: a trunk, a rank, a winner |

**No prototype page uses it yet, so it is not tested on a real page:** Christianity tells parting and union in a table, and Buddhism's thread is plain text.

## 5. The world map: `map.js`, with `prototype-kit/map.mjs`

| | |
|---|---|
| Does | Closer, further, move, whole map again; ties a place in the list to its mark; places of a time or group |
| Data | place: id, names with language and claim, point, precision, source, from and to, group |
| States | all; a time or group chosen, with the number of places said; a place without a point (stands in the list, and the page says why); without scripts: a still map with links, and the list |
| Keyboard, screen reader | `+`, `-`, `0`, arrows; every mark is a link with its name; the list holds the same places |
| A museum may change | projection, window, land, marks, labels. Not: borders of states, areas of a religion, arrows from one origin |

## 6. Kinds of sentence

No script: a pattern of HTML. Each block has a kind, an owner, words and a source.

| Kind | Christianity | Judaism | Hinduism | Buddhism |
|---|---|---|---|---|
| what a text or tradition tells | – | The text tells | Told | The tradition tells |
| what a community teaches | Teaching | Teaching | Held | Taught |
| what research finds | Finding | Finding | Found | Evidence |
| one side's view | View | One view | One view | One view |
| what a record or report states | Record | A record states | On record | Record |
| what a person who lived through it says | Witness | A witness tells | Witness | Witness |

The word is always written. The line or shape beside it differs in each museum; Buddhism has the word alone. Witnesses have a kind of their own: a person who was
harmed is never shown as one side of a dispute.

**A gap** has a pattern too: `ph(what, why)` prints a word of the museum ("Blank:", "To come:", "Not here yet:", "Missing:") and what is missing; `gapReasons()` collects the
reasons for the end of the page; `blank()` is an empty cell of a table. Colour never carries the difference.

## 7. Sound: `sound.js`

| | |
|---|---|
| Does | Ties the words to the time; a line of the words starts the sound there |
| Data | file, length, who sings or speaks, where, when, consent, licence, words with times, translation |
| States | ready, playing, away (says so, and the words stay), nobody listened to it yet (says so) |
| Keyboard, screen reader | The browser's own player; words with times are reachable with Tab, Enter or Space |
| A museum may change | the look, the words. Not: playing by itself, or sound without words |

## 8. Care notes: `care.js`

| | |
|---|---|
| Does | Stands before a picture or part; the picture is fetched only after the choice; the choice can be kept for the visit |
| Data | flag, one sentence that says what is behind it, the picture with its words |
| States | closed (default), open, kept open for this visit |
| Keyboard, screen reader | The browser's own `details`; the sentence says what will appear before it appears |
| A museum may change | the words and the look. Not: which flags close a picture |

## 9. Search: `search.js`

| | |
|---|---|
| Does | Finds names with and without accents, points or vowel signs, in several scripts and spellings |
| Data | address, title, kind, one line, all names |
| States | before a word; loading; one; many; nothing found (with near names); service away (the list of all names stays) |
| Keyboard, screen reader | A form that works without scripts; the number of results is announced |
| A museum may change | the words, the order of kinds, the look |
| Near names | When nothing is found: names that differ by two letters at most |

## 10. Light and dark: `theme.js`

As the device says, light, or dark; kept on the device. The page never flashes in the other theme.

## What is not shared, on purpose

- **Time.** A table of gatherings, a calendar, regional lists, leaves in order. One time component would give four museums one face.
- **Drawings:** the week of seven, the band at the threshold, the leaves and their cords.
- **The names of the moves:** "Set beside", "To its day", "Ways on", "Received from".
- **How a page that has little says so.** Each museum says it in its own words.

## The layout of a museum (R-09)

| File of the engine | What it does |
|---|---|
| `site/design/blocks.ts` | cuts a record into named parts, without a heading: the template puts them in its order |
| `site/design/layout.ts` | `museumOf(design)`: writes every page, the lists, the names from A to Z, the sounds library |
| `site/design/map.ts` | the map, drawn at the build, with names that do not cover each other |

A museum has `site/museum.ts`, `site/templates/{shell,record,lists,home}.ts` and `site/styles/layout.css`. A small script of its own stands in `site/ui/<name>.js`;
the page asks for it with `data-ui="<name>"`. A list without a record is not written, and its word leaves the header until it has one.
