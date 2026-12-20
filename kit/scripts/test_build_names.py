#!/usr/bin/env python3
"""A label written on a game's page as <code>choose_way</code> becomes a link to its row on the
Source page, with the address on hover, and the build stops at a name the listing no longer
has: a chip that must be a label (two words or more joined by "_") and names none, or a link by
name that its Source page cannot open."""
from pathlib import Path
import json
import re
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402

ONE = {"choose_way": 0x1CAD, "score": 0x0A7D}
ONE_TARGETS = ({None: [("source.html", ONE)]}, {"source.html": [ONE]}, set(ONE) | {"zpa_05"})

ENGINE = {"draw_view": 0x2000, "main_loop": 0x0800}
GAME = {"run_level": 0x8000, "main_loop": 0x0810}
PARTS = ({"engine": [("source-engine.html", ENGINE)],
          "game": [("source-game.html", GAME), ("source-game.html", ENGINE)],
          None: [("source-engine.html", ENGINE), ("source-game.html", GAME)],
          "": [(None, ENGINE), (None, GAME)]},
         {"source-engine.html": [ENGINE], "source-game.html": [GAME, ENGINE], "source.html": [ENGINE]},
         set(ENGINE) | set(GAME))


def links(h):
    return re.findall(r'<a href="([^"]+)" title="([^"]+)" data-auto>([^<]+)</a>', h)


class Names(unittest.TestCase):
    def test_a_label_links_with_its_address(self):
        h = build.name_links("<p>It turns (<code>choose_way</code>), then <code>score</code>.</p>", ONE_TARGETS, "t")
        self.assertEqual(links(h), [("source.html#choose_way", "$1CAD", "choose_way"), ("source.html#score", "$0A7D", "score")])

    def test_chips_left_alone(self):
        page = ('<a href="x.html"><code>choose_way</code></a><pre><code>choose_way</code></pre>'
                '<code class="k">choose_way</code><code>choose_way + 1</code><code><b>choose_way</b></code>'
                '<script>s = "<code>choose_way</code>";</script><code>$1CAD</code>')
        self.assertEqual(build.name_links(page, ONE_TARGETS, "t"), page)

    def test_a_game_with_no_source_page(self):
        page = "<code>no_such_name</code>"
        self.assertEqual(build.name_links(page, ({}, {}, set()), "t"), page)

    def test_a_name_the_listing_dropped(self):
        with self.assertRaises(SystemExit) as e:
            build.name_links("<p><code>old_name</code></p>", ONE_TARGETS, "games/c64/x/index.html")
        self.assertIn("<code>old_name</code>", str(e.exception))

    def test_words_that_are_not_labels(self):
        page = ('<code data-nolink>get_prop</code> <code>LOAD</code> <code>_b</code> <code>zpa_05</code> '
                '<code>Old_Name</code> <div data-cut><code>cut_name</code></div>')
        self.assertEqual(build.name_links(page, ONE_TARGETS, "t"), page)

    def test_links_by_name(self):
        ok = '<a href="source.html#choose_way">x</a><a href="source.html#1CAD">y</a>' \
             "<script>t = '<a href=\\\"source.html#score\\\">';</script>"
        self.assertEqual(build.name_links(ok, ONE_TARGETS, "t"), ok)
        with self.assertRaises(SystemExit) as e:
            build.name_links("<script>t = '<a href=\"source.html#old_name\">';</script>", ONE_TARGETS, "t")
        self.assertIn("source.html#old_name", str(e.exception))

    def test_parts(self):
        h = build.name_links('<p data-part="engine"><code>main_loop</code></p>'
                             '<p data-part="game"><code>draw_view</code> <code>main_loop</code></p>'
                             '<p><code>run_level</code> <code>main_loop</code></p>'
                             '<p data-part=""><code>run_level</code></p>', PARTS, "t")
        self.assertEqual(links(h), [("source-engine.html#main_loop", "$0800", "main_loop"),
                                    ("source-game.html#draw_view", "$2000", "draw_view"),
                                    ("source-game.html#main_loop", "$0810", "main_loop"),
                                    ("source-game.html#run_level", "$8000", "run_level")])
        with self.assertRaises(SystemExit):
            build.name_links('<a href="source-engine.html#run_level">', PARTS, "t")

    def test_a_chip_with_its_own_part(self):
        h = build.name_links('<p data-part="game"><code data-part="engine">main_loop</code> '
                             '<code data-part="game">main_loop</code> <code data-part="">run_level</code> '
                             '<code data-part="engine" class="k">draw_view</code></p>', PARTS, "t")
        self.assertEqual(links(h), [("source-engine.html#main_loop", "$0800", "main_loop"),
                                    ("source-game.html#main_loop", "$0810", "main_loop")])
        with self.assertRaises(SystemExit):
            build.name_links('<code data-part="engine">old_name</code>', PARTS, "t")

    def test_listing_labels(self):
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump({"records": [{"a": 0x0800, "t": "code", "l": "main_loop", "m": "lda", "oa": 5, "o": "zpa_05"},
                                   {"a": 0x0802, "t": "code", "m": "sta", "oa": 0x0900, "o": "work_table+2"},
                                   {"a": 0x0805, "t": "gap", "l": "gap_label"}]}, f)
        labels, ops = build.listing_labels(f.name)
        self.assertEqual(labels, {"main_loop": 0x0800})
        self.assertEqual(ops, {"zpa_05", "work_table"})


if __name__ == "__main__":
    unittest.main()
