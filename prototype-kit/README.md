# prototype-kit

Small build helpers for the four step-1 prototypes. **This is not the step-2 framework**: it holds no records, no
ingesters and no engine. It only saves the four prototypes from repeating the same forty lines.

| File | What it does |
|---|---|
| `kit.mjs` | Safe HTML (`html`, `esc`), text in its own script and direction (`t`), the visible gap (`ph`, `blank`) and the reasons for it (`gapReasons`), the source line (`src`), the page head, writing a site, the search list |
| `map.mjs` | Four world projections, cutting the land at the far meridian, an SVG path of the land |
| `serve.mjs` | A local server with no dependency: `--away` makes the search service fail, `--slow` delays every answer |
| `check.mjs` | Reads a built site: one `h1`, language and direction, alt text, dead links, nothing loaded from another host, byte budgets, placeholders counted |
| `try.mjs`, `weigh.mjs` | Open every page in a real browser: sizes, access rules, keyboard, no scripts; weight and a slow line |
| `colours.py` | Writes the colours of a stylesheet into `site/design.json` and measures the contrast |
| `gaps.mjs` | Writes `docs/engineering/07-placeholders.md` of a museum from `prototype/placeholders.json` |
| `fingerprint.mjs` | Compares `site/design.json` files with each other and with the ten taken designs: typefaces, words, addresses, colour distance (CIEDE2000), contrast (WCAG 2.2) |

Each museum keeps its own layouts, CSS and content. A museum's `prototype/serve.mjs` is a copy of `serve.mjs`, so a
museum repository runs alone.

Every check prints how many files it read. A check that read nothing says so and fails.
