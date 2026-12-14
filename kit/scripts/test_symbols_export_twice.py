#!/usr/bin/env python3
"""symbols_export.py refuses a control file that gives one label name to two addresses, and names
both: a link or a page that names the routine would reach one of them, and nothing would say which
(#1069). The same file with the names apart is written."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from symbols_export import names_twice   # noqa: E402

CTL = """@ $6D09 label={first}
c $6D09 Shows the hall of fame
@ $6D74 label={second}
c $6D74 Finds the place for a score
i $6D80
"""


class NamesTwice(unittest.TestCase):
    def test_names_at_two_addresses_are_found(self):
        syms = [{"address": 0x6D09, "name": "show"}, {"address": 0x6D74, "name": "show"},
                {"address": 0x6D74, "name": "show"}, {"address": 0x7000, "name": "other"}]
        self.assertEqual(names_twice(syms), {"show": [0x6D09, 0x6D74]})

    def test_export_refuses_a_control_file_with_one_name_twice(self):
        d = tempfile.mkdtemp()
        try:
            game = os.path.join(d, "atf")
            os.makedirs(game)
            with open(os.path.join(game, "game.json"), "w") as f:
                json.dump({"platform": "spectrum", "slug": "atf", "title": "t"}, f)
            ctl = os.path.join(d, "game.ctl")
            run = lambda: subprocess.run([sys.executable, os.path.join(HERE, "symbols_export.py"), game, "--ctl", ctl],
                                         capture_output=True, text=True)
            with open(ctl, "w") as f:
                f.write(CTL.format(first="show_hall_of_fame", second="show_hall_of_fame"))
            r = run()
            self.assertNotEqual(r.returncode, 0, r.stdout)
            self.assertIn("show_hall_of_fame  $6D09  $6D74", r.stderr)
            self.assertFalse(os.path.exists(os.path.join(game, "symbols.json")))
            with open(ctl, "w") as f:
                f.write(CTL.format(first="show_hall_of_fame", second="find_score_place"))
            r = run()
            self.assertEqual(r.returncode, 0, r.stderr)
            names = {s["name"] for s in json.load(open(os.path.join(game, "symbols.json")))["symbols"]}
            self.assertTrue({"show_hall_of_fame", "find_score_place"} <= names, names)
        finally:
            shutil.rmtree(d)


if __name__ == "__main__":
    unittest.main()
