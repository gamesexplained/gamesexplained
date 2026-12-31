#!/usr/bin/env python3
"""check_listing.py's two warnings about names out of date: a label that ends in another address
(#1357), and a word in a comment that looks like a label and is none (#1405)."""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import stale_names   # noqa: E402


def sym(address, name, kind="user"):
    return {"address": address, "name": name, "type": "Subroutine", "kind": kind}


def write(folder, symbols, comments):
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, "symbols.json"), "w") as f:
        json.dump({"platform": "c64", "symbols": symbols,
                   "comments": [{"address": a, "type": "line", "text": t} for a, t in comments]}, f)


class StaleNames(unittest.TestCase):
    def test_a_label_that_ends_in_another_address(self):
        rows = [sym(0x8F02, "b_9157"), sym(0x9000, "ScanLocal92b2"), sym(0x9157, "loop_9157"),
                sym(0x4001, "music_fade"), sym(0x59AA, "cave_05_data_22954"), sym(0x5000, "s_5001", "auto")]
        self.assertEqual(stale_names.moved(rows), [(0x8F02, "b_9157"), (0x9000, "ScanLocal92b2")])

    def test_a_word_that_matches_no_label(self):
        said = [{"address": 1, "text": "calls read_keys, then key_index; see port/read_keys.js, my_file.js and draw_it()"}]
        self.assertEqual(stale_names.unmatched(said, {"key_index"}), {"read_keys": 1})

    def test_a_label_of_another_part_is_known(self):
        with tempfile.TemporaryDirectory() as d:
            write(os.path.join(d, "parts", "engine"), [sym(0x8000, "draw_all")], [])
            write(os.path.join(d, "parts", "level"), [sym(0x9000, "wave_8123")], [(0x9000, "draw_all, then old_name")])
            out = stale_names.warnings(d)
            self.assertEqual(len(out), 2, out)
            self.assertIn("wave_8123 at $9000", out[0])
            self.assertIn("1 word(s)", out[1])
            self.assertIn("old_name ($9000)", out[1])

    def test_a_clean_game_says_nothing(self):
        with tempfile.TemporaryDirectory() as d:
            write(d, [sym(0x8000, "draw_all")], [(0x8000, "draws every row (draw_all)")])
            self.assertEqual(stale_names.warnings(d), [])


if __name__ == "__main__":
    unittest.main()
