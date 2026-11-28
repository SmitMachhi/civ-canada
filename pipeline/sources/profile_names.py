"""Census Profile characteristic names, checked against Statistics Canada's own codelist.

The sources that read the Census Profile through the SDMX API (census_profile,
profile_divisions, profile_citizens, income_metros) ask for characteristics by number, and the
answers carry numbers only. If Statistics Canada renumbered them, a wrong characteristic would
ship under the right label. So each of those sources also caches the API's codelist
CL_CHARACTERISTIC and, in process(), compares the English name published for every code it
uses with the name it typed for that code, exactly. Any difference stops the build.

A cache made before the codelist was fetched has no copy: process() says so, the codelist is
not among the source's cited files, and `check` WARNs (checks/sources.py) until an online
`fetch` adds it. Not a parser for SDMX in general: it reads Code ids, English names and
parent references, nothing else.
"""

from __future__ import annotations

import xml.etree.ElementTree as ET

from ..core.fetch import OfflineError

CODELIST_URL = ("https://api.statcan.gc.ca/census-recensement/profile/sdmx/rest/codelist/"
                "STC_CP/CL_CHARACTERISTIC")
CODELIST_FILE = "CL_CHARACTERISTIC.xml"
STRUCTURE = "{http://www.sdmx.org/resources/sdmxml/schemas/v2_1/structure}"
COMMON = "{http://www.sdmx.org/resources/sdmxml/schemas/v2_1/common}"
LANG = "{http://www.w3.org/XML/1998/namespace}lang"


def published_names(xml_text: str) -> dict[str, str]:
    """{code: English name} of every Code in an SDMX structure message."""
    out = {}
    for code in ET.fromstring(xml_text).iter(STRUCTURE + "Code"):
        names = [n.text for n in code.findall(COMMON + "Name") if n.get(LANG) == "en"]
        if names:
            out[code.get("id")] = names[0]
    if not out:
        raise ValueError("codelist without English code names")
    return out


def name_errors(typed: dict[str, str], published: dict[str, str]) -> list[str]:
    """One line per code whose published name is not the one typed for it."""
    return [f"characteristic {code}: typed {name!r}, published {published.get(code)!r}"
            for code, name in typed.items() if published.get(code) != name]


def fetch_codelist(source, force: bool = False) -> None:
    """Cache the codelist with the source's data; offline, a missing copy is only reported."""
    try:
        source.download(CODELIST_URL, CODELIST_FILE, force=force)
    except OfflineError:
        print(f"    ! {source.id}: {CODELIST_FILE} not cached; names unchecked until fetched")


def verify(source, typed: dict[str, str]) -> list[str]:
    """[CODELIST_FILE] when every typed name matches the cached codelist, [] when there is no
    cached codelist; raises ValueError on any mismatch."""
    path = source.raw_dir / CODELIST_FILE
    if not path.exists():
        print(f"    ! {source.id}: no {CODELIST_FILE}: characteristic names not checked")
        return []
    errors = name_errors(typed, published_names(path.read_text(encoding="utf-8")))
    if errors:
        raise ValueError(f"{source.id}: Census Profile codes do not name what they are used "
                         "as (renumbered?):\n  " + "\n  ".join(errors))
    return [CODELIST_FILE]
