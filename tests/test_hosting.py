"""wrangler.jsonc must keep matching what `pipeline package` publishes.

Limits are Cloudflare's Workers static assets limits:
https://developers.cloudflare.com/workers/platform/limits/#static-assets
"""

import json
import unittest

from pipeline import package
from pipeline.core.paths import ROOT, WEB

MAX_ASSET_BYTES = 25 * 1024 * 1024
MAX_FREE_FILES = 20_000


def load_config():
    text = (ROOT / "wrangler.jsonc").read_text(encoding="utf-8")
    lines = [line for line in text.splitlines() if not line.lstrip().startswith("//")]
    return json.loads("\n".join(lines))


def site_files():
    files = []
    for f in package._files(WEB, ["."]):
        if f.relative_to(WEB).parts[0] not in package.SITE_SKIP_DIRS:
            files.append(f)
    return files


class HostingTest(unittest.TestCase):
    def test_config_points_at_package_output(self):
        config = load_config()
        self.assertEqual(config["name"], package.NAME)
        self.assertNotIn("main", config, "the Worker is assets-only")
        site = (ROOT / config["assets"]["directory"]).resolve()
        self.assertEqual(site, package.SITE.resolve())

    def test_site_fits_asset_limits(self):
        files = site_files()
        self.assertIn(WEB / "index.html", files)
        # +1 for civ-canada-source.zip, which package adds beside the site.
        self.assertLess(len(files) + 1, MAX_FREE_FILES)
        big = [str(f) for f in files if f.stat().st_size > MAX_ASSET_BYTES]
        self.assertEqual(big, [])


if __name__ == "__main__":
    unittest.main()
