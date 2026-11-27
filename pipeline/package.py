"""Build the deploy package. dist/civ-canada/ is the static site that `wrangler deploy` publishes
as a Cloudflare Worker (see wrangler.jsonc). civ-canada.zip in the project root is the same folder
zipped, for hosts that take an upload.

The site folder also holds a copy of the source code as civ-canada-source.zip, and the app links
to it from its help card (web/js/app/help.js shows the link whenever the zip is there), so the
public site offers its own source, as upstream does. Both zips are deterministic (sorted
entries, fixed timestamps), so rebuilding from unchanged files gives byte-identical archives.
"""

from __future__ import annotations

import shutil
import subprocess
import zipfile
from pathlib import Path

from .core.paths import ROOT, WEB

NAME = "civ-canada"
DIST = ROOT / "dist"
SITE = DIST / NAME
SOURCE_ZIP = f"{NAME}-source.zip"

# What goes into the source zip (relative to ROOT). Downloads, caches and build output are left
# out: anyone can recreate them with `uv run python -m pipeline all`. wrangler.jsonc is in, so the
# zip can reproduce the deploy.
SOURCE_ITEMS = ["README.md", "LICENSE", "pyproject.toml", "uv.lock", ".gitignore", "wrangler.jsonc",
                "docs", "pipeline", "tests", "web"]
SKIP_NAMES = {"__pycache__", ".DS_Store"}
SKIP_SUFFIXES = {".pyc", ".part"}
# Dev-only pages (art gallery, trailer maker) ship in the source zip but not on the public site.
SITE_SKIP_DIRS = {"dev"}

ZIP_TIME = (2026, 1, 1, 0, 0, 0)


def _files(base: Path, rel_items):
    for item in rel_items:
        p = base / item
        if p.is_file():
            yield p
        elif p.is_dir():
            for f in sorted(p.rglob("*")):
                parts = set(f.relative_to(base).parts)
                if f.is_file() and not SKIP_NAMES & parts and f.suffix not in SKIP_SUFFIXES:
                    yield f


def _zip(path: Path, files, base: Path, prefix: str) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".zip.part")
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in sorted(set(files), key=lambda f: f.relative_to(base).as_posix()):
            info = zipfile.ZipInfo(f"{prefix}/{f.relative_to(base).as_posix()}", ZIP_TIME)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, f.read_bytes(), compresslevel=9)
    tmp.replace(path)
    return path.stat().st_size


def dirty_paths() -> list[str]:
    """Uncommitted or untracked paths under SOURCE_ITEMS, from git; [] outside a git checkout."""
    cmd = ["git", "status", "--porcelain", "--untracked-files=all", "--", *SOURCE_ITEMS]
    try:
        run = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    except FileNotFoundError:
        return []
    return [line[3:] for line in run.stdout.splitlines()] if run.returncode == 0 else []


def cmd_package() -> None:
    need = ("data/cities.json", "data/world.json", "index.html")
    missing = [p for p in need if not (WEB / p).exists()]
    if missing:
        raise SystemExit(f"web/ is incomplete ({', '.join(missing)} missing): run "
                         "`uv run python -m pipeline all` first")
    if SITE.exists():
        shutil.rmtree(SITE)
    SITE.mkdir(parents=True)

    # 1. The site: web/ without the dev pages.
    n_site = 0
    for f in _files(WEB, ["."]):
        rel = f.relative_to(WEB)
        if rel.parts[0] in SITE_SKIP_DIRS:
            continue
        dst = SITE / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(f, dst)
        n_site += 1

    # 2. The source code, beside the site: the help card links to it, so it is public. It is read
    # from the working tree, so uncommitted edits would ship: say which.
    dirty = dirty_paths()
    if dirty:
        print(f"WARNING: {len(dirty)} uncommitted or untracked paths go into the package "
              "(commit or revert them first if they should not be published):")
        for p in dirty:
            print(f"    {p}")
    src_files = list(_files(ROOT, SOURCE_ITEMS))
    src_size = _zip(SITE / SOURCE_ZIP, src_files, ROOT, NAME)

    # 3. The whole site as one zip, for uploading.
    bundle = ROOT / f"{NAME}.zip"
    site_size = _zip(bundle, _files(SITE, ["."]), SITE, NAME)

    def mb(b):
        return f"{b / 1e6:.1f} MB"

    print(f"{bundle.name}  ({mb(site_size)})  ← upload this: it unzips to {NAME}/ ({n_site} "
          f"site files + {SOURCE_ZIP})")
    print(f"  {SOURCE_ZIP}: {len(src_files)} files, {mb(src_size)}")
