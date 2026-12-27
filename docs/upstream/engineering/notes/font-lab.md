# Font lab: character coverage of open-licence typefaces

Run: Sat Dec 26 2026 10:36:36 GMT-0500 (Eastern Standard Time)
fontkit 3.1.1, Node 25.4.0. Fonts from the npm registry (@fontsource, @fontsource-variable), in `/Volumes/country-build/scratch/fonts/node_modules`.
Script: `/Volumes/country-build/scratch/fonts/measure.mjs` (package list: `/Volumes/country-build/scratch/fonts/packages.json`, from `resolve.mjs`).
Run again: `cd /Volumes/country-build/scratch/fonts && node measure.mjs`

## Not tested, and limits
- Nothing was rendered in a browser. "Covered" means the code point is in a font file's character map. Combining-mark placement, Arabic joining and positioning, Nastaliq layout and conjunct shaping were not tested.
- Coverage is of the fontsource woff2 subsets, not the upstream font releases: a character "missing" here may exist in the maker's original font.
- Coverage is of the 400 normal files only. Italic and other weights were not measured.
- tnum: the feature tag is present in some 400 subset file; its effect on the digits was not rendered.
- The eight museum tables show EXTRA missing characters; COMMON missing characters are listed once, in the first table.
- "Bytes": `400` is the static regular latin + latin-ext files; `var X` is the variable latin + latin-ext upright files of variant X. Files of other subsets are not counted.
- Packages absent from fontsource: none.
- Errors printed by the tool: none

The full-coverage lists are in the last section.

## COMMON missing characters (applies to every museum table)

COMMON has 171 code points.

| family (fontsource slug) | version | licence | COMMON | COMMON missing | variable package: code points differing from static 400 |
|---|---|---|---|---|---|
| Literata (literata) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | none among required |
| Charis SIL (charis-sil) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | — |
| Vollkorn (vollkorn) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | none among required |
| Alegreya (alegreya) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | none among required |
| Alegreya Sans (alegreya-sans) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | — |
| Andika (andika) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | — |
| Noto Serif (noto-serif) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 167/171 | U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | none among required |
| Plus Jakarta Sans (plus-jakarta-sans) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 167/171 | U+02BF ʿ, U+02BE ʾ, U+02BB ʻ, U+02BC ʼ | none among required |
| IBM Plex Sans (ibm-plex-sans) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 151/171 | U+1E25 ḥ, U+1E24 Ḥ, U+1E63 ṣ, U+1E62 Ṣ, U+1E0D ḍ, U+1E0C Ḍ, U+1E6D ṭ, U+1E6C Ṭ, U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+01E7 ǧ, U+01E6 Ǧ | none among required |
| IBM Plex Serif (ibm-plex-serif) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 151/171 | U+1E25 ḥ, U+1E24 Ḥ, U+1E63 ṣ, U+1E62 Ṣ, U+1E0D ḍ, U+1E0C Ḍ, U+1E6D ṭ, U+1E6C Ṭ, U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+01E7 ǧ, U+01E6 Ǧ | — |
| Fira Sans (fira-sans) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 166/171 | U+1E2B ḫ, U+1E2A Ḫ, U+02BE ʾ, U+2032 ′, U+2033 ″ | — |
| Inter (inter) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | none among required |
| Commissioner (commissioner) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | none among required |
| EB Garamond (eb-garamond) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | none among required |
| Cardo (cardo) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | — |
| Libertinus Serif (libertinus-serif) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | — |
| STIX Two Text (stix-two-text) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 165/171 | U+01E7 ǧ, U+01E6 Ǧ, U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | none among required |
| Crimson Pro (crimson-pro) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 167/171 | U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | none among required |
| Newsreader (newsreader) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 148/171 | U+1E25 ḥ, U+1E24 Ḥ, U+1E63 ṣ, U+1E62 Ṣ, U+1E0D ḍ, U+1E0C Ḍ, U+1E6D ṭ, U+1E6C Ṭ, U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+02BB ʻ, U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | none among required |
| Merriweather (merriweather) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | none among required |
| Roboto Serif (roboto-serif) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 169/171 | U+2190 ←, U+2192 → | none among required |
| Lora (lora) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 149/171 | U+1E25 ḥ, U+1E24 Ḥ, U+1E63 ṣ, U+1E62 Ṣ, U+1E0D ḍ, U+1E0C Ḍ, U+1E6D ṭ, U+1E6C Ṭ, U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | none among required |
| Spectral (spectral) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | — |
| Brygada 1918 (brygada-1918) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | none among required |
| Jost (jost) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 143/171 | U+1E25 ḥ, U+1E24 Ḥ, U+1E63 ṣ, U+1E62 Ṣ, U+1E0D ḍ, U+1E0C Ḍ, U+1E6D ṭ, U+1E6C Ṭ, U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+02BB ʻ, U+02BC ʼ, U+01E7 ǧ, U+01E6 Ǧ, U+2032 ′, U+2033 ″, U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | none among required |
| Josefin Sans (josefin-sans) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 146/171 | U+1E25 ḥ, U+1E24 Ḥ, U+1E63 ṣ, U+1E62 Ṣ, U+1E0D ḍ, U+1E0C Ḍ, U+1E6D ṭ, U+1E6C Ṭ, U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+02BB ʻ, U+2032 ′, U+2033 ″, U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | none among required |
| Manrope (manrope) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 147/171 | U+1E25 ḥ, U+1E24 Ḥ, U+1E63 ṣ, U+1E62 Ṣ, U+1E0D ḍ, U+1E0C Ḍ, U+1E6D ṭ, U+1E6C Ṭ, U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+02BB ʻ, U+02BC ʼ, U+01E7 ǧ, U+01E6 Ǧ, U+2032 ′, U+2033 ″ | none among required |
| Work Sans (work-sans) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | none among required |
| Public Sans (public-sans) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 155/171 | U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+01E7 ǧ, U+01E6 Ǧ, U+2032 ′, U+2033 ″, U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | none among required |
| Atkinson Hyperlegible Next (atkinson-hyperlegible-next) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 141/171 | U+014D ō, U+014C Ō, U+1E25 ḥ, U+1E24 Ḥ, U+1E63 ṣ, U+1E62 Ṣ, U+1E0D ḍ, U+1E0C Ḍ, U+1E6D ṭ, U+1E6C Ṭ, U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+02BB ʻ, U+02BC ʼ, U+01E7 ǧ, U+01E6 Ǧ, U+2032 ′, U+2033 ″, U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | none among required |
| Rubik (rubik) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 144/171 | U+1E25 ḥ, U+1E24 Ḥ, U+1E63 ṣ, U+1E62 Ṣ, U+1E0D ḍ, U+1E0C Ḍ, U+1E6D ṭ, U+1E6C Ṭ, U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+02BB ʻ, U+01E7 ǧ, U+01E6 Ǧ, U+2032 ′, U+2033 ″, U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | none among required |
| Mukta (mukta) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 153/171 | U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+02BF ʿ, U+02BE ʾ, U+02BB ʻ, U+02BC ʼ, U+01E7 ǧ, U+01E6 Ǧ, U+2032 ′, U+2033 ″, U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | — |
| Bitter (bitter) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | none among required |
| Zilla Slab (zilla-slab) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 149/171 | U+1E25 ḥ, U+1E24 Ḥ, U+1E0D ḍ, U+1E0C Ḍ, U+1E6D ṭ, U+1E6C Ṭ, U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+02BB ʻ, U+02BC ʼ, U+01E7 ǧ, U+01E6 Ǧ, U+2032 ′, U+2033 ″ | — |
| Doulos SIL (doulos-sil) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | — |
| Gentium Plus (gentium-plus) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 171/171 | — | — |
| Noto Sans Display (noto-sans-display) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 167/171 | U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | none among required |
| Fraunces (fraunces) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 164/171 | U+02BF ʿ, U+02BE ʾ, U+02BB ʻ, U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | none among required |
| Marcellus (marcellus) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 143/171 | U+1E25 ḥ, U+1E24 Ḥ, U+1E63 ṣ, U+1E62 Ṣ, U+1E0D ḍ, U+1E0C Ḍ, U+1E6D ṭ, U+1E6C Ṭ, U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+02BB ʻ, U+02BC ʼ, U+01E7 ǧ, U+01E6 Ǧ, U+2032 ′, U+2033 ″, U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | — |
| Tenor Sans (tenor-sans) | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 144/171 | U+1E25 ḥ, U+1E24 Ḥ, U+1E63 ṣ, U+1E62 Ṣ, U+1E0D ḍ, U+1E0C Ḍ, U+1E6D ṭ, U+1E6C Ṭ, U+1E93 ẓ, U+1E92 Ẓ, U+1E2B ḫ, U+1E2A Ḫ, U+1E0F ḏ, U+1E0E Ḏ, U+1E6F ṯ, U+1E6E Ṯ, U+02BF ʿ, U+02BE ʾ, U+02BB ʻ, U+01E7 ǧ, U+01E6 Ǧ, U+2032 ′, U+2033 ″, U+2190 ←, U+2192 →, U+2191 ↑, U+2193 ↓ | — |

## Turkey

EXTRA (19): U+00E7 ç, U+00C7 Ç, U+011F ğ, U+011E Ğ, U+0131 ı, U+0130 İ, U+00F6 ö, U+00D6 Ö, U+015F ş, U+015E Ş, U+00FC ü, U+00DC Ü, U+00E2 â, U+00EE î, U+00FB û, U+00EA ê, U+00CA Ê, U+0259 ə, U+018F Ə

| family | licence | COMMON | EXTRA | EXTRA missing | variable axes | italic | tnum | bytes latin + latin-ext | other subsets also needed | in a file but outside its CSS unicode-range |
|---|---|---|---|---|---|---|---|---|---|---|
| Literata | OFL-1.1 | 171/171 | 19/19 | — | opsz 7–72, wght 200–900 | yes | yes | 400: 37796; var opsz: 223364; var standard: 223364; var wght: 101360 | extra | — |
| Charis SIL | OFL-1.1 | 171/171 | 19/19 | — | no variable package | yes | no (digits equal width by default) | 400: 112584 | extra | — |
| Vollkorn | OFL-1.1 | 171/171 | 19/19 | — | wght 400–900 | yes | yes | 400: 42236; var wght: 79264 | extra | — |
| Alegreya | OFL-1.1 | 171/171 | 19/19 | — | wght 400–900 | yes | yes | 400: 40244; var wght: 78172 | extra | — |
| Alegreya Sans | OFL-1.1 | 171/171 | 19/19 | — | no variable package | yes | yes | 400: 42544 | extra | — |
| Andika | OFL-1.1 | 171/171 | 19/19 | — | no variable package | yes | no (digits equal width by default) | 400: 95952 | extra | — |
| Noto Serif | OFL-1.1 | 167/171 | 19/19 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 70660; var standard: 388660; var wdth: 388660; var wght: 218576 | extra | — |
| Plus Jakarta Sans | OFL-1.1 | 167/171 | 19/19 | — | wght 200–800 | yes | yes | 400: 20256; var wght: 46600 | extra | — |
| IBM Plex Sans | OFL-1.1 | 151/171 | 19/19 | — | wght 100–700, wdth 75–100 | yes | no (digits equal width by default) | 400: 37276; var standard: 112732; var wdth: 112732; var wght: 75876 | extra | — |
| IBM Plex Serif | OFL-1.1 | 151/171 | 19/19 | — | no variable package | yes | no (digits equal width by default) | 400: 33528 | extra | — |
| Fira Sans | OFL-1.1 | 166/171 | 19/19 | — | no variable package | yes | yes | 400: 68920 | extra | — |
| Inter | OFL-1.1 | 171/171 | 19/19 | — | opsz 14–32, wght 100–900 | yes | yes | 400: 53520; var opsz: 201236; var standard: 201236; var wght: 128396 | extra | — |
| Commissioner | OFL-1.1 | 171/171 | 19/19 | — | wght 100–900, FLAR 0–100, slnt -12–0, VOLM 0–100 | no | yes | 400: 33372; var flar: 85344; var full: 169520; var slnt: 103132; var standard: 103132; var volm: 68552; var wght: 66204 | extra | — |
| EB Garamond | OFL-1.1 | 171/171 | 19/19 | — | wght 400–800 | yes | yes | 400: 78572; var wght: 156404 | extra | — |
| Cardo | OFL-1.1 | 171/171 | 18/19 | U+018F Ə | no variable package | yes | no (digits equal width by default) | 400: 47144 | extra | — |
| Libertinus Serif | OFL-1.1 | 171/171 | 19/19 | — | no variable package | yes | no (digits equal width by default) | 400: 84912 | extra | — |
| STIX Two Text | OFL-1.1 | 165/171 | 18/19 | U+018F Ə | wght 400–700 | yes | no (digits equal width by default) | 400: 46720; var wght: 82244 | extra | — |
| Crimson Pro | OFL-1.1 | 167/171 | 19/19 | — | wght 200–900 | yes | yes | 400: 32784; var wght: 88216 | extra | — |
| Newsreader | OFL-1.1 | 148/171 | 19/19 | — | wght 200–800, opsz 6–72 | yes | yes | 400: 33340; var opsz: 216472; var standard: 216472; var wght: 87924 | extra | — |
| Merriweather | OFL-1.1 | 171/171 | 19/19 | — | wght 300–900, opsz 18–144, wdth 87–112 | yes | yes | 400: 91592; var opsz: 325496; var standard: 667016; var wdth: 373292; var wght: 177180 | extra | — |
| Roboto Serif | OFL-1.1 | 169/171 | 19/19 | — | wdth 50–150, opsz 8–144, wght 100–900, GRAD -50–100 | yes | yes | 400: 43728; var full: 1118876; var grad: 187184; var opsz: 271520; var standard: 715928; var wdth: 268140; var wght: 111368 | extra | — |
| Lora | OFL-1.1 | 149/171 | 19/19 | — | wght 400–700 | yes | yes | 400: 31188; var wght: 55912 | extra | — |
| Spectral | OFL-1.1 | 171/171 | 19/19 | — | no variable package | yes | yes | 400: 41364 | extra | — |
| Brygada 1918 | OFL-1.1 | 171/171 | 19/19 | — | wght 400–700 | yes | yes | 400: 30408; var wght: 53908 | extra | — |
| Jost | OFL-1.1 | 143/171 | 17/19 | U+0259 ə, U+018F Ə | wght 100–900 | yes | yes | 400: 14728; var wght: 42656 | extra | — |
| Josefin Sans | OFL-1.1 | 146/171 | 19/19 | — | wght 100–700 | yes | no | 400: 20464; var wght: 48228 | extra | — |
| Manrope | OFL-1.1 | 147/171 | 18/19 | U+018F Ə | wght 200–800 | no | yes | 400: 21144; var wght: 38020 | extra | — |
| Work Sans | OFL-1.1 | 171/171 | 19/19 | — | wght 100–900 | yes | yes | 400: 33312; var wght: 85624 | extra | — |
| Public Sans | OFL-1.1 | 155/171 | 19/19 | — | wght 100–900 | yes | yes | 400: 23112; var wght: 42264 | extra | — |
| Atkinson Hyperlegible Next | OFL-1.1 | 141/171 | 17/19 | U+0259 ə, U+018F Ə | wght 200–800 | yes | yes | 400: 18200; var wght: 51632 | extra | — |
| Rubik | OFL-1.1 | 144/171 | 17/19 | U+0259 ə, U+018F Ə | wght 300–900 | yes | yes | 400: 27928; var wght: 52800 | extra | — |
| Mukta | OFL-1.1 | 153/171 | 17/19 | U+0259 ə, U+018F Ə | no variable package | no | yes | 400: 34828 | extra | — |
| Bitter | OFL-1.1 | 171/171 | 19/19 | — | wght 100–900 | yes | yes | 400: 33492; var wght: 63808 | extra | — |
| Zilla Slab | OFL-1.1 | 149/171 | 19/19 | — | no variable package | yes | no | 400: 43256 | extra | — |
| Doulos SIL | OFL-1.1 | 171/171 | 19/19 | — | no variable package | no | no (digits equal width by default) | 400: 24764 | extra | — |
| Gentium Plus | OFL-1.1 | 171/171 | 19/19 | — | no variable package | yes | no (digits equal width by default) | 400: 113504 | extra | — |
| Noto Sans Display | OFL-1.1 | 167/171 | 19/19 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 60568; var standard: 368844; var wdth: 368844; var wght: 202036 | extra | — |
| Fraunces | OFL-1.1 | 164/171 | 19/19 | — | opsz 9–144, wght 100–900, SOFT 0–100, WONK 0–1 | yes | no | 400: 32860; var full: 224240; var opsz: 124684; var soft: 112128; var standard: 124684; var wght: 66436; var wonk: 66368 | extra | — |
| Marcellus | OFL-1.1 | 143/171 | 17/19 | U+0259 ə, U+018F Ə | no variable package | no | no | 400: 22172 | extra | — |
| Tenor Sans | OFL-1.1 | 144/171 | 17/19 | U+0259 ə, U+018F Ə | no variable package | no | no | 400: 31516 | extra | — |

## Iraq

EXTRA (40): U+011D ĝ, U+011C Ĝ, U+014B ŋ, U+014A Ŋ, U+015B ś, U+015A Ś, U+1E6D ṭ, U+1E2B ḫ, U+0161 š, U+00EA ê, U+00EE î, U+00FB û, U+00E7 ç, U+015F ş, U+2080 ₀, U+2081 ₁, U+2082 ₂, U+2083 ₃, U+2084 ₄, U+2085 ₅, U+2086 ₆, U+2087 ₇, U+2088 ₈, U+2089 ₉, U+2093 ₓ, U+2070 ⁰, U+00B9 ¹, U+00B2 ², U+00B3 ³, U+2074 ⁴, U+2075 ⁵, U+2076 ⁶, U+2077 ⁷, U+2078 ⁸, U+2079 ⁹, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ

| family | licence | COMMON | EXTRA | EXTRA missing | variable axes | italic | tnum | bytes latin + latin-ext | other subsets also needed | in a file but outside its CSS unicode-range |
|---|---|---|---|---|---|---|---|---|---|---|
| Literata | OFL-1.1 | 171/171 | 34/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | opsz 7–72, wght 200–900 | yes | yes | 400: 37796; var opsz: 223364; var standard: 223364; var wght: 101360 | extra | — |
| Charis SIL | OFL-1.1 | 171/171 | 40/40 | — | no variable package | yes | no (digits equal width by default) | 400: 112584 | extra | — |
| Vollkorn | OFL-1.1 | 171/171 | 34/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 400–900 | yes | yes | 400: 42236; var wght: 79264 | extra | — |
| Alegreya | OFL-1.1 | 171/171 | 34/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 400–900 | yes | yes | 400: 40244; var wght: 78172 | extra | — |
| Alegreya Sans | OFL-1.1 | 171/171 | 34/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | no variable package | yes | yes | 400: 42544 | extra | — |
| Andika | OFL-1.1 | 171/171 | 40/40 | — | no variable package | yes | no (digits equal width by default) | 400: 95952 | extra | — |
| Noto Serif | OFL-1.1 | 167/171 | 40/40 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 70660; var standard: 388660; var wdth: 388660; var wght: 218576 | extra, math | — |
| Plus Jakarta Sans | OFL-1.1 | 167/171 | 34/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 200–800 | yes | yes | 400: 20256; var wght: 46600 | extra | — |
| IBM Plex Sans | OFL-1.1 | 151/171 | 32/40 | U+1E6D ṭ, U+1E2B ḫ, U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 100–700, wdth 75–100 | yes | no (digits equal width by default) | 400: 37276; var standard: 112732; var wdth: 112732; var wght: 75876 | extra | — |
| IBM Plex Serif | OFL-1.1 | 151/171 | 32/40 | U+1E6D ṭ, U+1E2B ḫ, U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | no variable package | yes | no (digits equal width by default) | 400: 33528 | extra | — |
| Fira Sans | OFL-1.1 | 166/171 | 33/40 | U+1E2B ḫ, U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | no variable package | yes | yes | 400: 68920 | extra | — |
| Inter | OFL-1.1 | 171/171 | 40/40 | — | opsz 14–32, wght 100–900 | yes | yes | 400: 53520; var opsz: 201236; var standard: 201236; var wght: 128396 | extra | — |
| Commissioner | OFL-1.1 | 171/171 | 34/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 100–900, FLAR 0–100, slnt -12–0, VOLM 0–100 | no | yes | 400: 33372; var flar: 85344; var full: 169520; var slnt: 103132; var standard: 103132; var volm: 68552; var wght: 66204 | extra | — |
| EB Garamond | OFL-1.1 | 171/171 | 40/40 | — | wght 400–800 | yes | yes | 400: 78572; var wght: 156404 | extra | — |
| Cardo | OFL-1.1 | 171/171 | 34/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | no variable package | yes | no (digits equal width by default) | 400: 47144 | extra | — |
| Libertinus Serif | OFL-1.1 | 171/171 | 40/40 | — | no variable package | yes | no (digits equal width by default) | 400: 84912 | extra | — |
| STIX Two Text | OFL-1.1 | 165/171 | 35/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ | wght 400–700 | yes | no (digits equal width by default) | 400: 46720; var wght: 82244 | extra | — |
| Crimson Pro | OFL-1.1 | 167/171 | 34/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 200–900 | yes | yes | 400: 32784; var wght: 88216 | extra | — |
| Newsreader | OFL-1.1 | 148/171 | 17/40 | U+1E6D ṭ, U+1E2B ḫ, U+2080 ₀, U+2081 ₁, U+2082 ₂, U+2083 ₃, U+2084 ₄, U+2085 ₅, U+2086 ₆, U+2087 ₇, U+2088 ₈, U+2089 ₉, U+2093 ₓ, U+2075 ⁵, U+2076 ⁶, U+2077 ⁷, U+2078 ⁸, U+2079 ⁹, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 200–800, opsz 6–72 | yes | yes | 400: 33340; var opsz: 216472; var standard: 216472; var wght: 87924 | extra | — |
| Merriweather | OFL-1.1 | 171/171 | 35/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ | wght 300–900, opsz 18–144, wdth 87–112 | yes | yes | 400: 91592; var opsz: 325496; var standard: 667016; var wdth: 373292; var wght: 177180 | extra | — |
| Roboto Serif | OFL-1.1 | 169/171 | 34/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wdth 50–150, opsz 8–144, wght 100–900, GRAD -50–100 | yes | yes | 400: 43728; var full: 1118876; var grad: 187184; var opsz: 271520; var standard: 715928; var wdth: 268140; var wght: 111368 | extra | — |
| Lora | OFL-1.1 | 149/171 | 16/40 | U+1E6D ṭ, U+1E2B ḫ, U+2080 ₀, U+2081 ₁, U+2082 ₂, U+2083 ₃, U+2084 ₄, U+2085 ₅, U+2086 ₆, U+2087 ₇, U+2088 ₈, U+2089 ₉, U+2093 ₓ, U+2070 ⁰, U+2075 ⁵, U+2076 ⁶, U+2077 ⁷, U+2078 ⁸, U+2079 ⁹, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 400–700 | yes | yes | 400: 31188; var wght: 55912 | extra, math | — |
| Spectral | OFL-1.1 | 171/171 | 35/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ | no variable package | yes | yes | 400: 41364 | extra | — |
| Brygada 1918 | OFL-1.1 | 171/171 | 34/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 400–700 | yes | yes | 400: 30408; var wght: 53908 | extra | — |
| Jost | OFL-1.1 | 143/171 | 32/40 | U+1E6D ṭ, U+1E2B ḫ, U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 100–900 | yes | yes | 400: 14728; var wght: 42656 | extra | — |
| Josefin Sans | OFL-1.1 | 146/171 | 16/40 | U+1E6D ṭ, U+1E2B ḫ, U+2080 ₀, U+2081 ₁, U+2082 ₂, U+2083 ₃, U+2084 ₄, U+2085 ₅, U+2086 ₆, U+2087 ₇, U+2088 ₈, U+2089 ₉, U+2093 ₓ, U+2070 ⁰, U+2075 ⁵, U+2076 ⁶, U+2077 ⁷, U+2078 ⁸, U+2079 ⁹, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 100–700 | yes | no | 400: 20464; var wght: 48228 | extra | — |
| Manrope | OFL-1.1 | 147/171 | 32/40 | U+1E6D ṭ, U+1E2B ḫ, U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 200–800 | no | yes | 400: 21144; var wght: 38020 | extra | — |
| Work Sans | OFL-1.1 | 171/171 | 34/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 100–900 | yes | yes | 400: 33312; var wght: 85624 | extra | — |
| Public Sans | OFL-1.1 | 155/171 | 23/40 | U+1E2B ḫ, U+2080 ₀, U+2081 ₁, U+2082 ₂, U+2083 ₃, U+2084 ₄, U+2085 ₅, U+2086 ₆, U+2087 ₇, U+2088 ₈, U+2089 ₉, U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 100–900 | yes | yes | 400: 23112; var wght: 42264 | extra | — |
| Atkinson Hyperlegible Next | OFL-1.1 | 141/171 | 11/40 | U+011D ĝ, U+011C Ĝ, U+014B ŋ, U+014A Ŋ, U+1E6D ṭ, U+1E2B ḫ, U+2080 ₀, U+2081 ₁, U+2082 ₂, U+2083 ₃, U+2084 ₄, U+2085 ₅, U+2086 ₆, U+2087 ₇, U+2088 ₈, U+2089 ₉, U+2093 ₓ, U+2070 ⁰, U+2074 ⁴, U+2075 ⁵, U+2076 ⁶, U+2077 ⁷, U+2078 ⁸, U+2079 ⁹, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 200–800 | yes | yes | 400: 18200; var wght: 51632 | extra | — |
| Rubik | OFL-1.1 | 144/171 | 32/40 | U+1E6D ṭ, U+1E2B ḫ, U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 300–900 | yes | yes | 400: 27928; var wght: 52800 | extra | — |
| Mukta | OFL-1.1 | 153/171 | 33/40 | U+1E2B ḫ, U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | no variable package | no | yes | 400: 34828 | extra | — |
| Bitter | OFL-1.1 | 171/171 | 34/40 | U+2093 ₓ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | wght 100–900 | yes | yes | 400: 33492; var wght: 63808 | extra | — |
| Zilla Slab | OFL-1.1 | 149/171 | 34/40 | U+1E6D ṭ, U+1E2B ḫ, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ | no variable package | yes | no | 400: 43256 | extra | — |
| Doulos SIL | OFL-1.1 | 171/171 | 40/40 | — | no variable package | no | no (digits equal width by default) | 400: 24764 | extra | — |
| Gentium Plus | OFL-1.1 | 171/171 | 40/40 | — | no variable package | yes | no (digits equal width by default) | 400: 113504 | extra | — |
| Noto Sans Display | OFL-1.1 | 167/171 | 40/40 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 60568; var standard: 368844; var wdth: 368844; var wght: 202036 | extra | — |
| Fraunces | OFL-1.1 | 164/171 | 19/40 | U+2080 ₀, U+2081 ₁, U+2082 ₂, U+2083 ₃, U+2084 ₄, U+2085 ₅, U+2086 ₆, U+2087 ₇, U+2088 ₈, U+2089 ₉, U+2093 ₓ, U+2075 ⁵, U+2076 ⁶, U+2077 ⁷, U+2078 ⁸, U+2079 ⁹, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | opsz 9–144, wght 100–900, SOFT 0–100, WONK 0–1 | yes | no | 400: 32860; var full: 224240; var opsz: 124684; var soft: 112128; var standard: 124684; var wght: 66436; var wonk: 66368 | extra | — |
| Marcellus | OFL-1.1 | 143/171 | 15/40 | U+1E6D ṭ, U+1E2B ḫ, U+2080 ₀, U+2081 ₁, U+2082 ₂, U+2083 ₃, U+2084 ₄, U+2085 ₅, U+2086 ₆, U+2087 ₇, U+2088 ₈, U+2089 ₉, U+2093 ₓ, U+2070 ⁰, U+2074 ⁴, U+2075 ⁵, U+2076 ⁶, U+2077 ⁷, U+2078 ⁸, U+2079 ⁹, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | no variable package | no | no | 400: 22172 | extra | — |
| Tenor Sans | OFL-1.1 | 144/171 | 10/40 | U+014B ŋ, U+014A Ŋ, U+1E6D ṭ, U+1E2B ḫ, U+2080 ₀, U+2081 ₁, U+2082 ₂, U+2083 ₃, U+2084 ₄, U+2085 ₅, U+2086 ₆, U+2087 ₇, U+2088 ₈, U+2089 ₉, U+2093 ₓ, U+2070 ⁰, U+00B9 ¹, U+00B2 ², U+00B3 ³, U+2074 ⁴, U+2075 ⁵, U+2076 ⁶, U+2077 ⁷, U+2078 ⁸, U+2079 ⁹, U+1D48 ᵈ, U+1D50 ᵐ, U+1DA0 ᶠ, U+1D4F ᵏ, U+2071 ⁱ | no variable package | no | no | 400: 31516 | extra | — |

## Syria

EXTRA (14): U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+0121 ġ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+0161 š, U+015B ś, U+01DD ǝ, U+00E9 é, U+00E8 è, U+00E7 ç, U+0153 œ

| family | licence | COMMON | EXTRA | EXTRA missing | variable axes | italic | tnum | bytes latin + latin-ext | other subsets also needed | in a file but outside its CSS unicode-range |
|---|---|---|---|---|---|---|---|---|---|---|
| Literata | OFL-1.1 | 171/171 | 13/14 | U+01DD ǝ | opsz 7–72, wght 200–900 | yes | yes | 400: 37796; var opsz: 223364; var standard: 223364; var wght: 101360 | extra | — |
| Charis SIL | OFL-1.1 | 171/171 | 14/14 | — | no variable package | yes | no (digits equal width by default) | 400: 112584 | extra | — |
| Vollkorn | OFL-1.1 | 171/171 | 14/14 | — | wght 400–900 | yes | yes | 400: 42236; var wght: 79264 | extra | — |
| Alegreya | OFL-1.1 | 171/171 | 13/14 | U+01DD ǝ | wght 400–900 | yes | yes | 400: 40244; var wght: 78172 | extra | — |
| Alegreya Sans | OFL-1.1 | 171/171 | 13/14 | U+01DD ǝ | no variable package | yes | yes | 400: 42544 | extra | — |
| Andika | OFL-1.1 | 171/171 | 14/14 | — | no variable package | yes | no (digits equal width by default) | 400: 95952 | extra | — |
| Noto Serif | OFL-1.1 | 167/171 | 14/14 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 70660; var standard: 388660; var wdth: 388660; var wght: 218576 | extra | — |
| Plus Jakarta Sans | OFL-1.1 | 167/171 | 11/14 | U+02BE ʾ, U+02BF ʿ, U+01DD ǝ | wght 200–800 | yes | yes | 400: 20256; var wght: 46600 | extra | — |
| IBM Plex Sans | OFL-1.1 | 151/171 | 7/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | wght 100–700, wdth 75–100 | yes | no (digits equal width by default) | 400: 37276; var standard: 112732; var wdth: 112732; var wght: 75876 | extra | — |
| IBM Plex Serif | OFL-1.1 | 151/171 | 7/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | no variable package | yes | no (digits equal width by default) | 400: 33528 | extra | — |
| Fira Sans | OFL-1.1 | 166/171 | 12/14 | U+02BE ʾ, U+1E2B ḫ | no variable package | yes | yes | 400: 68920 | extra | — |
| Inter | OFL-1.1 | 171/171 | 14/14 | — | opsz 14–32, wght 100–900 | yes | yes | 400: 53520; var opsz: 201236; var standard: 201236; var wght: 128396 | extra | — |
| Commissioner | OFL-1.1 | 171/171 | 13/14 | U+01DD ǝ | wght 100–900, FLAR 0–100, slnt -12–0, VOLM 0–100 | no | yes | 400: 33372; var flar: 85344; var full: 169520; var slnt: 103132; var standard: 103132; var volm: 68552; var wght: 66204 | extra | — |
| EB Garamond | OFL-1.1 | 171/171 | 14/14 | — | wght 400–800 | yes | yes | 400: 78572; var wght: 156404 | extra | — |
| Cardo | OFL-1.1 | 171/171 | 14/14 | — | no variable package | yes | no (digits equal width by default) | 400: 47144 | extra | — |
| Libertinus Serif | OFL-1.1 | 171/171 | 14/14 | — | no variable package | yes | no (digits equal width by default) | 400: 84912 | extra | — |
| STIX Two Text | OFL-1.1 | 165/171 | 13/14 | U+01DD ǝ | wght 400–700 | yes | no (digits equal width by default) | 400: 46720; var wght: 82244 | extra | — |
| Crimson Pro | OFL-1.1 | 167/171 | 13/14 | U+01DD ǝ | wght 200–900 | yes | yes | 400: 32784; var wght: 88216 | extra | — |
| Newsreader | OFL-1.1 | 148/171 | 7/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | wght 200–800, opsz 6–72 | yes | yes | 400: 33340; var opsz: 216472; var standard: 216472; var wght: 87924 | extra | — |
| Merriweather | OFL-1.1 | 171/171 | 14/14 | — | wght 300–900, opsz 18–144, wdth 87–112 | yes | yes | 400: 91592; var opsz: 325496; var standard: 667016; var wdth: 373292; var wght: 177180 | extra | — |
| Roboto Serif | OFL-1.1 | 169/171 | 13/14 | U+01DD ǝ | wdth 50–150, opsz 8–144, wght 100–900, GRAD -50–100 | yes | yes | 400: 43728; var full: 1118876; var grad: 187184; var opsz: 271520; var standard: 715928; var wdth: 268140; var wght: 111368 | extra | — |
| Lora | OFL-1.1 | 149/171 | 7/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | wght 400–700 | yes | yes | 400: 31188; var wght: 55912 | extra | — |
| Spectral | OFL-1.1 | 171/171 | 13/14 | U+01DD ǝ | no variable package | yes | yes | 400: 41364 | extra | — |
| Brygada 1918 | OFL-1.1 | 171/171 | 13/14 | U+01DD ǝ | wght 400–700 | yes | yes | 400: 30408; var wght: 53908 | extra | — |
| Jost | OFL-1.1 | 143/171 | 7/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | wght 100–900 | yes | yes | 400: 14728; var wght: 42656 | extra | — |
| Josefin Sans | OFL-1.1 | 146/171 | 7/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | wght 100–700 | yes | no | 400: 20464; var wght: 48228 | extra | — |
| Manrope | OFL-1.1 | 147/171 | 7/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | wght 200–800 | no | yes | 400: 21144; var wght: 38020 | extra | — |
| Work Sans | OFL-1.1 | 171/171 | 14/14 | — | wght 100–900 | yes | yes | 400: 33312; var wght: 85624 | extra | — |
| Public Sans | OFL-1.1 | 155/171 | 8/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | wght 100–900 | yes | yes | 400: 23112; var wght: 42264 | extra | — |
| Atkinson Hyperlegible Next | OFL-1.1 | 141/171 | 7/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | wght 200–800 | yes | yes | 400: 18200; var wght: 51632 | extra | — |
| Rubik | OFL-1.1 | 144/171 | 7/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | wght 300–900 | yes | yes | 400: 27928; var wght: 52800 | extra | — |
| Mukta | OFL-1.1 | 153/171 | 8/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E0F ḏ, U+01DD ǝ | no variable package | no | yes | 400: 34828 | extra | — |
| Bitter | OFL-1.1 | 171/171 | 13/14 | U+01DD ǝ | wght 100–900 | yes | yes | 400: 33492; var wght: 63808 | extra | — |
| Zilla Slab | OFL-1.1 | 149/171 | 7/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | no variable package | yes | no | 400: 43256 | extra | — |
| Doulos SIL | OFL-1.1 | 171/171 | 14/14 | — | no variable package | no | no (digits equal width by default) | 400: 24764 | extra | — |
| Gentium Plus | OFL-1.1 | 171/171 | 14/14 | — | no variable package | yes | no (digits equal width by default) | 400: 113504 | extra | — |
| Noto Sans Display | OFL-1.1 | 167/171 | 14/14 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 60568; var standard: 368844; var wdth: 368844; var wght: 202036 | extra | — |
| Fraunces | OFL-1.1 | 164/171 | 11/14 | U+02BE ʾ, U+02BF ʿ, U+01DD ǝ | opsz 9–144, wght 100–900, SOFT 0–100, WONK 0–1 | yes | no | 400: 32860; var full: 224240; var opsz: 124684; var soft: 112128; var standard: 124684; var wght: 66436; var wonk: 66368 | extra | — |
| Marcellus | OFL-1.1 | 143/171 | 7/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | no variable package | no | no | 400: 22172 | extra | — |
| Tenor Sans | OFL-1.1 | 144/171 | 7/14 | U+02BE ʾ, U+02BF ʿ, U+1E2B ḫ, U+1E93 ẓ, U+1E6F ṯ, U+1E0F ḏ, U+01DD ǝ | no variable package | no | no | 400: 31516 | extra | — |

## Indonesia

EXTRA (24): U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+00F1 ñ, U+1E47 ṇ, U+1E46 Ṇ, U+015B ś, U+015A Ś, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ, U+0115 ĕ, U+0114 Ĕ, U+00F6 ö, U+00EB ë, U+00EF ï, U+0133 ĳ, U+011B ě, U+00EA ê

| family | licence | COMMON | EXTRA | EXTRA missing | variable axes | italic | tnum | bytes latin + latin-ext | other subsets also needed | in a file but outside its CSS unicode-range |
|---|---|---|---|---|---|---|---|---|---|---|
| Literata | OFL-1.1 | 171/171 | 24/24 | — | opsz 7–72, wght 200–900 | yes | yes | 400: 37796; var opsz: 223364; var standard: 223364; var wght: 101360 | extra | — |
| Charis SIL | OFL-1.1 | 171/171 | 24/24 | — | no variable package | yes | no (digits equal width by default) | 400: 112584 | extra | — |
| Vollkorn | OFL-1.1 | 171/171 | 23/24 | U+1E5D ṝ | wght 400–900 | yes | yes | 400: 42236; var wght: 79264 | extra | — |
| Alegreya | OFL-1.1 | 171/171 | 23/24 | U+1E5D ṝ | wght 400–900 | yes | yes | 400: 40244; var wght: 78172 | extra | — |
| Alegreya Sans | OFL-1.1 | 171/171 | 23/24 | U+1E5D ṝ | no variable package | yes | yes | 400: 42544 | extra | — |
| Andika | OFL-1.1 | 171/171 | 24/24 | — | no variable package | yes | no (digits equal width by default) | 400: 95952 | extra | — |
| Noto Serif | OFL-1.1 | 167/171 | 24/24 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 70660; var standard: 388660; var wdth: 388660; var wght: 218576 | extra | — |
| Plus Jakarta Sans | OFL-1.1 | 167/171 | 23/24 | U+1E5D ṝ | wght 200–800 | yes | yes | 400: 20256; var wght: 46600 | extra | — |
| IBM Plex Sans | OFL-1.1 | 151/171 | 11/24 | U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+1E47 ṇ, U+1E46 Ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ | wght 100–700, wdth 75–100 | yes | no (digits equal width by default) | 400: 37276; var standard: 112732; var wdth: 112732; var wght: 75876 | extra | — |
| IBM Plex Serif | OFL-1.1 | 151/171 | 11/24 | U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+1E47 ṇ, U+1E46 Ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ | no variable package | yes | no (digits equal width by default) | 400: 33528 | extra | — |
| Fira Sans | OFL-1.1 | 166/171 | 21/24 | U+1E5D ṝ, U+1E43 ṃ, U+1E42 Ṃ | no variable package | yes | yes | 400: 68920 | extra | — |
| Inter | OFL-1.1 | 171/171 | 24/24 | — | opsz 14–32, wght 100–900 | yes | yes | 400: 53520; var opsz: 201236; var standard: 201236; var wght: 128396 | extra | — |
| Commissioner | OFL-1.1 | 171/171 | 22/24 | U+1E5D ṝ, U+0133 ĳ | wght 100–900, FLAR 0–100, slnt -12–0, VOLM 0–100 | no | yes | 400: 33372; var flar: 85344; var full: 169520; var slnt: 103132; var standard: 103132; var volm: 68552; var wght: 66204 | extra | — |
| EB Garamond | OFL-1.1 | 171/171 | 24/24 | — | wght 400–800 | yes | yes | 400: 78572; var wght: 156404 | extra | — |
| Cardo | OFL-1.1 | 171/171 | 24/24 | — | no variable package | yes | no (digits equal width by default) | 400: 47144 | extra | — |
| Libertinus Serif | OFL-1.1 | 171/171 | 24/24 | — | no variable package | yes | no (digits equal width by default) | 400: 84912 | extra | — |
| STIX Two Text | OFL-1.1 | 165/171 | 24/24 | — | wght 400–700 | yes | no (digits equal width by default) | 400: 46720; var wght: 82244 | extra | — |
| Crimson Pro | OFL-1.1 | 167/171 | 23/24 | U+1E5D ṝ | wght 200–900 | yes | yes | 400: 32784; var wght: 88216 | extra | — |
| Newsreader | OFL-1.1 | 148/171 | 10/24 | U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+1E47 ṇ, U+1E46 Ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ, U+0133 ĳ | wght 200–800, opsz 6–72 | yes | yes | 400: 33340; var opsz: 216472; var standard: 216472; var wght: 87924 | extra | — |
| Merriweather | OFL-1.1 | 171/171 | 24/24 | — | wght 300–900, opsz 18–144, wdth 87–112 | yes | yes | 400: 91592; var opsz: 325496; var standard: 667016; var wdth: 373292; var wght: 177180 | extra | — |
| Roboto Serif | OFL-1.1 | 169/171 | 23/24 | U+1E5D ṝ | wdth 50–150, opsz 8–144, wght 100–900, GRAD -50–100 | yes | yes | 400: 43728; var full: 1118876; var grad: 187184; var opsz: 271520; var standard: 715928; var wdth: 268140; var wght: 111368 | extra | — |
| Lora | OFL-1.1 | 149/171 | 11/24 | U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+1E47 ṇ, U+1E46 Ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ | wght 400–700 | yes | yes | 400: 31188; var wght: 55912 | extra | — |
| Spectral | OFL-1.1 | 171/171 | 23/24 | U+1E5D ṝ | no variable package | yes | yes | 400: 41364 | extra | — |
| Brygada 1918 | OFL-1.1 | 171/171 | 22/24 | U+1E5D ṝ, U+0133 ĳ | wght 400–700 | yes | yes | 400: 30408; var wght: 53908 | extra | — |
| Jost | OFL-1.1 | 143/171 | 11/24 | U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+1E47 ṇ, U+1E46 Ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ | wght 100–900 | yes | yes | 400: 14728; var wght: 42656 | extra | — |
| Josefin Sans | OFL-1.1 | 146/171 | 11/24 | U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+1E47 ṇ, U+1E46 Ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ | wght 100–700 | yes | no | 400: 20464; var wght: 48228 | extra | — |
| Manrope | OFL-1.1 | 147/171 | 8/24 | U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+1E47 ṇ, U+1E46 Ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ, U+0115 ĕ, U+0114 Ĕ, U+0133 ĳ | wght 200–800 | no | yes | 400: 21144; var wght: 38020 | extra | — |
| Work Sans | OFL-1.1 | 171/171 | 23/24 | U+1E5D ṝ | wght 100–900 | yes | yes | 400: 33312; var wght: 85624 | extra | — |
| Public Sans | OFL-1.1 | 155/171 | 16/24 | U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E47 ṇ, U+1E46 Ṇ, U+1E43 ṃ, U+1E42 Ṃ, U+0133 ĳ | wght 100–900 | yes | yes | 400: 23112; var wght: 42264 | extra | — |
| Atkinson Hyperlegible Next | OFL-1.1 | 141/171 | 9/24 | U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+1E47 ṇ, U+1E46 Ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ, U+0115 ĕ, U+0114 Ĕ | wght 200–800 | yes | yes | 400: 18200; var wght: 51632 | extra | — |
| Rubik | OFL-1.1 | 144/171 | 11/24 | U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+1E47 ṇ, U+1E46 Ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ | wght 300–900 | yes | yes | 400: 27928; var wght: 52800 | extra | — |
| Mukta | OFL-1.1 | 153/171 | 24/24 | — | no variable package | no | yes | 400: 34828 | extra | — |
| Bitter | OFL-1.1 | 171/171 | 23/24 | U+1E5D ṝ | wght 100–900 | yes | yes | 400: 33492; var wght: 63808 | extra | — |
| Zilla Slab | OFL-1.1 | 149/171 | 14/24 | U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ | no variable package | yes | no | 400: 43256 | extra | — |
| Doulos SIL | OFL-1.1 | 171/171 | 24/24 | — | no variable package | no | no (digits equal width by default) | 400: 24764 | extra | — |
| Gentium Plus | OFL-1.1 | 171/171 | 24/24 | — | no variable package | yes | no (digits equal width by default) | 400: 113504 | extra | — |
| Noto Sans Display | OFL-1.1 | 167/171 | 24/24 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 60568; var standard: 368844; var wdth: 368844; var wght: 202036 | extra | — |
| Fraunces | OFL-1.1 | 164/171 | 21/24 | U+1E5D ṝ, U+1E45 ṅ, U+1E44 Ṅ | opsz 9–144, wght 100–900, SOFT 0–100, WONK 0–1 | yes | no | 400: 32860; var full: 224240; var opsz: 124684; var soft: 112128; var standard: 124684; var wght: 66436; var wonk: 66368 | extra | — |
| Marcellus | OFL-1.1 | 143/171 | 11/24 | U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+1E47 ṇ, U+1E46 Ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ | no variable package | no | no | 400: 22172 | extra | — |
| Tenor Sans | OFL-1.1 | 144/171 | 10/24 | U+1E5B ṛ, U+1E5A Ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E36 Ḷ, U+1E45 ṅ, U+1E44 Ṅ, U+1E47 ṇ, U+1E46 Ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E42 Ṃ, U+0133 ĳ | no variable package | no | no | 400: 31516 | extra | — |

## Pakistan

EXTRA (24): U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+00F1 ñ, U+1E47 ṇ, U+015B ś, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+017C ż, U+017B Ż, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0115 ĕ, U+0324 ◌̤, U+0331 ◌̱, U+0323 ◌̣, U+0304 ◌̄, U+0303 ◌̃

| family | licence | COMMON | EXTRA | EXTRA missing | variable axes | italic | tnum | bytes latin + latin-ext | other subsets also needed | in a file but outside its CSS unicode-range |
|---|---|---|---|---|---|---|---|---|---|---|
| Literata | OFL-1.1 | 171/171 | 19/24 | U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | opsz 7–72, wght 200–900 | yes | yes | 400: 37796; var opsz: 223364; var standard: 223364; var wght: 101360 | extra | — |
| Charis SIL | OFL-1.1 | 171/171 | 24/24 | — | no variable package | yes | no (digits equal width by default) | 400: 112584 | extra | — |
| Vollkorn | OFL-1.1 | 171/171 | 18/24 | U+1E5D ṝ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | wght 400–900 | yes | yes | 400: 42236; var wght: 79264 | extra | — |
| Alegreya | OFL-1.1 | 171/171 | 18/24 | U+1E5D ṝ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | wght 400–900 | yes | yes | 400: 40244; var wght: 78172 | extra | — |
| Alegreya Sans | OFL-1.1 | 171/171 | 18/24 | U+1E5D ṝ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | no variable package | yes | yes | 400: 42544 | extra | — |
| Andika | OFL-1.1 | 171/171 | 24/24 | — | no variable package | yes | no (digits equal width by default) | 400: 95952 | extra | — |
| Noto Serif | OFL-1.1 | 167/171 | 24/24 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 70660; var standard: 388660; var wdth: 388660; var wght: 218576 | extra | — |
| Plus Jakarta Sans | OFL-1.1 | 167/171 | 18/24 | U+1E5D ṝ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | wght 200–800 | yes | yes | 400: 20256; var wght: 46600 | extra | — |
| IBM Plex Sans | OFL-1.1 | 151/171 | 8/24 | U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+1E47 ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0324 ◌̤, U+0331 ◌̱ | wght 100–700, wdth 75–100 | yes | no (digits equal width by default) | 400: 37276; var standard: 112732; var wdth: 112732; var wght: 75876 | extra | — |
| IBM Plex Serif | OFL-1.1 | 151/171 | 8/24 | U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+1E47 ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0324 ◌̤, U+0331 ◌̱ | no variable package | yes | no (digits equal width by default) | 400: 33528 | extra | — |
| Fira Sans | OFL-1.1 | 166/171 | 18/24 | U+1E5D ṝ, U+1E43 ṃ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | no variable package | yes | yes | 400: 68920 | extra | — |
| Inter | OFL-1.1 | 171/171 | 22/24 | U+0324 ◌̤, U+0331 ◌̱ | opsz 14–32, wght 100–900 | yes | yes | 400: 53520; var opsz: 201236; var standard: 201236; var wght: 128396 | extra | — |
| Commissioner | OFL-1.1 | 171/171 | 18/24 | U+1E5D ṝ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | wght 100–900, FLAR 0–100, slnt -12–0, VOLM 0–100 | no | yes | 400: 33372; var flar: 85344; var full: 169520; var slnt: 103132; var standard: 103132; var volm: 68552; var wght: 66204 | extra | — |
| EB Garamond | OFL-1.1 | 171/171 | 24/24 | — | wght 400–800 | yes | yes | 400: 78572; var wght: 156404 | extra | — |
| Cardo | OFL-1.1 | 171/171 | 22/24 | U+1E96 ẖ, U+1E95 ẕ | no variable package | yes | no (digits equal width by default) | 400: 47144 | extra, gothic | — |
| Libertinus Serif | OFL-1.1 | 171/171 | 24/24 | — | no variable package | yes | no (digits equal width by default) | 400: 84912 | extra | — |
| STIX Two Text | OFL-1.1 | 165/171 | 24/24 | — | wght 400–700 | yes | no (digits equal width by default) | 400: 46720; var wght: 82244 | extra | — |
| Crimson Pro | OFL-1.1 | 167/171 | 18/24 | U+1E5D ṝ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | wght 200–900 | yes | yes | 400: 32784; var wght: 88216 | extra | — |
| Newsreader | OFL-1.1 | 148/171 | 10/24 | U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+1E47 ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ | wght 200–800, opsz 6–72 | yes | yes | 400: 33340; var opsz: 216472; var standard: 216472; var wght: 87924 | extra | — |
| Merriweather | OFL-1.1 | 171/171 | 24/24 | — | wght 300–900, opsz 18–144, wdth 87–112 | yes | yes | 400: 91592; var opsz: 325496; var standard: 667016; var wdth: 373292; var wght: 177180 | extra | — |
| Roboto Serif | OFL-1.1 | 169/171 | 18/24 | U+1E5D ṝ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | wdth 50–150, opsz 8–144, wght 100–900, GRAD -50–100 | yes | yes | 400: 43728; var full: 1118876; var grad: 187184; var opsz: 271520; var standard: 715928; var wdth: 268140; var wght: 111368 | extra | — |
| Lora | OFL-1.1 | 149/171 | 8/24 | U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+1E47 ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0324 ◌̤, U+0331 ◌̱ | wght 400–700 | yes | yes | 400: 31188; var wght: 55912 | extra | — |
| Spectral | OFL-1.1 | 171/171 | 18/24 | U+1E5D ṝ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | no variable package | yes | yes | 400: 41364 | extra | — |
| Brygada 1918 | OFL-1.1 | 171/171 | 18/24 | U+1E5D ṝ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | wght 400–700 | yes | yes | 400: 30408; var wght: 53908 | extra | — |
| Jost | OFL-1.1 | 143/171 | 7/24 | U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+1E47 ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0324 ◌̤, U+0331 ◌̱, U+0323 ◌̣ | wght 100–900 | yes | yes | 400: 14728; var wght: 42656 | extra | — |
| Josefin Sans | OFL-1.1 | 146/171 | 10/24 | U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+1E47 ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ | wght 100–700 | yes | no | 400: 20464; var wght: 48228 | extra | — |
| Manrope | OFL-1.1 | 147/171 | 4/24 | U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+1E47 ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0115 ĕ, U+0324 ◌̤, U+0331 ◌̱, U+0323 ◌̣, U+0304 ◌̄, U+0303 ◌̃ | wght 200–800 | no | yes | 400: 21144; var wght: 38020 | extra | — |
| Work Sans | OFL-1.1 | 171/171 | 18/24 | U+1E5D ṝ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | wght 100–900 | yes | yes | 400: 33312; var wght: 85624 | extra | — |
| Public Sans | OFL-1.1 | 155/171 | 12/24 | U+1E5D ṝ, U+1E37 ḷ, U+1E47 ṇ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0324 ◌̤, U+0331 ◌̱ | wght 100–900 | yes | yes | 400: 23112; var wght: 42264 | extra | — |
| Atkinson Hyperlegible Next | OFL-1.1 | 141/171 | 6/24 | U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+1E47 ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0115 ĕ, U+0324 ◌̤, U+0331 ◌̱, U+0323 ◌̣ | wght 200–800 | yes | yes | 400: 18200; var wght: 51632 | extra | — |
| Rubik | OFL-1.1 | 144/171 | 7/24 | U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+1E47 ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0324 ◌̤, U+0331 ◌̱, U+0323 ◌̣ | wght 300–900 | yes | yes | 400: 27928; var wght: 52800 | extra | — |
| Mukta | OFL-1.1 | 153/171 | 13/24 | U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0324 ◌̤, U+0331 ◌̱, U+0323 ◌̣, U+0304 ◌̄, U+0303 ◌̃ | no variable package | no | yes | 400: 34828 | extra | — |
| Bitter | OFL-1.1 | 171/171 | 18/24 | U+1E5D ṝ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ | wght 100–900 | yes | yes | 400: 33492; var wght: 63808 | extra | — |
| Zilla Slab | OFL-1.1 | 149/171 | 8/24 | U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+1E25 ḥ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0324 ◌̤, U+0331 ◌̱, U+0304 ◌̄, U+0303 ◌̃ | no variable package | yes | no | 400: 43256 | extra | — |
| Doulos SIL | OFL-1.1 | 171/171 | 24/24 | — | no variable package | no | no (digits equal width by default) | 400: 24764 | extra | — |
| Gentium Plus | OFL-1.1 | 171/171 | 24/24 | — | no variable package | yes | no (digits equal width by default) | 400: 113504 | extra | — |
| Noto Sans Display | OFL-1.1 | 167/171 | 24/24 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 60568; var standard: 368844; var wdth: 368844; var wght: 202036 | extra | — |
| Fraunces | OFL-1.1 | 164/171 | 15/24 | U+1E5D ṝ, U+1E45 ṅ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0323 ◌̣ | opsz 9–144, wght 100–900, SOFT 0–100, WONK 0–1 | yes | no | 400: 32860; var full: 224240; var opsz: 124684; var soft: 112128; var standard: 124684; var wght: 66436; var wonk: 66368 | extra | — |
| Marcellus | OFL-1.1 | 143/171 | 5/24 | U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+1E47 ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E41 ṁ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+1E61 ṡ, U+0324 ◌̤, U+0331 ◌̱, U+0323 ◌̣, U+0304 ◌̄, U+0303 ◌̃ | no variable package | no | no | 400: 22172 | extra | — |
| Tenor Sans | OFL-1.1 | 144/171 | 7/24 | U+1E5B ṛ, U+1E5D ṝ, U+1E37 ḷ, U+1E45 ṅ, U+1E47 ṇ, U+1E63 ṣ, U+1E25 ḥ, U+1E43 ṃ, U+1E96 ẖ, U+1E33 ḳ, U+1E32 Ḳ, U+1E95 ẕ, U+0324 ◌̤, U+0331 ◌̱, U+0323 ◌̣, U+0304 ◌̄, U+0303 ◌̃ | no variable package | no | no | 400: 31516 | extra | — |

## Yemen

EXTRA (16): U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+0121 ġ, U+1E25 ḥ, U+1E2B ḫ, U+1E63 ṣ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ, U+0161 š, U+015B ś, U+00B9 ¹, U+00B2 ², U+00B3 ³

| family | licence | COMMON | EXTRA | EXTRA missing | variable axes | italic | tnum | bytes latin + latin-ext | other subsets also needed | in a file but outside its CSS unicode-range |
|---|---|---|---|---|---|---|---|---|---|---|
| Literata | OFL-1.1 | 171/171 | 16/16 | — | opsz 7–72, wght 200–900 | yes | yes | 400: 37796; var opsz: 223364; var standard: 223364; var wght: 101360 | extra | — |
| Charis SIL | OFL-1.1 | 171/171 | 16/16 | — | no variable package | yes | no (digits equal width by default) | 400: 112584 | extra | — |
| Vollkorn | OFL-1.1 | 171/171 | 16/16 | — | wght 400–900 | yes | yes | 400: 42236; var wght: 79264 | extra | — |
| Alegreya | OFL-1.1 | 171/171 | 16/16 | — | wght 400–900 | yes | yes | 400: 40244; var wght: 78172 | extra | — |
| Alegreya Sans | OFL-1.1 | 171/171 | 16/16 | — | no variable package | yes | yes | 400: 42544 | extra | — |
| Andika | OFL-1.1 | 171/171 | 16/16 | — | no variable package | yes | no (digits equal width by default) | 400: 95952 | extra | — |
| Noto Serif | OFL-1.1 | 167/171 | 16/16 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 70660; var standard: 388660; var wdth: 388660; var wght: 218576 | extra | — |
| Plus Jakarta Sans | OFL-1.1 | 167/171 | 14/16 | U+02BE ʾ, U+02BF ʿ | wght 200–800 | yes | yes | 400: 20256; var wght: 46600 | extra | — |
| IBM Plex Sans | OFL-1.1 | 151/171 | 6/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+1E25 ḥ, U+1E2B ḫ, U+1E63 ṣ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ | wght 100–700, wdth 75–100 | yes | no (digits equal width by default) | 400: 37276; var standard: 112732; var wdth: 112732; var wght: 75876 | extra | — |
| IBM Plex Serif | OFL-1.1 | 151/171 | 6/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+1E25 ḥ, U+1E2B ḫ, U+1E63 ṣ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ | no variable package | yes | no (digits equal width by default) | 400: 33528 | extra | — |
| Fira Sans | OFL-1.1 | 166/171 | 14/16 | U+02BE ʾ, U+1E2B ḫ | no variable package | yes | yes | 400: 68920 | extra | — |
| Inter | OFL-1.1 | 171/171 | 16/16 | — | opsz 14–32, wght 100–900 | yes | yes | 400: 53520; var opsz: 201236; var standard: 201236; var wght: 128396 | extra | — |
| Commissioner | OFL-1.1 | 171/171 | 16/16 | — | wght 100–900, FLAR 0–100, slnt -12–0, VOLM 0–100 | no | yes | 400: 33372; var flar: 85344; var full: 169520; var slnt: 103132; var standard: 103132; var volm: 68552; var wght: 66204 | extra | — |
| EB Garamond | OFL-1.1 | 171/171 | 16/16 | — | wght 400–800 | yes | yes | 400: 78572; var wght: 156404 | extra | — |
| Cardo | OFL-1.1 | 171/171 | 16/16 | — | no variable package | yes | no (digits equal width by default) | 400: 47144 | extra | — |
| Libertinus Serif | OFL-1.1 | 171/171 | 16/16 | — | no variable package | yes | no (digits equal width by default) | 400: 84912 | extra | — |
| STIX Two Text | OFL-1.1 | 165/171 | 16/16 | — | wght 400–700 | yes | no (digits equal width by default) | 400: 46720; var wght: 82244 | extra | — |
| Crimson Pro | OFL-1.1 | 167/171 | 16/16 | — | wght 200–900 | yes | yes | 400: 32784; var wght: 88216 | extra | — |
| Newsreader | OFL-1.1 | 148/171 | 6/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+1E25 ḥ, U+1E2B ḫ, U+1E63 ṣ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ | wght 200–800, opsz 6–72 | yes | yes | 400: 33340; var opsz: 216472; var standard: 216472; var wght: 87924 | extra | — |
| Merriweather | OFL-1.1 | 171/171 | 16/16 | — | wght 300–900, opsz 18–144, wdth 87–112 | yes | yes | 400: 91592; var opsz: 325496; var standard: 667016; var wdth: 373292; var wght: 177180 | extra | — |
| Roboto Serif | OFL-1.1 | 169/171 | 16/16 | — | wdth 50–150, opsz 8–144, wght 100–900, GRAD -50–100 | yes | yes | 400: 43728; var full: 1118876; var grad: 187184; var opsz: 271520; var standard: 715928; var wdth: 268140; var wght: 111368 | extra | — |
| Lora | OFL-1.1 | 149/171 | 6/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+1E25 ḥ, U+1E2B ḫ, U+1E63 ṣ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ | wght 400–700 | yes | yes | 400: 31188; var wght: 55912 | extra | — |
| Spectral | OFL-1.1 | 171/171 | 16/16 | — | no variable package | yes | yes | 400: 41364 | extra | — |
| Brygada 1918 | OFL-1.1 | 171/171 | 16/16 | — | wght 400–700 | yes | yes | 400: 30408; var wght: 53908 | extra | — |
| Jost | OFL-1.1 | 143/171 | 6/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+1E25 ḥ, U+1E2B ḫ, U+1E63 ṣ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ | wght 100–900 | yes | yes | 400: 14728; var wght: 42656 | extra | — |
| Josefin Sans | OFL-1.1 | 146/171 | 6/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+1E25 ḥ, U+1E2B ḫ, U+1E63 ṣ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ | wght 100–700 | yes | no | 400: 20464; var wght: 48228 | extra | — |
| Manrope | OFL-1.1 | 147/171 | 6/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+1E25 ḥ, U+1E2B ḫ, U+1E63 ṣ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ | wght 200–800 | no | yes | 400: 21144; var wght: 38020 | extra | — |
| Work Sans | OFL-1.1 | 171/171 | 16/16 | — | wght 100–900 | yes | yes | 400: 33312; var wght: 85624 | extra | — |
| Public Sans | OFL-1.1 | 155/171 | 11/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E2B ḫ, U+1E6F ṯ | wght 100–900 | yes | yes | 400: 23112; var wght: 42264 | extra | — |
| Atkinson Hyperlegible Next | OFL-1.1 | 141/171 | 6/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+1E25 ḥ, U+1E2B ḫ, U+1E63 ṣ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ | wght 200–800 | yes | yes | 400: 18200; var wght: 51632 | extra | — |
| Rubik | OFL-1.1 | 144/171 | 6/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+1E25 ḥ, U+1E2B ḫ, U+1E63 ṣ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ | wght 300–900 | yes | yes | 400: 27928; var wght: 52800 | extra | — |
| Mukta | OFL-1.1 | 153/171 | 11/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E2B ḫ, U+1E93 ẓ | no variable package | no | yes | 400: 34828 | extra | — |
| Bitter | OFL-1.1 | 171/171 | 16/16 | — | wght 100–900 | yes | yes | 400: 33492; var wght: 63808 | extra | — |
| Zilla Slab | OFL-1.1 | 149/171 | 7/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+1E25 ḥ, U+1E2B ḫ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ | no variable package | yes | no | 400: 43256 | extra | — |
| Doulos SIL | OFL-1.1 | 171/171 | 16/16 | — | no variable package | no | no (digits equal width by default) | 400: 24764 | extra | — |
| Gentium Plus | OFL-1.1 | 171/171 | 16/16 | — | no variable package | yes | no (digits equal width by default) | 400: 113504 | extra | — |
| Noto Sans Display | OFL-1.1 | 167/171 | 16/16 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 60568; var standard: 368844; var wdth: 368844; var wght: 202036 | extra | — |
| Fraunces | OFL-1.1 | 164/171 | 14/16 | U+02BE ʾ, U+02BF ʿ | opsz 9–144, wght 100–900, SOFT 0–100, WONK 0–1 | yes | no | 400: 32860; var full: 224240; var opsz: 124684; var soft: 112128; var standard: 124684; var wght: 66436; var wonk: 66368 | extra | — |
| Marcellus | OFL-1.1 | 143/171 | 6/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+1E25 ḥ, U+1E2B ḫ, U+1E63 ṣ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ | no variable package | no | no | 400: 22172 | extra | — |
| Tenor Sans | OFL-1.1 | 144/171 | 3/16 | U+02BE ʾ, U+02BF ʿ, U+1E0F ḏ, U+1E0D ḍ, U+1E25 ḥ, U+1E2B ḫ, U+1E63 ṣ, U+1E6D ṭ, U+1E6F ṯ, U+1E93 ẓ, U+00B9 ¹, U+00B2 ², U+00B3 ³ | no variable package | no | no | 400: 31516 | extra | — |

## Sudan

EXTRA (27): U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+0161 š, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+0131 ı, U+014B ŋ, U+014A Ŋ, U+00F1 ñ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+00E4 ä, U+00EB ë, U+00EF ï, U+00F6 ö, U+00EA ê, U+0308 ◌̈, U+0331 ◌̱

| family | licence | COMMON | EXTRA | EXTRA missing | variable axes | italic | tnum | bytes latin + latin-ext | other subsets also needed | in a file but outside its CSS unicode-range |
|---|---|---|---|---|---|---|---|---|---|---|
| Literata | OFL-1.1 | 171/171 | 16/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | opsz 7–72, wght 200–900 | yes | yes | 400: 37796; var opsz: 223364; var standard: 223364; var wght: 101360 | extra | — |
| Charis SIL | OFL-1.1 | 171/171 | 27/27 | — | no variable package | yes | no (digits equal width by default) | 400: 112584 | extra | — |
| Vollkorn | OFL-1.1 | 171/171 | 16/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | wght 400–900 | yes | yes | 400: 42236; var wght: 79264 | extra | — |
| Alegreya | OFL-1.1 | 171/171 | 16/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | wght 400–900 | yes | yes | 400: 40244; var wght: 78172 | extra | — |
| Alegreya Sans | OFL-1.1 | 171/171 | 16/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | no variable package | yes | yes | 400: 42544 | extra | — |
| Andika | OFL-1.1 | 171/171 | 27/27 | — | no variable package | yes | no (digits equal width by default) | 400: 95952 | extra | — |
| Noto Serif | OFL-1.1 | 167/171 | 27/27 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 70660; var standard: 388660; var wdth: 388660; var wght: 218576 | extra | — |
| Plus Jakarta Sans | OFL-1.1 | 167/171 | 16/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | wght 200–800 | yes | yes | 400: 20256; var wght: 46600 | extra | — |
| IBM Plex Sans | OFL-1.1 | 151/171 | 11/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+0331 ◌̱ | wght 100–700, wdth 75–100 | yes | no (digits equal width by default) | 400: 37276; var standard: 112732; var wdth: 112732; var wght: 75876 | extra | — |
| IBM Plex Serif | OFL-1.1 | 151/171 | 11/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+0331 ◌̱ | no variable package | yes | no (digits equal width by default) | 400: 33528 | extra | — |
| Fira Sans | OFL-1.1 | 166/171 | 22/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E33 ḳ | no variable package | yes | yes | 400: 68920 | extra | — |
| Inter | OFL-1.1 | 171/171 | 24/27 | U+A723 ꜣ, U+A725 ꜥ, U+0331 ◌̱ | opsz 14–32, wght 100–900 | yes | yes | 400: 53520; var opsz: 201236; var standard: 201236; var wght: 128396 | extra | — |
| Commissioner | OFL-1.1 | 171/171 | 16/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | wght 100–900, FLAR 0–100, slnt -12–0, VOLM 0–100 | no | yes | 400: 33372; var flar: 85344; var full: 169520; var slnt: 103132; var standard: 103132; var volm: 68552; var wght: 66204 | extra | — |
| EB Garamond | OFL-1.1 | 171/171 | 25/27 | U+A723 ꜣ, U+A725 ꜥ | wght 400–800 | yes | yes | 400: 78572; var wght: 156404 | extra | — |
| Cardo | OFL-1.1 | 171/171 | 22/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+0190 Ɛ, U+0194 Ɣ | no variable package | yes | no (digits equal width by default) | 400: 47144 | extra, gothic | — |
| Libertinus Serif | OFL-1.1 | 171/171 | 25/27 | U+A723 ꜣ, U+A725 ꜥ | no variable package | yes | no (digits equal width by default) | 400: 84912 | extra | — |
| STIX Two Text | OFL-1.1 | 165/171 | 23/27 | U+A723 ꜣ, U+A725 ꜥ, U+0186 Ɔ, U+0194 Ɣ | wght 400–700 | yes | no (digits equal width by default) | 400: 46720; var wght: 82244 | extra | — |
| Crimson Pro | OFL-1.1 | 167/171 | 16/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | wght 200–900 | yes | yes | 400: 32784; var wght: 88216 | extra | — |
| Newsreader | OFL-1.1 | 148/171 | 12/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | wght 200–800, opsz 6–72 | yes | yes | 400: 33340; var opsz: 216472; var standard: 216472; var wght: 87924 | extra | — |
| Merriweather | OFL-1.1 | 171/171 | 25/27 | U+A723 ꜣ, U+A725 ꜥ | wght 300–900, opsz 18–144, wdth 87–112 | yes | yes | 400: 91592; var opsz: 325496; var standard: 667016; var wdth: 373292; var wght: 177180 | extra | — |
| Roboto Serif | OFL-1.1 | 169/171 | 16/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | wdth 50–150, opsz 8–144, wght 100–900, GRAD -50–100 | yes | yes | 400: 43728; var full: 1118876; var grad: 187184; var opsz: 271520; var standard: 715928; var wdth: 268140; var wght: 111368 | extra | — |
| Lora | OFL-1.1 | 149/171 | 11/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+0331 ◌̱ | wght 400–700 | yes | yes | 400: 31188; var wght: 55912 | extra | — |
| Spectral | OFL-1.1 | 171/171 | 16/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | no variable package | yes | yes | 400: 41364 | extra | — |
| Brygada 1918 | OFL-1.1 | 171/171 | 19/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+0190 Ɛ, U+0186 Ɔ, U+0194 Ɣ | wght 400–700 | yes | yes | 400: 30408; var wght: 53908 | extra | — |
| Jost | OFL-1.1 | 143/171 | 11/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+0331 ◌̱ | wght 100–900 | yes | yes | 400: 14728; var wght: 42656 | extra | — |
| Josefin Sans | OFL-1.1 | 146/171 | 12/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | wght 100–700 | yes | no | 400: 20464; var wght: 48228 | extra | — |
| Manrope | OFL-1.1 | 147/171 | 10/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+0308 ◌̈, U+0331 ◌̱ | wght 200–800 | no | yes | 400: 21144; var wght: 38020 | extra | — |
| Work Sans | OFL-1.1 | 171/171 | 16/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | wght 100–900 | yes | yes | 400: 33312; var wght: 85624 | extra | — |
| Public Sans | OFL-1.1 | 155/171 | 12/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+0331 ◌̱ | wght 100–900 | yes | yes | 400: 23112; var wght: 42264 | extra | — |
| Atkinson Hyperlegible Next | OFL-1.1 | 141/171 | 9/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+014B ŋ, U+014A Ŋ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+0331 ◌̱ | wght 200–800 | yes | yes | 400: 18200; var wght: 51632 | extra | — |
| Rubik | OFL-1.1 | 144/171 | 11/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+0331 ◌̱ | wght 300–900 | yes | yes | 400: 27928; var wght: 52800 | extra | — |
| Mukta | OFL-1.1 | 153/171 | 12/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E33 ḳ, U+1E0F ḏ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+0308 ◌̈, U+0331 ◌̱ | no variable package | no | yes | 400: 34828 | extra | — |
| Bitter | OFL-1.1 | 171/171 | 16/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | wght 100–900 | yes | yes | 400: 33492; var wght: 63808 | extra | — |
| Zilla Slab | OFL-1.1 | 149/171 | 10/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+0308 ◌̈, U+0331 ◌̱ | no variable package | yes | no | 400: 43256 | extra | — |
| Doulos SIL | OFL-1.1 | 171/171 | 27/27 | — | no variable package | no | no (digits equal width by default) | 400: 24764 | extra | — |
| Gentium Plus | OFL-1.1 | 171/171 | 27/27 | — | no variable package | yes | no (digits equal width by default) | 400: 113504 | extra | — |
| Noto Sans Display | OFL-1.1 | 167/171 | 27/27 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 60568; var standard: 368844; var wdth: 368844; var wght: 202036 | extra | — |
| Fraunces | OFL-1.1 | 164/171 | 16/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E96 ẖ, U+1E33 ḳ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ | opsz 9–144, wght 100–900, SOFT 0–100, WONK 0–1 | yes | no | 400: 32860; var full: 224240; var opsz: 124684; var soft: 112128; var standard: 124684; var wght: 66436; var wonk: 66368 | extra | — |
| Marcellus | OFL-1.1 | 143/171 | 10/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+0308 ◌̈, U+0331 ◌̱ | no variable package | no | no | 400: 22172 | extra | — |
| Tenor Sans | OFL-1.1 | 144/171 | 8/27 | U+A723 ꜣ, U+A725 ꜥ, U+1E2B ḫ, U+1E96 ẖ, U+1E25 ḥ, U+1E33 ḳ, U+1E6F ṯ, U+1E0F ḏ, U+014B ŋ, U+014A Ŋ, U+01F0 ǰ, U+025B ɛ, U+0190 Ɛ, U+0254 ɔ, U+0186 Ɔ, U+0263 ɣ, U+0194 Ɣ, U+0308 ◌̈, U+0331 ◌̱ | no variable package | no | no | 400: 31516 | extra | — |

## Algeria

EXTRA (31): U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E63 ṣ, U+1E6D ṭ, U+1E93 ẓ, U+010D č, U+01E7 ǧ, U+0103 ă, U+0102 Ă, U+01DD ǝ, U+018E Ǝ, U+014B ŋ, U+00E9 é, U+00E8 è, U+00EA ê, U+00EB ë, U+00E0 à, U+00E2 â, U+00E7 ç, U+00EE î, U+00EF ï, U+00F4 ô, U+0153 œ, U+00F9 ù, U+00FB û

| family | licence | COMMON | EXTRA | EXTRA missing | variable axes | italic | tnum | bytes latin + latin-ext | other subsets also needed | in a file but outside its CSS unicode-range |
|---|---|---|---|---|---|---|---|---|---|---|
| Literata | OFL-1.1 | 171/171 | 25/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+01DD ǝ, U+018E Ǝ | opsz 7–72, wght 200–900 | yes | yes | 400: 37796; var opsz: 223364; var standard: 223364; var wght: 101360 | extra | — |
| Charis SIL | OFL-1.1 | 171/171 | 31/31 | — | no variable package | yes | no (digits equal width by default) | 400: 112584 | extra | — |
| Vollkorn | OFL-1.1 | 171/171 | 27/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ | wght 400–900 | yes | yes | 400: 42236; var wght: 79264 | extra | — |
| Alegreya | OFL-1.1 | 171/171 | 25/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+01DD ǝ, U+018E Ǝ | wght 400–900 | yes | yes | 400: 40244; var wght: 78172 | extra | — |
| Alegreya Sans | OFL-1.1 | 171/171 | 25/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+01DD ǝ, U+018E Ǝ | no variable package | yes | yes | 400: 42544 | extra | — |
| Andika | OFL-1.1 | 171/171 | 31/31 | — | no variable package | yes | no (digits equal width by default) | 400: 95952 | extra | — |
| Noto Serif | OFL-1.1 | 167/171 | 31/31 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 70660; var standard: 388660; var wdth: 388660; var wght: 218576 | extra | — |
| Plus Jakarta Sans | OFL-1.1 | 167/171 | 25/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+01DD ǝ, U+018E Ǝ | wght 200–800 | yes | yes | 400: 20256; var wght: 46600 | extra | — |
| IBM Plex Sans | OFL-1.1 | 151/171 | 17/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E63 ṣ, U+1E6D ṭ, U+1E93 ẓ, U+01E7 ǧ, U+01DD ǝ, U+018E Ǝ | wght 100–700, wdth 75–100 | yes | no (digits equal width by default) | 400: 37276; var standard: 112732; var wdth: 112732; var wght: 75876 | extra | — |
| IBM Plex Serif | OFL-1.1 | 151/171 | 17/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E63 ṣ, U+1E6D ṭ, U+1E93 ẓ, U+01E7 ǧ, U+01DD ǝ, U+018E Ǝ | no variable package | yes | no (digits equal width by default) | 400: 33528 | extra | — |
| Fira Sans | OFL-1.1 | 166/171 | 31/31 | — | no variable package | yes | yes | 400: 68920 | extra | — |
| Inter | OFL-1.1 | 171/171 | 31/31 | — | opsz 14–32, wght 100–900 | yes | yes | 400: 53520; var opsz: 201236; var standard: 201236; var wght: 128396 | extra | — |
| Commissioner | OFL-1.1 | 171/171 | 25/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+01DD ǝ, U+018E Ǝ | wght 100–900, FLAR 0–100, slnt -12–0, VOLM 0–100 | no | yes | 400: 33372; var flar: 85344; var full: 169520; var slnt: 103132; var standard: 103132; var volm: 68552; var wght: 66204 | extra | — |
| EB Garamond | OFL-1.1 | 171/171 | 31/31 | — | wght 400–800 | yes | yes | 400: 78572; var wght: 156404 | extra | — |
| Cardo | OFL-1.1 | 171/171 | 28/31 | U+0190 Ɛ, U+0194 Ɣ, U+018E Ǝ | no variable package | yes | no (digits equal width by default) | 400: 47144 | extra | — |
| Libertinus Serif | OFL-1.1 | 171/171 | 31/31 | — | no variable package | yes | no (digits equal width by default) | 400: 84912 | extra | — |
| STIX Two Text | OFL-1.1 | 165/171 | 27/31 | U+0194 Ɣ, U+01E7 ǧ, U+01DD ǝ, U+018E Ǝ | wght 400–700 | yes | no (digits equal width by default) | 400: 46720; var wght: 82244 | extra | — |
| Crimson Pro | OFL-1.1 | 167/171 | 25/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+01DD ǝ, U+018E Ǝ | wght 200–900 | yes | yes | 400: 32784; var wght: 88216 | extra | — |
| Newsreader | OFL-1.1 | 148/171 | 18/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E63 ṣ, U+1E6D ṭ, U+1E93 ẓ, U+01DD ǝ, U+018E Ǝ | wght 200–800, opsz 6–72 | yes | yes | 400: 33340; var opsz: 216472; var standard: 216472; var wght: 87924 | extra | — |
| Merriweather | OFL-1.1 | 171/171 | 31/31 | — | wght 300–900, opsz 18–144, wdth 87–112 | yes | yes | 400: 91592; var opsz: 325496; var standard: 667016; var wdth: 373292; var wght: 177180 | extra | — |
| Roboto Serif | OFL-1.1 | 169/171 | 25/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+01DD ǝ, U+018E Ǝ | wdth 50–150, opsz 8–144, wght 100–900, GRAD -50–100 | yes | yes | 400: 43728; var full: 1118876; var grad: 187184; var opsz: 271520; var standard: 715928; var wdth: 268140; var wght: 111368 | extra | — |
| Lora | OFL-1.1 | 149/171 | 18/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E63 ṣ, U+1E6D ṭ, U+1E93 ẓ, U+01DD ǝ, U+018E Ǝ | wght 400–700 | yes | yes | 400: 31188; var wght: 55912 | extra | — |
| Spectral | OFL-1.1 | 171/171 | 25/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+01DD ǝ, U+018E Ǝ | no variable package | yes | yes | 400: 41364 | extra | — |
| Brygada 1918 | OFL-1.1 | 171/171 | 27/31 | U+0190 Ɛ, U+0194 Ɣ, U+01DD ǝ, U+018E Ǝ | wght 400–700 | yes | yes | 400: 30408; var wght: 53908 | extra | — |
| Jost | OFL-1.1 | 143/171 | 17/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E63 ṣ, U+1E6D ṭ, U+1E93 ẓ, U+01E7 ǧ, U+01DD ǝ, U+018E Ǝ | wght 100–900 | yes | yes | 400: 14728; var wght: 42656 | extra | — |
| Josefin Sans | OFL-1.1 | 146/171 | 18/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E63 ṣ, U+1E6D ṭ, U+1E93 ẓ, U+01DD ǝ, U+018E Ǝ | wght 100–700 | yes | no | 400: 20464; var wght: 48228 | extra | — |
| Manrope | OFL-1.1 | 147/171 | 17/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E63 ṣ, U+1E6D ṭ, U+1E93 ẓ, U+01E7 ǧ, U+01DD ǝ, U+018E Ǝ | wght 200–800 | no | yes | 400: 21144; var wght: 38020 | extra | — |
| Work Sans | OFL-1.1 | 171/171 | 27/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ | wght 100–900 | yes | yes | 400: 33312; var wght: 85624 | extra | — |
| Public Sans | OFL-1.1 | 155/171 | 24/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+01E7 ǧ, U+01DD ǝ, U+018E Ǝ | wght 100–900 | yes | yes | 400: 23112; var wght: 42264 | extra | — |
| Atkinson Hyperlegible Next | OFL-1.1 | 141/171 | 16/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E63 ṣ, U+1E6D ṭ, U+1E93 ẓ, U+01E7 ǧ, U+01DD ǝ, U+018E Ǝ, U+014B ŋ | wght 200–800 | yes | yes | 400: 18200; var wght: 51632 | extra | — |
| Rubik | OFL-1.1 | 144/171 | 17/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E63 ṣ, U+1E6D ṭ, U+1E93 ẓ, U+01E7 ǧ, U+01DD ǝ, U+018E Ǝ | wght 300–900 | yes | yes | 400: 27928; var wght: 52800 | extra | — |
| Mukta | OFL-1.1 | 153/171 | 23/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E93 ẓ, U+01E7 ǧ, U+01DD ǝ, U+018E Ǝ | no variable package | no | yes | 400: 34828 | extra | — |
| Bitter | OFL-1.1 | 171/171 | 25/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+01DD ǝ, U+018E Ǝ | wght 100–900 | yes | yes | 400: 33492; var wght: 63808 | extra | — |
| Zilla Slab | OFL-1.1 | 149/171 | 18/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E6D ṭ, U+1E93 ẓ, U+01E7 ǧ, U+01DD ǝ, U+018E Ǝ | no variable package | yes | no | 400: 43256 | extra | — |
| Doulos SIL | OFL-1.1 | 171/171 | 31/31 | — | no variable package | no | no (digits equal width by default) | 400: 24764 | extra | — |
| Gentium Plus | OFL-1.1 | 171/171 | 31/31 | — | no variable package | yes | no (digits equal width by default) | 400: 113504 | extra | — |
| Noto Sans Display | OFL-1.1 | 167/171 | 31/31 | — | wght 100–900, wdth 62.5–100 | yes | yes | 400: 60568; var standard: 368844; var wdth: 368844; var wght: 202036 | extra | — |
| Fraunces | OFL-1.1 | 164/171 | 25/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+01DD ǝ, U+018E Ǝ | opsz 9–144, wght 100–900, SOFT 0–100, WONK 0–1 | yes | no | 400: 32860; var full: 224240; var opsz: 124684; var soft: 112128; var standard: 124684; var wght: 66436; var wonk: 66368 | extra | — |
| Marcellus | OFL-1.1 | 143/171 | 17/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E63 ṣ, U+1E6D ṭ, U+1E93 ẓ, U+01E7 ǧ, U+01DD ǝ, U+018E Ǝ | no variable package | no | no | 400: 22172 | extra | — |
| Tenor Sans | OFL-1.1 | 144/171 | 16/31 | U+025B ɛ, U+0190 Ɛ, U+0263 ɣ, U+0194 Ɣ, U+1E0D ḍ, U+1E25 ḥ, U+1E5B ṛ, U+1E5A Ṛ, U+1E63 ṣ, U+1E6D ṭ, U+1E93 ẓ, U+01E7 ǧ, U+01DD ǝ, U+018E Ǝ, U+014B ŋ | no variable package | no | no | 400: 31516 | extra | — |

## Greek

Assigned letters (Unicode category L, Node 25.4.0, Unicode 16.0): U+0370–03FF = 129 (of which 14 are the Coptic letters U+03E2–03EF); U+1F00–1FFF = 218.

| family | U+0370–03FF | same, without Coptic | U+1F00–1FFF (polytonic) | Greek subset files shipped |
|---|---|---|---|---|
| Literata | 82/129 | 82/115 | 218/218 | greek, greek-ext |
| Vollkorn | 83/129 | 83/115 | 0/218 | greek |
| Alegreya | 77/129 | 77/115 | 218/218 | greek, greek-ext |
| EB Garamond | 89/129 | 89/115 | 218/218 | greek, greek-ext |
| Cardo | 128/129 | 114/115 | 218/218 | greek, greek-ext |
| Libertinus Serif | 104/129 | 104/115 | 218/218 | greek, greek-ext |
| STIX Two Text | 88/129 | 88/115 | 0/218 | greek |
| Noto Serif | 115/129 | 115/115 | 218/218 | greek, greek-ext |
| IBM Plex Sans | 69/129 | 69/115 | 0/218 | greek |
| Fira Sans | 115/129 | 115/115 | 218/218 | greek, greek-ext |
| Inter | 99/129 | 99/115 | 218/218 | greek, greek-ext |
| Commissioner | 72/129 | 72/115 | 0/218 | greek |
| Manrope | 70/129 | 70/115 | 0/218 | greek |

Missing letters (long runs written as ranges with a count):

- **Literata** — 0370 block: U+0370–U+0373 (4), U+0376–U+0377 (2), U+037B–U+037D (3), U+037F Ϳ, U+03CF–U+03D6 (8), U+03E2–U+03F5 (20), U+03F7–U+03FF (9). Polytonic: —.
- **Vollkorn** — 0370 block: U+0370–U+0373 (4), U+0376–U+0377 (2), U+037A–U+037D (4), U+037F Ϳ, U+03D0 ϐ, U+03D3–U+03D4 (2), U+03D8–U+03EF (24), U+03F3 ϳ, U+03F5 ϵ, U+03FA–U+03FF (6). Polytonic: U+1F00–U+1F15 (22), U+1F18–U+1F1D (6), U+1F20–U+1F45 (38), U+1F48–U+1F4D (6), U+1F50–U+1F57 (8), U+1F59 Ὑ, U+1F5B Ὓ, U+1F5D Ὕ, U+1F5F–U+1F7D (31), U+1F80–U+1FB4 (53), U+1FB6–U+1FBC (7), U+1FBE ι, U+1FC2–U+1FC4 (3), U+1FC6–U+1FCC (7), U+1FD0–U+1FD3 (4), U+1FD6–U+1FDB (6), U+1FE0–U+1FEC (13), U+1FF2–U+1FF4 (3), U+1FF6–U+1FFC (7).
- **Alegreya** — 0370 block: U+0370–U+0373 (4), U+0376–U+0377 (2), U+037B–U+037D (3), U+037F Ϳ, U+03D0 ϐ, U+03D2–U+03D4 (3), U+03D8–U+03EF (24), U+03F1–U+03F5 (5), U+03F7–U+03FF (9). Polytonic: —.
- **EB Garamond** — 0370 block: U+0370–U+0373 (4), U+0376–U+0377 (2), U+037B–U+037D (3), U+037F Ϳ, U+03D0 ϐ, U+03D8 Ϙ, U+03DA Ϛ, U+03DE–U+03E0 (3), U+03E2–U+03EF (14), U+03F3–U+03F5 (3), U+03F7–U+03F8 (2), U+03FA Ϻ, U+03FC–U+03FF (4). Polytonic: —.
- **Cardo** — 0370 block: U+03CF Ϗ. Polytonic: —.
- **Libertinus Serif** — 0370 block: U+0370–U+0373 (4), U+0376–U+0377 (2), U+037F Ϳ, U+03CF Ϗ, U+03E2–U+03EF (14), U+03F7 Ϸ, U+03FA Ϻ, U+03FC ϼ. Polytonic: —.
- **STIX Two Text** — 0370 block: U+0370–U+0374 (5), U+0376–U+0377 (2), U+037A–U+037D (4), U+037F Ϳ, U+03CF Ϗ, U+03D3–U+03D4 (2), U+03D7 ϗ, U+03E2–U+03EF (14), U+03F2–U+03F3 (2), U+03F7–U+03FF (9). Polytonic: U+1F00–U+1F15 (22), U+1F18–U+1F1D (6), U+1F20–U+1F45 (38), U+1F48–U+1F4D (6), U+1F50–U+1F57 (8), U+1F59 Ὑ, U+1F5B Ὓ, U+1F5D Ὕ, U+1F5F–U+1F7D (31), U+1F80–U+1FB4 (53), U+1FB6–U+1FBC (7), U+1FBE ι, U+1FC2–U+1FC4 (3), U+1FC6–U+1FCC (7), U+1FD0–U+1FD3 (4), U+1FD6–U+1FDB (6), U+1FE0–U+1FEC (13), U+1FF2–U+1FF4 (3), U+1FF6–U+1FFC (7).
- **Noto Serif** — 0370 block: U+03E2–U+03EF (14). Polytonic: —.
- **IBM Plex Sans** — 0370 block: U+0370–U+0374 (5), U+0376–U+0377 (2), U+037A–U+037D (4), U+037F Ϳ, U+03CF–U+03F5 (39), U+03F7–U+03FF (9). Polytonic: U+1F00–U+1F15 (22), U+1F18–U+1F1D (6), U+1F20–U+1F45 (38), U+1F48–U+1F4D (6), U+1F50–U+1F57 (8), U+1F59 Ὑ, U+1F5B Ὓ, U+1F5D Ὕ, U+1F5F–U+1F7D (31), U+1F80–U+1FB4 (53), U+1FB6–U+1FBC (7), U+1FBE ι, U+1FC2–U+1FC4 (3), U+1FC6–U+1FCC (7), U+1FD0–U+1FD3 (4), U+1FD6–U+1FDB (6), U+1FE0–U+1FEC (13), U+1FF2–U+1FF4 (3), U+1FF6–U+1FFC (7).
- **Fira Sans** — 0370 block: U+03E2–U+03EF (14). Polytonic: —.
- **Inter** — 0370 block: U+0370–U+0373 (4), U+0377 ͷ, U+03D8–U+03DB (4), U+03DE–U+03EF (18), U+03F7–U+03F8 (2), U+03FB ϻ. Polytonic: —.
- **Commissioner** — 0370 block: U+0370–U+0373 (4), U+0376–U+0377 (2), U+037A–U+037D (4), U+037F Ϳ, U+03D0–U+03D6 (7), U+03D8–U+03F5 (30), U+03F7–U+03FF (9). Polytonic: U+1F00–U+1F15 (22), U+1F18–U+1F1D (6), U+1F20–U+1F45 (38), U+1F48–U+1F4D (6), U+1F50–U+1F57 (8), U+1F59 Ὑ, U+1F5B Ὓ, U+1F5D Ὕ, U+1F5F–U+1F7D (31), U+1F80–U+1FB4 (53), U+1FB6–U+1FBC (7), U+1FBE ι, U+1FC2–U+1FC4 (3), U+1FC6–U+1FCC (7), U+1FD0–U+1FD3 (4), U+1FD6–U+1FDB (6), U+1FE0–U+1FEC (13), U+1FF2–U+1FF4 (3), U+1FF6–U+1FFC (7).
- **Manrope** — 0370 block: U+0370–U+0373 (4), U+0376–U+0377 (2), U+037A–U+037D (4), U+037F Ϳ, U+03CF–U+03F5 (39), U+03F7–U+03FF (9). Polytonic: U+1F00–U+1F15 (22), U+1F18–U+1F1D (6), U+1F20–U+1F45 (38), U+1F48–U+1F4D (6), U+1F50–U+1F57 (8), U+1F59 Ὑ, U+1F5B Ὓ, U+1F5D Ὕ, U+1F5F–U+1F7D (31), U+1F80–U+1FB4 (53), U+1FB6–U+1FBC (7), U+1FBE ι, U+1FC2–U+1FC4 (3), U+1FC6–U+1FCC (7), U+1FD0–U+1FD3 (4), U+1FD6–U+1FDB (6), U+1FE0–U+1FEC (13), U+1FF2–U+1FF4 (3), U+1FF6–U+1FFC (7).

## Armenian (U+0531–0556, U+0561–0587 = 77)

| family | version | licence | covered | missing | variable axes | italic | bytes armenian subset (400) |
|---|---|---|---|---|---|---|---|
| noto-serif-armenian | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 77/77 | — | wght 100–900, wdth 62.5–100 | no | 8728 |
| noto-sans-armenian | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 77/77 | — | wght 100–900, wdth 62.5–100 | no | 8276 |

## Arabic-script faces

Set definitions:

- letters 0621-064A (42): U+0621 ء, U+0622 آ, U+0623 أ, U+0624 ؤ, U+0625 إ, U+0626 ئ, U+0627 ا, U+0628 ب, U+0629 ة, U+062A ت, U+062B ث, U+062C ج, U+062D ح, U+062E خ, U+062F د, U+0630 ذ, U+0631 ر, U+0632 ز, U+0633 س, U+0634 ش, U+0635 ص, U+0636 ض, U+0637 ط, U+0638 ظ, U+0639 ع, U+063A غ, U+063B ػ, U+063C ؼ, U+063D ؽ, U+063E ؾ, U+063F ؿ, U+0640 ـ, U+0641 ف, U+0642 ق, U+0643 ك, U+0644 ل, U+0645 م, U+0646 ن, U+0647 ه, U+0648 و, U+0649 ى, U+064A ي
- marks 064B-0652 (8): U+064B ◌ً, U+064C ◌ٌ, U+064D ◌ٍ, U+064E ◌َ, U+064F ◌ُ, U+0650 ◌ِ, U+0651 ◌ّ, U+0652 ◌ْ
- digits 0660-0669 (10): U+0660 ٠, U+0661 ١, U+0662 ٢, U+0663 ٣, U+0664 ٤, U+0665 ٥, U+0666 ٦, U+0667 ٧, U+0668 ٨, U+0669 ٩
- Ottoman+Persian (8): U+067E پ, U+0686 چ, U+0698 ژ, U+06AF گ, U+06AD ڭ, U+06A9 ک, U+06CC ی, U+06C0 ۀ
- Sorani (7): U+0695 ڕ, U+06B5 ڵ, U+06CE ێ, U+06C6 ۆ, U+06D5 ە, U+06A4 ڤ, U+068E ڎ
- Urdu (18): U+0679 ٹ, U+0688 ڈ, U+0691 ڑ, U+06BA ں, U+06D2 ے, U+06BE ھ, U+06C1 ہ, U+06C3 ۃ, U+06F0 ۰, U+06F1 ۱, U+06F2 ۲, U+06F3 ۳, U+06F4 ۴, U+06F5 ۵, U+06F6 ۶, U+06F7 ۷, U+06F8 ۸, U+06F9 ۹
- Sindhi (18): U+067B ٻ, U+0680 ڀ, U+067A ٺ, U+067D ٽ, U+067F ٿ, U+0684 ڄ, U+0683 ڃ, U+0687 ڇ, U+068A ڊ, U+068C ڌ, U+068D ڍ, U+068F ڏ, U+0699 ڙ, U+06A6 ڦ, U+06AA ڪ, U+06B3 ڳ, U+06B1 ڱ, U+06BB ڻ
- Pashto (12): U+067C ټ, U+0689 ډ, U+0693 ړ, U+06BC ڼ, U+069A ښ, U+0696 ږ, U+0685 څ, U+0681 ځ, U+06AB ګ, U+06CD ۍ, U+06D0 ې, U+0626 ئ
- Jawi+Pegon (9): U+06A0 ڠ, U+06BD ڽ, U+06A4 ڤ, U+0762 ݢ, U+06CF ۏ, U+0686 چ, U+068E ڎ, U+069F ڟ, U+06AE ڮ
- Tuareg+Kabyle (4): U+06A8 ڨ, U+06A5 ڥ, U+06AD ڭ, U+0698 ژ

| family | letters 0621-064A | marks 064B-0652 | digits 0660-0669 | Ottoman+Persian | Sorani | Urdu | Sindhi | Pashto | Jawi+Pegon | Tuareg+Kabyle |
|---|---|---|---|---|---|---|---|---|---|---|
| scheherazade-new | 42/42 | 8/8 | 10/10 | 8/8 | 7/7 | 18/18 | 18/18 | 12/12 | 9/9 | 4/4 |
| markazi-text | 37/42 | 8/8 | 10/10 | 6/8 | 1/7 | 18/18 | 0/18 | 1/12 | 2/9 | 1/4 |
| reem-kufi | 37/42 | 8/8 | 10/10 | 7/8 | 7/7 | 18/18 | 2/18 | 3/12 | 8/9 | 1/4 |
| aref-ruqaa | 37/42 | 8/8 | 10/10 | 7/8 | 7/7 | 17/18 | 1/18 | 1/12 | 7/9 | 1/4 |
| lateef | 42/42 | 8/8 | 10/10 | 8/8 | 7/7 | 18/18 | 18/18 | 12/12 | 9/9 | 4/4 |
| harmattan | 42/42 | 8/8 | 10/10 | 8/8 | 7/7 | 18/18 | 18/18 | 12/12 | 9/9 | 4/4 |
| noto-kufi-arabic | 42/42 | 8/8 | 10/10 | 8/8 | 7/7 | 18/18 | 18/18 | 12/12 | 9/9 | 4/4 |
| noto-sans-arabic | 42/42 | 8/8 | 10/10 | 8/8 | 7/7 | 18/18 | 18/18 | 12/12 | 9/9 | 4/4 |
| ibm-plex-sans-arabic | 42/42 | 8/8 | 10/10 | 8/8 | 7/7 | 18/18 | 18/18 | 12/12 | 9/9 | 4/4 |
| noto-nastaliq-urdu | 42/42 | 8/8 | 10/10 | 8/8 | 7/7 | 18/18 | 17/18 | 12/12 | 9/9 | 4/4 |
| gulzar | 36/42 | 8/8 | 10/10 | 6/8 | 0/7 | 18/18 | 1/18 | 1/12 | 1/9 | 1/4 |
| vazirmatn | 38/42 | 8/8 | 10/10 | 8/8 | 6/7 | 18/18 | 1/18 | 12/12 | 6/9 | 2/4 |
| alkalami | 38/42 | 8/8 | 10/10 | 6/8 | 2/7 | 2/18 | 5/18 | 2/12 | 3/9 | 4/4 |
| rubik | 37/42 | 8/8 | 10/10 | 6/8 | 1/7 | 11/18 | 0/18 | 1/12 | 2/9 | 1/4 |
| readex-pro | 37/42 | 8/8 | 10/10 | 0/8 | 1/7 | 1/18 | 0/18 | 1/12 | 1/9 | 0/4 |
| el-messiri | 37/42 | 8/8 | 10/10 | 6/8 | 1/7 | 18/18 | 0/18 | 1/12 | 2/9 | 1/4 |
| mada | 42/42 | 8/8 | 10/10 | 8/8 | 7/7 | 18/18 | 18/18 | 12/12 | 9/9 | 4/4 |
| katibeh | 42/42 | 8/8 | 10/10 | 7/8 | 7/7 | 18/18 | 18/18 | 12/12 | 9/9 | 4/4 |
| mirza | 42/42 | 8/8 | 10/10 | 7/8 | 7/7 | 18/18 | 18/18 | 12/12 | 9/9 | 4/4 |

| family | version | licence | variable axes | italic | tnum | bytes arabic subset |
|---|---|---|---|---|---|---|
| scheherazade-new | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | no variable package | no | no | 400: 76788 |
| markazi-text | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | wght 400–700 | no | no | 400: 21096; var wght: 38600 |
| reem-kufi | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | wght 400–700 | no | no | 400: 7628; var wght: 10976 |
| aref-ruqaa | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | no variable package | no | no | 400: 37940 |
| lateef | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | no variable package | no | yes | 400: 59132 |
| harmattan | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | no variable package | no | no | 400: 133264 |
| noto-kufi-arabic | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | wght 100–900 | no | yes | 400: 40416; var wght: 119996 |
| noto-sans-arabic | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | wght 100–900, wdth 62.5–100 | no | yes | 400: 45480; var standard: 279732; var wdth: 279732; var wght: 162140 |
| ibm-plex-sans-arabic | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | no variable package | no | no | 400: 38724 |
| noto-nastaliq-urdu | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | wght 400–700 | no | no | 400: 154660; var wght: 233536 |
| gulzar | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | no variable package | no | yes | 400: 208956 |
| vazirmatn | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | wght 100–900 | no | yes | 400: 19444; var wght: 44380 |
| alkalami | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | no variable package | no | no | 400: 26140 |
| rubik | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | wght 300–900 | yes | yes | 400: 16040; var wght: 31060 |
| readex-pro | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | wght 160–700, HEXP 0–100 | no | no | 400: 8752; var full: 36840; var hexp: 36840; var wght: 21456 |
| el-messiri | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | wght 400–700 | no | no | 400: 10732; var wght: 20508 |
| mada | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | wght 200–900 | no | no | 400: 11028; var wght: 27040 |
| katibeh | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | no variable package | no | no | 400: 39112 |
| mirza | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | no variable package | no | no | 400: 38784 |

Missing characters:

- **scheherazade-new** — none
- **markazi-text**
  - letters 0621-064A: U+063B ػ, U+063C ؼ, U+063D ؽ, U+063E ؾ, U+063F ؿ
  - Ottoman+Persian: U+06AD ڭ, U+06C0 ۀ
  - Sorani: U+0695 ڕ, U+06B5 ڵ, U+06CE ێ, U+06C6 ۆ, U+06D5 ە, U+068E ڎ
  - Sindhi: U+067B ٻ, U+0680 ڀ, U+067A ٺ, U+067D ٽ, U+067F ٿ, U+0684 ڄ, U+0683 ڃ, U+0687 ڇ, U+068A ڊ, U+068C ڌ, U+068D ڍ, U+068F ڏ, U+0699 ڙ, U+06A6 ڦ, U+06AA ڪ, U+06B3 ڳ, U+06B1 ڱ, U+06BB ڻ
  - Pashto: U+067C ټ, U+0689 ډ, U+0693 ړ, U+06BC ڼ, U+069A ښ, U+0696 ږ, U+0685 څ, U+0681 ځ, U+06AB ګ, U+06CD ۍ, U+06D0 ې
  - Jawi+Pegon: U+06A0 ڠ, U+06BD ڽ, U+0762 ݢ, U+06CF ۏ, U+068E ڎ, U+069F ڟ, U+06AE ڮ
  - Tuareg+Kabyle: U+06A8 ڨ, U+06A5 ڥ, U+06AD ڭ
- **reem-kufi**
  - letters 0621-064A: U+063B ػ, U+063C ؼ, U+063D ؽ, U+063E ؾ, U+063F ؿ
  - Ottoman+Persian: U+06AD ڭ
  - Sindhi: U+067B ٻ, U+0680 ڀ, U+067D ٽ, U+067F ٿ, U+0684 ڄ, U+0683 ڃ, U+0687 ڇ, U+068A ڊ, U+068C ڌ, U+068D ڍ, U+068F ڏ, U+0699 ڙ, U+06A6 ڦ, U+06AA ڪ, U+06B3 ڳ, U+06B1 ڱ
  - Pashto: U+067C ټ, U+0689 ډ, U+0693 ړ, U+069A ښ, U+0696 ږ, U+0685 څ, U+0681 ځ, U+06AB ګ, U+06CD ۍ
  - Jawi+Pegon: U+069F ڟ
  - Tuareg+Kabyle: U+06A8 ڨ, U+06A5 ڥ, U+06AD ڭ
- **aref-ruqaa**
  - letters 0621-064A: U+063B ػ, U+063C ؼ, U+063D ؽ, U+063E ؾ, U+063F ؿ
  - Ottoman+Persian: U+06AD ڭ
  - Urdu: U+06C3 ۃ
  - Sindhi: U+067B ٻ, U+0680 ڀ, U+067A ٺ, U+067D ٽ, U+067F ٿ, U+0684 ڄ, U+0683 ڃ, U+0687 ڇ, U+068A ڊ, U+068C ڌ, U+068D ڍ, U+068F ڏ, U+0699 ڙ, U+06A6 ڦ, U+06AA ڪ, U+06B3 ڳ, U+06B1 ڱ
  - Pashto: U+067C ټ, U+0689 ډ, U+0693 ړ, U+06BC ڼ, U+069A ښ, U+0696 ږ, U+0685 څ, U+0681 ځ, U+06AB ګ, U+06CD ۍ, U+06D0 ې
  - Jawi+Pegon: U+069F ڟ, U+06AE ڮ
  - Tuareg+Kabyle: U+06A8 ڨ, U+06A5 ڥ, U+06AD ڭ
- **lateef** — none
- **harmattan** — none
- **noto-kufi-arabic** — none
- **noto-sans-arabic** — none
- **ibm-plex-sans-arabic** — none
- **noto-nastaliq-urdu**
  - Sindhi: U+06AA ڪ
- **gulzar**
  - letters 0621-064A: U+063B ػ, U+063C ؼ, U+063D ؽ, U+063E ؾ, U+063F ؿ, U+0640 ـ
  - Ottoman+Persian: U+06AD ڭ, U+06C0 ۀ
  - Sorani: U+0695 ڕ, U+06B5 ڵ, U+06CE ێ, U+06C6 ۆ, U+06D5 ە, U+06A4 ڤ, U+068E ڎ
  - Sindhi: U+067B ٻ, U+0680 ڀ, U+067A ٺ, U+067D ٽ, U+067F ٿ, U+0684 ڄ, U+0683 ڃ, U+0687 ڇ, U+068A ڊ, U+068C ڌ, U+068D ڍ, U+068F ڏ, U+0699 ڙ, U+06A6 ڦ, U+06B3 ڳ, U+06B1 ڱ, U+06BB ڻ
  - Pashto: U+067C ټ, U+0689 ډ, U+0693 ړ, U+06BC ڼ, U+069A ښ, U+0696 ږ, U+0685 څ, U+0681 ځ, U+06AB ګ, U+06CD ۍ, U+06D0 ې
  - Jawi+Pegon: U+06A0 ڠ, U+06BD ڽ, U+06A4 ڤ, U+0762 ݢ, U+06CF ۏ, U+068E ڎ, U+069F ڟ, U+06AE ڮ
  - Tuareg+Kabyle: U+06A8 ڨ, U+06A5 ڥ, U+06AD ڭ
- **vazirmatn**
  - letters 0621-064A: U+063B ػ, U+063C ؼ, U+063E ؾ, U+063F ؿ
  - Sorani: U+068E ڎ
  - Sindhi: U+067B ٻ, U+0680 ڀ, U+067A ٺ, U+067D ٽ, U+067F ٿ, U+0684 ڄ, U+0683 ڃ, U+0687 ڇ, U+068A ڊ, U+068C ڌ, U+068D ڍ, U+068F ڏ, U+0699 ڙ, U+06A6 ڦ, U+06B3 ڳ, U+06B1 ڱ, U+06BB ڻ
  - Jawi+Pegon: U+068E ڎ, U+069F ڟ, U+06AE ڮ
  - Tuareg+Kabyle: U+06A8 ڨ, U+06A5 ڥ
- **alkalami**
  - letters 0621-064A: U+063B ػ, U+063C ؼ, U+063D ؽ, U+063E ؾ
  - Ottoman+Persian: U+0686 چ, U+06C0 ۀ
  - Sorani: U+0695 ڕ, U+06B5 ڵ, U+06CE ێ, U+06D5 ە, U+068E ڎ
  - Urdu: U+0679 ٹ, U+0688 ڈ, U+0691 ڑ, U+06BE ھ, U+06C1 ہ, U+06C3 ۃ, U+06F0 ۰, U+06F1 ۱, U+06F2 ۲, U+06F3 ۳, U+06F4 ۴, U+06F5 ۵, U+06F6 ۶, U+06F7 ۷, U+06F8 ۸, U+06F9 ۹
  - Sindhi: U+0680 ڀ, U+067A ٺ, U+067F ٿ, U+0687 ڇ, U+068A ڊ, U+068C ڌ, U+068D ڍ, U+068F ڏ, U+0699 ڙ, U+06A6 ڦ, U+06B3 ڳ, U+06B1 ڱ, U+06BB ڻ
  - Pashto: U+067C ټ, U+0689 ډ, U+0693 ړ, U+06BC ڼ, U+069A ښ, U+0696 ږ, U+0685 څ, U+0681 ځ, U+06AB ګ, U+06CD ۍ
  - Jawi+Pegon: U+06BD ڽ, U+0762 ݢ, U+06CF ۏ, U+0686 چ, U+068E ڎ, U+06AE ڮ
- **rubik**
  - letters 0621-064A: U+063B ػ, U+063C ؼ, U+063D ؽ, U+063E ؾ, U+063F ؿ
  - Ottoman+Persian: U+06AD ڭ, U+06C0 ۀ
  - Sorani: U+0695 ڕ, U+06B5 ڵ, U+06CE ێ, U+06C6 ۆ, U+06D5 ە, U+068E ڎ
  - Urdu: U+0679 ٹ, U+0688 ڈ, U+0691 ڑ, U+06D2 ے, U+06BE ھ, U+06C1 ہ, U+06C3 ۃ
  - Sindhi: U+067B ٻ, U+0680 ڀ, U+067A ٺ, U+067D ٽ, U+067F ٿ, U+0684 ڄ, U+0683 ڃ, U+0687 ڇ, U+068A ڊ, U+068C ڌ, U+068D ڍ, U+068F ڏ, U+0699 ڙ, U+06A6 ڦ, U+06AA ڪ, U+06B3 ڳ, U+06B1 ڱ, U+06BB ڻ
  - Pashto: U+067C ټ, U+0689 ډ, U+0693 ړ, U+06BC ڼ, U+069A ښ, U+0696 ږ, U+0685 څ, U+0681 ځ, U+06AB ګ, U+06CD ۍ, U+06D0 ې
  - Jawi+Pegon: U+06A0 ڠ, U+06BD ڽ, U+0762 ݢ, U+06CF ۏ, U+068E ڎ, U+069F ڟ, U+06AE ڮ
  - Tuareg+Kabyle: U+06A8 ڨ, U+06A5 ڥ, U+06AD ڭ
- **readex-pro**
  - letters 0621-064A: U+063B ػ, U+063C ؼ, U+063D ؽ, U+063E ؾ, U+063F ؿ
  - Ottoman+Persian: U+067E پ, U+0686 چ, U+0698 ژ, U+06AF گ, U+06AD ڭ, U+06A9 ک, U+06CC ی, U+06C0 ۀ
  - Sorani: U+0695 ڕ, U+06B5 ڵ, U+06CE ێ, U+06C6 ۆ, U+06D5 ە, U+068E ڎ
  - Urdu: U+0679 ٹ, U+0688 ڈ, U+0691 ڑ, U+06D2 ے, U+06BE ھ, U+06C1 ہ, U+06C3 ۃ, U+06F0 ۰, U+06F1 ۱, U+06F2 ۲, U+06F3 ۳, U+06F4 ۴, U+06F5 ۵, U+06F6 ۶, U+06F7 ۷, U+06F8 ۸, U+06F9 ۹
  - Sindhi: U+067B ٻ, U+0680 ڀ, U+067A ٺ, U+067D ٽ, U+067F ٿ, U+0684 ڄ, U+0683 ڃ, U+0687 ڇ, U+068A ڊ, U+068C ڌ, U+068D ڍ, U+068F ڏ, U+0699 ڙ, U+06A6 ڦ, U+06AA ڪ, U+06B3 ڳ, U+06B1 ڱ, U+06BB ڻ
  - Pashto: U+067C ټ, U+0689 ډ, U+0693 ړ, U+06BC ڼ, U+069A ښ, U+0696 ږ, U+0685 څ, U+0681 ځ, U+06AB ګ, U+06CD ۍ, U+06D0 ې
  - Jawi+Pegon: U+06A0 ڠ, U+06BD ڽ, U+0762 ݢ, U+06CF ۏ, U+0686 چ, U+068E ڎ, U+069F ڟ, U+06AE ڮ
  - Tuareg+Kabyle: U+06A8 ڨ, U+06A5 ڥ, U+06AD ڭ, U+0698 ژ
- **el-messiri**
  - letters 0621-064A: U+063B ػ, U+063C ؼ, U+063D ؽ, U+063E ؾ, U+063F ؿ
  - Ottoman+Persian: U+06AD ڭ, U+06C0 ۀ
  - Sorani: U+0695 ڕ, U+06B5 ڵ, U+06CE ێ, U+06C6 ۆ, U+06D5 ە, U+068E ڎ
  - Sindhi: U+067B ٻ, U+0680 ڀ, U+067A ٺ, U+067D ٽ, U+067F ٿ, U+0684 ڄ, U+0683 ڃ, U+0687 ڇ, U+068A ڊ, U+068C ڌ, U+068D ڍ, U+068F ڏ, U+0699 ڙ, U+06A6 ڦ, U+06AA ڪ, U+06B3 ڳ, U+06B1 ڱ, U+06BB ڻ
  - Pashto: U+067C ټ, U+0689 ډ, U+0693 ړ, U+06BC ڼ, U+069A ښ, U+0696 ږ, U+0685 څ, U+0681 ځ, U+06AB ګ, U+06CD ۍ, U+06D0 ې
  - Jawi+Pegon: U+06A0 ڠ, U+06BD ڽ, U+0762 ݢ, U+06CF ۏ, U+068E ڎ, U+069F ڟ, U+06AE ڮ
  - Tuareg+Kabyle: U+06A8 ڨ, U+06A5 ڥ, U+06AD ڭ
- **mada** — none
- **katibeh**
  - Ottoman+Persian: U+06C0 ۀ
- **mirza**
  - Ottoman+Persian: U+06C0 ۀ

Full coverage per set (base = letters + marks + Arabic-Indic digits all complete):

- base: scheherazade-new, lateef, harmattan, noto-kufi-arabic, noto-sans-arabic, ibm-plex-sans-arabic, noto-nastaliq-urdu, mada, katibeh, mirza
- base + Ottoman+Persian: scheherazade-new, lateef, harmattan, noto-kufi-arabic, noto-sans-arabic, ibm-plex-sans-arabic, noto-nastaliq-urdu, mada
- base + Sorani: scheherazade-new, lateef, harmattan, noto-kufi-arabic, noto-sans-arabic, ibm-plex-sans-arabic, noto-nastaliq-urdu, mada, katibeh, mirza
- base + Urdu: scheherazade-new, lateef, harmattan, noto-kufi-arabic, noto-sans-arabic, ibm-plex-sans-arabic, noto-nastaliq-urdu, mada, katibeh, mirza
- base + Sindhi: scheherazade-new, lateef, harmattan, noto-kufi-arabic, noto-sans-arabic, ibm-plex-sans-arabic, mada, katibeh, mirza
- base + Pashto: scheherazade-new, lateef, harmattan, noto-kufi-arabic, noto-sans-arabic, ibm-plex-sans-arabic, noto-nastaliq-urdu, mada, katibeh, mirza
- base + Jawi+Pegon: scheherazade-new, lateef, harmattan, noto-kufi-arabic, noto-sans-arabic, ibm-plex-sans-arabic, noto-nastaliq-urdu, mada, katibeh, mirza
- base + Tuareg+Kabyle: scheherazade-new, lateef, harmattan, noto-kufi-arabic, noto-sans-arabic, ibm-plex-sans-arabic, noto-nastaliq-urdu, mada, katibeh, mirza

## Special scripts

Code points = union of the 400 normal woff2 files. The non-ASCII column leaves out U+0000–007F.

| package | exists | version | licence | code points | of which above U+007F | 400 subsets |
|---|---|---|---|---|---|---|
| @fontsource/noto-sans-syriac | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 456 | 359 | extra, latin, latin-ext, syriac |
| @fontsource/noto-sans-syriac-eastern | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 456 | 359 | extra, latin, latin-ext, syriac |
| @fontsource/noto-sans-syriac-western | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 446 | 349 | extra, latin, latin-ext, syriac |
| @fontsource/noto-serif-hebrew | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 463 | 366 | extra, hebrew, latin, latin-ext |
| @fontsource/noto-sans-georgian | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 509 | 412 | cyrillic-ext, extra, georgian, greek-ext, latin, latin-ext, math, symbols |
| @fontsource/noto-serif-georgian | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 509 | 412 | extra, georgian, latin, latin-ext |
| @fontsource/noto-sans-cuneiform | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 1569 | 1472 | cuneiform, extra, latin, latin-ext |
| @fontsource/noto-sans-anatolian-hieroglyphs | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 919 | 822 | anatolian-hieroglyphs, extra, latin, latin-ext |
| @fontsource/noto-sans-lycian | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 363 | 266 | extra, latin, latin-ext, lycian |
| @fontsource/noto-sans-lydian | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 359 | 262 | extra, latin, latin-ext, lydian |
| @fontsource/noto-sans-carian | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 382 | 285 | carian, extra, latin, latin-ext |
| @fontsource/noto-sans-old-turkic | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 397 | 300 | extra, latin, latin-ext, old-turkic |
| @fontsource/noto-sans-ugaritic | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 366 | 269 | extra, latin, latin-ext, ugaritic |
| @fontsource/noto-sans-phoenician | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 364 | 267 | extra, latin, latin-ext, phoenician |
| @fontsource/noto-sans-imperial-aramaic | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 353 | 256 | extra, imperial-aramaic, latin, latin-ext |
| @fontsource/noto-sans-palmyrene | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 367 | 270 | extra, latin, latin-ext, palmyrene |
| @fontsource/noto-sans-nabataean | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 375 | 278 | extra, latin, latin-ext, nabataean |
| @fontsource/noto-sans-mandaic | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 355 | 258 | extra, latin, latin-ext, mandaic |
| @fontsource/noto-sans-hatran | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 362 | 265 | extra, hatran, latin, latin-ext |
| @fontsource/noto-sans-old-persian | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 385 | 288 | extra, latin, latin-ext, old-persian |
| @fontsource/noto-sans-inscriptional-pahlavi | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 349 | 252 | extra, inscriptional-pahlavi, latin, latin-ext |
| @fontsource/noto-sans-inscriptional-parthian | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 352 | 255 | extra, inscriptional-parthian, latin, latin-ext |
| @fontsource/noto-sans-javanese | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 428 | 331 | extra, javanese, latin, latin-ext |
| @fontsource/noto-sans-balinese | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 450 | 353 | balinese, extra, latin, latin-ext |
| @fontsource/noto-sans-sundanese | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 408 | 311 | extra, latin, latin-ext, sundanese |
| @fontsource/noto-sans-batak | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 382 | 285 | batak, extra, latin, latin-ext |
| @fontsource/noto-sans-buginese | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 370 | 273 | buginese, extra, latin, latin-ext |
| @fontsource/noto-sans-rejang | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 363 | 266 | extra, latin, latin-ext, rejang |
| @fontsource/noto-sans-kawi | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 419 | 324 | extra, kawi, latin, latin-ext |
| @fontsource/noto-serif-makasar | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 357 | 262 | extra, latin, latin-ext, makasar |
| @fontsource/noto-sans-old-south-arabian | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 367 | 270 | extra, latin, latin-ext, old-south-arabian |
| @fontsource/noto-sans-meroitic | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 454 | 357 | extra, latin, latin-ext, meroitic, meroitic-cursive, meroitic-hieroglyphs |
| @fontsource/noto-sans-coptic | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 518 | 421 | coptic, extra, latin, latin-ext |
| @fontsource/noto-sans-egyptian-hieroglyphs | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 1403 | 1306 | egyptian-hieroglyphs, extra, latin, latin-ext |
| @fontsource/noto-sans-tifinagh | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 399 | 302 | extra, latin, latin-ext, tifinagh |
| @fontsource/noto-sans-kharoshthi | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 406 | 309 | extra, kharoshthi, latin, latin-ext |
| @fontsource/noto-sans-brahmi | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 450 | 353 | brahmi, extra, latin, latin-ext, math, symbols |
| @fontsource/noto-sans-sharada | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 435 | 342 | extra, latin, latin-ext, sharada |
| @fontsource/noto-sans-gurmukhi | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 436 | 339 | extra, gurmukhi, latin, latin-ext |
| @fontsource/noto-serif-gurmukhi | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 436 | 339 | extra, gurmukhi, latin, latin-ext |
| @fontsource/noto-sans-devanagari | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 551 | 455 | devanagari, extra, latin, latin-ext |
| @fontsource/noto-serif-tibetan | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 552 | 455 | extra, latin, latin-ext, tibetan |
| @fontsource/noto-sans-ethiopic | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 860 | 763 | ethiopic, extra, latin, latin-ext |
| @fontsource/noto-sans-old-north-arabian | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 367 | 270 | extra, latin, latin-ext, old-north-arabian |
| @fontsource/noto-sans-samaritan | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 397 | 300 | extra, latin, latin-ext, samaritan |
| @fontsource/noto-sans-avestan | yes | 6.0.0 | OFL-1.1 (LICENSE file: SIL OFL) | 398 | 301 | avestan, extra, latin, latin-ext |

## Fonts already on disk (read-only, `._` files skipped)

| museum raw folder | file | family name | code points | licence file beside it |
|---|---|---|---|---|
| turkey | NotoSansAnatolianHieroglyphs-Regular.ttf | Noto Sans Anatolian Hieroglyphs | 919 | OFL-notosansanatolianhieroglyphs.txt (SIL OFL) |
| turkey | NotoSansCarian-Regular.ttf | Noto Sans Carian | 382 | OFL-notosanscarian.txt (SIL OFL) |
| turkey | NotoSansLycian-Regular.ttf | Noto Sans Lycian | 363 | OFL-notosanslycian.txt (SIL OFL) |
| turkey | NotoSansLydian-Regular.ttf | Noto Sans Lydian | 359 | OFL-notosanslydian.txt (SIL OFL) |
| turkey | NotoSansOldTurkic-Regular.ttf | Noto Sans Old Turkic | 397 | OFL-notosansoldturkic.txt (SIL OFL) |
| iraq | NotoNaskhArabic-wght.ttf | Noto Naskh Arabic | 1551 | OFL-notonaskharabic.txt (SIL OFL) |
| iraq | NotoSansCuneiform-Regular.ttf | Noto Sans Cuneiform | 1569 | OFL-notosanscuneiform.txt (SIL OFL) |
| iraq | NotoSansHatran-Regular.ttf | Noto Sans Hatran | 362 | OFL-notosanshatran.txt (SIL OFL) |
| iraq | NotoSansImperialAramaic-Regular.ttf | Noto Sans Imperial Aramaic | 353 | OFL-notosansimperialaramaic.txt (SIL OFL) |
| iraq | NotoSansInscriptionalPahlavi-Regular.ttf | Noto Sans Inscriptional Pahlavi | 349 | OFL-notosansinscriptionalpahlavi.txt (SIL OFL) |
| iraq | NotoSansInscriptionalParthian-Regular.ttf | Noto Sans Inscriptional Parthian | 352 | OFL-notosansinscriptionalparthian.txt (SIL OFL) |
| iraq | NotoSansMandaic-Regular.ttf | Noto Sans Mandaic | 355 | OFL-notosansmandaic.txt (SIL OFL) |
| iraq | NotoSansOldPersian-Regular.ttf | Noto Sans Old Persian | 385 | OFL-notosansoldpersian.txt (SIL OFL) |
| iraq | NotoSansSyriac-wght.ttf | Noto Sans Syriac | 456 | OFL-notosanssyriac.txt (SIL OFL) |
| syria | NotoNaskhArabic-wght.ttf | Noto Naskh Arabic | 1551 | OFL-notonaskharabic.txt (SIL OFL) |
| syria | NotoSansAnatolianHieroglyphs-Regular.ttf | Noto Sans Anatolian Hieroglyphs | 919 | OFL-notosansanatolianhieroglyphs.txt (SIL OFL) |
| syria | NotoSansCuneiform-Regular.ttf | Noto Sans Cuneiform | 1569 | OFL-notosanscuneiform.txt (SIL OFL) |
| syria | NotoSansImperialAramaic-Regular.ttf | Noto Sans Imperial Aramaic | 353 | OFL-notosansimperialaramaic.txt (SIL OFL) |
| syria | NotoSansNabataean-Regular.ttf | Noto Sans Nabataean | 375 | OFL-notosansnabataean.txt (SIL OFL) |
| syria | NotoSansPalmyrene-Regular.ttf | Noto Sans Palmyrene | 367 | OFL-notosanspalmyrene.txt (SIL OFL) |
| syria | NotoSansPhoenician-Regular.ttf | Noto Sans Phoenician | 364 | OFL-notosansphoenician.txt (SIL OFL) |
| syria | NotoSansSyriac-wght.ttf | Noto Sans Syriac | 456 | OFL-notosanssyriac.txt (SIL OFL) |
| syria | NotoSansUgaritic-Regular.ttf | Noto Sans Ugaritic | 366 | OFL-notosansugaritic.txt (SIL OFL) |
| indonesia | NotoKufiArabic-wght.ttf | Noto Kufi Arabic | 1558 | OFL-notokufiarabic.txt (SIL OFL) |
| indonesia | NotoNaskhArabic-wght.ttf | Noto Naskh Arabic | 1551 | OFL-notonaskharabic.txt (SIL OFL) |
| indonesia | NotoSans-wdth-wght.ttf | Noto Sans | 3094 | OFL-notosans.txt (SIL OFL) |
| indonesia | NotoSansBalinese-wght.ttf | Noto Sans Balinese | 450 | OFL-notosansbalinese.txt (SIL OFL) |
| indonesia | NotoSansBatak-Regular.ttf | Noto Sans Batak | 382 | OFL-notosansbatak.txt (SIL OFL) |
| indonesia | NotoSansBuginese-Regular.ttf | Noto Sans Buginese | 370 | OFL-notosansbuginese.txt (SIL OFL) |
| indonesia | NotoSansJavanese-wght.ttf | Noto Sans Javanese | 428 | OFL-notosansjavanese.txt (SIL OFL) |
| indonesia | NotoSansKawi-wght.ttf | Noto Sans Kawi | 419 | OFL-notosanskawi.txt (SIL OFL) |
| indonesia | NotoSansRejang-Regular.ttf | Noto Sans Rejang | 363 | OFL-notosansrejang.txt (SIL OFL) |
| indonesia | NotoSansSundanese-wght.ttf | Noto Sans Sundanese | 408 | OFL-notosanssundanese.txt (SIL OFL) |
| indonesia | NotoSerif-wdth-wght.ttf | Noto Serif | 2965 | OFL-notoserif.txt (SIL OFL) |

## Families with 100% of COMMON and EXTRA, by museum

- **Turkey** (17): Literata, Charis SIL, Vollkorn, Alegreya, Alegreya Sans, Andika, Inter, Commissioner, EB Garamond, Libertinus Serif, Merriweather, Spectral, Brygada 1918, Work Sans, Bitter, Doulos SIL, Gentium Plus
- **Iraq** (7): Charis SIL, Andika, Inter, EB Garamond, Libertinus Serif, Doulos SIL, Gentium Plus
- **Syria** (11): Charis SIL, Vollkorn, Andika, Inter, EB Garamond, Cardo, Libertinus Serif, Merriweather, Work Sans, Doulos SIL, Gentium Plus
- **Indonesia** (10): Literata, Charis SIL, Andika, Inter, EB Garamond, Cardo, Libertinus Serif, Merriweather, Doulos SIL, Gentium Plus
- **Pakistan** (7): Charis SIL, Andika, EB Garamond, Libertinus Serif, Merriweather, Doulos SIL, Gentium Plus
- **Yemen** (18): Literata, Charis SIL, Vollkorn, Alegreya, Alegreya Sans, Andika, Inter, Commissioner, EB Garamond, Cardo, Libertinus Serif, Merriweather, Spectral, Brygada 1918, Work Sans, Bitter, Doulos SIL, Gentium Plus
- **Sudan** (4): Charis SIL, Andika, Doulos SIL, Gentium Plus
- **Algeria** (8): Charis SIL, Andika, Inter, EB Garamond, Libertinus Serif, Merriweather, Doulos SIL, Gentium Plus

- All eight museums: Charis SIL, Andika, Doulos SIL, Gentium Plus
- Full Greek (0370 letters without Coptic, plus all polytonic): Noto Serif, Fira Sans
- Full Armenian: noto-serif-armenian, noto-sans-armenian

## Page weight of the other subsets needed

Full-coverage families only, static 400 woff2, bytes. The browser fetches a subset file only when the page uses a character in its unicode-range, so the total is the case where a page uses them all. Variable-file sizes of these extra subsets were not totalled. Command: `node extra-bytes.mjs`.

| museum | family | latin + latin-ext | other subsets needed | total |
|---|---|---|---|---|
| Turkey | Literata | 37796 | extra: 6196 | 43992 |
| Turkey | Charis SIL | 112584 | extra: 73296 | 185880 |
| Turkey | Vollkorn | 42236 | extra: 17632 | 59868 |
| Turkey | Alegreya | 40244 | extra: 6720 | 46964 |
| Turkey | Alegreya Sans | 42544 | extra: 9252 | 51796 |
| Turkey | Andika | 95952 | extra: 66956 | 162908 |
| Turkey | Inter | 53520 | extra: 43568 | 97088 |
| Turkey | Commissioner | 33372 | extra: 5960 | 39332 |
| Turkey | EB Garamond | 78572 | extra: 34496 | 113068 |
| Turkey | Libertinus Serif | 84912 | extra: 63424 | 148336 |
| Turkey | Merriweather | 91592 | extra: 12880 | 104472 |
| Turkey | Spectral | 41364 | extra: 11880 | 53244 |
| Turkey | Brygada 1918 | 30408 | extra: 6512 | 36920 |
| Turkey | Work Sans | 33312 | extra: 6944 | 40256 |
| Turkey | Bitter | 33492 | extra: 6716 | 40208 |
| Turkey | Doulos SIL | 24764 | extra: 214548 | 239312 |
| Turkey | Gentium Plus | 113504 | extra: 71972 | 185476 |
| Iraq | Charis SIL | 112584 | extra: 73296 | 185880 |
| Iraq | Andika | 95952 | extra: 66956 | 162908 |
| Iraq | Inter | 53520 | extra: 43568 | 97088 |
| Iraq | EB Garamond | 78572 | extra: 34496 | 113068 |
| Iraq | Libertinus Serif | 84912 | extra: 63424 | 148336 |
| Iraq | Doulos SIL | 24764 | extra: 214548 | 239312 |
| Iraq | Gentium Plus | 113504 | extra: 71972 | 185476 |
| Syria | Charis SIL | 112584 | extra: 73296 | 185880 |
| Syria | Vollkorn | 42236 | extra: 17632 | 59868 |
| Syria | Andika | 95952 | extra: 66956 | 162908 |
| Syria | Inter | 53520 | extra: 43568 | 97088 |
| Syria | EB Garamond | 78572 | extra: 34496 | 113068 |
| Syria | Cardo | 47144 | extra: 101636 | 148780 |
| Syria | Libertinus Serif | 84912 | extra: 63424 | 148336 |
| Syria | Merriweather | 91592 | extra: 12880 | 104472 |
| Syria | Work Sans | 33312 | extra: 6944 | 40256 |
| Syria | Doulos SIL | 24764 | extra: 214548 | 239312 |
| Syria | Gentium Plus | 113504 | extra: 71972 | 185476 |
| Indonesia | Literata | 37796 | extra: 6196 | 43992 |
| Indonesia | Charis SIL | 112584 | extra: 73296 | 185880 |
| Indonesia | Andika | 95952 | extra: 66956 | 162908 |
| Indonesia | Inter | 53520 | extra: 43568 | 97088 |
| Indonesia | EB Garamond | 78572 | extra: 34496 | 113068 |
| Indonesia | Cardo | 47144 | extra: 101636 | 148780 |
| Indonesia | Libertinus Serif | 84912 | extra: 63424 | 148336 |
| Indonesia | Merriweather | 91592 | extra: 12880 | 104472 |
| Indonesia | Doulos SIL | 24764 | extra: 214548 | 239312 |
| Indonesia | Gentium Plus | 113504 | extra: 71972 | 185476 |
| Pakistan | Charis SIL | 112584 | extra: 73296 | 185880 |
| Pakistan | Andika | 95952 | extra: 66956 | 162908 |
| Pakistan | EB Garamond | 78572 | extra: 34496 | 113068 |
| Pakistan | Libertinus Serif | 84912 | extra: 63424 | 148336 |
| Pakistan | Merriweather | 91592 | extra: 12880 | 104472 |
| Pakistan | Doulos SIL | 24764 | extra: 214548 | 239312 |
| Pakistan | Gentium Plus | 113504 | extra: 71972 | 185476 |
| Yemen | Literata | 37796 | extra: 6196 | 43992 |
| Yemen | Charis SIL | 112584 | extra: 73296 | 185880 |
| Yemen | Vollkorn | 42236 | extra: 17632 | 59868 |
| Yemen | Alegreya | 40244 | extra: 6720 | 46964 |
| Yemen | Alegreya Sans | 42544 | extra: 9252 | 51796 |
| Yemen | Andika | 95952 | extra: 66956 | 162908 |
| Yemen | Inter | 53520 | extra: 43568 | 97088 |
| Yemen | Commissioner | 33372 | extra: 5960 | 39332 |
| Yemen | EB Garamond | 78572 | extra: 34496 | 113068 |
| Yemen | Cardo | 47144 | extra: 101636 | 148780 |
| Yemen | Libertinus Serif | 84912 | extra: 63424 | 148336 |
| Yemen | Merriweather | 91592 | extra: 12880 | 104472 |
| Yemen | Spectral | 41364 | extra: 11880 | 53244 |
| Yemen | Brygada 1918 | 30408 | extra: 6512 | 36920 |
| Yemen | Work Sans | 33312 | extra: 6944 | 40256 |
| Yemen | Bitter | 33492 | extra: 6716 | 40208 |
| Yemen | Doulos SIL | 24764 | extra: 214548 | 239312 |
| Yemen | Gentium Plus | 113504 | extra: 71972 | 185476 |
| Sudan | Charis SIL | 112584 | extra: 73296 | 185880 |
| Sudan | Andika | 95952 | extra: 66956 | 162908 |
| Sudan | Doulos SIL | 24764 | extra: 214548 | 239312 |
| Sudan | Gentium Plus | 113504 | extra: 71972 | 185476 |
| Algeria | Charis SIL | 112584 | extra: 73296 | 185880 |
| Algeria | Andika | 95952 | extra: 66956 | 162908 |
| Algeria | Inter | 53520 | extra: 43568 | 97088 |
| Algeria | EB Garamond | 78572 | extra: 34496 | 113068 |
| Algeria | Libertinus Serif | 84912 | extra: 63424 | 148336 |
| Algeria | Merriweather | 91592 | extra: 12880 | 104472 |
| Algeria | Doulos SIL | 24764 | extra: 214548 | 239312 |
| Algeria | Gentium Plus | 113504 | extra: 71972 | 185476 |
