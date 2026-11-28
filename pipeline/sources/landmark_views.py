"""Page views of each landmark's English Wikipedia article over one calendar year, from the
Wikimedia Pageviews REST API (per article, monthly, en.wikipedia, all access, agent "user").

Helper module (no Source): used by wikidata_landmarks.py. The article is the item's `enwiki`
sitelink in the fetched Wikidata entities.
"""

import json
import urllib.parse

API = ("https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/"
       "all-access/user")
YEAR = 2025  # the last full calendar year when this was written (2026-11-28)


def enwiki_title(entity) -> str | None:
    return entity.get("sitelinks", {}).get("enwiki", {}).get("title")


def views_url(title: str, year: int = YEAR) -> str:
    article = urllib.parse.quote(title.replace(" ", "_"), safe="")
    return f"{API}/{article}/monthly/{year}010100/{year}123100"


def views_file(qid: str, year: int = YEAR) -> str:
    return f"views-{year}-{qid}.json"


def year_views(path) -> int | None:
    """The year's summed monthly views, or None when the file is missing."""
    if not path.exists():
        return None
    doc = json.loads(path.read_text(encoding="utf-8"))
    return sum(int(i.get("views", 0)) for i in doc.get("items", []))
