# The four designs compared, with each other and with the museums that exist

Measured on 26 December 2026 on the prototypes, on one Mac. Tools: `prototype-kit/check.mjs`, `try.mjs`, `weigh.mjs`, and a comparison of the values
in `site/design.json`.

## 1. What makes them four museums

| | Christianity | Judaism | Hinduism | Buddhism |
|---|---|---|---|---|
| Name | Side by Side | Judaism in Time | Crossings | Handed On |
| Idea | the churches set beside each other, each in its own words | a museum ordered by time | many centres, many ways on | from whom received, to whom passed |
| Page is | a table with a margin that directs | bands on a middle axis, the name on the axis too | a band of colour as a threshold, then a place to arrive at with ways on beside it | long leaves tied by two cords, parts in a rail at the left |
| First screen | four verses in columns | this week, with today | "Where do you begin?" | one discourse, handed on |
| Moves | Set beside, Stay with | To its day, Around the year, Ask | Ways on, Another telling, Walk the circuit | Received from, Passed to, In another language |
| A text | columns, up to 17 editions | facing pages, letters, vowels, accents | a script chooser over each verse | leaves side by side, none first |
| Time | councils in rows, churches in columns | the months, the week | the round of the year, region by region | days under their many names |
| Ground, light | pale blue | pale violet | pale green under a pink band | strong dyed yellow with pale leaves |
| Ground, dark | deep blue | aubergine | deep green under a dark pink band | dark olive |
| Link, light | rubric red | violet | magenta | dull ochre |
| Base size, leading | 17.5 px, 1.5 | 19.5 px, 1.7 | 18.5 px, 1.6 | 20.5 px, 1.6 |
| Corners of a control | 1 px | 10 px | 22 px | 5 px |
| Kind of sentence | a word in the margin beside a line | a word in a frame | a word under a bar | a word alone |
| Map | Equal Earth, land under a net of lines | Miller, an outline only | plate carrée, land as dots | Natural Earth, solid land |
| Titles | serif | serif, in the middle | heavy, no serif | no serif |
| Menu on a phone | a table of three by two | three words on each side of the axis | words that wrap in the band | "Parts" and "Look"; the list is at the foot |
| A gap | "Blank:" | "To come:" | "Not here yet:" | "Missing:" |
| The foot | three rows with a margin | lines in the middle | a band | the list of parts |
| Search says | Find | Search | Go there | Look |

**Where two of them come near each other.** Christianity's and Judaism's light grounds are the nearest pair (distance 8.1; below 4 the check fails). Both
have serif titles. The list of a museum's parts stands at the top in three of them. A few words of warning stand before a hard page in all four.

## 2. Against the museums that exist

Compared with ten design files of the registry: headers, page names, moves, faces, colours in both themes. **No fault.** The nearest colours are Christianity's light
ground and Turkey's (6.2). Two names were changed on the way: Judaism's "Year" became "Calendar", and Buddhism's "Lands"
became "Where it lives". The look at the live pages of islam.museum and egypt.islam.museum was made by a helper that had no part in the designs: see section 5.

## 3. Tests

| | Christianity | Judaism | Hinduism | Buddhism |
|---|---|---|---|---|
| Pages, with the not-found page | 26 | 28 | 30 | 30 |
| Records in the search | 56 | 57 | 44 | 52 |
| Marked placeholders | 236 | 158 | 110 | 107 |
| Dead links; requests to another host; script errors | 0; 0; 0 | 0; 0; 0 | 0; 0; 0 | 0; 0; 0 |
| Wider than the screen, at 8 sizes from 320×640 to 3840×2160 | 0 | 0 | 0 | 0 |
| axe-core, WCAG 2.2 A and AA and best practice, light and dark at 1280, light at 360 | 0 | 0 | 0 | 0 |
| Keyboard: focus not visible, in the first 45 stops of a page | 0 | 0 | 0 | 0 |
| Without scripts: text missing | 0 | 0 | 0 | 2 pages: today's date in calendars |
| Text spacing of WCAG 1.4.12; text at 200% at 1280 wide | 0 | 0 | 0 | 0 |
| Text at 150% on a phone, 360 wide | 0 | 0 | 0 | 0 |
| Moves while "less motion" is asked | 0 | 0 | 0 | 0 |
| Search: result, nothing found, away | works | works | works | works |
| Lowest contrast of text, light / dark | 5.34 / 5.61 | 5.95 / 7.15 | 5.31 / 5.32 | 4.89 / 5.16 |

**Weight, not compressed, in kB** (scripts of all parts: 26, in Judaism 30; budget 35)

| | Christianity | Judaism | Hinduism | Buddhism |
|---|---|---|---|---|
| First page | 755 | 312 | 668 | 617 |
| Middle page | 182 | 172 | 189 | 265 |
| Heaviest page without pictures | 442 (Jerusalem) | 243 (Jerusalem) | 549 (list of names) | 659 (the discourse) |
| On a slow line (400 kbit/s, 400 ms): first page, words can be read after | 1.9 s | 1.6 s | 2.2 s | 1.4 s |
| The same, all pictures and faces in after | 16.5 s | 7.6 s | 14.3 s | 13.7 s |

The list of names is heavy because it shows every script at once. The Tibetan face alone is 343 kB, over our guideline of 150 kB for one file.

## 4. Not tested

A real screen reader. A real phone, television or projector (their sizes only). A second browser: only Chromium was used. A printed copy on paper. The reading of any page by a
person who belongs to the community it tells of. Sound: nobody has listened to any recording.

## 5. The fresh look

Three helpers that had no part in the designs read the prototypes on 26 December 2026. **They are models, not believers.** Their reading finds faults; it does not
replace a person of any of the communities.

**The first compared the designs** with each other and with islam.museum and egypt.islam.museum. It found that the first screens were four, but the inner pages, phones,
maps, searches and not-found pages were one template in four tints. What changed:

| What it saw | What was done |
|---|---|
| Buddhism's line with open circles is Egypt's line of time | Leaves tied by cords |
| Pali stood as the trunk, Chinese and Tibetan as branches: a judgment by layout | Three leaves of equal rank, side by side |
| Judaism's week on every page resembles Egypt's boxes of time | The week stands only where time is the subject; the name stands on the axis |
| The drawn kolam is a living rite used as an ornament | It is gone |
| Voices of people who were harmed stood under "One view" | A kind of their own: Witness |
| Words from a record were larger than a community's own place | Never larger now |
| No search on phones in Christianity, menus cut at the side | Both open; no menu is cut |
| Boxes and "not checked" everywhere | Quiet gaps; the reasons and the warning stand once |
| The same map four times | A net of lines, an outline, dots, solid land |
| The same words on the not-found page | Four different ones |

**The second read as a member of a smaller branch**, on each museum's pages. It gave 25 points on names, numbers and emphasis: whose practice stood as the rule for all, whose own name was missing,
which majority sentence hid a minority. A helper looked up a source for each; `decisions.md` of each museum and the pages hold the result. What had no source became a marked gap.

**The third read every page and content file for names and care.** It found no armed group of the present in any language. It asked for the names of private givers to go, and for a source under two sentences. Both were done.

