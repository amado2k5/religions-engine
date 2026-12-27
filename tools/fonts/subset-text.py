#!/usr/bin/env python3
"""Cut the typefaces of the museum into web files and write site/fonts/fonts.json and site/styles/fonts.css.

`museum fonts:subset` (tools/fonts/subset.ts) runs this program: it finds the characters, and hands over on the standard input
which code points each face must hold, sorted into the cuts of tools/fonts/ranges.ts. The full typefaces are files of the museum's
repository, in site/fonts/src/, each with its licence beside it. The engine never downloads a typeface.

It needs the packages of tools/fonts/requirements.txt, in exactly those versions: another version may write other bytes.

The museum names its faces in site/fonts/sources.json, under "faces":

    { "family": "Some Serif", "file": "Some-VF.ttf", "weight": "400 700", "style": "normal",
      "subsets": ["hebr"],                                  scripts that the face sets besides its role in site/design.json;
                                                            with --whole, the cuts to make (optional for a face with a role)
      "axes": { "opsz": 20, "wght": [400, 700] },           the limits of a variable font (optional)
      "regular": { "opsz": 20, "wght": 400 },               the cut that the fallback face is measured against
      "fallback": ["Georgia", "/System/Library/Fonts/Supplemental/Georgia.ttf"],   the plain face; the bold and the italic beside it are found
      "covers": "āīū…",                                     letters that the source must carry (optional)
      "licence": "OFL-Some.txt" }

What it does:
1. Checks the coverage: every letter of "covers" must be in the file. A missing letter stops the run.
2. Cuts each face into one file for each cut (`unicode-range`), so a page downloads only the ranges it shows.
3. Names each file by the hash of its content, so it can be cached for a year.
4. Gives a cut file another name where the licence of its face reserves the name (tools/fonts/licence.ts says which and why).
5. Writes the @font-face rules, and for a family with "fallback" a face of the device with adjusted metrics for each weight and
   style, so the swap does not move the lines. Writes the manifest: for each file the code points that it holds, the scripts
   that its family sets and the mark of its source. The pages (preloads) and the checks `scripts` and `fonts` read it.

The output is committed. CI does not run this tool; it uses the committed files.
"""
from __future__ import annotations

import hashlib
import io
import json
import sys
import unicodedata
from importlib import metadata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from museum import ROOT, guarded  # noqa: E402

for line in (Path(__file__).parent / "requirements.txt").read_text(encoding="utf-8").splitlines():
    if line.startswith("#") or not line.strip():
        continue
    package, version = line.strip().split("==")
    try:
        found = metadata.version(package)
    except metadata.PackageNotFoundError:
        found = "missing"
    if found != version:
        print(f"Cutting typefaces needs the Python package {package} {version}; here it is {found}.", file=sys.stderr)
        sys.exit(3)

from fontTools import subset  # noqa: E402
from fontTools.ttLib import TTFont  # noqa: E402
from fontTools.ttLib.tables.DefaultTable import DefaultTable  # noqa: E402
from fontTools.ttLib.tables.otBase import OTLOffsetOverflowError  # noqa: E402
from fontTools.varLib import instancer  # noqa: E402

SRC = ROOT / "site" / "fonts" / "src"
OUT = ROOT / "site" / "fonts" / "text"
CSS = ROOT / "site" / "styles" / "fonts.css"

# Letter frequencies of English text, for the average width of a line of text.
FREQ = {" ": 18.0, "e": 10.2, "t": 7.5, "a": 6.5, "o": 6.2, "i": 5.7, "n": 5.7, "s": 5.3, "r": 5.0, "h": 5.0,
        "l": 3.3, "d": 3.3, "u": 2.3, "c": 2.2, "m": 2.0, "f": 2.0, "w": 1.7, "g": 1.6, "p": 1.5, "y": 1.4,
        "b": 1.3, "v": 0.8, "k": 0.6}


def avg_width(font: TTFont) -> float:
    cmap = font.getBestCmap()
    hmtx = font["hmtx"]
    upm = font["head"].unitsPerEm
    total = sum(FREQ.values())
    return sum(hmtx[cmap[ord(ch)]][0] * w for ch, w in FREQ.items()) / total / upm


def check_coverage(faces: list[dict]) -> None:
    missing: list[str] = []
    for face in faces:
        cmap = TTFont(SRC / face["file"]).getBestCmap()
        gone = sorted({ch for ch in face.get("covers", "") if ord(ch) not in cmap})
        if gone:
            missing.append(f"{face['file']}: {' '.join(gone)}")
    if missing:
        print("COVERAGE FAILED\n" + "\n".join(missing), file=sys.stderr)
        sys.exit(1)


def codes_of(font: TTFont) -> list[int]:
    """The code points that a font has a glyph for, in every map of Unicode."""
    return sorted({c for t in font["cmap"].tables if t.format != 14 and (t.platformID == 0 or (t.platformID == 3 and t.platEncID in (1, 10))) for c in t.cmap})


# The names by which a program calls a font. The copyright line (0) and the licence (13, 14) are none of them, and stay as they are.
CALLED = (1, 3, 4, 6, 16, 18, 21, 25)


def rename(font: TTFont, served: str, style: str) -> None:
    """Puts another name in the place of every name by which a program calls the font."""
    names = font["name"]
    names.names = [n for n in names.names if n.nameID not in CALLED]
    post = "".join(c for c in f"{served}-{style}" if c.isascii() and (c.isalnum() or c == "-"))
    for number, text in ((1, served), (3, f"{served} {style}"), (4, f"{served} {style}"), (6, post)):
        names.setName(text, number, 3, 1, 0x409)
    if "CFF " in font:
        cff = font["CFF "].cff
        cff.fontNames[0] = post
        for key, text in (("FullName", f"{served} {style}"), ("FamilyName", served)):
            if hasattr(cff.topDictIndex[0], key):
                setattr(cff.topDictIndex[0], key, text)


def subset_to(font: TTFont, codepoints: list[int], keep_all: bool, keep_places: bool) -> bytes:
    options = subset.Options()
    options.flavor = "woff2"
    # Latin keeps the features that text needs. Every other script keeps all of them: Arabic needs them to join, Hebrew to
    # place its points, Javanese to form its clusters.
    options.layout_features = ["*"] if keep_all else ["ccmp", "locl", "mark", "mkmk", "kern", "liga", "clig", "calt", "rlig", "smcp", "c2sc", "frac", "sups"]
    # The copyright line (0) goes with every copy: condition 2 of the SIL Open Font License.
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.notdef_outline = True
    options.desubroutinize = True
    options.drop_tables += ["DSIG", "FFTM"]
    kept: dict[str, bytes] = {}
    glyphs: list[str] = []
    if keep_places:
        # The two tables that place the marks go in as they are. They name each glyph by its number, so every glyph keeps its number, up to the last one.
        kept = {tag: font.getTableData(tag) for tag in ("GPOS", "GDEF") if tag in font}
        options.retain_gids = True
        glyphs = [font.getGlyphOrder()[-1]]
        options.drop_tables += list(kept)
    sub = subset.Subsetter(options)
    sub.populate(unicodes=codepoints, glyphs=glyphs)
    sub.subset(font)
    for tag, data in kept.items():
        table = DefaultTable(tag)
        table.data = data
        font[tag] = table
    buf = io.BytesIO()
    font.flavor = "woff2"
    font.save(buf)
    return buf.getvalue()


def drawn(codes: set[int]) -> bool:
    """Whether one of the characters is visible. A space and a joiner are not."""
    return any(unicodedata.category(chr(c))[0] not in "ZC" for c in codes)


def gathered(path: Path, cuts: list[dict]) -> list[dict]:
    """The cuts of a face without those that hold no visible sign: Chromium refuses a font that holds the space alone. Their characters go
    into the file of the script, or into the first file, so the space between two Arabic words is still the one of the Arabic face."""
    there = set(TTFont(path).getBestCmap())
    held = [(one, set(one["codes"]) & there) for one in cuts]
    good = [dict(one) for one, have in held if drawn(have)]
    if not good:
        return []
    home = next((one for one in good if one["script"] is not None), good[0])
    home["codes"] = sorted(set(home["codes"]).union(*(have for _, have in held if not drawn(have))))
    return good


def cut(path: Path, codepoints: list[int], limits: dict | None, keep_all: bool = False, name: tuple[str, str] | None = None) -> tuple[bytes, list[int]]:
    def opened() -> TTFont:
        # recalcTimestamp=False: the same input gives the same bytes, so a file name changes only with its content.
        font = TTFont(path, recalcTimestamp=False)
        if limits:
            # Save and read the narrowed font again: the subsetter needs the variation data in its final form.
            narrowed = io.BytesIO()
            instancer.instantiateVariableFont(font, limits).save(narrowed)
            narrowed.seek(0)
            font = TTFont(narrowed, recalcTimestamp=False)
        if name:
            rename(font, *name)
        return font

    have = sorted(set(codepoints) & set(TTFont(path).getBestCmap()))
    if not have:
        return b"", []
    try:
        data = subset_to(opened(), have, keep_all, False)
    except OTLOffsetOverflowError:
        # A large table of places (GPOS) can be too long for its own offsets when it is written again (Harmattan, with whole ranges). It is then kept as the source has it.
        print(f"{path.name}: the table that places the marks cannot be written again; it is kept whole, and the file is larger.")
        data = subset_to(opened(), have, keep_all, True)
    # What the file really holds: fontTools keeps the mirror of a bracket or a quotation mark with it, because text from right to left shows it.
    return data, codes_of(TTFont(io.BytesIO(data)))


def css_range(have: list[int]) -> str:
    """The code points that the file really holds, as CSS ranges."""
    out: list[str] = []
    start = prev = have[0]
    for cp in have[1:] + [None]:  # type: ignore[list-item]
        if cp is not None and cp == prev + 1:
            prev = cp
            continue
        out.append(f"U+{start:04X}" if start == prev else f"U+{start:04X}-{prev:04X}")
        if cp is not None:
            start = prev = cp
    return ", ".join(out)


def main() -> int:
    given = json.loads(sys.stdin.read())
    plan = given["faces"]
    faces = [p["face"] for p in plan]
    check_coverage(faces)
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.woff2"):
        old.unlink()
    rules: list[str] = []
    report: list[dict] = []
    for part in plan:
        face = part["face"]
        family, source, weight, style = part["served"], face["file"], face["weight"], face.get("style", "normal")
        renamed = family != face["family"]
        limits = {k: tuple(v) if isinstance(v, list) else v for k, v in face["axes"].items()} if face.get("axes") else None
        slug = family.lower().replace(" ", "-")
        tag = {"400": "regular", "700": "bold"}.get(weight, "var" if " " in weight else weight)
        if style == "italic":
            tag = "italic" if tag == "regular" else f"{tag}-italic"
        for one in gathered(SRC / source, part["cuts"]):
            name = one["name"]
            data, have = cut(SRC / source, one["codes"], limits, one["script"] is not None, (family, tag.title()) if renamed else None)
            if not have:
                continue
            digest = hashlib.sha256(data).hexdigest()[:10]
            file = f"{slug}-{tag}-{name}-{digest}.woff2"
            (OUT / file).write_bytes(data)
            report.append({"family": family, "weight": weight, "style": style, "subset": name, "file": f"text/{file}",
                           "bytes": len(data), "range": css_range(have), **({"script": one["script"]} if one["script"] else {}),
                           "scripts": part["scripts"], "source": part["source"], **({"cutFrom": face["family"]} if renamed else {}),
                           "licence": f'text/{face["licence"]}', "copyright": part["copyright"]})
            rules.append(
                f'@font-face {{ font-family: "{family}"; font-style: {style}; font-weight: {weight}; font-display: swap; '
                f'src: url("/assets/fonts/text/{file}") format("woff2"); unicode-range: {css_range(have)}; }}')
    # Fallback faces: the device typeface, scaled so that a line of text is as wide and as tall as in the museum's. Each weight
    # and each style has its own: a bold line is wider than a plain one.
    for one in given["fallbacks"]:
        ours = TTFont(SRC / one["file"])
        if one.get("axes") and "fvar" in ours:
            ours = instancer.instantiateVariableFont(ours, one["axes"])
        if not Path(one["path"]).exists():
            print(f"The device typeface {one['local']} is not on this machine; run this tool on a Mac.", file=sys.stderr)
            return 1
        adjust = avg_width(ours) / avg_width(TTFont(one["path"]))
        upm = ours["head"].unitsPerEm
        hhea = ours["hhea"]
        rules.append(
            f'@font-face {{ font-family: "{one["served"]} Fallback"; font-style: {one["style"]}; font-weight: {one["weight"]}; src: local("{one["local"]}"); '
            f'size-adjust: {adjust * 100:.2f}%; ascent-override: {hhea.ascent / upm / adjust * 100:.2f}%; '
            f'descent-override: {-hhea.descent / upm / adjust * 100:.2f}%; line-gap-override: {hhea.lineGap / upm / adjust * 100:.2f}%; }}')
    CSS.write_text(
        "/* Made by `museum fonts:subset`. Do not edit by hand. */\n"
        + "\n".join(rules) + "\n", encoding="utf-8")
    (OUT.parent / "fonts.json").write_text(json.dumps(report, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    for name in sorted({f["licence"] for f in faces if f.get("licence")}):
        # A licence may lie in a folder of its own ("inter/LICENSE").
        (OUT / name).parent.mkdir(parents=True, exist_ok=True)
        # Unix line ends: one of the licence files comes with Windows line ends.
        (OUT / name).write_bytes((SRC / name).read_bytes().replace(b"\r\n", b"\n"))
    total = sum(r["bytes"] for r in report)
    for r in report:
        print(f'{r["bytes"]:>8}  {r["file"]}')
    print(f"{total:>8}  total, {len(report)} files")
    return 0


if __name__ == "__main__":
    sys.exit(guarded(main))
