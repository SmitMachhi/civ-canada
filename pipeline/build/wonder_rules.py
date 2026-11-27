"""Selection rules and the name rule of wonders.json, quoted in the file and the app.

Helper module (no build()).
"""

from __future__ import annotations

import re
import unicodedata

PARK_SRC = ["parks_attendance", "parks_places", "dfrp"]
UNIV_SRC = ["nserc_awards", "sshrc_awards", "cihr_awards", "psis_enrolment", "odef_postsecondary",
            "bc_postsecondary"]
SOURCES = PARK_SRC + UNIV_SRC
N_PARKS, N_LANDMARKS, N_UNIVERSITIES = 15, 15, 20
TOP_UNMATCHED = 40  # recipients in any council's top 40 that join no institution are listed
PARK_TYPES = {"National Park", "National Park Reserve"}
MARINE = "National Marine Conservation Area"
# programs of the SSHRC file that no other council's file carries (checked by name in the
# NSERC FY2025 file): counting them would credit SSHRC with all three councils' money
TRI_AGENCY_ONLY = ("Research Support Fund", "New Frontiers in Research Fund",
                   "Canada Biomedical Research Fund")
MAIN_CAMPUS = "Main Campus"


def norm(name: str) -> str:
    """The name rule shared by every university join (see RULES "names")."""
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    s = s.split(" / ")[0]
    s = re.sub(r"\s*\([^)]*\)\s*$", "", s).replace("&", " and ")
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    return re.sub(r"^the ", "", s)


def rules(years: dict) -> list[dict]:
    left = ", ".join(TRI_AGENCY_ONLY)
    return [
        {"id": "national_park", "kind": "natural", "kinds": ["natural"], "count": N_PARKS,
         "text": f"The {N_PARKS} places with the most visits in Parks Canada's attendance file "
                 f"({years['parks']}) whose name matches a national park or park reserve "
                 "outline. Visits are counted differently from place to place, so parks are "
                 "ranked only against parks."},
        {"id": "landmark", "kind": "monument", "kinds": ["monument", "coastal"],
         "count": N_LANDMARKS,
         "text": f"The {N_LANDMARKS} most-visited other places of the same file (historic sites, "
                 "canals, marine areas) that a real file places: a Parks Canada outline, else a "
                 "Parks Canada property point of the same name. Higher rows with no such match "
                 "are listed as unplaced; rows with no count are not ranked."},
        {"id": "research_university", "kind": "university", "kinds": ["university"],
         "count": N_UNIVERSITIES,
         "text": f"The {N_UNIVERSITIES} postsecondary institutions with the most federal research "
                 f"council awards, each council's latest published year added together: NSERC "
                 f"{years['nserc']}, SSHRC {years['sshrc']} and CIHR {years['cihr']}, as each "
                 "labels it. They are not one common year (SSHRC's latest is a year before "
                 "NSERC's), so a total is not one year's awards. Left out: "
                 f"{left}, which only SSHRC's file carries for all three councils. Hospitals "
                 "and research institutes are not counted."},
        {"id": "placement", "kind": None, "kinds": [], "count": None,
         "text": "A park stands at the centre of its outline's largest part when that point is "
                 "inside the park, else on the park's hex nearest it; a place with no outline "
                 "at its Parks Canada property point. A university stands at its ODEF "
                 "postsecondary point when all its rows fall in one hex, else at the B.C. "
                 "file's main campus; one with neither is listed as unplaced. A site its "
                 "publisher files in another province or territory than its hex's owner moves "
                 "to a hex of its own one ring away."},
        {"id": "names", "kind": None, "kinds": [], "count": None,
         "text": "Names join after dropping accents and case, a trailing bracket, the part "
                 "after ' / ', a leading 'The', and reading '&' as 'and'. A council's own name "
                 "that carries a second name in brackets joins a recipient of that second name "
                 "in another council's file in the same province (SSHRC's 'Western University "
                 "(The University of Western Ontario)' joins NSERC's 'The University of Western "
                 "Ontario'); every such join is listed in the file. No alias table: a name no "
                 "rule can join stays apart and is listed as unmatched."},
    ]
