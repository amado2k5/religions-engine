# ui: behaviour without a look

Small browser modules that the four museums share. They hold **no colour, no typeface, no layout and no words that a
visitor reads** apart from what a page gives them in `data-` attributes. Each museum draws them in its own way.

Every page works without them: they only add to HTML that is already complete.

| Module | Used on | What it adds |
|---|---|---|
| `boot.js` | every page | Loads a module only where a page has `data-ui="name"` |
| `theme.js` | every page | Light and dark, kept for the next visit |
| `choose.js` | text, table, map | Which versions, columns or kinds are shown; the choice is in the address |
| `reader.js` | text | Go to a reference, step on, copy a citation with edition and translator |
| `calendars.js` | days | One day in several calendars, each named; nothing is shown as tested that is not |
| `map.js` | world | Zoom, pan and keys; list and marks stay paired; a time slider; a count that is read aloud |
| `relations.js` | branches, lineages | Lights what came before and after one node; Escape clears |
| `find.js` | every page | The words of the search field go behind the sign # and are never sent to the host |
| `sound.js` | sound | Never starts by itself; the words stay beside it; says so when the sound is away |
| `care.js` | hard pages, pictures | A picture behind a choice is fetched only after the choice |
| `search.js` | search | Results, nothing found, service away; folds diacritics and spellings |

Nothing here calls another host, and nothing a visitor does calls an AI model.
