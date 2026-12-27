#!/usr/bin/env python3
"""The narration rule reads the agent's words, not the text the game prints (#145), nor the
section of facts.md that reports what a sample of the listing found and what was changed
(#299, #307), a page's
own class that site.css also styles is caught before the built site collapses it (#143), an id
on two elements of a page is caught before a button's handler lands on the other one, a page
whose <!-- tabs --> marker comes after its header is caught before its tab bar is published
halfway down the page, a
platform's install notes keep one section per system and one row per build and kind of computer,
a skill names no game in the lines a branch adds, whatever it said before the game arrived, a
core skill gains no dated record, kit-feedback.md's placeholder fails only once the
retrospective is reached or on a pull request, and a game.json whose tools.host the status page
cannot count, such as a WSL2 run that leaves out its processor, fails before the pull request
rather than in its CI, and a page that colours, borders, rounds or sets the typeface of its
own buttons, menus or sliders fails, since site.css draws them alike on every page."""
import contextlib
import io
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_docs  # noqa: E402


def narrations(line):
    """How many lines of a facts.md holding this one line check_docs.py fails."""
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / 'facts.md'
        f.write_text(line + '\n', encoding='utf-8')
        with contextlib.redirect_stdout(io.StringIO()):
            return check_docs.scan(str(f), check_docs.NARRATION, 'narration', blank=check_docs.GAME_TEXT)


class GameText(unittest.TestCase):
    def test_quoted_as_the_game_prints_it(self):
        for line in ('The terminal prints "ORIENTATION CORRECTED" after the puzzle.',
                     'The terminal prints ORIENTATION CORRECTED after the puzzle.',
                     'The terminal prints “Orientation corrected” after the puzzle.',
                     'The variable `corrected` holds it.'):
            self.assertEqual(narrations(line), 0, line)

    def test_the_agents_own_words_still_fail(self):
        for line in ('The label was corrected after the trace.',
                     'We corrected the "ROOM" name after the trace.',
                     'A 5.25" disk; the earlier reading was wrong.',
                     'This was wrong: "OK" is printed twice.'):
            self.assertEqual(narrations(line), 1, line)


def facts(text):
    """How many lines of a facts.md holding this text check_docs.py fails as narration."""
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / 'facts.md'
        f.write_text(text, encoding='utf-8')
        with contextlib.redirect_stdout(io.StringIO()):
            return check_docs.scan(str(f), check_docs.NARRATION, 'narration', blank=check_docs.GAME_TEXT,
                                   only=check_docs.outside_error_rate(str(f)))


SAMPLE = ("A sample of 60 of the listing's 661 comments, drawn with seed 1986, was checked\n"
          "against the bytes: 8 were wrong (13 %), a count misread among them; all were corrected.\n")


class ErrorRate(unittest.TestCase):
    def test_the_section_says_what_was_corrected(self):
        for head in ("## The listing's error rate", "## Listing error rate", "### Error rate, after the audit"):
            self.assertEqual(facts(f"# Facts\n\n{head}\n\n{SAMPLE}"), 0, head)
        self.assertEqual(facts(f"## The listing's error rate\n\n### Sample 2\n\n{SAMPLE}"), 0)

    def test_the_rest_of_facts_md_is_still_read(self):
        self.assertEqual(facts(f"## Sound\n\n{SAMPLE}"), 1)                       # another section
        self.assertEqual(facts(f"## Sound\n\nThe error rate {SAMPLE}"), 1)        # the words in a sentence
        self.assertEqual(facts(f"## The listing's error rate\n\n{SAMPLE}\n## Sound\n\n{SAMPLE}"), 1)
        self.assertEqual(facts(f"### The listing's error rate\n\n{SAMPLE}\n## Sound\n\n{SAMPLE}"), 1)


SITE = """.strip{display:block;height:8px;overflow:hidden}
.mute,.site .mute{color:var(--ink-mute)}
.src .row{display:grid}
.gamebanner.none{opacity:.5}
@media (max-width:900px){.tile{padding:0}}
"""
TEMPLATE = '<style>.cap{font-size:14px}</style><p class="cap">a caption</p>'


def collisions(style, sheet=None):
    """What check_docs.py reports for one page with this <style>, and this linked stylesheet."""
    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        (d / 'site.css').write_text(SITE, encoding='utf-8')
        (d / 'template.html').write_text(TEMPLATE, encoding='utf-8')
        link = ''
        if sheet is not None:
            (d / 'reference').mkdir()
            (d / 'reference' / 'page.css').write_text(sheet, encoding='utf-8')
            link = '<link rel="stylesheet" href="reference/page.css">'
        (d / 'index.html').write_text(f'{link}<style>{style}</style><div class="strip"></div>', encoding='utf-8')
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            n = check_docs.class_collisions(d / 'site.css', d / 'template.html', [str(d / 'index.html')])
        return n, out.getvalue()


class ClassCollisions(unittest.TestCase):
    def test_a_page_class_the_site_styles_fails(self):
        for style, sheet in (('.strip{display:flex;gap:6px}', None),      # Delta's stage picker
                             ('', 'figure.strip{margin:0}'),             # in the page's own stylesheet
                             ('.list .tile{color:red}', None)):          # a rule inside @media counts
            n, out = collisions(style, sheet)
            self.assertEqual(n, 1, (style, sheet, out))
        self.assertIn('site.css:1', collisions('.strip{display:flex}')[1])

    def test_what_is_not_a_collision(self):
        for style in ('.mute{color:var(--ink-mute)}',    # the site's rule, carried word for word
                      '.row{display:flex}',              # the site styles .row only inside .src
                      '.none{opacity:1}',                # and .none only with .gamebanner
                      '.cap{font-size:15px}',            # the template's vocabulary
                      '.strip-pick{display:flex}',       # a name of the page's own
                      '.strip canvas{width:100%}'):      # .strip used, not styled, by the page
            n, out = collisions(style)
            self.assertEqual(n, 0, (style, out))


def duplicates(body):
    """What check_docs.py reports for one page with this markup."""
    with tempfile.TemporaryDirectory() as d:
        page = Path(d) / 'index.html'
        page.write_text(body, encoding='utf-8')
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            n = check_docs.duplicate_ids([str(page)])
        return n, out.getvalue()


class DuplicateIds(unittest.TestCase):
    def test_an_id_on_two_elements_fails(self):
        # Gribbly's Day Out: the parts canvas, then the button meant to be found by the same id
        n, out = duplicates('<canvas id="gdo-face-parts"></canvas>\n<div>\n<button id="gdo-face-parts">Outline</button>')
        self.assertEqual(n, 1, out)
        self.assertIn('index.html:3', out)
        self.assertIn('line 1', out)
        self.assertEqual(duplicates("<p id='a'></p><p class=\"x\" id='a'></p><p id=\"a\"></p>")[0], 2)

    def test_what_is_not_a_duplicate(self):
        for body in ('<p id="a"></p><p id="b"></p>',
                     '<p id="a"></p><script>el.innerHTML = \'<p id="a"></p>\';</script>',   # a script's markup
                     '<p id="a"></p><!-- <p id="a"></p> -->',                              # a comment
                     '<p id="a"></p><p data-id="a"></p><p aria-describedby="a"></p>'):    # not an id
            n, out = duplicates(body)
            self.assertEqual(n, 0, (body, out))


def built_site(body):
    """What check_docs.py reports for one page with this text."""
    with tempfile.TemporaryDirectory() as d:
        page = Path(d) / 'graphics.html'
        page.write_text(body, encoding='utf-8')
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            n = check_docs.built_site_text([str(page)])
        return n, out.getvalue()


class BuiltSiteText(unittest.TestCase):
    def test_a_reader_told_about_the_built_site_fails(self):
        # Atic Atac's red line, Varmit's and Storm's
        for body in ('<main>\n<p id="aa-error">Open this page on the built site to load the Spectrum pictures.</p>',
                     '<main>\n<p>The figures need the listing on the built Games Explained site.</p>',
                     '<main>\n<p>The figures are drawn by the game\'s own code in the <b>built</b> site.</p>'):
            n, out = built_site(body)
            self.assertEqual(n, 1, (body, out))
            self.assertIn('graphics.html:2', out)

    def test_what_a_reader_does_not_see_passes(self):
        for body in ('<p><span class="load-late">This part of the page has not loaded.</span></p>',
                     '<script>el.textContent = "It works in the built site.";</script>',
                     '<!-- drawn in the built site -->',
                     '<p>The game runs the shared scripts, then the area\'s own.</p>'):   # Driller's scripts
            n, out = built_site(body)
            self.assertEqual(n, 0, (body, out))


def tabs_place(body):
    """What check_docs.py reports for one page with this markup."""
    with tempfile.TemporaryDirectory() as d:
        page = Path(d) / 'index.html'
        page.write_text(body, encoding='utf-8')
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            n = check_docs.tabs_below_content([str(page)])
        return n, out.getvalue()


HEAD = ('<!doctype html><html lang="en"><meta charset="utf-8"><title>X</title>'
        '<style>.hero{padding:0}</style>\n')


class TabsMarker(unittest.TestCase):
    def test_a_marker_below_the_header_fails(self):
        # Hammerfist: the hero header, then the marker, so the bar sat under the standfirst
        n, out = tabs_place(HEAD + '<header class="hero"><h1>X</h1></header><!-- tabs --><main></main>')
        self.assertEqual(n, 1, out)
        self.assertIn('index.html:2', out)
        self.assertIn('<header>', out)

    def test_a_marker_first_in_the_body_passes(self):
        for body in (HEAD + '<!-- tabs -->\n<header class="hero"><h1>X</h1></header><main></main>',
                     HEAD + '<body><!-- a note --><script>x = "<div>";</script><!-- tabs --><header></header>',
                     HEAD + '<header class="hero"><h1>X</h1></header><main></main>'):   # no marker: the build places it
            n, out = tabs_place(body)
            self.assertEqual(n, 0, (body, out))


HOSTS = [{'id': 'macos-arm64', 'name': 'macOS', 'match': 'macOS.*(Apple silicon|arm64)'},
         {'id': 'linux-x64', 'name': 'Linux', 'match': 'Linux.*x86_64'}]
TABLE = """| Build | Machine | Measured | Checks passed |
|---|---|---|---|
| v3.13.1 release, `v3.13.1-linux-x86_64-gui.zip` | Linux x86_64 | 26 September 2026 | 56 of 57 |
| v3.13.1, from source (`get-vice build`) | Linux x86_64 | 24 September 2026 | 56 of 56 |
| v3.13.1 release, `v3.13.1-macos-arm64-gui.dmg` | macOS arm64 | 28 September 2026 | 56 of 57 |
"""


def looks(style, body='', sheet=None):
    """What check_docs.py reports for one page with this <style>, markup and linked stylesheet."""
    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        link = ''
        if sheet is not None:
            (d / 'reference').mkdir()
            (d / 'reference' / 'page.css').write_text(sheet, encoding='utf-8')
            link = '<link rel="stylesheet" href="reference/page.css">'
        (d / 'index.html').write_text(f'{link}<style>{style}</style>{body}', encoding='utf-8')
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            n = check_docs.button_looks([str(d / 'index.html')])
        return n, out.getvalue()


BAR = '<div class="bar"><button type="button" class="go">Run</button><select id="speed"></select></div>'


class ButtonLooks(unittest.TestCase):
    def test_a_page_that_draws_its_own_controls_fails(self):
        for style, body, sheet in (
                ('.bar button{background:var(--surface-2);border-radius:6px}', BAR, None),
                ('button[aria-pressed=true]{background:#1f5fa8;color:#fff}', BAR, None),   # its own on colour
                ('.go{font-family:var(--fm)}', BAR, None),                    # a class only buttons carry
                ('#speed:focus-visible{outline:3px solid #c25a00}', BAR, None),
                ('.k{border:0}', "<script>const b = document.createElement('button'); b.className = 'k';</script>", None),
                ('.k.on{background:var(--ink)}', "<script>keys.append(el('button', 'k'))</script>", None),
                ('@media (max-width:600px){.bar select{font:13px var(--fm)}}', BAR, None),
                ('', BAR, '.bar button{color:var(--violet)}')):           # in the page's own stylesheet
            n, out = looks(style, body, sheet)
            self.assertEqual(n, 1, (style, out))
        self.assertIn('background, border-radius', looks('.bar button{background:#fff;border-radius:6px}', BAR)[1])

    def test_what_a_page_may_say_about_its_controls(self):
        for style in ('.bar button{padding:4px 10px;font-size:13px;min-width:5em}',       # size and place
                      '.bar button.held{background:var(--btn-on-bg);color:var(--btn-on-ink)}',   # a state of its own
                      '.bar[data-own-look] button{background:#000;border:2px solid transparent}',  # buttons that are pictures
                      '.zk-swatch[data-own-look]{border-radius:4px}',
                      'button::after{content:"";background:red}',                        # not the control itself
                      '.bar span{color:red}', '.cap{color:var(--ink-mute)}',
                      '.chip{background:var(--chip)}'):                                    # on a span and a button
            n, out = looks(style, BAR + '<span class="chip"></span><button class="chip"></button>')
            self.assertEqual(n, 0, (style, out))


def notes(text):
    """How many problems check_docs.py finds in a platform's INSTALL.md holding this text."""
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / 'INSTALL.md'
        f.write_text(text, encoding='utf-8')
        with contextlib.redirect_stdout(io.StringIO()):
            return check_docs.platform_notes([str(f)], HOSTS)


class PlatformNotes(unittest.TestCase):
    def test_one_row_per_build_and_kind(self):
        self.assertEqual(notes(TABLE), 0)       # a release and a source build; two kinds
        for row in ('| v3.13.1 release, GUI | Linux x86_64 (Ubuntu 26.04, desktop) | 6 October 2026 | 57 of 57 |',
                    '| v3.13.1, from source | Linux x86_64, no display | 25 September 2026 | 56 of 56 |',
                    '| v3.13.1 release | Ubuntu 24.04.5 x86_64, desktop | 30 September 2026 | 56 of 57 |'):
            self.assertEqual(notes(TABLE + row + '\n'), 1, row)
        self.assertEqual(notes(TABLE + '| v3.13.2 release | Linux x86_64 | 2 October 2026 | 57 of 57 |\n'), 0)

    def test_one_section_per_system(self):
        self.assertEqual(notes('## macOS — known to work\n\n## Linux\n\n## Untried systems\n'), 0)
        self.assertEqual(notes('## Linux\n\n## Linux — Ubuntu 26.04 desktop, 6 October 2026\n'), 1)


STATUS_HOSTS = [
    {'id': 'linux-x64', 'name': 'Linux', 'arch': 'x86_64', 'match': '(Linux|Ubuntu|WSL).*x86_64',
     'kits': {'c64': {'state': 'works'}}},
    {'id': 'windows-x64', 'name': 'Windows', 'arch': 'x86_64', 'match': 'Windows',
     'kits': {'c64': {'state': 'limited'}}},
]


def host(text, platform='c64'):
    return check_docs.host_cell({'platform': platform, 'tools': {'host': text}}, STATUS_HOSTS)


class HostCell(unittest.TestCase):
    def test_a_wsl2_host_names_its_processor(self):
        self.assertIsNone(host('Linux 6.18 x86_64 (WSL2) on Windows 11, Ubuntu 26.04.1'))
        self.assertIsNone(host('Windows 11 Pro with WSL2 Ubuntu 26.04, x86_64'))
        why = host('Windows 11 with WSL2 Ubuntu 26.04')
        self.assertIn('Windows (x86_64), where the c64 kit is limited', why)

    def test_a_host_no_row_finds(self):
        self.assertIn('no kind of computer', host('Amiga 1200'))

    def test_a_cell_nobody_has_tried(self):
        self.assertIn('kit is untested', host('Ubuntu 24.04 x86_64', platform='nes'))

    def test_no_host_is_left_alone(self):
        self.assertIsNone(check_docs.host_cell({'platform': 'c64'}, STATUS_HOSTS))
        self.assertIsNone(check_docs.host_cell({'platform': 'c64', 'tools': {'host': ''}}, STATUS_HOSTS))


def steps(files):
    """How many problems check_docs.py finds in a kit/skills/ holding these files."""
    with tempfile.TemporaryDirectory() as d:
        for rel, text in files.items():
            f = Path(d) / rel
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(text, encoding='utf-8')
        with contextlib.redirect_stdout(io.StringIO()):
            return check_docs.steps_tables(d)


ROWS = '| Row | Core step | On the machine |\n|---|---|---|\n' + \
    ''.join(f'| `{r}` | a step | a tool |\n' for r in check_docs.STEP_ROWS)
CORE = 'kit/skills/core/50-coverage/SKILL.md'


class StepsTables(unittest.TestCase):
    def test_every_row(self):
        self.assertEqual(steps({'kit/skills/zx81/steps/SKILL.md': ROWS,
                                'kit/skills/cpu/z80/SKILL.md': '# no table\n',
                                CORE: 'the census (`kit/skills/<platform>/steps`,\n"census")\n'}), 0)
        self.assertEqual(steps({'kit/skills/zx81/steps/SKILL.md': ROWS.replace('| `sound` |', '| sound |')}), 1)
        self.assertEqual(steps({'kit/skills/zx81/zx81-reference/SKILL.md': '# ZX81\n'}), 1)

    def test_core_names_a_row(self):
        self.assertEqual(steps({'kit/skills/zx81/steps/SKILL.md': ROWS,
                                CORE: 'the tune (`kit/skills/<platform>/steps`, "music")\n'}), 1)

    def test_the_kit_itself(self):
        self.assertEqual(steps({}), 0)
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(check_docs.steps_tables(), 0)


SPECTRUM = "kit/skills/spectrum/zx-spectrum-reference/SKILL.md"
NOTE = "Some games sync to the raster this way (the FAQ names Arkanoid).\n"


class SkillGameNames(unittest.TestCase):
    """A sentence on main that names a game passes when the game's folder arrives; a line the
    branch writes, committed or not, or in a new file, still fails."""
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = self.tmp.name
        self.write(SPECTRUM, "# Spectrum\n" + NOTE)
        self.git("init", "-q", "-b", "main")
        self.commit("base")
        self.git("checkout", "-qb", "game/c64/arkanoid")
        self.write("games/c64/arkanoid/game.json", '{"title": "Arkanoid"}\n')

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, rel, text):
        os.makedirs(Path(self.root, rel).parent, exist_ok=True)
        Path(self.root, rel).write_text(text, encoding="utf-8")

    def git(self, *args):
        subprocess.run(["git", "-C", self.root, *args], check=True)

    def commit(self, msg):
        self.git("add", "-A")
        self.git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", msg)

    def found(self, base="main"):
        with contextlib.redirect_stdout(io.StringIO()):
            return check_docs.skill_game_names([r"\bArkanoid\b"], base, self.root)

    def test_a_sentence_from_before_the_game_passes(self):
        self.commit("game")
        self.assertEqual(self.found(), 0)

    def test_a_line_the_branch_writes_fails(self):
        self.write(SPECTRUM, "# Spectrum\n" + NOTE + "Arkanoid's start-up hides behind a NOP.\n")
        self.assertEqual(self.found(), 1)            # before the commit
        self.commit("game")
        self.assertEqual(self.found(), 1)            # and after it

    def test_a_changed_line_and_a_new_file_fail(self):
        self.write(SPECTRUM, "# Spectrum\n" + NOTE.replace("this way", "so"))
        self.write("kit/skills/core/50-coverage/SKILL.md", "# Coverage\nAs in Arkanoid.\n")
        self.assertEqual(self.found(), 2)

    def test_no_base_to_compare_fails_nothing(self):
        self.write(SPECTRUM, "# Spectrum\nArkanoid.\n")
        self.assertEqual(self.found(base="no-such-ref"), 0)

    def paths(self):
        with contextlib.redirect_stdout(io.StringIO()):
            return check_docs.skill_game_paths(self.root)

    def test_a_path_to_the_game_passes(self):
        self.write(SPECTRUM, "# Spectrum\n" + NOTE + "As `games/c64/arkanoid/game.json` shows.\n")
        self.assertEqual(self.found(), 0)
        self.assertEqual(self.paths(), 0)

    def test_a_path_that_is_not_there_fails(self):
        self.write(SPECTRUM, "# Spectrum\n" + NOTE + "See `games/c64/arkanoid/parts/`.\n")
        self.assertEqual(self.found(), 0)
        self.assertEqual(self.paths(), 1)



class BeforeRetro(unittest.TestCase):
    """kit-feedback.md's placeholder passes until the retrospective sets the tier, never on CI (#343)."""
    def tier(self, tier, ci):
        with tempfile.TemporaryDirectory() as d:
            if tier is not None:
                Path(d, 'game.json').write_text('{"tier": "%s"}' % tier, encoding='utf-8')
            return check_docs.before_retro(d, ci=ci)

    def test_a_run_before_its_retrospective(self):
        self.assertTrue(self.tier('none', ci=False))

    def test_a_tier_set_or_a_pull_request(self):
        for tier, ci in (('bronze', False), ('silver', False), ('none', True), (None, False)):
            self.assertFalse(self.tier(tier, ci), (tier, ci))


class SkillDatedRecords(unittest.TestCase):
    """A date a branch writes into a core skill fails; a cutoff, a lesson's file name, a
    platform skill and the lines already on main pass."""
    CORE = "kit/skills/core/60-verify/SKILL.md"

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = self.tmp.name
        self.write(self.CORE, "# Verify\nOn a test (11 October 2026), the strongest model found 16.\n")
        self.git("init", "-q", "-b", "main")
        self.commit("base")
        self.git("checkout", "-qb", "kit/trim")

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, rel, text):
        os.makedirs(Path(self.root, rel).parent, exist_ok=True)
        Path(self.root, rel).write_text(text, encoding="utf-8")

    def git(self, *args):
        subprocess.run(["git", "-C", self.root, *args], check=True)

    def commit(self, msg):
        self.git("add", "-A")
        self.git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", msg)

    def found(self, base="main"):
        with contextlib.redirect_stdout(io.StringIO()):
            return check_docs.skill_dated_records(base, self.root)

    def test_a_line_already_on_main_passes(self):
        self.assertEqual(self.found(), 0)

    def test_a_dated_record_the_branch_writes_fails(self):
        for added in ("On 18 October 2026, three copies of one run were checked blind.\n",
                      "A test on 2026-10-18 left 17 of 90 wrong.\n",
                      "In a test of October 2026 the helpers did better.\n"):
            self.write(self.CORE, "# Verify\nOn a test (11 October 2026), the strongest model found 16.\n"
                       + added)
            self.assertEqual(self.found(), 1, added)

    def test_the_skill_text_in_the_default_style_guide_is_read(self):
        self.write("kit/style/opus-5.5/copy.md", "# Copy\nA test on 2026-10-18 left 17 of 90 wrong.\n")
        self.write("kit/style/opus-5.5/style.md", "# Style\nA study of 2026-10-18.\n")
        self.assertEqual(self.found(), 1)

    def test_a_cutoff_a_lesson_and_a_platform_skill_pass(self):
        self.write(self.CORE, "# Verify\nGames checked before 12 October 2026 keep a check row.\n"
                   "The test is in `kit/lessons/2026-10-18-helpers-accuracy.md`.\n")
        self.write("kit/skills/c64/tool-vice-mcp/SKILL.md", "# VICE\nMeasured on 10 October 2026.\n")
        self.assertEqual(self.found(), 0)


if __name__ == '__main__':
    unittest.main()
