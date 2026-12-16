#!/usr/bin/env python3
"""symbols_export.py names each comment whose words an export changes. A disassembler session seeded
before symbols.json was corrected by hand writes its older words back over the correction, and the
counts the export compares (labels, comments, bytes explained) stay the same, so nothing else says
so (kit/lessons/2026-12-15-potty-pigeon.md)."""
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from symbols_export import reworded   # noqa: E402


class Reworded(unittest.TestCase):
    def test_a_changed_comment_is_named_and_a_same_one_is_not(self):
        d = tempfile.mkdtemp()
        path = os.path.join(d, "symbols.json")
        with open(path, "w") as f:
            json.dump({"comments": [{"address": 0x1485, "type": "line", "text": "D and X are never read"},
                                    {"address": 0x2000, "type": "line", "text": "the pigeon's frames"},
                                    {"address": 0x3000, "type": "block", "text": "gone in the export"}]}, f)
        out = {"comments": [{"address": 0x1485, "type": "line", "text": "the D key moves the pigeon up"},
                            {"address": 0x2000, "type": "line", "text": "the pigeon's frames"},
                            {"address": 0x4000, "type": "line", "text": "new in the export"}]}
        self.assertEqual(reworded(path, out), [(0x1485, "line", "D and X are never read", "the D key moves the pigeon up")])

    def test_no_file_no_list(self):
        self.assertEqual(reworded(os.path.join(tempfile.mkdtemp(), "symbols.json"), {"comments": []}), [])


if __name__ == "__main__":
    unittest.main()
