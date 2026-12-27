# R-08 · People, events and buildings of Christianity from Wikidata

**Input.** `/Volumes/LaCie/christianity-museum-raw/wikidata/{entities,entities-low,entities-low2,resolved.json,resolved-by-hand.json}`. 54,703 records were checked against the private lists. `/Volumes/LaCie/religion-museums/private/wikidata-hold.json`: these ids are left out; never print them.

**Read.** `docs/upstream/work-orders/E-03-wikidata.md`: the same importer, planned for the countries. Look first whether `museum-engine` has built it by now (order R-15). If so, carry it over with its tests and adapt it. If not, build it from that order.

**Differences for a religion.**
- `monastery`, `religious order`, `saint`, `icon` and `hymn` are general classes: keep an item only when a statement gives a Christian religion, order or church.
- A person's church comes only from a statement with a source on the item. Never infer it from a name, a place or a burial.
- "Saint" is a claim of the churches that keep the person: name them. The label is the plain name.
- No bar by number of languages: it erased African and Asian churches. Choose by `must-not-miss.json`, then by how many other records name the item.
- Wikidata's descriptions are never printed. Each is screened in each language by itself.
- People who may be living: only those a must-have list names.

**First run.** 500 people, 200 buildings, 100 events, spread over the families of the list. Read 50 of each against their items before the next batch. At most 170,000 nodes and 340,000 relations in all (`graph:plan`).

**Not for the other three museums yet:** their Wikidata is not fetched, and the check of ids is not done.

**Checks.** `private:check`, `lives`, `caution`, `records`, `graph`.
