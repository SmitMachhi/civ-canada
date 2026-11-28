"""README.md's data source table matches web/data/sources.json (see pipeline/readme.py)."""

import unittest

from pipeline import readme

SRC = {"id": "x", "title": "A | B", "publisher": "P", "homepage": "https://h",
       "license": "L1", "license_url": "https://l1", "attribution": "Credit.",
       "used_for": ["One", "Two"],
       "more_licenses": [{"license": "L2", "license_url": "https://l2"}]}


class ReadmeTableTest(unittest.TestCase):
    def test_committed_table_matches_sources_json(self):
        text = readme.README.read_text(encoding="utf-8")
        want = readme.table(readme.load_sources())
        self.assertEqual(readme.committed_table(text), want,
                         "README's sources table is stale: uv run python -m pipeline.readme")

    def test_every_source_has_a_row(self):
        sources = readme.load_sources()
        rows = readme.table(sources).splitlines()
        self.assertEqual(sum(r.startswith("| [") for r in rows), len(sources))

    def test_row_escapes_pipes_and_lists_every_licence(self):
        line = readme.row(SRC)
        self.assertIn("[A \\| B](https://h)", line)
        self.assertIn("[L1](https://l1); [L2](https://l2)", line)
        self.assertIn("| One; Two |", line)


if __name__ == "__main__":
    unittest.main()
