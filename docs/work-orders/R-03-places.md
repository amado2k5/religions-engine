# R-03 · Places

**Input.** Shared, in `/Volumes/LaCie/religion-museums/datasets/places/`: `pleiades-places.csv.gz` and `pleiades-names.csv.gz` (CC BY 3.0), `geonames/` (CC BY 4.0), `natural-earth/` (public domain). Christianity also: `datasets/git/srophe__*`, `BetaMasaheft__Places`, `openbibleinfo__Bible-Geocoding-Data`. Read the licence beside each pack first.

**Which places.** Only those that another record needs: an axis "Regions" of `must-not-miss.json`, the place of a community, a text, a feast or an object. No bulk import.

**Output.** `ingest/selected/places.json` in the form of `place/lalibela` of Christianity: `id, kind, label, names[], geo [lat, lon], src[] with loc (the number in the dataset) and url`, and a `tie`: one sentence from a source that says what the place is to this religion.

**Rules.**
- The point is the dataset's, never typed from memory. A place claimed by several communities has the points that each source states, with the source's name. No point: the place stands in the list and not on the map.
- Name order: the name in English that a source uses, then own names with their language. Disputed places carry each name with who uses it, in alphabetical order.
- No borders, no areas of a religion, no arrows.

**A page** needs a `tie` and one relation to another record. Below that the place is a row.

**Size.** At least 60 places for each museum, and at least 3 from each region of the list, or the reason in `gaps.json`.

**Checks.** `records`, `gaps`, `check:browser`. Look at the map at 390 and 1440 pixels: each mark stands on the right land.
