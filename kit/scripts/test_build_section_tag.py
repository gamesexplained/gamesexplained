#!/usr/bin/env python3
"""The margin list tags a section from its heading's own "Music:" (or "Bug:", "Secret:", "Sound:")
prefix, and a heading that is the word alone, such as a plain "Music", gets the tag alone. Words
that only begin the same way are left as they are."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402


class SectionTag(unittest.TestCase):
    def test_a_prefix_becomes_a_tag_before_the_rest(self):
        self.assertEqual(build.section_tag("", "Music: the title tune comes back a semitone higher"),
                         ("music", "The title tune comes back a semitone higher"))

    def test_the_word_alone_is_the_tag_alone(self):
        self.assertEqual(build.section_tag("", "Music"), ("music", ""))
        self.assertEqual(build.section_tag("", "Sound "), ("sound", ""))

    def test_a_heading_that_only_starts_with_the_word_has_no_tag(self):
        for heading in ("Music for the wait", "Sound effects", "Bugs the testers missed", "Listen to the loader"):
            self.assertEqual(build.section_tag("", heading), ("", heading))


if __name__ == "__main__":
    unittest.main()
