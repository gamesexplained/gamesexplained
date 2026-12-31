#!/usr/bin/env python3
"""feed.xml, the site's RSS feed: a new game is an item, and so is a change that shows readers
something new in one game; repairs, sweeps, kit work and notes are not. Each links to the tab it
changed, when it changed one, and carries an id that stays the same from build to build."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest import mock
import xml.etree.ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402

PAGE = "games/c64/pong/%s.html"
CHANGES = [   # (title, files), oldest first
    ("Pong (C64): Add the game at Silver (#1)", ["games/c64/pong/game.json", PAGE % "index", "kit/lessons/pong.md"]),
    ("Pong (C64): Show <every> bat & ball (#2)", [PAGE % "graphics"]),
    ("Pong: Explain the serve (#3)", [PAGE % "index", PAGE % "sound"]),
    ("Pong (C64): Fix the ball's colour (#4)", [PAGE % "graphics"]),
    ("Pong (C64): Explain the run's figures (#5)", ["games/c64/pong/kit-feedback.md"]),
    ("kit: Let pages play a tune (#6)", [PAGE % "sound"]),
    ("Pong (C64): Add the tune of a tab since renamed (#7)", [PAGE % "music"]),
    ("Qix (C64): Add the game (#8)", ["games/c64/qix/game.json"]),
    ("games: Add a Sound tab to two games (#9)", [PAGE % "sound", "games/c64/qix/sound.html"]),
]


class Feed(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.tmp.cleanup)
        cls.root = Path(cls.tmp.name)
        git = lambda *a, **k: subprocess.run(["git", "-c", "commit.gpgsign=false", *a], cwd=cls.root, check=True,
                                             capture_output=True, **k)
        git("init", "-q", "-b", "main")
        for n, (title, files) in enumerate(CHANGES):
            for f in files:
                p = cls.root / f
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text(str(n))
            git("add", "-A")
            who = {f"GIT_{r}_{k}": v for r in ("AUTHOR", "COMMITTER") for k, v in
                   (("NAME", "Ada"), ("EMAIL", "ada@users.noreply.github.com"), ("DATE", f"@{1790000000 + n * 60} +0000"))}
            git("commit", "-q", "-m", title, env={**os.environ, **who})
        cls.out = cls.root / "_site"
        for tab in ("index", "graphics", "sound"):
            p = cls.out / "c64" / "pong" / f"{tab}.html"
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text("")
        cls.games = [{"platform": "c64", "slug": s, "title": s.title(), "blurb": "Bats & balls."} for s in ("pong", "qix")]
        with mock.patch.object(build, "ROOT", str(cls.root)):
            changes = build.landed(cls.games)[0]
            cls.all = build.feed_items(cls.games, changes)
            cls.two = build.feed_items(cls.games, changes, 2)
            cls.xml = build.feed_xml(cls.all, str(cls.out))
        cls.items = list(ET.fromstring(cls.xml.encode()).iter("item"))

    def test_new_games_and_new_things_to_see_newest_first(self):
        self.assertEqual([i.findtext("title") for i in self.items], [
            "New game: Qix (Commodore 64)",
            "Pong (Commodore 64): Add the tune of a tab since renamed",
            "Pong (Commodore 64): Explain the serve",
            "Pong (Commodore 64): Show <every> bat & ball",
            "New game: Pong (Commodore 64)"])
        self.assertEqual(self.two, self.all[:2])

    def test_the_link_is_the_one_tab_changed_or_the_game(self):
        top = f'https://{json.load(open(os.path.join(build.SITE, "config.json")))["domain"]}/c64/'
        self.assertEqual([i.findtext("link") for i in self.items],
                         [top + p for p in ("qix/", "pong/", "pong/", "pong/graphics.html", "pong/")])

    def test_what_an_item_carries(self):
        new, shown = self.items[-1], self.items[-2]
        self.assertEqual(new.findtext("pubDate"), "Mon, 21 Sep 2026 14:13:20 GMT")
        self.assertIn("<p>Bats &amp; balls.</p>", new.findtext("description"))
        self.assertIn("<p>Show &lt;every&gt; bat &amp; ball</p>", shown.findtext("description"))
        self.assertIn('By <a href="https://github.com/ada">ada</a>', shown.findtext("description"))
        self.assertEqual(len({i.findtext("guid") for i in self.items}), len(self.items))

    def test_every_page_names_the_feed(self):
        self.assertIn('type="application/rss+xml" title="Games Explained" href="{root}feed.xml"', build.PWA_HEAD)


if __name__ == "__main__":
    unittest.main()
