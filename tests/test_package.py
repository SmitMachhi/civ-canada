"""pipeline package: the dirty-tree warning works with and without git (no real git calls)."""

import subprocess
import unittest
from unittest import mock

from pipeline import package


def run(returncode, stdout=""):
    return subprocess.CompletedProcess([], returncode, stdout=stdout, stderr="")


class DirtyPathsTest(unittest.TestCase):
    def test_lists_changed_and_untracked_paths(self):
        out = " M pipeline/package.py\n?? web/new.svg\n"
        with mock.patch.object(package.subprocess, "run", return_value=run(0, out)):
            self.assertEqual(package.dirty_paths(), ["pipeline/package.py", "web/new.svg"])

    def test_no_git_or_no_checkout_is_quiet(self):
        with mock.patch.object(package.subprocess, "run", side_effect=FileNotFoundError):
            self.assertEqual(package.dirty_paths(), [])
        with mock.patch.object(package.subprocess, "run", return_value=run(128)):
            self.assertEqual(package.dirty_paths(), [])


class SourceItemsTest(unittest.TestCase):
    def test_source_zip_can_reproduce_the_deploy(self):
        # The Worker config ships in the source zip, and every listed item exists.
        self.assertIn("wrangler.jsonc", package.SOURCE_ITEMS)
        for item in package.SOURCE_ITEMS:
            self.assertTrue((package.ROOT / item).exists(), item)


if __name__ == "__main__":
    unittest.main()
