"""The split layout of lenses.json (docs/DATA_CONTRACTS.md "lenses.json"): an index without values,
loaded with the first frame, and one `lenses/<id>.json` per lens with its per-cell values, loaded
when the lens is first shown. `split` is what the builder writes; `join` is what `check` reads.
"""

from __future__ import annotations

import json
from pathlib import Path

DIR = "lenses"
PER_CELL = ("values", "residents")  # per-cell arrays: the values file, never the index


def split(doc: dict) -> dict[str, dict]:
    """{relative path: document}: the index and one values file per lens."""
    index = {**doc, "lenses": [{k: v for k, v in lens.items() if k not in PER_CELL}
                               for lens in doc["lenses"]]}
    files = {"lenses.json": index}
    for lens in doc["lenses"]:
        files[f"{DIR}/{lens['id']}.json"] = {"id": lens["id"], **{
            k: lens[k] for k in PER_CELL if k in lens}}
    return files


def join(web_dir: Path, index: dict) -> tuple[dict, list[str]]:
    """(the index with each lens's values attached, errors). A lens whose values file is missing
    or wrong keeps no values; the caller reports the errors."""
    errors, lenses = [], []
    for lens in index.get("lenses", []):
        if not isinstance(lens, dict):
            lenses.append(lens)
            continue
        if "values" in lens:
            errors.append(f"lens {lens.get('id')}: values belong in {DIR}/<id>.json, not the index")
            lenses.append(lens)
            continue
        p = Path(web_dir) / DIR / f"{lens.get('id')}.json"
        if not p.exists():
            errors.append(f"lens {lens.get('id')}: {DIR}/{lens.get('id')}.json is missing")
            lenses.append(lens)
            continue
        part = json.loads(p.read_text(encoding="utf-8"))
        if not isinstance(part, dict) or part.get("id") != lens.get("id") \
                or "values" not in part or not set(part) <= {"id", *PER_CELL}:
            errors.append(f"lens {lens.get('id')}: {DIR}/{lens.get('id')}.json must be "
                          "{id, values} (and residents) with the lens's id")
            lenses.append(lens)
            continue
        lenses.append({**lens, **{k: v for k, v in part.items() if k != "id"}})
    return {**index, "lenses": lenses}, errors


def write_split(web_dir: Path, doc: dict) -> None:
    """Write `split(doc)` under web_dir (tests use it to lay out a synthetic dataset)."""
    (Path(web_dir) / DIR).mkdir(parents=True, exist_ok=True)
    for rel, part in split(doc).items():
        (Path(web_dir) / rel).write_text(json.dumps(part), encoding="utf-8")
