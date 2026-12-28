"""No tool writes into a folder of the harvest: the same rule as tools/lib/raw-guard.ts (docs/engineering/03-data-and-ingest.md, section 1)."""
from __future__ import annotations

from pathlib import Path


def _looks_raw(folder: Path) -> bool:
    return folder.name.endswith("-museum-raw") or any(True for _ in (folder / "manifests").glob("harvest_manifest*.jsonl"))


def raw_folder_of(path, raw=None) -> Path | None:
    """The folder of a harvest in which a path lies, or None. Links are followed, also for a file that is not there yet."""
    at = Path(path).resolve()
    if raw and at.is_relative_to(Path(raw).resolve()):
        return Path(raw).resolve()
    return next((d for d in (at, *at.parents) if _looks_raw(d)), None)


def outside_raw(path, raw=None) -> None:
    """Stops when a tool would write into the harvest; for a folder, also when a link in it leads there."""
    path = Path(path)
    links = [p for pattern in ("*", "*/*") for p in path.glob(pattern) if p.is_symlink()] if path.is_dir() else []
    for p in (path, *links):
        found = raw_folder_of(p, raw)
        if found:
            raise SystemExit(f"{p} lies in {found}, a folder of the harvest: it is read only, and no tool writes into it or deletes from it")
