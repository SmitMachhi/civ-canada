"""Airport names as words to compare: the StatCan traffic tables against each other and against
CanVec aerodromes (airport_traffic.RULE states the rule).

Helper module: used by airport_traffic.py and pipeline/build/infra_airports.py.
"""

import re
import unicodedata

SUFFIXES = {"regional", "municipal", "aerodrome"}  # generic suffixes folded away too
AIRPORT = {"airport", "aeroport"} | SUFFIXES
GENERIC = AIRPORT | {"international", "de", "du", "des", "d", "l"}

_VARIANTS = str.maketrans({
    "\u2019": "'", "\u2018": "'", "\u02bc": "'", "\u0060": "'", "\u00b4": "'",
    "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2013": "-", "\u2014": "-",
    "\u2015": "-", "\u2212": "-",
    "\u2044": "/", "\u2215": "/",
})


def words(name: str, drop: set = GENERIC) -> frozenset:
    folded = name.translate(_VARIANTS)
    ascii_ = unicodedata.normalize("NFKD", folded).encode("ascii", "ignore").decode().lower()
    return frozenset(re.sub(r"[^a-z0-9]+", " ", ascii_).split()) - drop


def exactly(cands: list, name_of, names: list[str], drop: set) -> list:
    """The candidates whose name has the same words as one of `names` once `drop` is dropped;
    where folding the suffixes leaves several ("Cold Lake Airport", "Cold Lake Regional
    Airport"), the ones that still match with the suffixes kept, if any."""
    def pick(d):
        return [c for c in cands if any(words(name_of(c), d) == words(n, d) for n in names)]
    hits = pick(drop)
    strict = pick(drop - SUFFIXES) if len(hits) > 1 else []
    return strict or hits
