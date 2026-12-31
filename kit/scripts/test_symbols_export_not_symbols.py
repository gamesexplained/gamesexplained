#!/usr/bin/env python3
"""symbols_export.py leaves out the automatic symbols at the addresses "not_symbols" lists, in
game.json or a part's part.json, and keeps a label an agent gave there (#1383)."""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import load_game   # noqa: E402
from symbols_export import drop_named   # noqa: E402

SYMS = [{"address": 0x80C8, "name": "a_80C8", "kind": "auto"}, {"address": 0x80D3, "name": "wave_row", "kind": "user"},
        {"address": 0x9000, "name": "s_9000", "kind": "auto"}]


class NotSymbols(unittest.TestCase):
    def test_only_automatic_ones_go(self):
        kept, n = drop_named(SYMS, {"not_symbols": ["$80C8", "$80D3"]})
        self.assertEqual(([s["name"] for s in kept], n), (["wave_row", "s_9000"], 1))
        self.assertEqual(drop_named(SYMS, {}), (SYMS, 0))

    def test_a_part_has_its_own_list(self):
        with tempfile.TemporaryDirectory() as d:
            part = os.path.join(d, "parts", "level")
            os.makedirs(part)
            for path, what in ((d, "game"), (part, "part")):
                with open(os.path.join(path, f"{what}.json"), "w") as f:
                    json.dump({"platform": "c64", "slug": "g"} if what == "game" else
                              {"title": "Level", "order": 1, "not_symbols": ["$9000"]}, f)
            self.assertEqual(drop_named(SYMS, load_game(part))[1], 1)


if __name__ == "__main__":
    unittest.main()
