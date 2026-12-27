#!/usr/bin/env python3
"""scan_find.py counts leaves from 0 as the archive's viewer does, joins a leaf's words across
lines, and links the leaf's page and image. Offline: nothing is fetched."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import scan_find  # noqa: E402

XML = """<DjVuXML><BODY>
<OBJECT data="a.djvu" usemap="cover"><HIDDENTEXT><LINE><WORD coords="1,2,3,4">Cover</WORD></LINE></HIDDENTEXT></OBJECT>
<OBJECT data="a.djvu" usemap="p2"><HIDDENTEXT>
<LINE><WORD coords="1">Pitfall</WORD><WORD coords="2">II</WORD></LINE>
<LINE><WORD coords="3">Overall</WORD><WORD coords="4">60%</WORD></LINE>
</HIDDENTEXT></OBJECT>
</BODY></DjVuXML>"""


class Find(unittest.TestCase):
    def test_leaves_count_from_zero(self):
        self.assertEqual(scan_find.leaves(XML), ["Cover", "Pitfall II Overall 60%"])

    def test_a_match_across_a_line_break(self):
        hits = list(scan_find.find(XML, r"pitfall ii overall"))
        self.assertEqual([n for n, _ in hits], [1])
        self.assertIn("60%", hits[0][1])

    def test_no_match(self):
        self.assertEqual(list(scan_find.find(XML, "zaxxon")), [])

    def test_links(self):
        view, image = scan_find.page_links("zzapp_64_issue_026_600dpi", 34)
        self.assertEqual(view, "https://archive.org/details/zzapp_64_issue_026_600dpi/page/n34/mode/2up")
        self.assertEqual(image, "https://archive.org/download/zzapp_64_issue_026_600dpi/page/n34_w1600.jpg")


if __name__ == "__main__":
    unittest.main()
