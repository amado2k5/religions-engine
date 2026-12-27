# R-12 · Robots, emblem, About, Volunteer, Shop, Donate

Other sessions report these wishes of the founder for all museums. They wait for the answers in [QUESTIONS.md](QUESTIONS.md); prepare what needs none.

| Part | Do | Waits for |
|---|---|---|
| Robots | `workers/site/src/route.js`: in production, for a museum that is open, send `X-Robots-Tag: all` and `Content-Signal: ai-train=yes, search=yes, ai-input=yes`; the same line in `robots.txt`; tests for open, closed and test addresses. A page with `noindex` of its own keeps it. `common-worker/src/handler.js` stays closed until the prototypes are gone | Q3 |
| Sitemaps, `llms.txt` | the engine makes both; look at them in each build | |
| Emblem | one for each museum, made with ChatGPT in the founder's Chrome, with the museum's idea, colours and what must not appear: no figure, no sacred name, no sign that one community owns against another. Unlike islam.museum's. Nothing private in the question. Then `site/static/{favicon.svg,apple-touch-icon.png,share.jpg}` replace the plain marks | |
| About | who made it, how, what is unchecked, licences | address: Q1 |
| Volunteer | the text of islam.museum's page, adapted; no form | Q1 |
| Shop | a link to `https://shop.islam.museum` in the footer; open it first and see that it answers | |
| Donate | the founder's channels, word for word | Q2 |

Invent no address, no channel and no name of a person.
