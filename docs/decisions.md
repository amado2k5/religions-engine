# Decisions of `religions-build` that concern all four museums

One line for each decision, with its reason. The decisions of one museum are in that museum's `decisions.md`.

| # | Date | Decision | Reason |
|---:|---|---|---|
| S1 | 2026-12-26 | My work runs in an APFS image of its own, `/Volumes/LaCie/religions-build.sparsebundle` | The LaCie is exFAT; the other images belong to other sessions (brief, section 5) |
| S2 | 2026-12-26 | The guard against books, scans, pictures, OCR text, leftovers and large files is one reusable workflow, `guard.yml`, here; each museum's `validate.yml` calls it at `@main` | Written once, as the two checks of the secrets are; it needs no secret |
| S3 | 2026-12-26 | The guard refuses every raster picture and allows SVG | Pictures stay on the drive with a list in the repository (brief, 7.4); a drawing of our own is text |
| S4 | 2026-12-26 | The hard block is not checked on GitHub | Its lists are private and stay on the build machine; the scan runs before every commit |
| S5 | 2026-12-26 | The shared parts carry behaviour and no look: `ui/*.js` read `data-` attributes and write words that the page supplies | Two museums can share a part and still not look or speak alike |
| S6 | 2026-12-26 | "Real or marked" is a function: `ph(what, why)` draws every placeholder and lists it in `prototype/placeholders.json` | A placeholder that is not listed cannot be reported |
| S7 | 2026-12-26 | Colours were chosen by program: every ground and link of the four is measured against each other and against the ten designs in `registry/designs/` of `museum-engine`, and every text against its ground | An eye gets used to its own choices; a distance does not |
| S8 | 2026-12-26 | A typeface whose licence reserves its name is only converted, never cut to size; where that is too heavy, another face is used | Abyssinica SIL became Noto Serif Ethiopic; GFS Didot stays whole |
| S9 | 2026-12-26 | A typeface without its full licence text beside it is not used | Taamey Frank CLM became Noto Serif Hebrew |
| S10 | 2026-12-26 | Rubik became Reddit Sans (Judaism) and Atkinson Hyperlegible became Ysabeau (Buddhism) | Coverage of the transliteration letters was measured, and the first choices lacked some |
| S11 | 2026-12-26 | Chinese, Japanese and Korean use the reader's own system faces | A web face for each weighs megabytes; the text is still real text |
| S12 | 2026-12-26 | Names for search come from the content files, never typed | Two names had been typed from memory and were taken out again |
| S13 | 2026-12-26 | Wikipedia sentences are allowed in the prototypes only as quoted, dated leads that say so | No community's own words are collected yet; the page shows the gap in place of hiding it |
| S14 | 2026-12-26 | A text under a non-commercial licence is told in our own words, never quoted, although a short quotation may be lawful | One rule for all four is easier to keep than a judgment each time |
| S15 | 2026-12-26 | The address `/year/` (Egypt, Morocco) and the header word "Lands" (Algeria) are given up | The fingerprint check found them taken |
| S16 | 2026-12-26 | Ids and names on the private hold lists are counted against the prototypes before each commit; the lists are never opened to print, quoted or committed | The hard block |
| S17 | 2026-12-26 | A gap says only what is missing; the reasons stand once, at the end of the page | A fresh reader met a wall of boxes: the frame around the gap was louder than the words beside it |
| S18 | 2026-12-26 | "Not checked by a person" stands once on each page, at its foot, and no longer beside each source | Said forty times on a page, nobody reads it |
| S19 | 2026-12-26 | A person who lived through something has a kind of sentence of their own | "One view" beside the words of a victim would make a crime look like an opinion |
| S20 | 2026-12-26 | The stylesheet is the only home of a museum's colours; `prototype-kit/colours.py` writes them into `site/design.json` and measures the contrast | Two lists that must be equal will differ one day |
| S21 | 2026-12-26 | Names of private givers and dealers are left out of all pages and content files | They may be living, and their names teach a visitor nothing |
| S22 | 2026-12-26 | The four names stay: Side by Side, Judaism in Time, Crossings, Handed On, each with "a museum of ..." beside it | The founder decided it at STOP 1 ("Keep the names"). It is an answer to one question, not the green light |
| S23 | 2026-12-26 | No human reviews the museums before launch, and no document proposes it. Open questions and decisions go to Gemini | The founder's words: "there is no humans that will review anything before launch, so please stop suggesting that, instead ask gemini any questions or decisions you want". The pages go on saying that no person has checked them |
| S24 | 2026-12-26 | Three checks stand before a page is published: every sentence has a source that was opened; every quotation equals its edition letter by letter; a second model reads the page against its sources | Asked of Gemini, which put them in this order. The third catches what the first two cannot: a true source used for a false sentence |
| S25 | 2026-12-26 | A page without any source from inside its community is open, says so, and is left out of search engines until it has one | Gemini's advice. An outsider's description should not become what the world finds first |
| S26 | 2026-12-26 | A report of a human rights group stands as the finding of that group, by name; only a court's or a commission's finding stands as established | Gemini would have let such reports, and news agencies, stand as established fact. Our rule is stricter |
| S27 | 2026-12-26 | One common Worker serves all four museums | The founder, asked again after the framework study had advised one for each museum: "One common Worker". Two risks must therefore be answered in step 2: a bad deploy reaches all four museums, so it is tried on the test addresses of all four first and can be taken back at once; and nothing of one museum may be served under the address of another |
| S28 | 2026-12-27 | The first version online carries the designs of step 1 as they are, with their gaps marked, and is closed to search engines | The founder: "deploy to production the progress done so far then continue, i want to test the live production urls" |
| S29 | 2026-12-27 | Until the engine publishes to the buckets, the files travel inside the Worker (static assets) | 18 MB fit easily; no key for the buckets is needed; going back takes back everything at once |
| S30 | 2026-12-27 | The Worker serves a file only if it stands in the list of the museum of that host | Decision 3's main test then holds by construction, and the live check asks for it after each deploy |
| S31 | 2026-12-27 | One run goes to the test addresses first and to production only if every file is right there | S27: a bad deploy could stop all four at once |
| S32 | 2026-12-27 | The names of banned groups stand in the safety filter and its tests, and in no other file; the engine's documents were reworded where they had one | The founder: "Allow in filter only", "no page may ever name them". A filter that does not know a name cannot refuse it. `tests/religions/names-in-filter.test.ts` holds the rule |
| S33 | 2026-12-27 | The countries' workflows, their register of shared subjects and `deploy-countries` stay out: they lie under `docs/upstream/`, where nothing runs them | Our token may write every Worker of the account, so a deploy of the countries must not be startable from here |
| S34 | 2026-12-27 | The configuration of a site Worker for one museum alone is refused | It would carry the name of the common Worker with one host, and its deploy would take the other three offline |
| S35 | 2026-12-27 | Each museum has a memory of its own inside the common Worker | In the copied Worker the memory was one for all. A test with requests that overlap showed Christianity's address answered from Judaism's files. With one Worker for each country this cannot happen |
| S36 | 2026-12-27 | Every museum is closed to search engines until the founder opens it, one by one (`open` in `registry/countries.json`) | In the copied engine production was open from the start |
