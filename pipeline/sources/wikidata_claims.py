"""Reading one Wikidata entity: its coordinate (P625), its kinds (P31) and how many Wikipedia
language editions have an article on it (its sitelinks).

Helper module (no Source): used by wikidata_landmarks.py.
"""

GLOBE = "http://www.wikidata.org/entity/Q2"

# Sitelinks ending in "wiki" that are not a language edition of Wikipedia.
NOT_WIKIPEDIA = {"commonswiki", "wikidatawiki", "specieswiki", "metawiki", "mediawikiwiki",
                 "sourceswiki", "incubatorwiki", "outreachwiki", "wikimaniawiki",
                 "foundationwiki", "wikifunctionswiki", "testwiki", "test2wiki"}


def wiki_count(entity):
    """How many Wikipedia language editions have an article on the item."""
    return sum(1 for k in entity.get("sitelinks", {})
               if k.endswith("wiki") and k not in NOT_WIKIPEDIA)


def coordinate(entity):
    """(lat, lon) rounded to 5 decimals, or None when no usable P625."""
    preferred = None
    first_normal = None
    for claim in entity.get("claims", {}).get("P625", []):
        value = claim.get("mainsnak", {}).get("datavalue", {}).get("value")
        if not value or value.get("globe") != GLOBE:
            continue
        point = (round(value["latitude"], 5), round(value["longitude"], 5))
        if claim.get("rank") == "preferred":
            preferred = point
            break
        if claim.get("rank") == "normal" and first_normal is None:
            first_normal = point
    return preferred if preferred is not None else first_normal


def kind_ids(entity):
    """P31 value ids in statement order, skipping deprecated."""
    out = []
    for claim in entity.get("claims", {}).get("P31", []):
        if claim.get("rank") == "deprecated":
            continue
        value = claim.get("mainsnak", {}).get("datavalue", {}).get("value", {})
        if "id" in value:
            out.append(value["id"])
    return out
