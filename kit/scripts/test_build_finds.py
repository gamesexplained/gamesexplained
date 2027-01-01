#!/usr/bin/env python3
"""The home page's discovery of the day, site/finds.json: one find shows and the rest are hidden,
a game that is not on the site takes its finds with it, and the build stops on a kind, an image or
a section that is not there."""
from pathlib import Path
from unittest import mock
import json
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402

GAME = {"platform": "c64", "slug": "kept", "title": "Kept", "year": 1985}
FIND = {"game": "c64/kept", "kind": "bug", "title": "A <find>", "text": "What it does.",
        "link": "discoveries.html#here", "image": "reference/a.png", "alt": "A picture"}


class Finds(unittest.TestCase):
    def html(self, *finds):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            for p in ("site/finds/own.png", "games/c64/kept/reference/a.png"):
                (root / p).parent.mkdir(parents=True)
                (root / p).write_bytes(b"")
            page = root / "_site/c64/kept/discoveries.html"
            page.parent.mkdir(parents=True)
            page.write_text('<section id="here"></section>')
            (root / "site/finds.json").write_text(json.dumps(finds))
            with mock.patch.object(build, "ROOT", d), mock.patch.object(build, "SITE", str(root / "site")):
                return build.finds_html([GAME], str(root / "_site"))

    def test_one_find_shows_and_links_to_its_section(self):
        out = self.html(FIND, dict(FIND, image="finds/own.png"))
        self.assertEqual(out.count('class="find"'), 2)
        self.assertEqual(out.count(" hidden>"), 1)
        self.assertIn('<a class="find" href="c64/kept/discoveries.html#here"><img class="shot" src="c64/kept/reference/a.png"', out)
        self.assertIn('src="finds/own.png"', out)
        self.assertIn("A &lt;find&gt;", out)
        self.assertIn("Kept · Commodore 64 · 1985", out)

    def test_a_game_off_the_site_takes_its_finds_with_it(self):
        out = self.html(dict(FIND, game="c64/gone"), FIND)
        self.assertEqual(out.count('class="find"'), 1)
        self.assertNotIn("hidden", out)

    def test_the_build_stops_on_what_is_not_there(self):
        for wrong in ({"kind": "rumour"}, {"image": "reference/b.png"}, {"image": "finds/b.png"},
                      {"link": "discoveries.html#gone"}, {"link": "gone.html#here"}):
            with self.assertRaises(SystemExit) as stop:
                self.html(dict(FIND, **wrong))
            self.assertIn("finds.json", str(stop.exception))


if __name__ == "__main__":
    unittest.main()
