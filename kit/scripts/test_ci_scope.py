#!/usr/bin/env python3
"""ci_scope.py: which pull requests have only their own games checked in CI."""
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ci_scope


class Scope(unittest.TestCase):
    def test_one_game_is_checked_alone_on_one_computer(self):
        got = ci_scope.scope(["games/c64/one/index.html", "games/c64/one/port/a.js", "kit/lessons/one.md"])
        self.assertEqual(got, ("games", ["games/c64/one"]))
        self.assertEqual(ci_scope.shares(*got), [1])

    def test_several_games_are_checked_on_every_computer(self):
        got = ci_scope.scope(["games/nes/two/a.js", "games/c64/one/a.js"])
        self.assertEqual(got, ("games", ["games/c64/one", "games/nes/two"]))
        self.assertEqual(ci_scope.shares(*got), ci_scope.SHARES)

    def test_a_shared_file_checks_everything(self):
        for f in ("kit/c64/machine.js", "site/lib/site.js", ".github/workflows/ci.yml", "kit/models.json",
                  "games/README.txt", "games/c64/stray.js", "games/c64/Odd Name/a.js", "package.json"):
            got = ci_scope.scope(["games/c64/one/index.html", f])
            self.assertEqual(got, ("all", []), f)
            self.assertEqual(ci_scope.shares(*got), ci_scope.SHARES)

    def test_notes_alone_check_no_game(self):
        self.assertEqual(ci_scope.scope(["AGENTS.md", "kit/style.md"]), ("games", []))

    def test_no_changed_file_checks_everything(self):
        self.assertEqual(ci_scope.scope([]), ("all", []))

    def test_with_no_ref_it_answers_everything(self):
        p = subprocess.run([sys.executable, ci_scope.__file__], capture_output=True, text=True)
        self.assertEqual(p.stdout, "scope=all\ngames=\nshares=[1, 2, 3, 4]\n")


if __name__ == "__main__":
    unittest.main()
