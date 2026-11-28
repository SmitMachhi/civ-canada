"""Table 17-10-0148-01: population estimates on July 1, by census metropolitan area (CMA) and
census agglomeration (CA), 2021 boundaries, every year of the vintage.

The CSV unzips to about 280 MB, so it is streamed. Only the total rows (all genders, all ages) of
whole CMAs (DGUID `2021S0503` + CMAUID) and CAs (`2021S0504` + CMAUID) are kept, and Canada's
apart (`canada`, the denominator of Canada's GDP per person); provincial parts and aggregates are
left out. An empty value or a null symbol is null.

The rows' STATUS column is empty; the table's metadata says which years are preliminary (note 5:
"… updated postcensal for 2022 to 2024, and preliminary postcensal for 2025"). `status` reads
that note (and any "p" symbol), never a typed year: {year: "preliminary"}, with the note quoted
in `status_note`.
"""

import csv
import io
import re
import zipfile

from ..core.source import Source, SourceInfo

URL = "https://www150.statcan.gc.ca/n1/tbl/csv/17100148-eng.zip"
FILE = "17100148-eng.zip"
MEMBER = "17100148.csv"
META = "17100148_MetaData.csv"
PRELIMINARY_SYMBOL = "p"  # the table's Symbol Legend: "preliminary"
PRELIM_NOTE = re.compile(r"preliminary postcensal for (\d{4})(?: to (\d{4}))?")
NULL = {"..", "...", "x", "F"}
AREAS = ("2021S0503", "2021S0504")  # DGUID prefix of a whole CMA / CA
CANADA = "2021A00001124"
TOTAL = {"Gender": "Total - gender", "Age group": "All ages"}


def series(rows) -> tuple[dict, dict, set]:
    """({CMAUID: {year: int|None}}, Canada's {year: int|None}, the years a kept row flags with
    the preliminary symbol "p") from the table's rows (dicts), total rows of whole areas and of
    Canada."""
    out: dict = {}
    canada: dict = {}
    flagged: set = set()
    for r in rows:
        whole = r["DGUID"][:9] in AREAS
        if not (whole or r["DGUID"] == CANADA) or any(r[k] != v for k, v in TOTAL.items()):
            continue
        assert r["UOM"] == "Persons" and r["SCALAR_FACTOR"] == "units", r["UOM"]
        v = None if r["VALUE"] == "" or r["STATUS"] in NULL else int(float(r["VALUE"]))
        year = r["REF_DATE"][:4]
        if r["STATUS"] == PRELIMINARY_SYMBOL:
            flagged.add(year)
        (out.setdefault(r["DGUID"][9:], {}) if whole else canada)[year] = v
    if not out:
        raise ValueError("no CMA or CA total rows in Table 17-10-0148")
    return out, canada, flagged


def notes(text: str) -> dict[str, str]:
    """{note id: text} of the metadata CSV's "Note ID",Note section."""
    rows = list(csv.reader(io.StringIO(text)))
    start = next(i for i, r in enumerate(rows) if r[:2] == ["Note ID", "Note"])
    out = {}
    for r in rows[start + 1:]:
        if len(r) < 2 or not r[0].strip().isdigit():
            break
        out[r[0].strip()] = r[1]
    return out


def status(table_notes: dict, flagged: set, last: str) -> tuple[dict, str]:
    """({year: "preliminary"}, the publisher's note) from the one note naming the preliminary
    years ("… and preliminary postcensal for 2025.") and the rows' "p" symbols. Raises when no
    single note names them or the latest preliminary year is not the latest year."""
    hits = [(t, m) for t in table_notes.values() for m in [PRELIM_NOTE.search(t)] if m]
    if len(hits) != 1:
        raise ValueError(f"Table 17-10-0148 metadata: {len(hits)} notes name preliminary years")
    text, m = hits[0]
    first, end = int(m.group(1)), int(m.group(2) or m.group(1))
    years = {str(y) for y in range(first, end + 1)} | flagged
    if max(years) != last:
        raise ValueError(f"Table 17-10-0148: preliminary {sorted(years)}, latest year {last}")
    return {y: "preliminary" for y in sorted(years)}, text


class CmaEstimates(Source):
    info = SourceInfo(
        id="cma_estimates",
        title="Population estimates, July 1, by census metropolitan area and census "
        "agglomeration, 2021 boundaries (Table 17-10-0148-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1710014801",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 17-10-0148-01 Population estimates, "
        "July 1, by census metropolitan area and census agglomeration, 2021 boundaries. This "
        "does not constitute an endorsement by Statistics Canada of this product.",
        description="Yearly population estimates (July 1) of every CMA and CA on its 2021 "
        "boundaries. They are estimates, so the 2021 value differs from the census count.",
        used_for=["City population by year"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            with z.open(MEMBER) as f:
                text = io.TextIOWrapper(f, encoding="utf-8-sig", newline="")
                out, canada, flagged = series(csv.DictReader(text))
            meta = z.read(META).decode("utf-8-sig")
        last = max(y for s in out.values() for y in s)
        first = min(y for s in out.values() for y in s)
        years, note = status(notes(meta), flagged, last)
        return {"vintage": f"July 1 estimates, {first}-{last}", "_files": [FILE], "areas": out,
                "canada": canada, "status": years, "status_note": note}
