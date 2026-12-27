# The editorial method for contested and painful history

26 December 2026. Each museum has its own frames in its `docs/engineering/05-editorial-frames.md`. This document is
the method they share: what a frame is, which labels exist, in which order voices stand, which words the museum's own
voice uses, how the hard block is applied, and who reads a page before it is published. It binds phase B.

## 1. What a frame is

A frame is written before any page on its subject. It states:

1. **The subject and its kind** (section 2).
2. **The agreed core:** the dated facts and counted figures that the sources of all sides accept, or that a UN body
   or a court established. A figure always stands with who counted it, when, and the range where counts differ.
3. **The perspectives:** each with its label from the museum's closed list, and the sources it may be told from.
4. **The order** in which the perspectives stand, fixed and stated on the page.
5. **The words** the museum's own voice uses for this subject, and the words it leaves to the people who use them.
6. **What is not shown and not said:** pictures, names, places, details.
7. **The way out:** the calmer page that the last line of the page leads to.

A page on a framed subject may hold nothing that its frame does not provide for. A subject that fits no frame goes
back to Fable (the handoff's list of questions).

## 2. The kinds of frame

| Kind | What it is for | Shape of the page |
|---|---|---|
| A. A painful event | A massacre, a deportation, a famine, a coup, a siege | The agreed core, then the labelled perspectives, then how it is remembered |
| B. A contested land or status | A border, an occupation, a claim | The status as each party and the UN state it; every map carries the same note |
| C. A war that has not ended, or whose parties the hard block covers | Yemen since 2014, Sudan since 2023, Syria since 2011 and others | Dated facts and UN figures only, parties named as section 6 allows, then perspectives; the founder sees the exact sentences first |
| D. A community's own strand | A people or a faith told as its members and scholars describe it | The community's account first on its own page, labelled as its own; the academic account beside it |
| E. Belief and history side by side | A person or an event that scripture, tradition and archaeology each tell | Each account under its label; none is used to correct another |
| F. Difference inside Islam | A succession, a school, a movement | Sunni sources first, then the academic view, then each other view under its label (the commission) |
| G. Collections and remains | Objects taken in colonial times, human remains | The provenance as the holder states it, restitutions, and what is asked for; remains told in words |

Each museum writes one finished example page for each kind that it has.

## 3. The labels

A museum's labels are a closed list in its `schema/perspectives.json`. A page may use only those, and a check
enforces it. Every list is built from these forms:

- `Finding of <a UN body or a court>`: what an inquiry or a judgment established, with its document number.
- `Academic consensus` and `Academic debate`: the second when scholars disagree; then at least two positions are given.
- `Official position of <state>`: from a published statement of that state, dated.
- `<Community>'s own account`: from the community's own published sources. A group whose name has no good possessive has the form
  `The own account of <group>`; it is the same label in every order.
- `As <tradition> tells it`: for scripture and sacred history.

A label is never a judgment ("the truth", "the myth", "propaganda", "denial"). A position that scholars widely reject
is still given under its holder's label, and the academic label beside it says what scholars conclude and on what
evidence.

**A stated gap.** A group may have published nothing that the museum can cite. Then the whole account under its label is one sentence: "The museum has found no published text of", the group as its label
names it, and a full stop, as in "The museum has found no published text of the Gammans." under "The Gammans' own account" (`stated_gap` of the engine's `schema/perspectives.json`). It needs no source, because it claims
nothing else. Any other form is refused: one word more ("on this event"), a colon, a number, a second sentence, a citation beside it, the name of another group. Whatever more the page has to say stands in the agreed core, with a source. One page, or one part of a story, has at most one; with
two the page waits. The sentence is the museum's own, so section 5 holds for it. The line of the second reader of that page answers `gap-stated` to the first question. A tension card has no such gap.

## 4. The order

- **Ancient and non-Muslim history:** academic consensus first, then each community's own account.
- **The Islamic era:** Sunni sources first, then the academic view, then every other view.
- **Modern painful history:** the agreed core first. Then findings of UN bodies and courts; then academic work; then
  the official positions of the states involved; then the communities' own accounts. Within each of these two
  groups the order is the one that the museum's frames give for the subject, the same on every page of that
  subject; where the frames give none, it is alphabetical. The page says: "The order of these accounts is fixed and
  says nothing about their weight."
- **Which order a page has** (decision E28):
  - **Belief and history side by side (E):** the time of the event that is told decides. Before Islam: the academic view,
    then each tradition's account. The Islamic era: Sunni sources, the academic view, every other view.
  - **Collections and remains (G):** what the holder states (how, when and from whom it has the thing) stands in the agreed
    core, attributed and dated; it is no label. Then the order of modern history: academic work, official positions, the
    communities' own accounts.
  - **A community's own page (D):** two accounts, its own and the academic one. A law, an official position or a finding of a
    UN body or a court stands in the agreed core, with its document and date.
- The museum gives no verdict. Where a verdict exists in law, the page reports it as that court's finding.

## 5. The museum's own voice

- Plain verbs for acts: killed, deported, arrested, bombed, burned, expelled, starved, fled. A number with each where
  one is known.
- **A word that carries a judgment belongs to the one who uses it,** and stands inside that label: genocide,
  massacre, martyr, terrorist, traitor, liberation, occupation, conquest, uprising, rebellion, revolution, regime,
  coup, invasion, pacification, relocation. Where a UN body, a court or a parliament used the word, the page says
  which one, when, and in which document.
- The same holds for the title of an age, the heading of a page and the printed kind of an event: "Sindh in 711
  and 712", not a title with one of those words. The museum's strings and its `schema/periods.json` are checked for
  them.
- **Three sentences stand as the founder wrote them** (decision E25): the closing sentence on armed groups in every museum, one sentence in Turkey's frames and one in Syria's. `own-voice` lets each pass whole and word for word, the last two
  in their own museum alone. A changed word is refused (`tools/check/own-voice.ts`).
- No adjectives of feeling: tragic, barbaric, heroic, glorious, shameful.
- The title of a source, a book, a work or a picture is its author's own word and not the museum's voice. It stays as it
  is, also with a word of these lists.
- A name of a place or a people is the one its people use, with the other names beside it on first mention.
- The dead are counted and, where a published list exists, named from it. A private living person is named only
  where a published source names them in that role.

## 6. The hard block

The rule is islam.museum's, word for word (`docs/agents/content-safety.md` on its `main`): no mention, citation or
material of a listed organisation or its media, in any language, in any record, caption, source title or address.

In a museum of this engine:

- A listed organisation is "an armed group" or "militants". It gets no name, no acronym, no flag, no slogan, no
  leader named as its leader, and no number of fighters from its own claims.
- A source whose title or address names a listed organisation cannot be cited. The writer finds another source for
  the fact, or leaves the fact out.
- **A document of the United Nations or of a court whose title names a listed organisation** is the one case with
  another way, because the founder asks for UN sources on these subjects. It is cited by the body, the date and the
  document number, at an address that does not carry the name, and the title is not given. The citation says so:
  "Human Rights Council, document A/HRC/…, 15 June 2016 (the title is not given here, because it names the group)."
  A UN body whose own name holds such a name is described by what it does and by the resolution that set it up.
  Nothing is quoted from the document that carries the name.
- Where a listed organisation governs a place, the page says "the authorities in <city>".
- A person whose biography islam.museum removed under this rule is not named in any museum.
- **The naming test.** islam.museum's list holds organisations linked to Islam. Other armed organisations of modern
  history are on official lists too. The founder decided the names that were open on 26 December 2026 (decision E25):
  each one stands, named or described, in the frames of its museum, and the frames go before this test. For every
  other case the test holds: an armed organisation of the years since 1900 that is not a state's own force is named
  only if both of these hold:
  1. it became a state's government, army or legal party, or a state signed a published agreement with it; and
  2. none of the official lists that islam.museum's rule names holds it, and the list of the state on whose land it
     fought does not hold it either.

  An organisation that fails the test, or about which the writer is in doubt, is described and not named, and the
  case goes to the founder as a new one. Each museum's frames give the describing words. A party is named as a party; its armed wing is not named. The page still
  says what was done, where, when, and to how many.
- **A name that is published cannot be taken back; a name left out can be added in one line** (decision E9). The
  names that the frames asked about are decided (decision E25) and stand in each museum's frames. A new case goes to
  the founder, and its name stays out of every page until the founder has decided it.
- **Words that only look like a listed name stay free.** The check matches whole words and keeps islam.museum's list
  of non-matches, and the engine holds, each with a test, the look-alikes that these eight museums meet:
  "Muhamasheen" in Yemen, "crisis", the plain word for "students" in Urdu, Pashto and Persian, the words for a state that is Islamic as
  a common noun, the name of the Ottoman fiscal calendar after its years (entry 72), the code of one journal on its
  one host (entry 33). **A false match gets a narrow exception for each case, with its own test, decided by the
  founder** (decision E25). No agent adds one, and a museum cannot add one in its own files.
- `check hard-block` reads every record, page, caption, source title and address in every language of the list. It
  prints the file and the line, never the matched name. A hit is repaired by rewriting or leaving out. Nobody adds an
  exception or weakens a pattern: that is the founder's decision alone.

## 7. Pictures

- No photograph of the dead, the wounded or the detained of the modern period. No picture of war as decoration.
  Such a picture carries `modern-dead` and is never shown. Every photograph of 1900 or later, or without a date, waits
  until a reader who did not import it has looked and written what it shows (`no-people`, `people-alive-and-free` or
  `refuse` in `content/reviews/media.json`). One kind of picture does not wait for this look: a holder's own picture
  of its own object, made by the objects importer, when its holder says by medium or classification that it is of a material
  that is never a photograph (clay, stone, bronze, wood, wool, a coin, …), and no word of the object says photograph; an
  object on paper only when it is dated before 1840; and neither the picture nor the object carries or owes a flag of the rule. A photograph of the same object by a
  visitor in the hall of the museum waits: it can show people.
- A painful page may show a map, a document, a memorial, a building, a published list of names.
- Human remains: told in words. A picture stands only after a review mark, behind a notice and a blurred preview; a
  museum may show none at all (`pictures.human_remains` in `museum.json`). **Human remains are judged by the date of
  the remains, not of the photograph.** The remains of an object or a person of 1900 or later are never shown, also not
  behind a notice. A photograph of 2015 of a mummy stands behind its notice, because the record of the mummy is dated
  before 1900. Where no object and no person dates the remains, a photograph of 1900 or later, or without a date, waits until two readers have written
  `remains-before-1900` with a reason that names the source of the date; a place, a building or an event dates nothing.
- No figurative picture of a prophet or a Companion, in any tradition's art. The record keeps its text. The rule
  follows the flag and not the class: a picture of an object, an event or a topic that is never shown is withheld like
  the picture of a person.
- A page with a caution flag gets no preview card with a picture.
- A picture that is not shown has no link either: the page keeps the words of the record and the name of its holder.
- A protective flag (never shown, human remains, contested, the modern dead) leaves a record only by a line of two
  readers who did not write it (`content/reviews/flags.json`).

One function of the engine decides all of this for every path (`tools/safety/pictures/rule.ts`; `02-architecture.md`,
section 5f).

## 8. The tension card

Where one fact is read in two ways, a small card states it. It is data, in `content/tensions/<slug>.json`:

    { "by": "<the writer>", "written": "2026-12-26",
      "question": "…", "agreed": "…", "open": "…",
      "readings": [ { "label": "<a label of the closed list>", "says": "…", "sources": ["<source id>"] } ] }

The kit draws it (`tensionView`); each museum gives it its own look. A card has at least two readings, each with a
source, and no reading is marked as right.

## 9. The second reader

A tool proves only that a sentence stands on its page. It cannot see what a page leaves out. So:

- Every page under a frame is read by a fresh reader with no part in writing it. The reader reads the whole page and
  its sources and answers five questions: Is anything serious left out? Does each perspective stand under the right
  label, in the frame's order? Does the museum's own voice use a word of section 5? Does anything name, quote or
  point to a listed organisation? Does any picture break section 7?
- **The form of a reader's name** is the model, a comma and the role: "Claude Opus 5.6, reader A", "Claude Opus 5.6, reader B". Several agents can be one model, so the role tells them apart. Two readers are two
  when, after folding case, spaces and punctuation, neither name with its role holds the other. A role parts two readers only behind the name of a model with its version: a person is one reader under every role, also as one of two writers, and also with an initial or with the names in another order ("J. Doe", "Doe Jane"). The same rule tells a reader from the writer, also of the same model. A name without a role is refused, and "writer", "author" and "reviser" are no roles of a reader. The writer of a text
  (`by:`) and whoever revised it (`revised:`) may have a role too: "Claude Opus 5.6, writer"; a name alone there is the writer or the reviser. The same form holds for the looks at pictures, for the flags and for the cards.
  A role says who read. Nobody writes one for a reading that did not happen.
- The reader's name, the date, the answers and a note on the sources that the reader opened are
  written to `content/reviews/pages.json`. The reader is not the writer of the text and nobody who revised it.
- Each answer is one of a closed list (`review` of the engine's `schema/perspectives.json`). A free "yes" is no answer. A
  page for which none of the answers is true gets no line: it is corrected and read again. For the first question two
  answers can be true of one page. When `gap-stated` and `nothing-serious` are both true, the line says `gap-stated`.
- **A program cannot prove that somebody read.** The rule holds the form: the names, the days, the answers, the note and
  the hash of the text. The fresh reader holds the substance.
- A tension card is read in the same way before a page shows it.
- The check `second-reader` holds each page under a frame to that file: section 11 says how.
- A protective flag is checked a second time by a tool that does not use the flag's own data (decision of Egypt's
  handover).

## 10. What goes to the founder first

Where a country's modern history cannot be told coherently under the hard block, the frame is written with neutral
wording and the founder sees the exact sentences once, before phase B writes those pages. These are: Yemen since
2014; Syria since 2011 and since December 2024; Sudan from 1989 and since 2023; and the armed part of the Kurdish
question in Turkey. The sentences are in each museum's frames, in a section with that title.

## 11. In the engine

- **The lists.** `schema/perspectives.json` of the engine holds the forms of section 3, the orders of section 4 and the
  kinds of section 2. A museum's file of the same name holds `labels`, its closed list, and `frames`: for the id of each
  framed record or story its `frame` (the slug that the record carries in `x.frame`; a record of an importer gets it from `ingest/frames.json`, `03-data-and-ingest.md`, section 7a), `kind`, `order` (only where the
  kind may have several), `labels` in their order (two or more), `left_to_others` (the words of section 5 for this page) and `way_out`.
- **What needs a frame** (`needs_frame` of the engine's list): an event of the kind `massacre`, `expulsion`, `famine` or
  `persecution`, and any record with the flag `contested`. Without the frame, `frames` fails and the page is left out of the build.
  - A record of the museum's own needs it as soon as the museum has a text on it: a text file, a summary, or, for an
    event, a story without a frame that names it. A record copied from islam.museum (`own: "im"`) needs none.
  - A story needs a frame of its own when one of its directives (`:: see`) names such an event, whoever owns the event
    and also when the event has a frame. A contested place or person does not ask for it. A link in the prose alone does
    so only while an event of the museum's own has no frame.
- **The text.** `02-architecture.md`, section 5e: the agreed core, then `:: view <label>` for each account.
- **The kit** (`site/kit/frames.ts`): `frameView`, `tensionView` and `quietNotice`; `recordView` gives a framed record
  `frame` and `quiet` in the place of `account`. `tensionView` gives nothing for a card that waits for its reader. The museum's template styles them.
- **`museum check frames`**: the frames that are missing, the labels, their order, the sources of the core and of each
  account, and the tension cards. On a framed page the museum's own voice uses none of the words left to others, none of
  the words of section 5 and no adjective of feeling. The check names a word by its number in its list.
- **`museum check own-voice`**: the words of section 5 and the adjectives of feeling (`words` and `feeling` of
  `schema/own-voice.json`) in every text of the museum itself: strings, chapters, classes and kinds; the description, the
  summary, the line `tie` and the chapter lines of its records; every text and story outside labelled accounts and
  quotations; the question, the agreed part and the open part of a card. A description that is the text of a source
  (`x.ds`), and the words of the holder of a picture, are not the museum's. The only exception is a settled name in the
  museum's `names`, with its reason.
- **Labels.** The label of a record of the museum's own, other than a source, a work or a picture, that holds such a word fails at once when its page has a frame or
  needs one. Any other waits: `node tools/check/own-voice.ts` writes the list `reports/own-voice-labels.md`, `museum check`
  counts it, and `museum check:launch` fails until each has another label or stands in `names`.
- **`museum check second-reader`**: a line of `content/reviews/pages.json` has `id` (for a card `tension/<slug>`), `reader`,
  `date`, `saw`, `answers` (`left_out`, `labels`, `own_voice`, `hard_block`, `pictures`), `note` (40 characters or more: which
  sources the reader opened) and `second` (`reader`, `date`). Both readers differ from the text's `by` and `revised`, and
  both days lie between the last change of the text and today. A card has its own `by` and
  `written`, both required.
  Its note says of each page and card that waits **what will fail once it is read**, so that the writer repairs it before the
  readers start: letters that no cut typeface holds, and links to addresses that the site does not have. The citations and the
  links to records of a waiting page are read by `cites` and `textlinks`, which fail at once.
- **The text that is read.** `node tools/check/second-reader.ts <id>` prints it with its hash, `saw`: what the page prints of
  its record, with the names of the records that it names and that name it; the caption, alt text, file, credit and
  licence of each picture; the title of each source and the address of each citation; the way out; and the account.
  A change of any of these makes the line stale, and the check fails. A picture counts by its hash where its record holds
  one (`x.sha256`), and else by its name and size; the printed text says which. What the build works out for every page alike is not in the text: the chapter, the neighbours in time,
  what lies near, and the books of the library.
- **A page or a card without a sound line is not in the museum.** It has no page and no stub, and it is in no list,
  index, open data file or graph. A link to it, in whatever form Markdown allows, becomes plain words. A road
  is built without the stop, and `museum check` says which stop waits. A long view skips the chapter and still
  counts it. An address that is empty only because its pages wait, such as the list of a kind, stays in
  `site/addresses.lock`, and `museum check:built` says that it waits. `museum check:launch` lists every such page and card.
- **What no tool sees:** whether two positions stand under `Academic debate`, whether a figure has its counter and its
  range, and whether something is left out. The second reader looks at these.
