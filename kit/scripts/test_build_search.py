#!/usr/bin/env python3
"""The search in the bar at the top of every page but the home page: every page with the bar gets
one search button, at the bar's end, and a page without the bar is left as it was; search.json lists
every game best first, with its title, its folder, its title screen, a line naming the machine, year
and publisher, and the words a search finds it by, which are the words the catalogue's own search
reads (search_words): title, publisher, developer, machine, year, the line that sells it and the
people who contributed it, in lower case and with HTML's character references read."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402

BAR = ('<nav class="gametabs"><div class="in"><span class="crumb"><a href="../../lib/../">Games Explained</a> / '
       'Pong</span><a class="tab" href="./">Overview</a><span class="tier">tier <b>silver</b></span></div></nav>')


def game(slug, tier, **kw):
    # a contributor as the build reads one: (address, name, login, has a commit to this game alone)
    return dict({"platform": "c64", "slug": slug, "title": slug.title(), "tier": tier, "year": 1984,
                 "publisher": "Ocean", "_cons": [("ada@example.org", "Ada Lovelace", "ada", True)]}, **kw)


class Button(unittest.TestCase):
    def test_the_button_closes_the_bar(self):
        page = "<body>\n" + BAR + "\n<main><p>Text</p></main>\n"
        out = build.with_search(page)
        self.assertEqual(out.count('class="sitesearch"'), 1)
        self.assertIn(build.SEARCH_BUTTON + "</div></nav>", out)
        self.assertLess(out.index('<span class="tier">'), out.index('class="sitesearch"'))
        self.assertEqual(out.replace(build.SEARCH_BUTTON, ""), page, "nothing else on the page changes")

    def test_the_slash_is_named_for_screen_readers_and_shown_as_a_key(self):
        self.assertIn('aria-keyshortcuts="/"', build.SEARCH_BUTTON)
        self.assertIn('<kbd aria-hidden="true">/</kbd>', build.SEARCH_BUTTON)

    def test_a_page_with_no_bar_is_left_alone(self):
        page = '<header class="hero split"><h1>Games Explained</h1></header>\n<div class="wrap"></div>\n'
        self.assertEqual(build.with_search(page), page)

    def test_a_page_is_given_the_button_once(self):
        once = build.with_search(BAR)
        self.assertEqual(build.with_search(once), once)

    def test_the_bar_of_a_page_written_by_the_build_gets_it(self):
        page = build.tabbar({"platform": "c64", "slug": "pong", "title": "Pong", "tier": "silver"},
                            {"index.html", "source.html", "about.html"}, "../../lib") + "\n<main></main>"
        out = build.with_search(page)
        self.assertEqual(out.count('class="sitesearch"'), 1)
        self.assertRegex(out, r'class="sitesearch".*</button></div></nav>')


class Index(unittest.TestCase):
    def setUp(self):
        hooks = {"pong": "Two bats &amp; a ball.", "zork": "A great underground empire.", "kong": ""}
        shots = {"pong": "c64/pong/reference/title.png", "zork": "", "kong": "c64/kong/reference/title.png"}
        patches = (mock.patch.object(build, "hook", lambda g: hooks[g["slug"]]),
                   mock.patch.object(build, "title_image", lambda g: shots[g["slug"]]))
        for p in patches:
            p.start()
            self.addCleanup(p.stop)
        self.games = [game("pong", "bronze", developer="Ultimate"), game("zork", "gold", year=None, publisher=None),
                      game("kong", "silver")]

    def test_best_first_as_the_catalogue_lists_them(self):
        self.assertEqual([g["u"] for g in build.search_index(self.games)], ["c64/zork/", "c64/kong/", "c64/pong/"])

    def test_each_game_has_its_title_screen_and_its_line(self):
        by = {g["u"]: g for g in build.search_index(self.games)}
        self.assertEqual(by["c64/pong/"], {
            "t": "Pong", "u": "c64/pong/", "i": "c64/pong/reference/title.png", "m": "Commodore 64 · 1984 · Ocean",
            "q": "pong ocean ultimate commodore 64 1984 two bats & a ball. ada"})
        self.assertEqual(by["c64/zork/"]["i"], "", "no title screen, nothing to load")
        self.assertEqual(by["c64/zork/"]["m"], "Commodore 64", "what the game.json leaves out is left out")

    def test_the_catalogue_reads_the_same_words(self):
        with mock.patch.object(build, "tile_html", lambda g, root, line, foot, data, badge, tab: data):
            data = build.card_html(self.games[0])
        self.assertIn(f'data-q="{build.search_words(self.games[0])}"'.replace("&", "&amp;"), data)

    def test_search_json_is_written_and_every_bar_gets_the_button(self):
        with tempfile.TemporaryDirectory() as d:
            out = Path(d)
            (out / "c64" / "pong").mkdir(parents=True)
            (out / "c64" / "pong" / "index.html").write_text(BAR, encoding="utf-8")
            (out / "about.html").write_text(BAR.replace("Pong", "About"), encoding="utf-8")
            home = '<header class="hero split"></header>'
            (out / "index.html").write_text(home, encoding="utf-8")
            self.assertEqual(build.add_search(str(out), self.games), 2)
            self.assertEqual(json.loads((out / "search.json").read_text(encoding="utf-8")),
                             build.search_index(self.games))
            self.assertIn('class="sitesearch"', (out / "about.html").read_text(encoding="utf-8"))
            self.assertEqual((out / "index.html").read_text(encoding="utf-8"), home)


if __name__ == "__main__":
    unittest.main()
