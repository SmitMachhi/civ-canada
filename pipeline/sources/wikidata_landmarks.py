"""Names, coordinates (P625) and kinds (P31) of the landmarks on the map's editorial list.

The list lives in ``landmark_list.py`` (SIGNATURES and SITES). Each entity batch is downloaded
first, its P31 target ids collected, then the classes those ids point at are fetched for their
English labels. Files are cached by a name derived from the ids asked for, so a list edit only
re-fetches the batches that changed.
"""

import hashlib
import json
import time

from ..core.fetch import read_manifest
from ..core.source import Source, SourceInfo
from ..landmark_list import SITES, SIGNATURES
from .landmark_views import YEAR, enwiki_title, views_file, views_url, year_views
from .wikidata_claims import coordinate, kind_ids, wiki_count

PAUSE_S = 5  # Wikidata's API asked for about a minute's wait (HTTP 429) after a burst, 2026-11
BATCH = 40

API = "https://www.wikidata.org/w/api.php"


def qids():
    """Every qid of SIGNATURES then SITES, in list order, de-duplicated."""
    return list(dict.fromkeys(row[1] for row in SIGNATURES + SITES))


def batches(values):
    return [values[i:i + BATCH] for i in range(0, len(values), BATCH)]


def file_name(kind, ids):
    """Named by the ids asked for (v2: entity files carry sitelinks)."""
    digest = hashlib.sha1(("v2|" + "|".join(ids)).encode()).hexdigest()[:10]
    return f"{kind}-{digest}.json"


def entity_url(ids):
    joined = "|".join(ids)
    return (f"{API}?action=wbgetentities&ids={joined}"
            "&props=labels|descriptions|claims|sitelinks&languages=en&format=json")


def class_url(ids):
    joined = "|".join(ids)
    return f"{API}?action=wbgetentities&ids={joined}&props=labels&languages=en&format=json"


def kinds(entity, classes):
    return [classes[qid] for qid in kind_ids(entity) if classes.get(qid)]


def parse_classes(doc):
    out = {}
    for qid, entity in doc.get("entities", {}).items():
        label = entity.get("labels", {}).get("en", {}).get("value")
        if label:
            out[qid] = label
    return out


def parse_entities(doc, wanted, classes):
    """{requested qid: item dict}; a missing entity maps to all None/[]."""
    out = {}
    for qid in wanted:
        entity = doc.get("entities", {}).get(qid)
        if not entity or "missing" in entity:
            out[qid] = {"label": None, "description": None,
                        "lat": None, "lon": None, "kinds": [], "wikis": 0,
                        "article": None}
            continue
        point = coordinate(entity)
        out[qid] = {
            "label": entity.get("labels", {}).get("en", {}).get("value"),
            "description": entity.get("descriptions", {}).get("en", {}).get("value"),
            "lat": point[0] if point else None,
            "lon": point[1] if point else None,
            "kinds": kinds(entity, classes),
            "wikis": wiki_count(entity),
            "article": enwiki_title(entity),
        }
    return out


def collect_kind_ids(entities):
    out = set()
    for entity in entities.values():
        if "missing" in entity:
            continue
        out.update(kind_ids(entity))
    return out


def newest_date(manifest, files):
    best = ""
    for rel in files:
        entry = manifest.get(rel)
        if entry and entry.get("retrieved"):
            day = entry["retrieved"][:10]
            if day > best:
                best = day
    return best


class WikidataLandmarks(Source):
    info = SourceInfo(
        id="wikidata_landmarks",
        title="Wikidata items of the landmark list",
        publisher="Wikimedia Foundation (Wikidata)",
        homepage="https://www.wikidata.org/",
        license="CC0 1.0",
        license_url="https://creativecommons.org/publicdomain/zero/1.0/",
        attribution="Wikidata (CC0).",
        description="Names, coordinates (P625), kinds (P31), Wikipedia language editions "
        "(sitelinks) and English Wikipedia page views (Wikimedia Pageviews API, CC0) of "
        "the landmarks in the map's editorial pool.",
        used_for=["Landmarks: names, positions, kinds and popularity"],
    )

    def fetch(self, force=False):
        entity_files = [file_name("entities", b) for b in batches(qids())]
        first = [True]

        def _download(url, rel):
            if (self.raw_dir / rel).exists() and not force:
                return
            if not first[0]:
                time.sleep(PAUSE_S)
            first[0] = False
            self.download(url, rel, force=force)

        for batch, rel in zip(batches(qids()), entity_files):
            _download(entity_url(batch), rel)

        target_ids = set()
        for rel in entity_files:
            doc = json.loads((self.raw_dir / rel).read_text(encoding="utf-8"))
            target_ids |= collect_kind_ids(doc["entities"])

        for batch in batches(sorted(target_ids)):
            _download(class_url(batch), file_name("classes", batch))
        self.fetch_views(entity_files, force)

    def fetch_views(self, entity_files, force):
        """One page-view request per candidate with an English article (5 s apart)."""
        for rel in entity_files:
            doc = json.loads((self.raw_dir / rel).read_text(encoding="utf-8"))
            for qid, entity in sorted(doc["entities"].items()):
                title = enwiki_title(entity)
                if not title or ((self.raw_dir / views_file(qid)).exists() and not force):
                    continue
                time.sleep(5)
                try:
                    self.download(views_url(title), views_file(qid), force=force)
                except Exception as exc:  # no views recorded: the item stays unranked
                    print(f"      no page views for {qid} {title}: {exc}")

    def process(self):
        entity_files = [file_name("entities", b) for b in batches(qids())]

        target_ids = set()
        for rel in entity_files:
            doc = json.loads((self.raw_dir / rel).read_text(encoding="utf-8"))
            target_ids |= collect_kind_ids(doc["entities"])

        classes = {}
        class_files = []
        for batch in batches(sorted(target_ids)):
            rel = file_name("classes", batch)
            class_files.append(rel)
            doc = json.loads((self.raw_dir / rel).read_text(encoding="utf-8"))
            classes.update(parse_classes(doc))

        items = {}
        for batch, rel in zip(batches(qids()), entity_files):
            doc = json.loads((self.raw_dir / rel).read_text(encoding="utf-8"))
            items.update(parse_entities(doc, batch, classes))

        views = []
        for qid, it in items.items():
            it["views"] = year_views(self.raw_dir / views_file(qid)) if it["article"] else None
            views += [views_file(qid)] if it["views"] is not None else []
        files = sorted(entity_files) + sorted(class_files)
        manifest = read_manifest(self.id)
        date, vdate = newest_date(manifest, files), newest_date(manifest, views)
        return {"vintage": f"Wikidata, retrieved {date}; page views {YEAR}, retrieved {vdate}",
                "_files": files + sorted(views), "retrieved": date, "views_year": YEAR,
                "views_retrieved": vdate, "items": items}
