"""Which museum a Python tool works on: the same two roots as tools/lib/paths.ts. The engine holds no country, so the
museum comes from MUSEUM_ROOT or from the nearest folder upward with a museum.json, and a tool that finds none stops.
"""
from __future__ import annotations

import contextlib
import io
import json
import os
import subprocess
import sys
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from raw_guard import outside_raw  # noqa: E402

ENGINE = Path(__file__).resolve().parents[2]


def museum_root() -> Path:
    named = os.environ.get('MUSEUM_ROOT')
    if named:
        root = Path(named).resolve()
        if not (root / 'museum.json').is_file():
            raise SystemExit(f'MUSEUM_ROOT names {root}, which holds no museum.json')
        return root
    here = Path.cwd().resolve()
    for folder in [here, *here.parents]:
        if (folder / 'museum.json').is_file():
            return folder
    raise SystemExit('No museum here: run the tool inside a museum repository (a folder with museum.json), or set MUSEUM_ROOT')


ROOT = museum_root()
CONFIG = json.loads((ROOT / 'museum.json').read_text(encoding='utf-8'))
COUNTRY = CONFIG['country']
SLUG = COUNTRY['slug']
# The harvested material of the country (read-only), and the files that are not in git.
RAW = Path(os.environ.get('MUSEUM_RAW') or CONFIG.get('raw') or f'/Volumes/LaCie/{SLUG}-museum-raw')
WORK = Path(os.environ.get('MUSEUM_WORK', f'/Volumes/religions-build/_work/{SLUG}'))
outside_raw(WORK, RAW)
shared = os.environ.get('MUSEUM_RAW_SHARED') or (None if os.environ.get('MUSEUM_RAW') else CONFIG.get('raw_shared'))
if shared:
    outside_raw(WORK, shared)


def schema_file(name: str) -> Path:
    """A file of schema/: the museum's own where it has one, else the base file of the engine. For the lists that no
    museum adds to (quran-suras) and those that only a museum has (sources, closed-sites)."""
    own = ROOT / 'schema' / f'{name}.json'
    return own if own.is_file() else ENGINE / 'schema' / f'{name}.json'


def guarded(main) -> int:
    """Runs a tool and prints what it says without the names of the hard block (docs/decisions.md, E23). The redactor is the
    one of the engine (tools/safety/blocked.ts). Where it cannot run, the output is held back and the tool fails."""
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        try:
            code = main()
        except SystemExit as stop:
            code = stop.code
            if isinstance(code, str):
                print(code, file=sys.stderr)
                code = 1
        except Exception:  # noqa: BLE001 (the text of the error must pass the redactor too)
            traceback.print_exc()
            code = 1
    run = subprocess.run(['node', str(ENGINE / 'tools' / 'safety' / 'redact-lines.ts')], input=json.dumps([out.getvalue(), err.getvalue()]),
                         capture_output=True, text=True, encoding='utf-8', check=False)
    if run.returncode != 0:
        print('The redactor of the hard block did not run (is node on the path?), so the output is held back.', file=sys.stderr)
        return 1
    said, wrong = json.loads(run.stdout)
    sys.stdout.write(said)
    sys.stderr.write(wrong)
    return code or 0
