"""The social-card tags of web/index.html follow SITE_URL in web/js/app/shareImage.js.

With no address yet, index.html has no tag that needs one (canonical, og:url, og:image,
twitter:image); once SITE_URL is set, all four are there and point at it.
"""
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent / "web"
ADDRESS_TAGS = ("canonical", "og:url", "og:image", "twitter:image")


def site_url(js: str) -> str:
    m = re.search(r'^export const SITE_URL = "([^"]*)";$', js, re.M)
    assert m, "shareImage.js must define SITE_URL as one string constant"
    return m.group(1)


class Tags(HTMLParser):
    """The address tags found: {name: [values]} (a tag may wrongly repeat)."""

    def __init__(self):
        super().__init__()
        self.found = {}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "link" and a.get("rel") == "canonical":
            self.found.setdefault("canonical", []).append(a.get("href"))
        key = a.get("property") or a.get("name")
        if tag == "meta" and key in ADDRESS_TAGS:
            self.found.setdefault(key, []).append(a.get("content"))


def address_tags(html: str) -> dict:
    p = Tags()
    p.feed(html)
    return p.found


def expected(url: str) -> dict:
    return {"canonical": [url], "og:url": [url], "og:image": [url + "og-image.png"],
            "twitter:image": [url + "og-image.png"]}


def problems(js: str, html: str) -> list:
    url, found = site_url(js), address_tags(html)
    if not url:
        return [f"{k} is set but SITE_URL is empty" for k in found]
    if not url.endswith("/"):
        return ["SITE_URL must end with /"]
    want = expected(url)
    return [f"{k}: {found.get(k)} != {v}" for k, v in want.items() if found.get(k) != v]


class SocialTagsTest(unittest.TestCase):
    def test_tree(self):
        js = (WEB / "js/app/shareImage.js").read_text(encoding="utf-8")
        html = (WEB / "index.html").read_text(encoding="utf-8")
        self.assertEqual(problems(js, html), [])

    def test_rule(self):
        empty, url = 'export const SITE_URL = "";', 'export const SITE_URL = "https://x.dev/";'
        tags = ('<link rel="canonical" href="https://x.dev/">'
                '<meta property="og:url" content="https://x.dev/">'
                '<meta property="og:image" content="https://x.dev/og-image.png">'
                '<meta property="og:image:width" content="1200">'
                '<meta name="twitter:image" content="https://x.dev/og-image.png">')
        self.assertEqual(problems(empty, '<meta property="og:image:width" content="1">'), [])
        self.assertEqual(len(problems(empty, tags)), 4)
        self.assertEqual(problems(url, tags), [])
        self.assertEqual(len(problems(url, "")), 4)
        self.assertEqual(len(problems(url, tags.replace("x.dev/og", "y.dev/og"))), 2)
        self.assertEqual(problems('export const SITE_URL = "https://x.dev";', tags),
                         ["SITE_URL must end with /"])


if __name__ == "__main__":
    unittest.main()
