# R-09 · The layouts of the four designs

**Goal.** Replace the plain structure of `site/faith/museum.ts` by the museum's own design. The launch check `own-layout` then passes.

**Input, the whole truth of the design.** In each museum: `prototype/` (built pages in `prototype/site/`, templates in `prototype/src/`), `site/design.json`, `docs/engineering/{02-journeys,03-structure,04-design-system}.md`. In the engine: `docs/engineering/01-shared-parts.md`. The prototype decides. Where it and a document differ, follow the prototype and mend the document.

**Output.** `site/museum.ts` exports a `Museum` (`site/kit/museum.ts` says each field) with templates in `site/templates/`, styles in `site/styles/`, scripts in `site/scripts/`. `standsFor` gives the addresses of the table. Do not fork the engine's `views.ts`: a missing value is added there, with a test.

| Museum | Page types, in this order of building | Class to address |
|---|---|---|
| Christianity | church, text, set beside, feast, atlas, object, life, gatherings, first screen, histories, shared, concordance | tradition `/churches/`, passage `/texts/`, feast `/feasts/`, place `/atlas/`, person `/lives/`, object `/objects/` |
| Judaism | text, calendar and month, festival, week, community, centre, thing, person, questions, first screen, shared, glossary | passage `/texts/`, feast `/calendar/`, tradition `/communities/`, place `/centres/`, object `/things/`, person `/people/` |
| Hinduism | telling, tradition, web of places, round, thing, life, beginnings, first screen, crossing, shared, directory | passage `/tellings/`, tradition `/traditions/`, place `/web/`, feast `/round/`, object `/things/`, person `/lives/` |
| Buddhism | thread, lineage, lands, giving, reckonings, person, first screen, histories, shared, finding list | passage `/thread/`, tradition `/lineages/`, place `/lands/`, object `/giving/`, feast `/reckonings/`, person `/persons/` |

**Steps.** One page type is one pull request. First the page of a record that exists, then its list. Addresses cannot change after the launch: `addresses:lock` with each.

**Rules.**
- Complete without scripts. At most 100 KB for a page, both themes, 320 to 3840 pixels, a phone held sideways, print.
- No sample words of the prototype come along. A page type without a record is not built; its word leaves the header until then.
- The remaining typefaces of `design.json` go into `site/fonts/src/` with their licences.
- What is missing is said where it is missing, as the prototype does.

**Checks.** All, and `check:browser` with every new address in `site/check-pages.json`. Then lay the page beside the prototype's page at 390 and 1440 pixels, light and dark, and list each difference in the pull request.
