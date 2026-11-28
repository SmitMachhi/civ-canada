"""sources.json against docs/DATA_CONTRACTS.md: provenance, licence and attribution."""

from __future__ import annotations

from ..sources.profile_names import CODELIST_FILE
from .report import Report, need_keys

PROFILE_DATA = "/census-recensement/profile/sdmx/rest/data/"
KEYS = ["id", "title", "publisher", "homepage", "license", "license_url", "attribution",
        "description", "used_for", "vintage", "files"]
FILE_KEYS = {"file", "url", "retrieved", "sha256", "bytes"}


def check_file_sources(r: Report, docs: dict, source_ids: set | None) -> None:
    """world.json and nation.json name the sources of the base map and the city figures."""
    for name in ("world.json", "nation.json"):
        doc = docs[name]
        if not isinstance(doc, dict):
            continue
        ids = doc.get("sources")
        if not (isinstance(ids, list) and ids and all(isinstance(i, str) for i in ids)):
            r.fail(f"{name}: sources must be a list of sources.json ids")
        elif source_ids is not None and not set(ids) <= source_ids:
            r.fail(f"{name}: sources not in sources.json: {sorted(set(ids) - source_ids)}")


def profile_names_unchecked(src: dict) -> bool:
    """A source citing Census Profile data files must also cite the codelist its codes were
    checked against (sources/profile_names.py)."""
    files = [f for f in src.get("files") or [] if isinstance(f, dict)]
    reads_profile = any(PROFILE_DATA in str(f.get("url", "")) for f in files)
    return reads_profile and not any(f.get("file") == CODELIST_FILE for f in files)


def check_sources(r: Report, doc) -> set | None:
    if not isinstance(doc, list):
        r.fail("sources.json: expected a list")
        return None
    fails_before = r.count("FAIL")
    ids = set()
    for s in doc:
        what = f"sources.json {s.get('id') if isinstance(s, dict) else s!r}"
        if not need_keys(r, what, s, KEYS):
            continue
        if s["id"] in ids:
            r.fail(f"{what}: duplicate id")
        ids.add(s["id"])
        if not (isinstance(s["attribution"], str) and s["attribution"].strip()):
            r.fail(f"{what}: attribution is empty (every licence asks for a credit line)")
        if not (isinstance(s["license_url"], str) and s["license_url"].startswith("https://")):
            r.fail(f"{what}: license_url must be an https link")
        more = s.get("more_licenses", [])
        if not isinstance(more, list) or not all(
                isinstance(m, dict) and isinstance(m.get("license"), str) and m["license"]
                and str(m.get("license_url", "")).startswith("https://") for m in more):
            r.fail(f"{what}: more_licenses must be [{{license, license_url (https)}}]")
        bad = [f for f in s["files"] if not isinstance(f, dict) or not FILE_KEYS <= f.keys()]
        if bad:
            r.fail(f"{what}: {len(bad)} file entries lack file/url/retrieved/sha256/bytes")
        if not s["files"]:
            r.warn(f"{what}: no files cited (not fetched yet?)")
    unchecked = [s["id"] for s in doc if isinstance(s, dict) and profile_names_unchecked(s)]
    if unchecked:
        r.warn(f"sources.json: {', '.join(unchecked)}: Census Profile codes not checked against "
               f"the published names (no {CODELIST_FILE} cached; run fetch online)")
    if r.count("FAIL") == fails_before:
        files = sum(len(s["files"]) for s in doc if isinstance(s, dict))
        r.ok(f"sources.json: {len(doc)} sources, {files} files, every source with an attribution")
    return ids
