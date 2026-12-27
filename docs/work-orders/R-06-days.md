# R-06 · Feasts and calendars

**Input.**

| Museum | Ready to use | To be read or compared first | Nothing found |
|---|---|---|---|
| Christianity | `texts/samples/church-years-2027-2036.json` (both Easters, Coptic and Ethiopian new year) | `Liturgical-Calendar__LiturgicalCalendarAPI`, `brianglass__orthocal-python` (days only), the Syro-Malabar, Syro-Malankara and Assyrian files in `docs/leads-2026-12-27/` | Armenian and East Syriac years; the common Protestant lectionary |
| Judaism | `texts/samples/hebrew-calendar-5787-5796.json` (54 portions, Sabbaths, 946 festivals) | `karaite-calendar-2026-27.pdf`: cite only | a Karaite table without mistakes. **`karaite-calendar-5784.pdf` has wrong weekdays: do not copy it** |
| Hinduism | | `jyotisham__adyatithi`; `indian-calendars-ballabh.pdf` | regional calendars |
| Buddhism | | `vpnry__upcal` (Myanmar), the Thai, Sri Lankan, Soto Zen and Mindrolling files: cite only | most other lands |

**Output.** `calendars/<feast>.json` in the form of Judaism's `passover.json`: `rule, source, maker, tested, limits, days[]` with `on, until, local, where`; and a `feast` record with `names`, the communities that keep it, and their words (`said`).

**Rules.**
- A date comes from a table, never from a model and never from a computation in the page. The table says who made it, with what it was compared, and what was not compared.
- "Compared" needs a second source that does not use the same code. A printed or published calendar of the community is best. Write the number of days compared and the number that differ.
- A community that counts differently has its own lines. None is called the rule, and none is called late or early.
- A feast without a table has a page without dates that says so.
- GPL code makes tables and is never copied into the engine.

**Size.** Judaism: every festival of its table, and the 54 portions as one table. Christianity: Easter, Pentecost, Christmas in each reckoning that has a source. Hinduism and Buddhism: every feast of the axis "Practice", with dates only where a table passes.

**Checks.** `feast-days`, and by hand five dates of each table against a second source.
