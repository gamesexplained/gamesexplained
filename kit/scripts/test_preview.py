#!/usr/bin/env python3
"""preview.py links each game a pull request changes to its page in the preview, once each,
and a pull request that changes no game to the preview's home page. It tells a pull request
Vercel builds no preview of, one that changes no file a page is built from, by GitHub's list of
the files it changes. Offline: no request is made."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import preview  # noqa: E402

SITE = "https://gamesexplained-abc123-gamesexplained.vercel.app"


class Pages(unittest.TestCase):
    def test_each_game_once_in_the_order_first_changed(self):
        files = ["games/c64/wasteland/index.html", "kit/START.md", "games/c64/wasteland/parts/engine/facts.md",
                 "games/spectrum/fat-worm-blows-a-sparky/facts.md", "games/c64/wasteland/game.json"]
        self.assertEqual(preview.games(files), ["c64/wasteland", "spectrum/fat-worm-blows-a-sparky"])
        self.assertEqual(preview.pages(SITE + "/", preview.games(files)),
                         [SITE + "/c64/wasteland/", SITE + "/spectrum/fat-worm-blows-a-sparky/"])

    def test_no_game_gives_the_home_page(self):
        self.assertEqual(preview.pages(SITE, preview.games(["kit/START.md", "games/README.md"])), [SITE + "/"])

    def test_the_repository_comes_from_the_site_config(self):
        self.assertEqual(preview.repo(), "gamesexplained/gamesexplained")
        self.assertEqual(preview.live_site(), "https://gamesexplained.com/")


class ReachesPages(unittest.TestCase):
    def test_github_statuses_become_git_letters(self):
        self.assertEqual(preview.changes([{"filename": "a", "status": "added"}, {"filename": "b", "status": "removed"},
                                          {"filename": "c", "status": "modified"},
                                          {"filename": "d", "status": "renamed", "previous_filename": "e"}]),
                         [("A", "a"), ("D", "b"), ("M", "c"), ("D", "e"), ("A", "d")])

    def test_a_kit_pull_request_reaches_no_page(self):
        self.assertFalse(preview.reaches_pages([{"filename": "kit/skills/core/60-verify/SKILL.md", "status": "modified"},
                                                {"filename": "kit/lessons/x.md", "status": "added"}]))

    def test_a_game_or_a_renamed_build_input_reaches_one(self):
        self.assertTrue(preview.reaches_pages([{"filename": "games/c64/wizball/index.html", "status": "modified"}]))
        self.assertTrue(preview.reaches_pages([{"filename": "kit/scripts/x.py", "status": "renamed",
                                                "previous_filename": "kit/scripts/build.py"}]))


if __name__ == "__main__":
    unittest.main()
