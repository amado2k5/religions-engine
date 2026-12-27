"""Used by tests/fonts.test.ts: a font whose table of places (GPOS) cannot be written again is cut all the same.

The overflow itself needs a large typeface, so the first writing of the cut font fails here by hand, with the error that fontTools raises.
"""
import importlib.util
import io
import sys
from pathlib import Path

ENGINE, SOURCE = Path(sys.argv[1]), Path(sys.argv[2])
spec = importlib.util.spec_from_file_location("subset_text", ENGINE / "tools" / "fonts" / "subset-text.py")
tool = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tool)

from fontTools.feaLib.builder import addOpenTypeFeaturesFromString  # noqa: E402
from fontTools.ttLib import TTFont  # noqa: E402

font = TTFont(SOURCE)
addOpenTypeFeaturesFromString(font, "feature kern { pos A V -50; pos T o -40; } kern;")
font.save(SOURCE)
source = TTFont(SOURCE)
places, last = source.getTableData("GPOS"), len(source.getGlyphOrder())

real, failed = TTFont.save, []


def save(self, *args, **kwargs):
    if not failed:
        failed.append(True)
        raise tool.OTLOffsetOverflowError(None)
    return real(self, *args, **kwargs)


TTFont.save = save
data, have = tool.cut(SOURCE, [0x41, 0x56], None, True)
TTFont.save = real
got = TTFont(io.BytesIO(data))
assert failed, "the first writing did not fail"
# The last glyph of the source ("\u2026") comes with them, so that no glyph loses its number, and the list says so.
assert have == [0x41, 0x56, 0x2026], have
assert got.getTableData("GPOS") == places, "the table of places is not the one of the source"
assert len(got.getGlyphOrder()) == last, "a glyph lost its number"
for code in have:
    assert got.getGlyphID(got.getBestCmap()[code]) == source.getGlyphID(source.getBestCmap()[code])
# Without the overflow the table is cut like the others.
data, have = tool.cut(SOURCE, [0x41, 0x56], None, True)
assert len(TTFont(io.BytesIO(data)).getGlyphOrder()) == 3 and have == [0x41, 0x56]
print("whole")
