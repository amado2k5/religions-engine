# R-11 · Search in the words of the texts

**State.** Search finds names and subjects. It does not find a word inside a sacred text: "suffering" finds nothing in Buddhism's first discourse.

**Output, in the engine.** A second small index, made by the build from `texts/`: one entry for each line (passage, version, reference, words), cut into files by script and by the first two letters, read only when the search by name has less than five hits or the visitor chooses "in the texts". Results show version, reference and the words around, as printed in the edition, with a link to the line.

**Rules.** The folds of `schema/search.json` serve both. Points, accents and vowel signs are ignored in the question and shown in the answer. Nothing leaves the visitor's browser. A file is at most 100 KB. No separate search service: that is decided again only if one museum passes 50,000 lines.

**Tests.** In the test museum: a word with and without its points, a word in a script from right to left, a word in no text, the index away. In each museum: five words that stand in its texts, in `typed_queries`.
