#!/usr/bin/env python3
"""The About tab keeps one section of features.md, Open questions, as a section of its own after
"Other places to love this game": what a run could not settle, for a reader who may know the
answer. The section is left out when features.md has none, or opens by saying there are none.
The Footprint memory map and the rest of features.md are gone from the tab."""
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402

FEATURES = """# Game — features

## Features

| Feature | Status | Where |
|---|---|---|
| Jumping | live | `$C000` |

## Open questions

- Why `$C010` is written twice.

### A smaller heading

- It stays in the section.

## Outside sources

- Not on the About tab.
"""


def asked(text, **kw):
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / "features.md").write_text(text)
        return build.open_questions(d, **kw)


class OpenQuestions(unittest.TestCase):
    def test_the_section_and_nothing_else(self):
        h = asked(FEATURES, addr=False)
        self.assertTrue(h.startswith("<h2>Open questions</h2>"))
        self.assertIn("Why <code>$C010</code> is written twice.", h)
        self.assertIn("<h3>A smaller heading</h3>", h)
        for gone in ("Jumping", "Outside sources", "Not on the About tab"):
            self.assertNotIn(gone, h)

    def test_none_left_open_is_no_section(self):
        for body in ("None.", "- None that the pages depend on.", "None left open. Every row is traced.", ""):
            self.assertEqual(asked(f"## Open questions\n\n{body}\n"), "", body)
        self.assertEqual(asked("## Features\n\n- Jumping\n"), "")
        self.assertEqual(asked("## Open questions, answered\n\n- Why: because.\n"), "")

    def test_the_about_template(self):
        tpl = (Path(build.SITE) / "about.html").read_text()
        order = [tpl.index(x) for x in ("<h2>Status</h2>", "{{accuracy}}", "<h2>Contributors</h2>",
                                        "<h2>Other places to love this game</h2>", "{{open_questions}}")]
        self.assertEqual(order, sorted(order))
        for gone in ("Footprint", "memmap", "{{features}}", "What the game does"):
            self.assertNotIn(gone, tpl)


if __name__ == "__main__":
    unittest.main()
