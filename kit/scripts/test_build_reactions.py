#!/usr/bin/env python3
"""Each section of a game's tabs but Source code and About closes with a row of reactions when
site/config.json names the counter: one row for each top-level section with an id and a heading,
keyed by that id, and the script that draws them added once, told the counter's address and the
page's path. Each game gets a reactions.json listing its tabs' sections, the only ones the counter
takes a press for, and a section id the counter could not take stops the build, naming it. A page
with nothing to react to is left as it was, and with no counter named no page changes."""
from pathlib import Path
import json
import re
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402

API = "https://reactions.example.workers.dev"
PATH = "/c64/game/discoveries.html"


def section(sid, body="<p>Words.</p>", attrs=""):
    open_tag = f'<section id="{sid}"{attrs}>' if sid else f"<section{attrs}>"
    return f'{open_tag}\n  <p class="fig">01 · Label</p>\n  <h2 class="t">Bug: {sid}</h2>\n  {body}\n</section>\n'


class Reactions(unittest.TestCase):
    def test_each_discovery_closes_with_its_own_row(self):
        page = "<main>\n" + section("clock") + section("shield") + "</main>\n"
        out, ids = build.with_reactions(page, API, PATH)
        self.assertEqual(ids, ["clock", "shield"])
        for sid in ("clock", "shield"):
            row = out.index(f'<div class="react" data-key="{sid}"')
            self.assertLess(out.index(f'<h2 class="t">Bug: {sid}</h2>'), row)
            end = out.index("</div>\n", row) + len("</div>\n")
            self.assertEqual(out.find("</section>", row), end, "the row is the last thing in its section")
            for key, emoji, label in build.REACTIONS:
                self.assertIn(f'data-r="{key}" title="{label}"><span class="rx-e" aria-hidden="true">{emoji}</span>'
                              f'<span class="rx-l">{label}</span>', out[row:end])
        self.assertEqual(out.count("/reactions.js"), 1)
        self.assertIn(f'data-api="{API}" data-page="{PATH}"', out)

    def test_only_a_top_level_section_with_an_id_and_a_heading_gets_one(self):
        inner = '<section id="inner"><h2>Inside</h2></section>'
        page = (section("outer", body=inner) + section("") + '<section id="intro"><p>No heading.</p></section>\n'
                + section("hidden", attrs=" data-cut"))
        out, ids = build.with_reactions(page, API, PATH)
        self.assertEqual(ids, ["outer"])
        self.assertIn('data-key="outer"', out)
        for sid in ("inner", "intro", "hidden"):
            self.assertNotIn(f'data-key="{sid}"', out)

    def test_a_section_written_inside_a_script_is_left_alone(self):
        page = '<script>el.innerHTML = \'<section id="late"><h2>Later</h2></section>\';</script>\n'
        self.assertEqual(build.with_reactions(page, API, PATH), (page, []))

    def test_ids_are_escaped(self):
        out, _ = build.with_reactions(section("a&quot;b"), API, PATH)
        self.assertIn('data-key="a&quot;b"', out)

    def test_the_counter_named_in_site_config(self):
        with tempfile.TemporaryDirectory() as tmp:
            site, out_root = Path(tmp, "site"), Path(tmp, "_site")
            site.mkdir()
            page = out_root / "c64" / "game" / "discoveries.html"
            page.parent.mkdir(parents=True)
            how = out_root / "c64" / "game" / "index.html"
            left = [out_root / "c64" / "game" / f for f in ("about.html", "source.html", "source-intro.html")]
            deeper = out_root / "c64" / "game" / "reference" / "a.html"
            deeper.parent.mkdir()
            for f in [page, how, deeper] + left:
                f.write_text(section("clock"), encoding="utf-8")
            saved = build.SITE
            build.SITE = str(site)
            try:
                for off in ({}, {"reactions": ""}, {"reactions": None}):
                    (site / "config.json").write_text(json.dumps({"domain": "example.org"} | off))
                    self.assertEqual(build.add_reactions(str(out_root)), 0)
                    self.assertNotIn("react", page.read_text(encoding="utf-8") + how.read_text(encoding="utf-8"))
                (site / "config.json").write_text(json.dumps({"reactions": "reactions"}))
                with self.assertRaises(SystemExit, msg="a name that is not an address stops the build"):
                    build.add_reactions(str(out_root))
                (site / "config.json").write_text(json.dumps({"reactions": API}))
                self.assertEqual(build.add_reactions(str(out_root)), 2)
                self.assertEqual(json.loads((out_root / "c64" / "game" / "reactions.json").read_text(encoding="utf-8")),
                                 {"reactions": ["love", "wow"], "pages": {"discoveries.html": ["clock"], "index.html": ["clock"]}},
                                 "the counter learns each tab's sections from the game's reactions.json")
                levels = out_root / "c64" / "game" / "levels.html"
                for bad in ("a:b", "café", "x" * 81):
                    levels.write_text(section(bad), encoding="utf-8")
                    with self.assertRaises(SystemExit, msg=f"the id {bad!r} stops the build") as stop:
                        build.add_reactions(str(out_root))
                    self.assertIn(bad, str(stop.exception), "the message names the id")
            finally:
                build.SITE = saved
            self.assertIn(f'data-api="{API}" data-page="{PATH}"', page.read_text(encoding="utf-8"))
            self.assertIn(f'data-api="{API}" data-page="/c64/game/index.html"', how.read_text(encoding="utf-8"),
                          "How it works counts under its file's name, as the folder is served")
            for f in left + [deeper]:
                self.assertNotIn("react", f.read_text(encoding="utf-8"), f"{f.name} gets none")

    def test_the_build_and_the_counter_take_the_same_ids_and_pages(self):
        worker = Path(build.SITE, "reactions", "worker.mjs").read_text(encoding="utf-8")
        self.assertIn(f"const KEY = /^{build.REACTION_ID}:", worker, "build.py REACTION_ID is the Worker's section id")
        self.assertIn("const PAGE = /^" + build.REACTION_PAGE.replace("/", "\\/") + "$/", worker,
                      "build.py REACTION_PAGE is the Worker's page")
        self.assertTrue(all(re.fullmatch(r"[a-z]{1,20}", k) for k, _, _ in build.REACTIONS), "each reaction's key is one the Worker takes")

    def test_the_counter_in_site_config_is_an_address_or_empty(self):
        api = json.loads(Path(build.SITE, "config.json").read_text(encoding="utf-8")).get("reactions") or ""
        self.assertTrue(api == "" or api.startswith("https://"), 'site/config.json: "reactions" is the counter\'s address')


if __name__ == "__main__":
    unittest.main()
