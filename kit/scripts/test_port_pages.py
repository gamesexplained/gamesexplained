#!/usr/bin/env python3
"""kit/scripts/port_pages.py copies the port's files into a game's pages, and build.py stops on a
page whose copy differs from its file (#1153). A copy is a block in a <script> that opens with a
line /* path */ naming a file of the game's folder; it ends at the end of the <script>, or before a
line // end of path."""
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402
import port_pages  # noqa: E402
from test_build_no_listing import site  # noqa: E402
from test_build_withheld import listed_game  # noqa: E402

SCRIPT = Path(__file__).resolve().parent / "port_pages.py"
CORE = "const P = {};\nP.step = n => n + 1;   // the game's own step\n"


def folder(d):
    """A game's folder with a port of two files, one with a </script in a string, one headed with
    its own name, and a file in work/, which is not committed."""
    g = Path(d)
    (g / "game.json").write_text("{}")
    (g / "port" / "src").mkdir(parents=True)
    (g / "port" / "src" / "core.js").write_text(CORE)
    (g / "port" / "src" / "g-text.js").write_text("/* port/src/g-text.js */\nP.end = '</script>';\n")
    (g / "work").mkdir()
    (g / "work" / "trace.js").write_text("const trace = 1;\n")
    return g


class Copies(unittest.TestCase):
    def test_an_empty_block_takes_its_file_and_a_second_run_changes_nothing(self):
        with tempfile.TemporaryDirectory() as d:
            g = folder(d)
            page = g / "how-it-works.html"
            page.write_text("<p>Before</p>\n<script>\n/* port/src/core.js */\n</script>\n"
                            "<script>\n/* port/src/g-text.js */\n</script>\n<p>After</p>\n")
            self.assertEqual(port_pages.stale(str(g)), [("how-it-works.html", "port/src/core.js"),
                                                        ("how-it-works.html", "port/src/g-text.js")])
            self.assertEqual(port_pages.refresh(str(g), "how-it-works.html"),
                             ["port/src/core.js", "port/src/g-text.js"])
            html = page.read_text()
            self.assertIn("<script>\n/* port/src/core.js */\n" + CORE + "</script>", html)
            # the file's own header is not doubled, and </script is escaped inside the page
            self.assertIn("<script>\n/* port/src/g-text.js */\nP.end = '<\\/script>';\n</script>", html)
            self.assertTrue(html.startswith("<p>Before</p>") and html.endswith("<p>After</p>\n"))
            self.assertEqual(port_pages.stale(str(g)), [])
            self.assertEqual(port_pages.refresh(str(g), "how-it-works.html"), [])
            self.assertEqual(page.read_text(), html)

    def test_an_old_copy_is_replaced_and_the_rest_of_its_script_kept(self):
        with tempfile.TemporaryDirectory() as d:
            g = folder(d)
            page = g / "graphics.html"
            page.write_text("<script>\nconst before = 0;\n/* port/src/core.js */\nconst P = {};\nP.step = n => n;\n"
                            "// end of port/src/core.js\nP.page = true;\n</script>\n")
            self.assertEqual(port_pages.stale(str(g)), [("graphics.html", "port/src/core.js")])
            port_pages.refresh(str(g), "graphics.html")
            self.assertEqual(page.read_text(), "<script>\nconst before = 0;\n/* port/src/core.js */\n" + CORE
                             + "// end of port/src/core.js\nP.page = true;\n</script>\n")

    def test_a_block_of_no_file_of_the_folder_is_left_alone(self):
        with tempfile.TemporaryDirectory() as d:
            g = folder(d)
            page = g / "levels.html"
            text = ("<script>\n/* port/src/gone.js */\nconst gone = 1;\n</script>\n"
                    "<script>\n/* work/trace.js */\nconst trace = 2;\n</script>\n"
                    "<script>\n/* ../port/src/core.js */\n</script>\n"
                    "<pre>\n/* port/src/core.js */\n</pre>\n")
            page.write_text(text)
            self.assertEqual(port_pages.stale(str(g)), [])
            port_pages.refresh(str(g), "levels.html")
            self.assertEqual(page.read_text(), text)

    def test_the_same_code_with_other_blank_lines_round_it_is_a_copy(self):
        with tempfile.TemporaryDirectory() as d:
            g = folder(d)
            page = g / "play.html"
            text = "<script>\n/* port/src/core.js */\n\n" + CORE + "\n\n  </script>\n"
            page.write_text(text)
            self.assertEqual(port_pages.stale(str(g)), [])

    def test_check_writes_nothing_and_fails_on_a_copy_that_differs(self):
        with tempfile.TemporaryDirectory() as d:
            g = folder(d)
            page = g / "discoveries.html"
            text = "<script>\n/* port/src/core.js */\nconst P = 'old';\n</script>\n"
            page.write_text(text)
            run = subprocess.run([sys.executable, str(SCRIPT), str(g), "--check"], capture_output=True, text=True)
            self.assertEqual(run.returncode, 1)
            self.assertIn("discoveries.html: port/src/core.js differs from the file", run.stdout)
            self.assertEqual(page.read_text(), text)
            run = subprocess.run([sys.executable, str(SCRIPT), str(g)], capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
            run = subprocess.run([sys.executable, str(SCRIPT), str(g), "--check"], capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, run.stdout)


class Build(unittest.TestCase):
    def setUp(self):
        self.shot, build.shot_html = build.shot_html, lambda *a, **k: ""   # the fixture has no title screen

    def tearDown(self):
        build.shot_html = self.shot

    def test_the_build_stops_on_a_page_whose_copy_differs(self):
        with tempfile.TemporaryDirectory() as d:
            g, out = listed_game(d, publish=True), site(d)
            (g / "port" / "src").mkdir(parents=True)
            (g / "port" / "src" / "core.js").write_text(CORE)
            with open(g / "index.html", "a") as f:
                f.write("<script>\n/* port/src/core.js */\nconst P = 'old';\n</script>\n")
            with self.assertRaises(SystemExit) as stop:
                build.build_game(str(g), str(out))
            self.assertIn("index.html: the block /* port/src/core.js */ differs from port/src/core.js", str(stop.exception))
            self.assertIn("kit/scripts/port_pages.py", str(stop.exception))
            port_pages.refresh(str(g), "index.html")
            build.build_game(str(g), str(out))
            self.assertIn(CORE, (out / "c64" / "fixture" / "index.html").read_text())


if __name__ == "__main__":
    unittest.main()
