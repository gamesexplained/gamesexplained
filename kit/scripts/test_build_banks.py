#!/usr/bin/env python3
"""A game's banks are named for what they are (#1089): a 128K Spectrum's RAM banks are memory
banks, and only a cartridge's ROM banks are a cartridge. The Source and About tabs called
Carrier Command's five RAM banks "a cartridge of 5 banks" and said the RAM beneath them was on
the map, because a bank's part.json did not say which kind of memory it was."""
from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402

GAMES = Path(build.ROOT) / "games"


def game(platform, slug):
    return build.parts(str(GAMES / platform / slug))


class Banks(unittest.TestCase):
    def test_a_128k_spectrums_banks_are_memory_banks(self):
        P = game("spectrum", "carrier-command")
        self.assertEqual({p["memory"] for p in build.bank_parts(P)}, {"ram"})
        self.assertEqual(build.made_of(P), "This game is one part and 5 memory banks")
        pick = build.part_step(P, P[0])
        self.assertIn('<optgroup label="Memory banks">', pick)
        self.assertNotIn("Cartridge", pick)
        with tempfile.TemporaryDirectory() as out:
            said = build.game_footprint(P, out)[1]
        self.assertIn("The memory banks, switched in at $C000–$FFFF one at a time, are not on this map.", said)
        self.assertNotIn("cartridge", said)
        self.assertNotIn("beneath", said)

    def test_a_cartridges_banks_are_still_a_cartridge(self):
        P = game("c64", "target-renegade")
        self.assertEqual({p["memory"] for p in build.bank_parts(P)}, {"rom"})
        self.assertEqual(build.made_of(P), "This game is a cartridge of 11 banks and 4 parts in RAM")
        with tempfile.TemporaryDirectory() as out:
            said = build.game_footprint(P, out)[1]
        self.assertIn("though the RAM beneath them is", said)

    def test_both_kinds_are_counted_apart(self):
        P = [{"id": "main", "bank": None}] + [{"id": f"r{i}", "bank": i, "memory": "ram"} for i in range(3)] \
            + [{"id": "c0", "bank": 0, "memory": "rom"}]
        self.assertEqual(build.made_of(P), "This game is one part and 3 memory banks and a cartridge of 1 bank")
        for p in P:
            p["title"] = p["id"]
        with mock.patch.object(build, "listed", lambda p: True):
            pick = build.part_step(P, P[0])
        self.assertRegex(pick, '<optgroup label="Memory banks">(<option[^>]*>r[0-2]</option>){3}</optgroup>'
                               '<optgroup label="Cartridge banks"><option[^>]*>c0</option></optgroup>')


if __name__ == "__main__":
    unittest.main()
