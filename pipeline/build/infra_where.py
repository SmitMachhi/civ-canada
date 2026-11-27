"""The census division and city of each airport and port, from its true point, not its hex.

Helper module (no build()): used by infrastructure.py. A site is drawn on a hex (`cell`) that
can lie in another division, or another province, than its point (ports snap up to 75 km to a
free shore hex). So `division` is the 2021 census division of the site's own province whose
boundary is nearest its point (0 km inside: the generalised boundaries leave some shore points
just outside every division), and `cma` is the city whose 2021 CMA/CA boundary holds the
point. A city with no CMA/CA boundary (Iqaluit, a single census subdivision) is found by its
footprint holding the site's hex instead.
"""

from __future__ import annotations

from .cities import city_shapes
from .infra_ports import nearest, prep
from .resource_place import cma_of

def locate_sites(sites: list[dict], divisions: list[dict], cmas: list[dict], cities: list[dict],
                 proj) -> None:
    """Set `division` and `cma` on each site (x, y in map km, province, cell)."""
    by_prov: dict[str, dict] = {}
    for d in divisions:
        by_prov.setdefault(d["pruid"], {})[d["cduid"]] = prep(d["rings"], proj)
    ids = {c["id"] for c in cities}
    shapes = {k: s for k, s in city_shapes(proj, cmas).items() if k in ids}
    bare = cma_of([c for c in cities if c["id"] not in shapes])
    for s in sites:
        s["division"] = nearest(by_prov.get(s["province"], {}), s["x"], s["y"])[0]
        held = [k for k, shape in shapes.items() if shape.contains(s["x"], s["y"])]
        s["cma"] = held[0] if held else bare.get(s["cell"])
