#!/usr/bin/env python3
"""A short run of untracked bytes between two data records is named at build time: it is
usually the last byte of a script or table, which no label's span reached, and uncounted()
names only stretches of eight bytes or more (Creatures, three scripts' last bytes). So is a
small picture of $00 and $FF between two routines, which uncounted() takes for the fill of
unwritten RAM (Robin of the Wood, the bow's arrow, #1273)."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

KIT = Path(__file__).resolve().parents[1]


def build(exclude=()):
    """A game whose table at $9FF0 runs to $A001, past the $A000 edge where a data label's
    span stops, with the next table at $A002: $A000-$A001 are left to no label, and with no
    type, so the ledger does not count them either (typed, they would be counted bare)."""
    with tempfile.TemporaryDirectory() as d:
        p = Path(d)
        game = {'platform': 'c64', 'slug': 'fixture'}
        if exclude:
            game['coverage'] = {'exclude': [list(exclude)]}
        (p / 'game.json').write_text(json.dumps(game))
        (p / 'symbols.json').write_text(json.dumps({
            'schema': 1, 'platform': 'c64', 'game': 'fixture',
            'blocks': [{'start': 0x8000, 'end': 0x8003, 'type': 'Code'},
                       {'start': 0x9FF0, 'end': 0x9FFF, 'type': 'Byte'},
                       {'start': 0xA002, 'end': 0xA00F, 'type': 'Byte'}],
            'symbols': [{'address': 0x8000, 'name': 'entry', 'kind': 'user', 'type': 'Subroutine'},
                        {'address': 0x9FF0, 'name': 'table_a', 'kind': 'user', 'type': 'UserDefined'},
                        {'address': 0xA002, 'name': 'table_b', 'kind': 'user', 'type': 'UserDefined'}],
            'comments': []}))
        ram = bytearray(65536)
        ram[1] = 0x35
        ram[0x8000:0x8004] = bytes([0xA9, 0x01, 0xEA, 0x60])
        ram[0x9FF0:0xA010] = bytes(range(1, 33))
        image = p / 'capture.vsf'
        magic = b'VICE Snapshot File'         # kit/c64/snapshot.py refuses a file without it
        image.write_bytes(magic + bytes(209 - len(magic)) + ram)
        return subprocess.run([sys.executable, KIT / 'scripts' / 'listing.py', p, image],
                              check=True, capture_output=True, text=True).stdout


ARROW = bytes([0, 0, 0, 0, 0, 0xFF, 0, 0] * 2)


def between_code(data):
    """listing.py's output for a game whose two routines have data, untyped, between them at $8004."""
    with tempfile.TemporaryDirectory() as d:
        p = Path(d)
        (p / 'work').mkdir()
        (p / 'game.json').write_text(json.dumps({'platform': 'c64', 'slug': 'fixture'}))
        after = 0x8004 + len(data)
        (p / 'symbols.json').write_text(json.dumps({
            'schema': 1, 'platform': 'c64', 'game': 'fixture',
            'blocks': [{'start': 0x8000, 'end': 0x8003, 'type': 'Code'},
                       {'start': 0x8004, 'end': after - 1, 'type': 'Undefined'},
                       {'start': after, 'end': after + 3, 'type': 'Code'}],
            'symbols': [{'address': 0x8000, 'name': 'entry', 'kind': 'user', 'type': 'Subroutine'},
                        {'address': after, 'name': 'aim', 'kind': 'user', 'type': 'Subroutine'}],
            'comments': []}))
        ram = bytearray(65536)
        ram[1] = 0x35
        ram[0x8000:0x8004] = ram[after:after + 4] = bytes([0xA9, 0x01, 0xEA, 0x60])
        ram[0x8004:after] = data
        image = p / 'work' / 'entry.vsf'
        magic = b'VICE Snapshot File'
        image.write_bytes(magic + bytes(209 - len(magic)) + ram)
        return subprocess.run([sys.executable, KIT / 'scripts' / 'listing.py', p, image],
                              check=True, capture_output=True, text=True).stdout


class DataGaps(unittest.TestCase):
    def test_a_small_picture_between_routines_is_named(self):
        self.assertIn('$8004-$8013: 16 untyped byte(s) that hold a pattern', between_code(ARROW))

    def test_the_fill_of_unwritten_ram_is_not(self):
        self.assertNotIn('untyped byte(s)', between_code(bytes(20) + b'\xff' * 20))

    def test_a_stretch_the_list_names_is_not_named_twice(self):
        out = between_code(bytes(range(1, 33)))
        self.assertIn('loaded with the game', out)
        self.assertNotIn('untyped byte(s)', out)

    def test_a_short_hole_between_tables_is_named(self):
        out = build()
        line = next((ln for ln in out.splitlines() if ln.strip().startswith('$A000-$A001')), '')
        self.assertIn('between data records that no label reaches (after table_a)', line, out)

    def test_an_excluded_hole_is_not(self):
        self.assertNotIn('$A000-$A001', build(exclude=('$A000', '$A001', 'not the game\'s')))


if __name__ == '__main__':
    unittest.main()
