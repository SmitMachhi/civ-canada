"""Is a builder up to date? Compares the mtimes of its outputs with those of its inputs
and of its code (the module file and the sibling modules it imports relatively)."""

from __future__ import annotations

import ast
from pathlib import Path
from types import ModuleType

from .core.paths import INTERIM, WEB_DATA


def output_path(name: str) -> Path:
    """Where a REQUIRES/PRODUCES name lives: "_x" and sources → data/interim, "x.json" →
    web/data."""
    if name.startswith("_") or not name.endswith(".json"):
        return INTERIM / f"{name}.json"
    return WEB_DATA / name


def helper_files(module_file: Path, seen: set[Path] | None = None) -> set[Path]:
    """The module file plus sibling modules it imports relatively (e.g. build/yields.py),
    transitively."""
    module_file = Path(module_file)
    seen = set() if seen is None else seen
    if module_file in seen or not module_file.exists():
        return seen
    seen.add(module_file)
    for node in ast.walk(ast.parse(module_file.read_text(encoding="utf-8"))):
        if isinstance(node, ast.ImportFrom) and node.level == 1:
            names = [node.module] if node.module else [a.name for a in node.names]
            for n in names:
                helper_files(module_file.parent / f"{n.split('.')[0]}.py", seen)
    return seen


def is_stale(mod: ModuleType, rebuilt=frozenset()) -> bool:
    """True if an output is missing, an input is in rebuilt, or an input or code file is newer."""
    outs = [output_path(p) for p in mod.PRODUCES]
    inputs = [output_path(r) for r in getattr(mod, "REQUIRES", [])]
    if not outs or rebuilt.intersection(inputs) or not all(p.exists() for p in outs + inputs):
        return True  # a missing input lets build() fail with its own clear message
    inputs += helper_files(Path(mod.__file__))
    newest_input = max((p.stat().st_mtime for p in inputs), default=0)
    return newest_input > min(p.stat().st_mtime for p in outs)
