#!/usr/bin/env python3
"""The browse pages, one tab of every game side by side, and the home page's finds: every section of a
Discoveries tab becomes a card of the kind its heading names, in turns so that no game comes twice
before each has come once; a Sound tab is music or effects; the people and publishers that the
catalogue groups by; and a find in site/finds.json that names a section or a picture that is
not there stops the build."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402


def game(slug, tier="silver", **kw):
    return dict({"platform": "c64", "slug": slug, "title": slug.title(), "tier": tier, "year": 1984, "publisher": "Ocean", "_cons": []}, **kw)


def page(*heads):
    return "".join(f'<section id="s{n}"><h2>{h}</h2><p>x</p></section>' for n, h in enumerate(heads))


class Browse(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.out = Path(d.name)
        for p in (mock.patch.object(build, "title_image", return_value="c64/pong/reference/t.png"),
                  mock.patch.object(build, "hook", return_value="")):
            p.start()
            self.addCleanup(p.stop)

    def tab(self, slug, name, text):
        p = self.out / "c64" / slug / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)

    def test_finds_take_their_kind_from_the_heading_and_the_games_take_turns(self):
        self.tab("pong", "discoveries.html", page("Secret: a hidden bat", "Bug: the ball sticks", "What is not settled"))
        self.tab("zork", "discoveries.html", page("Where the code and the guides disagree", "A spare room"))
        got = build.discoveries([game("pong"), game("zork"), game("none")], str(self.out))
        self.assertEqual([(d["kind"], d["title"], d["url"]) for d in got], [
            ("secret", "A hidden bat", "c64/pong/discoveries.html#s0"),
            ("manual", "Where the code and the guides disagree", "c64/zork/discoveries.html#s0"),
            ("bug", "The ball sticks", "c64/pong/discoveries.html#s1"),
            ("other", "A spare room", "c64/zork/discoveries.html#s1")])
        card = build.find_card(got[0])
        self.assertIn('data-kind="Secret"', card)
        self.assertIn('href="c64/pong/discoveries.html#s0"', card)

    def test_a_game_is_on_the_page_of_each_tab_it_has_and_its_card_opens_that_tab(self):
        self.tab("pong", "music.html", page("Music: two tunes"))
        self.tab("zork", "play.html", "<h1>Play</h1>")
        made = build.browse_pages([game("pong"), game("zork")], str(self.out))
        self.assertEqual({k: len(v) for k, v in made.items()}, {"discoveries.html": 0, "play.html": 1, "sound.html": 1})
        self.assertIn('href="c64/pong/music.html"', made["sound.html"][0])
        self.assertIn('href="c64/zork/play.html"', made["play.html"][0])
        for b in build.BROWSE:
            written = (self.out / b["page"]).read_text()
            self.assertNotIn("{{", written)
            self.assertIn(f'<a href="{b["page"]}" aria-current="page">', written)
        self.assertEqual(json.loads((self.out / "discoveries.json").read_text()), [])

    def test_a_sound_tab_is_music_or_effects(self):
        for text, want in ((page("Music: one song"), "Music"), (page("Seven tunes, one a level"), "Music"),
                           (page("Two voices") + "<p>The tune plays; the tunes repeat.</p>", "Music"),
                           (page("Sound: two effects") + "<p>It has no music: a tune is not a tune here.</p>", "Effects only"),
                           (page("One pin and a buzzer") + "<script>tunes.tune(tune)</script>", "Effects only")):
            self.assertEqual(build.sound_says(text)[1], want, text)


class Groups(unittest.TestCase):
    def test_people_are_the_names_in_the_credits(self):
        by = ["Rob Hubbard", "Ron Gilbert, David Fox and Carl Mey", "Daryl Bowers (Probe Software)", "Applied Systems Engineering, Inc.",
              "Simon", "Rob Hubbard", "Capcom, 1988"]
        self.assertEqual(build.people({"credits": [{"by": b, "role": "x"} for b in by]}),
                         ["Rob Hubbard", "Ron Gilbert", "David Fox", "Carl Mey", "Daryl Bowers"])

    def test_a_publisher_files_under_its_shorter_name_when_another_game_gives_it(self):
        known = {"Ocean", "Ocean Software", "Palace Software"}
        self.assertEqual([build.publisher_key(n, known) for n in ("Ocean Software", "Ocean (UK)", "Palace Software", "")],
                         ["Ocean", "Ocean", "Palace Software", ""])


class Finds(unittest.TestCase):
    FIND = {"game": "c64/pong", "kind": "bug", "title": "It sticks", "text": "The ball does.", "link": "discoveries.html#stick",
            "image": "finds/stick.png", "alt": "A ball"}

    def chosen(self, **kw):
        with tempfile.TemporaryDirectory() as d, mock.patch.object(build, "SITE", d), mock.patch.object(build, "_hidden", {"c64/gone"}):
            out = Path(d) / "out"
            (out / "c64" / "pong").mkdir(parents=True)
            (out / "c64" / "pong" / "discoveries.html").write_text('<section id="stick"></section>')
            (Path(d) / "finds").mkdir()
            (Path(d) / "finds" / "stick.png").write_bytes(b"")
            (Path(d) / "finds.json").write_text(json.dumps([dict(self.FIND, **kw)]))
            return build.chosen_finds([game("pong")], str(out))

    def test_a_find_is_read_with_its_game_and_its_address(self):
        d, = self.chosen()
        self.assertEqual((d["game"]["slug"], d["url"], d["image"]), ("pong", "c64/pong/discoveries.html#stick", "finds/stick.png"))
        big, row = build.finds_html([d, d])
        self.assertEqual((big.count('class="feat"'), big.count(" hidden>"), row.count("tile find")), (2, 1, 2))

    def test_a_find_of_a_hidden_game_is_left_out(self):
        self.assertEqual(self.chosen(game="c64/gone"), [])

    def test_a_find_of_a_game_the_site_does_not_have_is_left_out_with_a_warning(self):
        with mock.patch.object(build, "warn") as warn:
            self.assertEqual(self.chosen(game="c64/none"), [])
        warn.assert_called_once()

    def test_a_find_that_names_what_is_not_there_stops_the_build(self):
        for bad in ({"kind": "joke"}, {"link": "discoveries.html#gone"}, {"link": "sound.html"},
                    {"image": "finds/gone.png"}, {"image": "reference/gone.png"}):
            with self.assertRaises(SystemExit, msg=bad):
                self.chosen(**bad)


if __name__ == "__main__":
    unittest.main()
