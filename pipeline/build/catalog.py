"""sources.json – the Almanac's bibliography, generated from the registry + manifests.

Only sources some builder REQUIRES are listed: a source whose data reaches no web/data file (one
fetched for a layer that is not built yet) is not cited. Each source cites only the raw files its
latest process() used (interim "files"), or every manifest entry if it did not say.
"""

from ..core.fetch import read_manifest
from ..core.store import load_interim_payload, write_web
from ..sources import SOURCES

REQUIRES: list[str] = []
PRODUCES = ["sources.json"]
RUN_LAST = True


def build() -> None:
    from . import BUILDERS  # the package imports this module while it discovers builders

    out = []
    used_ids = {r for mod in BUILDERS.values() for r in getattr(mod, "REQUIRES", [])}
    for s in (s for s in SOURCES if s.id in used_ids):
        try:
            payload = load_interim_payload(s.id)
        except FileNotFoundError:
            payload = {}
        manifest = read_manifest(s.id)
        used = payload.get("files")  # raw files the latest process() used, else cite them all
        names = sorted(manifest) if used is None else [f for f in sorted(used) if f in manifest]
        if used is not None and len(names) < len(used):
            print(f"    ! {s.id}: {len(used) - len(names)} used file(s) missing from manifest")
        keys = ("url", "retrieved", "sha256", "bytes", "partial")
        files = [{"file": name, **{k: manifest[name][k] for k in keys if k in manifest[name]}}
                 for name in names]
        vintage = payload.get("vintage")
        out.append({**s.info.to_dict(), "vintage": vintage, "files": files})
    write_web("sources.json", out)
