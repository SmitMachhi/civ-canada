"""The author's GitHub and X links: addresses live in web/js/app/author.js only, and every
place that shows them (Help, Almanac, lens dock) calls it."""
import re
import unittest
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent / "web"
AUTHOR = WEB / "js" / "app" / "author.js"
URLS = {"GitHub": "https://github.com/SmitMachhi", "X": "https://x.com/smitmachhi"}
USERS = (WEB / "js" / "app" / "help.js", WEB / "js" / "ui" / "pedia" / "basics.js",
         WEB / "js" / "main" / "mapButtons.js")


class AuthorLinks(unittest.TestCase):
    def setUp(self):
        self.src = AUTHOR.read_text(encoding="utf-8")

    def test_links_in_order_with_addresses(self):
        found = re.findall(r'label: "([^"]+)", icon: "[^"]+", url: "([^"]+)"', self.src)
        self.assertEqual(found, list(URLS.items()))

    def test_links_open_safely_with_names(self):
        for part in ('target="_blank"', 'rel="noopener noreferrer"', "aria-label=", "title="):
            self.assertIn(part, self.src)
        self.assertNotIn("aria-pressed", self.src)

    def test_dock_row_uses_dock_button_class(self):
        self.assertIn('row("author-dock", "lens-btn author-btn"', self.src)

    def test_addresses_typed_nowhere_else(self):
        for path in WEB.rglob("*"):
            if path.suffix in {".js", ".html", ".css"} and path != AUTHOR:
                text = path.read_text(encoding="utf-8")
                for url in URLS.values():
                    self.assertNotIn(url, text, str(path))

    def test_every_view_calls_author_module(self):
        for path in USERS:
            self.assertIn("author.js", path.read_text(encoding="utf-8"), str(path))


if __name__ == "__main__":
    unittest.main()
