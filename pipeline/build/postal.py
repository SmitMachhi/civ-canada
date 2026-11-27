"""Two-letter province and territory codes (QC, BC, NT...), for search and #province= links.

Helper module (no build()): world.py puts each code on its world.json province. No fetched source
carries them: the 2021 boundary files give only the abbreviations ("Que.", "B.C."), and the other
downloads name provinces in full. They are an identifier standard, not a measured figure, so they
are typed here once from that standard, and RULE (world.json rules.postal) says so.
"""

from __future__ import annotations

POSTAL = {"10": "NL", "11": "PE", "12": "NS", "13": "NB", "24": "QC", "35": "ON", "46": "MB",
          "47": "SK", "48": "AB", "59": "BC", "60": "YT", "61": "NT", "62": "NU"}

RULE = ("The two-letter province and territory codes are Canada Post's two-letter province and "
        "territory symbols (Canada Post Addressing Guidelines), typed from that standard. They "
        "are identifiers, not measured data.")
