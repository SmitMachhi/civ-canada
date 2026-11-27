"""The census division and city of each airport and port, from its true point, not its hex.

Helper module (no build()): used by infrastructure.py. A site is drawn on a hex (`cell`) that
can lie in another division, or another province, than its point (ports snap up to 75 km to a
free shore hex). So `division` is the 2021 census division of the site's own province whose
boundary is nearest its point (0 km inside: the generalised boundaries leave some shore points
just outside every division), and `cma` is the city whose 2021 CMA/CA boundary holds the
point or lies within CITY_KM of it (the boundaries are generalised to about 1 km). A city with
no CMA/CA boundary (Iqaluit, a single census subdivision) is found by its footprint holding the
site's hex instead.
"""

from __future__ import annotations

from .infra_ports import nearest, prep
from .resource_place import cma_of

CITY_KM = 1.0  # the generalisation of StatCan's map-service boundaries (statcan_boundaries)


def locate_sites(sites: list[dict], divisions: list[dict], cmas: list[dict], cities: list[dict],
                 proj) -> None:
    """Set `division` and `cma` on each site (x, y in map km, province, cell)."""
    by_prov: dict[str, dict] = {}
    for d in divisions:
        by_prov.setdefault(d["pruid"], {})[d["cduid"]] = prep(d["rings"], proj)
    ids = {c["id"] for c in cities}
    areas: dict[str, list] = {}
    for part in cmas:  # a CMA across a provincial border has one part per province
        if part["cmauid"] in ids:
            areas.setdefault(part["cmauid"], []).extend(prep(part["rings"], proj))
    bare = cma_of([c for c in cities if c["id"] not in areas])
    for s in sites:
        s["division"] = nearest(by_prov.get(s["province"], {}), s["x"], s["y"])[0]
        city, km = nearest(areas, s["x"], s["y"])
        s["cma"] = city if km <= CITY_KM else bare.get(s["cell"])
