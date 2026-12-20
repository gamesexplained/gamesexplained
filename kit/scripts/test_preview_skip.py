#!/usr/bin/env python3
"""preview_skip.py builds a preview when a push changes a file a page is built from (games/, site/,
the kit modules build.py runs and the kit files they name), and skips it when the push changes
only other files: skills, lessons, checks, tests. Offline: nothing is fetched."""
from pathlib import Path
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import preview_skip  # noqa: E402

KIT = set(preview_skip.inputs())


class Inputs(unittest.TestCase):
    def test_the_build_and_what_it_imports(self):
        for f in ("kit/scripts/build.py", "kit/scripts/parts.py", "kit/scripts/models.py",
                  "kit/scripts/accuracy.py", "kit/scripts/media.py", "kit/scripts/port_pages.py"):
            self.assertIn(f, KIT)

    def test_the_kit_files_the_modules_name(self):
        for f in ("kit/models.json", "kit/contributors.json", "kit/cpu/cpu6502.js", "kit/c64/machine.js",
                  "kit/spectrum/z80.js", "kit/spectrum/machine.js", "kit/gnw/sm5a.js"):
            self.assertIn(f, KIT)

    def test_not_the_kit_files_no_page_is_built_from(self):
        for f in ("kit/scripts/check_docs.py", "kit/scripts/preview_skip.py", "kit/scripts/test_kit.py",
                  "kit/START.md", "kit/INSTALL.md", "kit/skills/core/70-minisite/SKILL.md"):
            self.assertNotIn(f, KIT)


class PageChanges(unittest.TestCase):
    def hits(self, *changes):
        return preview_skip.page_changes(list(changes), KIT)

    def test_a_kit_change_builds_nothing(self):
        self.assertEqual(self.hits(("M", "kit/skills/core/70-minisite/SKILL.md"), ("A", "kit/lessons/x.md"),
                                   ("M", "kit/scripts/check_docs.py"), ("M", "AGENTS.md"),
                                   ("M", ".github/workflows/ci.yml"), ("M", "kit/c64/tools.py")), [])

    def test_a_game_the_site_or_a_build_input_builds(self):
        self.assertEqual(self.hits(("M", "games/c64/wizball/index.html"), ("M", "site/lib/site.js"),
                                   ("M", "kit/models.json"), ("M", "kit/scripts/build.py"),
                                   ("M", ".mailmap"), ("A", "vercel.json")),
                         ["games/c64/wizball/index.html", "site/lib/site.js", "kit/models.json",
                          "kit/scripts/build.py", ".mailmap", "vercel.json"])

    def test_the_reaction_counter_is_not_a_page(self):
        self.assertEqual(self.hits(("M", "site/reactions/worker.mjs")), [])

    def test_a_platform_added_or_removed_builds(self):
        self.assertEqual(self.hits(("A", "kit/amiga/tools.py")), ["kit/amiga/tools.py"])
        self.assertEqual(self.hits(("D", "kit/amiga/tools.py")), ["kit/amiga/tools.py"])


class Decide(unittest.TestCase):
    def test_no_change_since_the_last_preview_skips(self):
        build, why = preview_skip.decide("HEAD", fetch=False)
        self.assertFalse(build, why)

    def test_an_unknown_base_builds(self):
        build, why = preview_skip.decide("0" * 40, fetch=False)
        self.assertTrue(build, why)

    def test_exit_codes(self):
        with mock.patch.dict(os.environ, {"VERCEL_ENV": "preview"}):
            self.assertEqual(preview_skip.main(["preview_skip.py", "HEAD"]), 0)
        with mock.patch.dict(os.environ, {"VERCEL_ENV": "production"}):
            self.assertEqual(preview_skip.main(["preview_skip.py", "HEAD"]), 1)

    def test_a_failure_builds(self):
        with mock.patch.object(preview_skip, "decide", side_effect=OSError("no git")), \
             mock.patch.dict(os.environ, {"VERCEL_ENV": "preview"}):
            self.assertEqual(preview_skip.main(["preview_skip.py", "HEAD"]), 1)


if __name__ == "__main__":
    unittest.main()
