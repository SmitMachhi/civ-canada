"""SSHRC expenditures (Social Sciences and Humanities Research Council): every grant,
scholarship and institutional payment of one fiscal year, summed per institution.

One file per fiscal year; FY2024 is the latest published (FY2025 and FY2026 answer 404; the
open.canada.ca links point at the old sshrc-crsh.gc.ca host, which redirects). Each row is one
payment: `Role` names who was paid (applicant, individual scholar, institution, ...), and a file
split between institutions is one row per institution, so summing rows does not double count.
A few rows carry an earlier fiscal year; only rows of the file's own year are summed and the
others are counted in `left_out`. The file has no institution id: institutions are keyed by
name as published. Province "OC" is outside Canada (`pruid` null). The file's definitions call
`Institution` the payment administering organization; rows where it is "Grantee" have none
(paid to the person) and are summed in `grantee_cad` only.

The file also holds tri-agency programs paid through SSHRC: the Research Support Fund (about
$466 M, indirect costs of all three councils' research, in no other council's file), the New
Frontiers in Research Fund, and SSHRC's share of the Canada Research Chairs and the Canada First
Research Excellence Fund (NSERC's and CIHR's files carry their own shares). So `by_program` is
kept per institution: a rule can then leave a program out by name, never by guess.

Interim:
    {"fiscal_year": 2024, "total_cad": float, "awards": int, "left_out": int,
     "grantee_cad": float, "programs": {program: float},
     "institutions": [{"name": str, "pruid": str|null, "amount_cad": float, "awards": int,
                       "by_program": {program: float}}]}
"""

import csv

from ..core.source import Source, SourceInfo

URL = "https://sshrc-crsh.canada.ca/opendata/SSHRC_FY2024_Expenditures.csv"
FILE = "SSHRC_FY2024_Expenditures.csv"
YEAR = "Fiscal_Year-Exercice_financier"
GRANTEE = "Grantee"
PRUID = {"NL": "10", "PE": "11", "NS": "12", "NB": "13", "QC": "24", "ON": "35", "MB": "46",
         "SK": "47", "AB": "48", "BC": "59", "YT": "60", "NT": "61", "NU": "62", "OC": None}


def by_institution(rows: list[dict]) -> dict:
    """{fiscal_year, total_cad, awards, left_out, institutions} from SSHRC rows (dicts)."""
    year = max(int(r[YEAR]) for r in rows)
    inst: dict = {}
    grantee = 0.0
    for r in rows:
        if int(r[YEAR]) != year:
            continue
        name = " ".join(r["Institution"].split())
        if name == GRANTEE:
            grantee += float(r["Amount-Montant"])
            continue
        i = inst.setdefault(name, {"name": name, "pruid": PRUID[r["Province_ID"]],
                                   "amount_cad": 0.0, "awards": 0, "by_program": {}})
        amount = float(r["Amount-Montant"])
        i["amount_cad"] += amount
        i["awards"] += 1
        i["by_program"][r["Program"]] = i["by_program"].get(r["Program"], 0.0) + amount
    out = sorted(inst.values(), key=lambda i: -i["amount_cad"])
    programs: dict = {}
    for i in out:
        i["amount_cad"] = round(i["amount_cad"], 2)
        i["by_program"] = {k: round(v, 2) for k, v in sorted(i["by_program"].items())}
        for k, v in i["by_program"].items():
            programs[k] = round(programs.get(k, 0.0) + v, 2)
    awards = sum(i["awards"] for i in out)
    kept = sum(1 for r in rows if int(r[YEAR]) == year)
    return {"fiscal_year": year, "total_cad": round(sum(i["amount_cad"] for i in out), 2),
            "awards": awards, "left_out": len(rows) - kept, "grantee_cad": round(grantee, 2),
            "programs": dict(sorted(programs.items())), "institutions": out}


class SshrcAwards(Source):
    info = SourceInfo(
        id="sshrc_awards",
        title="SSHRC's Expenditures File",
        publisher="Social Sciences and Humanities Research Council of Canada",
        homepage="https://open.canada.ca/data/en/dataset/b4e2b302-9bc6-4b33-b880-6496f8cef0f1",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "SSHRC's Expenditures File, Social Sciences and Humanities Research Council of Canada.",
        description="Grants, scholarships and institutional payments made by SSHRC in the "
        "latest published fiscal year, summed for each institution. Federal research awards "
        "from one council only, not total research spending. The wonders ranking adds it to "
        "the other two councils' latest years, which are different fiscal years.",
        used_for=["Wonders: research awards per university"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        with open(self.raw_dir / FILE, encoding="utf-8-sig", newline="") as f:
            out = by_institution(list(csv.DictReader(f)))
        return {"vintage": f"SSHRC expenditures, fiscal year {out['fiscal_year']}",
                "_files": [FILE], **out}
