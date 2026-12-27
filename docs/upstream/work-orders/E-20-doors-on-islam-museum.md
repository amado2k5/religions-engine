# E-20 · Doors to the eight country museums on islam.museum

| | |
|---|---|
| Museum | engine; the change is in `amado2k5/islam-museum` |
| Needs | nothing. The eight museums do not have to be live: every door is closed in this pull request |
| May run beside | any order of the engine or of a museum. No other order touches `amado2k5/islam-museum` |
| Model | Sonnet |
| Size | 17 files: 5 new, 12 changed. 126 text values (18 in each of seven languages), all written out below |
| Second reader | yes: the 126 text values in the seven languages, with the table "Values to check" at the end of Steps |

## Goal

The landing page of islam.museum has one new block, "The country museums", right below the banner of the museum of
Egypt. It holds one door for each of eight sister museums: Turkey, Iraq, Syria, Indonesia, Pakistan, Yemen, Sudan and
Algeria. The header and the footer of every page have one link, "Country museums", that leads to the block.
Each museum has a switch. All eight are off in this pull request, so a visitor sees no change yet. The founder turns
one on when that museum is live.

The founder approved this in these words: "one work order for all eight doors on islam.museum like PR 11990, seven
languages. The address / is Arabic and English is /en/, so test both. Leave the merge to me."

"PR" means pull request. Pull request 11990 is the one that added the door to egypt.islam.museum.

## Read

All of these are in the repository `amado2k5/islam-museum`, in the clone that step 1 makes.

- `AGENTS.md` and `docs/ai-change-gates.md`: the rules that bind every agent there.
- `docs/agents/workflow.md`, sections 1 to 4 and 7: own clone, no forced push, the three lines at the end of a commit.
- `canary.d/README.md`: the form of a release note. This repository calls a release note a "canary note".
- `site/src/lib/egypt.ts`, `site/src/components/EgyptFront.astro`, `site/src/components/egypt-front.css` and
  `scripts/egypt-front.test.ts`: the pattern that this order follows. Read them. Do not change them.

## Inputs

- The repository: `https://github.com/amado2k5/islam-museum.git`, branch `main`. It is public; `gh` on this Mac is
  signed in and can push a branch to it.
- The work folder: `/Volumes/country-build/work/e-20/`.
- Node 22 or newer, `npm`, `git`, `gh`.
- All code and all text are in this file. Copy them exactly. Write no text of your own into the site.

New files:

1. `site/src/lib/sisters.ts`
2. `site/src/components/SistersFront.astro`
3. `site/src/components/sisters-front.css`
4. `scripts/sisters-front.test.ts`
5. `canary.d/<today>-country-museum-doors.md`

Changed files:

1. `i18n/ar.yaml`, `i18n/en.yaml`, `i18n/ur.yaml`, `i18n/fr.yaml`, `i18n/es.yaml`, `i18n/tr.yaml`, `i18n/id.yaml`
2. `site/src/components/Landing.astro`
3. `site/src/layouts/BaseLayout.astro`
4. `site/src/components/SiteFooter.astro`
5. `tools/deploy/shell-paths.list`
6. `tools/site-audit/browser-regressions.mjs`

Must not be touched: every other file. Above all Egypt's four files named under Read, Egypt's texts (`nav.egypt` and
`egypt_front`), Egypt's switch, and the clone at `/Users/ahmedabdelaal/islam-museum`, which belongs to other sessions.

## Steps

### Step 1. Make your own clone and a branch

```sh
mkdir -p /Volumes/country-build/work/e-20
git clone https://github.com/amado2k5/islam-museum.git /Volumes/country-build/work/e-20/islam-museum
cd /Volumes/country-build/work/e-20/islam-museum
git config core.hooksPath .githooks
git checkout -b wo/e-20-country-museum-doors origin/main
npm ci && npm ci --prefix site
```

Every later command runs in `/Volumes/country-build/work/e-20/islam-museum`.

Right result: `git status` says that the branch is `wo/e-20-country-museum-doors` and that nothing is changed.

### Step 2. Check the start

```sh
npm run validate
npm run graph
npx vitest run scripts/egypt-front.test.ts
```

`npm run graph` writes `.cache/graph.json`, which the tests read. Git ignores that folder.

Right result: `validate` reports 0 errors, and the six tests of the Egypt door pass. If one of them fails now, the
fault was there before you. Stop, and write it into `docs/work-orders/QUESTIONS.md` of `amado2k5/museum-engine`.

### Step 3. Add the addresses and the switches

Create `site/src/lib/sisters.ts`

```ts
// The country museums: eight sister museums, each a site of its own at <slug>.islam.museum, kept, built and deployed in a
// repository of its own. The museum links to them from one block on the landing page, right below the first sister's banner,
// and from one link in the header and one in the footer, which lead to that block (founder's instruction, December 2026).
// The addresses, the order and the eight switches are written here and nowhere else.
//
// Every switch is off until its museum is live. To open one door, change `false` to `true` on that museum's line below.
// While all eight are off, no page holds anything of the block or of the two links. The first door that opens rewrites
// every page at the next deploy, because the header and the footer are on every page; a further door changes only the
// landing pages.
export const SISTERS = [
  { slug: "turkey", live: false },
  { slug: "iraq", live: false },
  { slug: "syria", live: false },
  { slug: "indonesia", live: false },
  { slug: "pakistan", live: false },
  { slug: "yemen", live: false },
  { slug: "sudan", live: false },
  { slug: "algeria", live: false },
];

/** The museums whose switch is on, in the fixed order above. */
export const liveSisters = () => SISTERS.filter((s) => s.live);
export const sisterUrl = (slug: string) => `https://${slug}.islam.museum/`;

/** The block on the landing page of the reader's own language, where the header and footer links lead. */
export const SISTERS_ID = "country-museums";
export const sistersPath = (lang: string) => `/${lang}/#${SISTERS_ID}`;
```

Right result: the file has eight lines with `live: false` and none with `live: true`.

### Step 4. Add the block

Create `site/src/components/SistersFront.astro`

```astro
---
// "The country museums": one block on the landing page, right below the banner of the first sister museum (founder's
// instruction, December 2026). It holds one door for each museum whose switch is on in ../lib/sisters.ts, in the order
// written there, and writes nothing at all while every switch is off. A door is a plain link, usable without a script:
// the country's name and one line. No picture, no script, nothing is fetched.
// The styles are written into the landing page only, and the strings are the `sisters_front` block of i18n/<lang>.yaml.
import css from "./sisters-front.css?raw";
import { ui, type Lang } from "../lib/i18n";
import { liveSisters, sisterUrl, SISTERS_ID } from "../lib/sisters";

interface Props { lang: Lang }
const { lang } = Astro.props;
const S = ui(lang).sisters_front;
const doors = liveSisters();
const min = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "").replace(/\s*([{};,>])\s*/g, "$1").replace(/;}/g, "}");
---
{doors.length > 0 && <section class="sis" id={SISTERS_ID} aria-labelledby="sis-t">
  <style is:inline set:html={min}></style>
  <h2 id="sis-t" class="sis-heading display">{S.title}</h2>
  <ul class="sis-doors" role="list">
    {doors.map(({ slug }) => <li><a class="sis-door" href={sisterUrl(slug)} rel="noopener"><span class="sis-title display">{S[slug].title}</span><span class="sis-lede">{S[slug].lede}</span></a></li>)}
  </ul>
</section>}
```

### Step 5. Add its style

Create `site/src/components/sisters-front.css`

```css
/* "The country museums": the block of doors right below the first sister museum's banner on the landing page
   (SistersFront.astro). Written into the landing page only, never into the shared stylesheet, which is inlined into every
   page. It keeps the width and the radius of the banners above it. Only logical properties: it reads from either side. */
.sis { width: min(100vw - 64px, 92rem); margin: 1.6rem calc(50% - min(50vw - 32px, 46rem)) 0; scroll-margin-block-start: calc(var(--topbar-h, 7rem) + 1rem); text-align: start; }
.sis-heading { margin: 0 0 1rem; font-size: clamp(1.5rem, 2.6vw, 2.2rem); font-weight: 500; line-height: 1.2; }
html:is([lang="ar"], [lang="ur"]) .sis-heading { line-height: 1.5; }
.sis-doors { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr)); gap: 14px; margin: 0; padding: 0; list-style: none; }
.sis-door { display: flex; flex-direction: column; gap: .4rem; box-sizing: border-box; height: 100%; padding: 1.2rem 1.3rem; border: 1px solid var(--rule); border-radius: 18px; background: var(--card); color: var(--fg); text-decoration: none; }
.sis-title { font-size: 1.45rem; font-weight: 500; line-height: 1.25; }
html:is([lang="ar"], [lang="ur"]) .sis-title { line-height: 1.5; }
.sis-lede { color: var(--muted); font-size: 1rem; line-height: 1.5; }
html:is([lang="ar"], [lang="ur"]) .sis-lede { line-height: 1.8; }
.sis-door:hover, .sis-door:focus-visible { border-color: var(--gold); }
.sis-door:hover .sis-title, .sis-door:focus-visible .sis-title { text-decoration: underline; text-underline-offset: .2em; }
.sis-door:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }
@media (max-width: 720px) { .sis { width: auto; margin: 1.4rem 0 0; } .sis-door { border-radius: 14px; } }
@media (forced-colors: active) { .sis-door { border-color: CanvasText; } }
@media print { .sis { display: none; } }
```

### Step 6. Put the block on the landing page

In `site/src/components/Landing.astro` make two edits. Each "Find" text is in the file exactly once.

Edit 1. Find:

```astro
import { EGYPT_IS_LIVE } from "../lib/egypt";
```

Replace with:

```astro
import { EGYPT_IS_LIVE } from "../lib/egypt";
import SistersFront from "./SistersFront.astro";
import { liveSisters } from "../lib/sisters";
```

Edit 2. Find:

```astro
{EGYPT_IS_LIVE && <EgyptFront lang={lang} />}
```

Replace with (one line, no space and no line break between the two parts, so that a closed block leaves no byte behind):

```astro
{EGYPT_IS_LIVE && <EgyptFront lang={lang} />}{liveSisters().length > 0 && <SistersFront lang={lang} />}
```

### Step 7. Put the link in the header

In `site/src/layouts/BaseLayout.astro` make two edits. Each "Find" text is in the file exactly once.

Edit 1. Find:

```astro
import { EGYPT, EGYPT_IS_LIVE } from "../lib/egypt";
```

Replace with:

```astro
import { EGYPT, EGYPT_IS_LIVE } from "../lib/egypt";
import { liveSisters, sistersPath } from "../lib/sisters";
```

Edit 2. Find:

```astro
{EGYPT_IS_LIVE && <a class="chip programme-link" href={EGYPT}>{T.nav.egypt}</a>}
```

Replace with (one line):

```astro
{EGYPT_IS_LIVE && <a class="chip programme-link" href={EGYPT}>{T.nav.egypt}</a>}{liveSisters().length > 0 && <a class="chip programme-link" href={sistersPath(lang)}>{T.nav.sisters}</a>}
```

### Step 8. Put the link in the footer

In `site/src/components/SiteFooter.astro` make two edits. Each "Find" text is in the file exactly once. The second is
inside a very long line: change only the part shown.

Edit 1. Find:

```astro
import { EGYPT, EGYPT_IS_LIVE } from "../lib/egypt";
```

Replace with:

```astro
import { EGYPT, EGYPT_IS_LIVE } from "../lib/egypt";
import { liveSisters, sistersPath } from "../lib/sisters";
```

Edit 2. Find:

```astro
{EGYPT_IS_LIVE && <a href={EGYPT}>{T.nav.egypt}</a>}
```

Replace with (one line):

```astro
{EGYPT_IS_LIVE && <a href={EGYPT}>{T.nav.egypt}</a>}{liveSisters().length > 0 && <a href={sistersPath(lang)}>{T.nav.sisters}</a>}
```

### Step 9. Add the label of the link in seven languages

The key is `nav.sisters`. In each file, inside the block `nav:` near the top, add one line right below the line
`egypt:`. Both lines begin with two spaces.

| File | The line that is there | Add this line right below it |
|---|---|---|
| `i18n/ar.yaml` | `  egypt: مصر` | `  sisters: متاحف البلدان` |
| `i18n/en.yaml` | `  egypt: Egypt` | `  sisters: Country museums` |
| `i18n/ur.yaml` | `  egypt: مصر` | `  sisters: ملکوں کے عجائب گھر` |
| `i18n/fr.yaml` | `  egypt: Égypte` | `  sisters: Musées des pays` |
| `i18n/es.yaml` | `  egypt: Egipto` | `  sisters: Museos de los países` |
| `i18n/tr.yaml` | `  egypt: Mısır` | `  sisters: Ülke müzeleri` |
| `i18n/id.yaml` | `  egypt: Mesir` | `  sisters: Museum per negara` |

### Step 10. Add the texts of the block in seven languages

In each file, find the one line that begins with
`# How to use each view of the graph (/<lang>/graph/views/<view>/)`. It stands right after the block `egypt_front:` and
an empty line. Insert the block for that language above it, then one empty line. Do not change `egypt_front:`.

In `i18n/fr.yaml` the space before each colon after "nos jours" is a no-break space (U+00A0), as in Egypt's French
text. Copy it as it is.

`i18n/ar.yaml`

```yaml
# The country museums on the landing page (SistersFront.astro) and nothing else. Each museum is a site of its own
# (<slug>.islam.museum) and is shown only while its switch is on in site/src/lib/sisters.ts.
sisters_front:
  title: "متاحف البلدان"
  turkey:
    title: "تركيا"
    lede: "متحف لتاريخ تركيا كله، من أوائل سكانها إلى اليوم: عصورها وولاياتها ومدنها وقراها."
  iraq:
    title: "العراق"
    lede: "متحف لتاريخ العراق كله، من أوائل سكانه إلى اليوم: عصوره ومحافظاته ومدنه وقراه."
  syria:
    title: "سوريا"
    lede: "متحف لتاريخ سوريا كله، من أوائل سكانها إلى اليوم: عصورها ومحافظاتها ومدنها وقراها."
  indonesia:
    title: "إندونيسيا"
    lede: "متحف لتاريخ إندونيسيا كله، من أوائل سكانها إلى اليوم: عصورها ومقاطعاتها ومدنها وقراها."
  pakistan:
    title: "باكستان"
    lede: "متحف لتاريخ باكستان كله، من أوائل سكانها إلى اليوم: عصورها وأقاليمها ومدنها وقراها."
  yemen:
    title: "اليمن"
    lede: "متحف لتاريخ اليمن كله، من أوائل سكانه إلى اليوم: عصوره ومحافظاته ومدنه وقراه."
  sudan:
    title: "السودان"
    lede: "متحف لتاريخ السودان كله، من أوائل سكانه إلى اليوم: عصوره وولاياته ومدنه وقراه."
  algeria:
    title: "الجزائر"
    lede: "متحف لتاريخ الجزائر كله، من أوائل سكانها إلى اليوم: عصورها وولاياتها ومدنها وقراها."
```

`i18n/en.yaml`

```yaml
# The country museums on the landing page (SistersFront.astro) and nothing else. Each museum is a site of its own
# (<slug>.islam.museum) and is shown only while its switch is on in site/src/lib/sisters.ts.
sisters_front:
  title: "The country museums"
  turkey:
    title: "Turkey"
    lede: "A museum of the whole history of Turkey, from its first people to today: its periods, its provinces, its towns and its villages."
  iraq:
    title: "Iraq"
    lede: "A museum of the whole history of Iraq, from its first people to today: its periods, its governorates, its towns and its villages."
  syria:
    title: "Syria"
    lede: "A museum of the whole history of Syria, from its first people to today: its periods, its governorates, its towns and its villages."
  indonesia:
    title: "Indonesia"
    lede: "A museum of the whole history of Indonesia, from its first people to today: its periods, its provinces, its towns and its villages."
  pakistan:
    title: "Pakistan"
    lede: "A museum of the whole history of Pakistan, from its first people to today: its periods, its provinces and territories, its towns and its villages."
  yemen:
    title: "Yemen"
    lede: "A museum of the whole history of Yemen, from its first people to today: its periods, its governorates, its towns and its villages."
  sudan:
    title: "Sudan"
    lede: "A museum of the whole history of Sudan, from its first people to today: its periods, its states, its towns and its villages."
  algeria:
    title: "Algeria"
    lede: "A museum of the whole history of Algeria, from its first people to today: its periods, its provinces, its towns and its villages."
```

`i18n/ur.yaml`

```yaml
# The country museums on the landing page (SistersFront.astro) and nothing else. Each museum is a site of its own
# (<slug>.islam.museum) and is shown only while its switch is on in site/src/lib/sisters.ts.
sisters_front:
  title: "ملکوں کے عجائب گھر"
  turkey:
    title: "ترکیہ"
    lede: "ترکیہ کی پوری تاریخ کا عجائب گھر، اس کے پہلے باشندوں سے آج تک: اس کے ادوار، صوبے، شہر اور گاؤں۔"
  iraq:
    title: "عراق"
    lede: "عراق کی پوری تاریخ کا عجائب گھر، اس کے پہلے باشندوں سے آج تک: اس کے ادوار، گورنریٹ، شہر اور گاؤں۔"
  syria:
    title: "شام"
    lede: "شام کی پوری تاریخ کا عجائب گھر، اس کے پہلے باشندوں سے آج تک: اس کے ادوار، گورنریٹ، شہر اور گاؤں۔"
  indonesia:
    title: "انڈونیشیا"
    lede: "انڈونیشیا کی پوری تاریخ کا عجائب گھر، اس کے پہلے باشندوں سے آج تک: اس کے ادوار، صوبے، شہر اور گاؤں۔"
  pakistan:
    title: "پاکستان"
    lede: "پاکستان کی پوری تاریخ کا عجائب گھر، اس کے پہلے باشندوں سے آج تک: اس کے ادوار، صوبے، علاقے، شہر اور گاؤں۔"
  yemen:
    title: "یمن"
    lede: "یمن کی پوری تاریخ کا عجائب گھر، اس کے پہلے باشندوں سے آج تک: اس کے ادوار، گورنریٹ، شہر اور گاؤں۔"
  sudan:
    title: "سوڈان"
    lede: "سوڈان کی پوری تاریخ کا عجائب گھر، اس کے پہلے باشندوں سے آج تک: اس کے ادوار، ریاستیں، شہر اور گاؤں۔"
  algeria:
    title: "الجزائر"
    lede: "الجزائر کی پوری تاریخ کا عجائب گھر، اس کے پہلے باشندوں سے آج تک: اس کے ادوار، صوبے، شہر اور گاؤں۔"
```

`i18n/fr.yaml`

```yaml
# The country museums on the landing page (SistersFront.astro) and nothing else. Each museum is a site of its own
# (<slug>.islam.museum) and is shown only while its switch is on in site/src/lib/sisters.ts.
sisters_front:
  title: "Les musées des pays"
  turkey:
    title: "Turquie"
    lede: "Un musée de toute l’histoire de la Turquie, de ses premiers habitants jusqu’à nos jours : ses époques, ses provinces, ses villes et ses villages."
  iraq:
    title: "Irak"
    lede: "Un musée de toute l’histoire de l’Irak, de ses premiers habitants jusqu’à nos jours : ses époques, ses gouvernorats, ses villes et ses villages."
  syria:
    title: "Syrie"
    lede: "Un musée de toute l’histoire de la Syrie, de ses premiers habitants jusqu’à nos jours : ses époques, ses gouvernorats, ses villes et ses villages."
  indonesia:
    title: "Indonésie"
    lede: "Un musée de toute l’histoire de l’Indonésie, de ses premiers habitants jusqu’à nos jours : ses époques, ses provinces, ses villes et ses villages."
  pakistan:
    title: "Pakistan"
    lede: "Un musée de toute l’histoire du Pakistan, de ses premiers habitants jusqu’à nos jours : ses époques, ses provinces et territoires, ses villes et ses villages."
  yemen:
    title: "Yémen"
    lede: "Un musée de toute l’histoire du Yémen, de ses premiers habitants jusqu’à nos jours : ses époques, ses gouvernorats, ses villes et ses villages."
  sudan:
    title: "Soudan"
    lede: "Un musée de toute l’histoire du Soudan, de ses premiers habitants jusqu’à nos jours : ses époques, ses États, ses villes et ses villages."
  algeria:
    title: "Algérie"
    lede: "Un musée de toute l’histoire de l’Algérie, de ses premiers habitants jusqu’à nos jours : ses époques, ses wilayas, ses villes et ses villages."
```

`i18n/es.yaml`

```yaml
# The country museums on the landing page (SistersFront.astro) and nothing else. Each museum is a site of its own
# (<slug>.islam.museum) and is shown only while its switch is on in site/src/lib/sisters.ts.
sisters_front:
  title: "Los museos de los países"
  turkey:
    title: "Turquía"
    lede: "Un museo de toda la historia de Turquía, desde sus primeros habitantes hasta hoy: sus épocas, sus provincias, sus ciudades y sus pueblos."
  iraq:
    title: "Irak"
    lede: "Un museo de toda la historia de Irak, desde sus primeros habitantes hasta hoy: sus épocas, sus gobernaciones, sus ciudades y sus pueblos."
  syria:
    title: "Siria"
    lede: "Un museo de toda la historia de Siria, desde sus primeros habitantes hasta hoy: sus épocas, sus gobernaciones, sus ciudades y sus pueblos."
  indonesia:
    title: "Indonesia"
    lede: "Un museo de toda la historia de Indonesia, desde sus primeros habitantes hasta hoy: sus épocas, sus provincias, sus ciudades y sus pueblos."
  pakistan:
    title: "Pakistán"
    lede: "Un museo de toda la historia de Pakistán, desde sus primeros habitantes hasta hoy: sus épocas, sus provincias y territorios, sus ciudades y sus pueblos."
  yemen:
    title: "Yemen"
    lede: "Un museo de toda la historia de Yemen, desde sus primeros habitantes hasta hoy: sus épocas, sus gobernaciones, sus ciudades y sus pueblos."
  sudan:
    title: "Sudán"
    lede: "Un museo de toda la historia de Sudán, desde sus primeros habitantes hasta hoy: sus épocas, sus estados, sus ciudades y sus pueblos."
  algeria:
    title: "Argelia"
    lede: "Un museo de toda la historia de Argelia, desde sus primeros habitantes hasta hoy: sus épocas, sus provincias, sus ciudades y sus pueblos."
```

`i18n/tr.yaml`

```yaml
# The country museums on the landing page (SistersFront.astro) and nothing else. Each museum is a site of its own
# (<slug>.islam.museum) and is shown only while its switch is on in site/src/lib/sisters.ts.
sisters_front:
  title: "Ülke müzeleri"
  turkey:
    title: "Türkiye"
    lede: "İlk sakinlerinden bugüne Türkiye’nin bütün tarihini anlatan bir müze: dönemleri, illeri, şehirleri ve köyleri."
  iraq:
    title: "Irak"
    lede: "İlk sakinlerinden bugüne Irak’ın bütün tarihini anlatan bir müze: dönemleri, valilikleri, şehirleri ve köyleri."
  syria:
    title: "Suriye"
    lede: "İlk sakinlerinden bugüne Suriye’nin bütün tarihini anlatan bir müze: dönemleri, valilikleri, şehirleri ve köyleri."
  indonesia:
    title: "Endonezya"
    lede: "İlk sakinlerinden bugüne Endonezya’nın bütün tarihini anlatan bir müze: dönemleri, eyaletleri, şehirleri ve köyleri."
  pakistan:
    title: "Pakistan"
    lede: "İlk sakinlerinden bugüne Pakistan’ın bütün tarihini anlatan bir müze: dönemleri, eyaletleri ve bölgeleri, şehirleri ve köyleri."
  yemen:
    title: "Yemen"
    lede: "İlk sakinlerinden bugüne Yemen’in bütün tarihini anlatan bir müze: dönemleri, valilikleri, şehirleri ve köyleri."
  sudan:
    title: "Sudan"
    lede: "İlk sakinlerinden bugüne Sudan’ın bütün tarihini anlatan bir müze: dönemleri, eyaletleri, şehirleri ve köyleri."
  algeria:
    title: "Cezayir"
    lede: "İlk sakinlerinden bugüne Cezayir’in bütün tarihini anlatan bir müze: dönemleri, vilayetleri, şehirleri ve köyleri."
```

`i18n/id.yaml`

```yaml
# The country museums on the landing page (SistersFront.astro) and nothing else. Each museum is a site of its own
# (<slug>.islam.museum) and is shown only while its switch is on in site/src/lib/sisters.ts.
sisters_front:
  title: "Museum per negara"
  turkey:
    title: "Turki"
    lede: "Museum tentang seluruh sejarah Turki, dari penduduk pertamanya hingga hari ini: periode, provinsi, kota, dan desanya."
  iraq:
    title: "Irak"
    lede: "Museum tentang seluruh sejarah Irak, dari penduduk pertamanya hingga hari ini: periode, kegubernuran, kota, dan desanya."
  syria:
    title: "Suriah"
    lede: "Museum tentang seluruh sejarah Suriah, dari penduduk pertamanya hingga hari ini: periode, kegubernuran, kota, dan desanya."
  indonesia:
    title: "Indonesia"
    lede: "Museum tentang seluruh sejarah Indonesia, dari penduduk pertamanya hingga hari ini: periode, provinsi, kota, dan desanya."
  pakistan:
    title: "Pakistan"
    lede: "Museum tentang seluruh sejarah Pakistan, dari penduduk pertamanya hingga hari ini: periode, provinsi, wilayah, kota, dan desanya."
  yemen:
    title: "Yaman"
    lede: "Museum tentang seluruh sejarah Yaman, dari penduduk pertamanya hingga hari ini: periode, kegubernuran, kota, dan desanya."
  sudan:
    title: "Sudan"
    lede: "Museum tentang seluruh sejarah Sudan, dari penduduk pertamanya hingga hari ini: periode, negara bagian, kota, dan desanya."
  algeria:
    title: "Aljazair"
    lede: "Museum tentang seluruh sejarah Aljazair, dari penduduk pertamanya hingga hari ini: periode, provinsi, kota, dan desanya."
```

Right result: this command prints seven lines, each ending in `18`:

```sh
node -e 'const y=require("yaml"),f=require("fs");for(const l of ["ar","en","ur","fr","es","tr","id"]){const d=y.parse(f.readFileSync(`i18n/${l}.yaml`,"utf8")),s=d.sisters_front;console.log(l,[d.nav.sisters,s.title,...Object.values(s).filter(v=>typeof v==="object").flatMap(v=>[v.title,v.lede])].filter(Boolean).length)}'
```

### Step 11. Tell the deploy check about the new file

In `tools/deploy/shell-paths.list`, which names the files that change every page, find the line:

```text
site/src/lib/egypt.ts
```

Add right below it:

```text
site/src/lib/sisters.ts
```

### Step 12. Tell the browser check about the new link

In `tools/site-audit/browser-regressions.mjs` make three edits. Each "Find" text is in the file exactly once.

Edit 1. Find the line that begins with `  const egyptIsLive = `. Add this line right below it:

```js
  const sistersAreLive = /^  \{ slug: "[a-z]+", live: true \},$/m.test(await fs.readFile(new URL('../../site/src/lib/sisters.ts', import.meta.url), 'utf8'));
```

Edit 2. Find:

```js
      // The Egypt link is expected only while its switch is on (site/src/lib/egypt.ts).
```

Replace with:

```js
      // The Egypt link is expected only while its switch is on (site/src/lib/egypt.ts), and the link to the country
      // museums only while at least one of theirs is (site/src/lib/sisters.ts).
```

Edit 3. Find:

```js
...(egyptIsLive ? ['https://egypt.islam.museum/'] : [])]
```

Replace with:

```js
...(egyptIsLive ? ['https://egypt.islam.museum/'] : []), ...(sistersAreLive ? [`/${lang}/#country-museums`] : [])]
```

Right result: `node --check tools/site-audit/browser-regressions.mjs` prints nothing.

### Step 13. Add the test

Create `scripts/sisters-front.test.ts`

```ts
// The museum's doors to the eight country museums (founder's instruction, December 2026): one block right below the Egypt
// banner on the landing page, and one link to it in the header and one in the footer of every page. Each museum is a site
// of its own with a switch of its own in site/src/lib/sisters.ts. This guards the website's side: with every switch off
// nothing of it is on any page; with one on, that door alone; with all on, eight doors in the fixed order.
//
// The landing pages are rendered here for real, from the same page files the build uses, at / (Arabic) and at /<lang>/ for
// all seven languages. The test sets the switches in memory; the file on disk is never changed. The pages read the compiled
// graph and the time browser's data, which the test job does not always build, so what is missing is built first.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8").replace(/\r\n/g, "\n");
const LANGS = ["ar", "en", "ur", "fr", "es", "tr", "id"];
const ORDER = ["turkey", "iraq", "syria", "indonesia", "pakistan", "yemen", "sudan", "algeria"];
const PAGES = [{ url: "/", lang: "ar" }, ...LANGS.map((lang) => ({ url: `/${lang}/`, lang }))];
const strings = Object.fromEntries(LANGS.map((lang) => [lang, parse(read(`i18n/${lang}.yaml`))])) as Record<string, any>;
const lib = read("site/src/lib/sisters.ts"), block = read("site/src/components/SistersFront.astro"), css = read("site/src/components/sisters-front.css");
const landing = read("site/src/components/Landing.astro"), layout = read("site/src/layouts/BaseLayout.astro"), footer = read("site/src/components/SiteFooter.astro");

let server: any, container: any, sisters: { SISTERS: { slug: string; live: boolean }[] };
beforeAll(async () => {
  if (!existsSync(join(root, ".cache", "graph.json"))) execSync("npm run graph", { cwd: root, stdio: "inherit" });
  if (!existsSync(join(root, ".cache", "time-browser", "explorer.json"))) execSync("npx tsx scripts/time-browser.ts && npx tsx scripts/time-browser-explorer.ts", { cwd: root, stdio: "inherit" });
  // Astro and its own Vite live in site/node_modules, not in the root's.
  const site = createRequire(join(root, "site", "package.json"));
  const load = (name: string) => import(pathToFileURL(site.resolve(name)).href);
  const { getViteConfig } = await load("astro/config");
  const { createServer } = await load("vite");
  const settings = { server: { middlewareMode: true, watch: null, ws: false }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true, include: [] } };
  server = await createServer(await getViteConfig(settings, { root: join(root, "site") })({ mode: "production", command: "serve" }));
  container = await (await server.ssrLoadModule("astro/container")).experimental_AstroContainer.create();
  sisters = await server.ssrLoadModule("/src/lib/sisters.ts");
}, 900_000);
afterAll(async () => { await server?.close(); });

/** The landing page at `url`, rendered with exactly the switches in `on` turned on. */
async function page(url: string, lang: string, on: string[]): Promise<string> {
  for (const s of sisters.SISTERS) s.live = on.includes(s.slug);
  const file = url === "/" ? "/src/pages/index.astro" : "/src/pages/[lang]/index.astro";
  const { default: Page } = await server.ssrLoadModule(file);
  return container.renderToString(Page, { params: { lang }, props: { lang }, partial: false });
}
const text = (html: string) => html.replace(/<[^>]+>/g, "").trim();
/** The doors of the block, in page order: the address, the title and the line of each. */
const doors = (html: string) => [...html.matchAll(/<a class="sis-door" href="([^"]+)" rel="noopener"[^>]*>(<span class="sis-title[\s\S]*?<\/span>)(<span class="sis-lede[\s\S]*?<\/span>)<\/a>/g)].map((m) => [m[1], text(m[2]!), text(m[3]!)]);
const expected = (lang: string, on: string[]) => on.map((slug) => [`https://${slug}.islam.museum/`, strings[lang].sisters_front[slug].title, strings[lang].sisters_front[slug].lede]);
/** The labels of the links that lead to the block. */
const linksTo = (html: string, lang: string) => [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].filter((m) => m[1]!.includes(`href="/${lang}/#country-museums"`)).map((m) => ({ header: m[1]!.includes("programme-link"), label: text(m[2]!) }));

describe("the doors to the country museums, on the rendered landing pages", () => {
  for (const { url, lang } of PAGES) {
    it(`${url}: with every switch off, no trace of the block and no link`, async () => {
      const html = await page(url, lang, []);
      expect(html).toContain(`<html lang="${lang}"`);
      expect(html).toContain('id="museum-learning"');
      expect(html).not.toMatch(/country-museums|class="sis\b|sis-/);
      expect(html).not.toContain(strings[lang].sisters_front.title);
      for (const slug of ORDER) expect(html, slug).not.toContain(`https://${slug}.islam.museum`);
    });

    it(`${url}: with one switch on, that door alone, and the header and footer links`, async () => {
      const html = await page(url, lang, ["syria"]);
      expect(doors(html)).toEqual(expected(lang, ["syria"]));
      expect(html.match(/id="country-museums"/g)).toHaveLength(1);
      expect(linksTo(html, lang)).toEqual(expect.arrayContaining([{ header: true, label: strings[lang].nav.sisters }, { header: false, label: strings[lang].nav.sisters }]));
      expect(linksTo(html, lang)).toHaveLength(2);
      for (const slug of ORDER) if (slug !== "syria") expect(html, slug).not.toContain(`https://${slug}.islam.museum`);
    });

    it(`${url}: with all switches on, eight doors in the fixed order`, async () => {
      const html = await page(url, lang, ORDER);
      expect(doors(html)).toEqual(expected(lang, ORDER));
      expect(html.match(/id="country-museums"/g)).toHaveLength(1);
      expect(linksTo(html, lang)).toHaveLength(2);
    });
  }
});

describe("the doors to the country museums, in the source", () => {
  it("writes the addresses, the order and the eight switches in one place", () => {
    expect([...lib.matchAll(/^  \{ slug: "([a-z]+)", live: (?:true|false) \},$/gm)].map((m) => m[1])).toEqual(ORDER);
    for (const source of [landing, layout, footer, block]) for (const slug of ORDER) expect(source).not.toContain(`${slug}.islam.museum`);
  });

  it("stands right after Egypt's banner and Egypt's links, with no space between", () => {
    expect(landing.split("{EGYPT_IS_LIVE && <EgyptFront lang={lang} />}{liveSisters().length > 0 && <SistersFront lang={lang} />}")).toHaveLength(2);
    expect(layout.split('{T.nav.egypt}</a>}{liveSisters().length > 0 && <a class="chip programme-link" href={sistersPath(lang)}>{T.nav.sisters}</a>}')).toHaveLength(2);
    expect(footer.split("{T.nav.egypt}</a>}{liveSisters().length > 0 && <a href={sistersPath(lang)}>{T.nav.sisters}</a>}")).toHaveLength(2);
  });

  it("is plain links that fetch nothing, laid out for both directions", () => {
    expect(block).not.toMatch(/<img|<picture|<script|<image\b|<form|<iframe|url\(|fetch\(/);
    expect(css).not.toMatch(/url\(|@import|https?:|animation|transition|@keyframes/);
    expect(css).not.toMatch(/\b(?:margin|padding|border|inset)-(?:left|right)\b|text-align: (?:left|right)|[{;] *(?:left|right):/);
    for (const sheet of ["global", "museum-ui", "museum-layout"]) expect(read(`site/src/styles/${sheet}.css`), sheet).not.toMatch(/\.sis\b/);
  });

  it("has the same keys in all seven languages, and states no number", () => {
    for (const lang of LANGS) {
      const s = strings[lang].sisters_front;
      expect(Object.keys(s), lang).toEqual(["title", ...ORDER]);
      for (const slug of ORDER) expect(Object.keys(s[slug]), `${lang} ${slug}`).toEqual(["title", "lede"]);
      for (const slug of ORDER) expect(s[slug].lede.length, `${lang} ${slug}`).toBeGreaterThan(40);
      expect(JSON.stringify(s), lang).not.toMatch(/\p{Nd}/u);
      expect(strings[lang].nav.sisters.length, lang).toBeGreaterThan(5);
    }
  });
});
```

The test draws the real landing page at `/` (Arabic) and at `/ar/`, `/en/`, `/ur/`, `/fr/`, `/es/`, `/tr/` and `/id/`.
It turns the switches on in memory only. It never writes to `sisters.ts`.

Then run it with the tests of its neighbours:

```sh
npx vitest run scripts/sisters-front.test.ts scripts/egypt-front.test.ts scripts/ask-front.test.ts scripts/theory-front.test.ts scripts/school-front.test.ts scripts/university-front.test.ts scripts/shell-impact.test.ts
```

Right result: 7 test files pass, and `scripts/sisters-front.test.ts` has 28 tests. If a neighbour's test fails, one of
your edits in steps 6 to 8 is not exact. Correct the edit, never the test.

### Step 14. Add the release note

Create `canary.d/<today>-country-museum-doors.md`. Put the date of the day in place of `<today>`, in the form
`2026-12-31`.

```markdown
---
bump: minor
---

### Added
- Doors to eight more sister museums, one each for Turkey, Iraq, Syria, Indonesia, Pakistan, Yemen, Sudan and Algeria,
  each a museum of its own at its own address. They stand in one block on the front page, right below the door to the
  museum of Egypt, and one "Country museums" link at the top and the bottom of every page leads there, in all seven
  languages. Each door has a switch of its own and stays closed until its museum is open. All eight are closed today,
  so nothing new shows yet.

### Tests
- 28 new tests render the front page at its bare address and in all seven languages. They hold that nothing shows while
  every door is closed, that one open door shows alone with the right address and name, and that eight open doors keep
  their order. The browser check of the home page expects the new link in the header only while a door is open.
```

Right result: `npm run canary:check` says "no problems".

### Step 15. Look at it with all eight doors open

1. In `site/src/lib/sisters.ts` change `live: false` to `live: true` on all eight lines. This is for this step only.
2. Run `npm run dev`. It compiles the data first, then serves the site. Use the address that it prints.
3. Open `/` and `/en/` at a width of 1280 and of 390 pixels. Take four pictures into
   `/Volumes/country-build/work/e-20/pictures/`, a folder outside the clone.
4. Stop the server. Change all eight lines back to `live: false`.

If a browser that prefers another language opens `/`, the site moves it to that language. Set the browser's language
to Arabic for `/`.

Right result, on all four: the block stands right below Egypt's banner with eight doors in the order of the list; the
Arabic page reads from the right; the page does not scroll sideways; the header link moves the page to the block and
the heading is not hidden under the header. And at the end `grep -c "live: false" site/src/lib/sisters.ts` prints `8`
and `grep -c "live: true" site/src/lib/sisters.ts` prints `0`.

### Step 16. Run the checks of the repository

One full build at a time runs on this Mac. Make sure that no other session is building. Then run, in this order:

```sh
npm run validate
npm test
npm run sample:routes -- --base origin/main
SAMPLE_BUILD=1 npm run build
```

`SAMPLE_BUILD=1` builds every kind of page and a sample of the record pages. It is the build that the repository's own
pull request check runs.

Right result: `validate` reports 0 errors, all tests pass, and the build ends without an error.

Then check the built pages, with all switches off:

```sh
for p in index ar/index en/index ur/index fr/index es/index tr/index id/index; do
  test -s "dist/$p.html" && ! grep -qE 'country-museums|class="sis|(turkey|iraq|syria|indonesia|pakistan|yemen|sudan|algeria)\.islam\.museum' "dist/$p.html" && echo "$p clean"
done
```

Right result: eight lines, from `index clean` (the address `/`) to `id/index clean`.

Do not run these, and say so in the pull request: the full build without `SAMPLE_BUILD`, and
`tools/site-audit/browser-regressions.mjs`, `npm run axe` and Lighthouse on this Mac. The check named Validate runs the
last three on GitHub.

### Step 17. Have the texts read

Give the seven blocks of step 10, the table of step 9 and the table "Values to check" below to a fresh agent that did
not write them. Give it Egypt's texts (`egypt_front` in the same files) as the model of tone. Ask for wrong grammar,
a wrong country name, a wrong word for the parts of the country, and any claim that goes beyond Egypt's pattern.

Correct a value only when the reader shows a mistake of grammar or spelling. For a matter of taste, leave the value and
list the remark in the pull request. After a correction, run step 13's command again.

### Step 18. Commit

```sh
git fetch origin && git merge origin/main
git status --short
```

If the merge reports a conflict, keep both sides. If that is not possible, stop and write the question.
`git status --short` must show only the 17 files of this order. Then name each file; never use `git add -A`:

```sh
git add site/src/lib/sisters.ts site/src/components/SistersFront.astro site/src/components/sisters-front.css \
  scripts/sisters-front.test.ts canary.d/*-country-museum-doors.md \
  i18n/ar.yaml i18n/en.yaml i18n/ur.yaml i18n/fr.yaml i18n/es.yaml i18n/tr.yaml i18n/id.yaml \
  site/src/components/Landing.astro site/src/layouts/BaseLayout.astro site/src/components/SiteFooter.astro \
  tools/deploy/shell-paths.list tools/site-audit/browser-regressions.mjs
git commit
```

The message:

```text
feat(site): doors to eight country museums, all closed, in seven languages

One block on the landing page right below the Egypt banner, and one link to it in the header and the
footer. The addresses and the eight switches are in site/src/lib/sisters.ts; every switch is off.

While every switch is off, the pages stay the same. The first door that opens rewrites every page at
the next deploy, because the header and the footer are on every page.

AI-Agent: <the tool you run in, for example Claude Code>
AI-Model: <your exact model name, or unknown>
AI-Editor: <the program it runs in, for example Claude desktop app, or unknown>
```

Fill the last three lines truthfully. If your session has a `Co-Authored-By` line for commits, put it right after them.

If the merge brought new commits, run `npm run validate && npm test` again before you push.

### Step 19. Open the pull request

Write the text below to `/Volumes/country-build/work/e-20/pr-body.md`. Tick a box (`[x]`) only when the command ran on
the final state and gave the right result. Fill each `<…>` with what the tools showed.

```markdown
## What this changes
One block on the landing page, "The country museums", right below the banner of egypt.islam.museum, and one "Country museums" link beside Egypt in the header and the footer. The block has a door for each of eight sister museums: Turkey, Iraq, Syria, Indonesia, Pakistan, Yemen, Sudan and Algeria. The addresses and the eight switches are in `site/src/lib/sisters.ts`. **All eight switches are off**, so no page shows anything of it. To open a door, change `false` to `true` on that museum's line.

Approved proposal (the founder's words, `docs/ai-change-gates.md` §1):

> one work order for all eight doors on islam.museum like PR 11990, seven languages. The address / is Arabic and English is /en/, so test both. Leave the merge to me.

Risk: `non-impacting`. It touches `BaseLayout.astro`, which §3 names under the privacy posture, but adds only plain links: no cookie, form, script, network call or analytics, and no change to a count, a licence or a published language.

**The founder merges this pull request. No agent merges it.**

## Sources
None: no record and no historical content changes. Each line describes the new museum itself and claims no number and no date.

## Checklist
- [ ] `npm run validate`: <errors> errors
- [ ] `npm test`: <passed> passed, <failed> failed
- [ ] `SAMPLE_BUILD=1 npm run build` ends without an error, and the built pages at `/`, `/ar/`, `/en/`, `/ur/`, `/fr/`, `/es/`, `/tr/` and `/id/` hold no trace of the block
- [ ] The 28 tests of this feature (`scripts/sisters-front.test.ts`) and the six of the Egypt door pass
- [ ] Release note added in this same commit: `canary.d/<today>-country-museum-doors.md`
- [ ] Dates carry sources; nothing invented: no dated content here
- [ ] Sensitivity check: no picture, no figure of any person
- [ ] AI-assisted: disclosed, with the `AI-Agent:` / `AI-Model:` / `AI-Editor:` trailers
- [ ] i18n: the seven language files each have the same 18 new values. No native speaker has read the wording
- [ ] Layout check with all eight doors open, at `/` and `/en/`, 1280 and 390 pixels wide

## Notes
**Not run on this machine:** the full build without `SAMPLE_BUILD`, the browser regressions, axe and Lighthouse. The Validate check runs the last three on GitHub, with the switches off.

**`/ar/`, not `/`.** The links on the Arabic pages lead to `/ar/#country-museums`. The site serves the same Arabic page at `/` and `/ar/`, writes `/ar/` in its own links, and moves a browser that prefers another language away from `/`.

**Urdu.** The pull request template leaves Urdu to the founder. `AGENTS.md` asks for all seven languages in the same change, and so did the founder, so the Urdu texts are included and flagged here for reading.

**What the second reader found:** <the findings, and what was corrected>

**Values to check:** <paste the table "Values to check" of the order>
```

Then:

```sh
git push origin HEAD:wo/e-20-country-museum-doors
gh pr create -R amado2k5/islam-museum --base main --head wo/e-20-country-museum-doors \
  --title "feat(site): doors to eight country museums, all closed, in seven languages" \
  --body-file /Volumes/country-build/work/e-20/pr-body.md
gh pr checks wo/e-20-country-museum-doors -R amado2k5/islam-museum --watch
```

Right result: the pull request is open against `main`, and the four jobs of Validate (`test`, `build`, `shell-impact`,
`release-note`) pass. The job `build` took about two hours and twenty minutes for pull request 11990. The job
`shell-impact` adds the label `rewrites-all-pages` by itself: that is expected.

**Stop here. Do not merge.** Do not turn on automatic merging. Do not start a deploy.

### Values to check

These values are right as far as the writer of this order knows, but less sure than the rest.

| Language | Value | Why it is less sure |
|---|---|---|
| Arabic | `متاحف البلدان` (heading and link) | A new phrase. `متاحف الدول` is also possible |
| Arabic | `ولاياتها` for Turkey, `مقاطعاتها` for Indonesia | Arabic writers also use `محافظات` for both |
| Arabic | `أقاليمها` for Pakistan | Chosen because it covers provinces and territories; no word says both exactly |
| English | `Turkey` | The usual name in the English press; the state itself asks for `Türkiye` |
| Urdu | `شام` for Syria | The usual Urdu name, but `data/place/syria.yaml` of islam.museum has `سوریہ` |
| Urdu | `ترکیہ` for Turkey | The name in today's press and in `data/place/turkey.yaml`; older texts have `ترکی` |
| Urdu | `ریاستیں` for Sudan, `صوبے، علاقے` for Pakistan | The grammar of the list after `اس کے` needs a native reader |
| Urdu | `ملکوں کے عجائب گھر` (heading and link) | A new phrase |
| French | `wilayas` for Algeria, `États` for Sudan | `wilayas` is the word used in Algeria; a reader elsewhere may expect `provinces` |
| Spanish | `gobernaciones` for Iraq, Syria and Yemen | Follows Egypt's text; the press also writes `provincias` |
| Turkish | `valilikleri` for Iraq, Syria and Yemen | Follows Egypt's text; the word also means the governor's office |
| Turkish | `eyaletleri` for Indonesia, Pakistan and Sudan, `vilayetleri` for Algeria | Usage differs between writers |
| Indonesian | `Museum per negara` (heading and link) | A new phrase. `Museum Negara` was avoided: it means a national museum |
| Indonesian | `Turki` | The usual name in the press; official texts also have `Turkiye` |
| Indonesian | `provinsi, wilayah` for Pakistan | The word for territories needs a native reader |

## Rules of this order

- **The founder merges.** `AGENTS.md` of islam.museum says that agents merge their own pull requests. For this one the
  founder said "Leave the merge to me", and that decides.
- **No deploy**, of any kind, by any route.
- **All eight switches are off** in the commit.
- **Egypt stays as it is.** Only the shared lines named in steps 6 to 12 change, and only by adding.
- **Plain links only.** No cookie, form, script, network call, analytics or count. No picture.
- **Right to left.** The style uses only words such as `inline` and `start`, never `left` or `right`. No text of the
  block holds a Latin address, so nothing has to be isolated. If a later change adds one to an Arabic or Urdu text, it
  goes inside `<bdi>`.
- **No language is claimed.** Egypt's banner says that its museum is in English only. These texts do not say in which
  language a museum is, and the links have no `hreflang` (the attribute that names the language of a target), because
  that is not known before a museum is live.
- **Never weaken a test or a check** to make it pass.
- **Nothing else is repaired.** `data/place/turkey.yaml` has the Spanish label "Pavo", which is the bird; the country is
  "Turquía". It is outside this order. Name it in the report and leave the file alone.

## Done when

- `gh pr view wo/e-20-country-museum-doors -R amado2k5/islam-museum --json state,files` shows `OPEN` and 17 files.
- The four jobs of Validate have passed on the last commit.
- `git grep -c "live: false" HEAD -- site/src/lib/sisters.ts` ends in `:8`, and
  `git grep "live: true" HEAD -- site/src/lib/sisters.ts` prints nothing.
- `npx vitest run scripts/sisters-front.test.ts` reports 28 passed.
- The eight built pages of step 16 are clean, `/` and `/en/` among them.
- `git diff origin/main...HEAD --stat` names none of Egypt's four files.
- The second reader's findings are in the pull request.
- The pull request is not merged.

## Hand back

The report says, in this order:

1. The address of the pull request, and that it waits for the founder's merge.
2. The result of each command of step 16, with its numbers, and the commands that were not run.
3. What the second reader found and what was corrected.
4. The table "Values to check".
5. The Spanish label in `data/place/turkey.yaml`.
6. This note for the founder:

> To open a door on the day a museum is live, change one line in `site/src/lib/sisters.ts`. For Turkey, for example,
> `{ slug: "turkey", live: false },` becomes `{ slug: "turkey", live: true },`. The first open door also shows the block
> and the two links. The repository asks for a release note with every change, so the same commit needs a small new file
> `canary.d/<date>-open-turkey-museum.md` with these two lines: `### Added` and
> `- The museum of Turkey is open, and its door is on the front page.` Before you open a door, read its line on the
> block: it must be true of the museum on that day. The door shows after your next deploy. The
> first door writes every page again, because of the header and the footer; a further door changes only the front pages.

Write the state of the order ("in review", with the number of the pull request) into `docs/work-orders/STATE.md` of
`amado2k5/museum-engine`. The numbers of step 16 go into the pull request and into no other file.
