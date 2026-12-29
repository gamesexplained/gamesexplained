#!/usr/bin/env python3
"""Keep knowledge in its place.

  AGENTS.md          agent rules only: no platform or game subject matter
  kit/skills/core/       workflow only: no game names
  kit/skills/<platform>/ platform facts only: no game names
                     (in the lines a branch adds: a game that gets a folder later does not
                     fail a sentence written before it, such as a source's own example);
                     a skill may give a game folder's path as a worked example, and the
                     path must be there
  games/*/*/facts.md, features.md   current truth, no narration of past mistakes; what the
                     game itself prints may be quoted as it appears (`...`, "...", or in capitals),
                     and facts.md's section on the listing's error rate says what was corrected
                     (kit/skills/core/60-verify)
  games/*/*/*.md     the template's notes and no others, but original-source.md, which build.py
                     renders on the Source tab: a check's result goes in facts.md, its working
                     record in work/ (kit/skills/core/60-verify)
  games/*/*/kit-feedback.md   the skill text that changed what the run did, named in the
                     form skill_usage.py counts, or "None." (kit/skills/core/80-retro, step 1)
  kit/skills/core/   a game's branch that adds to a core skill names, in kit-feedback.md,
                     another game where it would have mattered (skill_edits.py)
  kit/skills/core/   no date in the lines a branch adds: the rule stays, and the test or run
                     behind it goes in its lesson (AGENTS.md, "Working on the kit")
  kit/lessons/       one entry a file, under one heading that names the game that taught it
  games/, kit/, site/, AGENTS.md, README.md   no path on the contributor's computer:
                     a home folder usually names a person, and helps nobody else
  games/*/*/game.json   Silver or above only on proven models, or checked (models.py)
  games/*/*/game.json   Silver or above only with its research, annotation and a sample of the
                     listing's comments recorded in accuracy (accuracy.py, kit/skills/core/60-verify)
  games/*/*/game.json   each link carries the linked page's title: the About tab shows it
  games/*/*/kit-feedback.md   each maintainer ask filed (#123) or fileable (maintainer_asks.py)
  games/*/*/*.html   no class of the page's own that site/lib/site.css also styles: the build
                     links site.css after the page's <style>, so its rules land too (#143)
  games/*/*/*.html   no rule that colours, borders, rounds or sets the typeface of a button, menu,
                     field or slider: site.css draws them all alike from its --btn tokens, and a
                     widget whose buttons are the picture is marked data-own-look
  games/*/*/*.html   no id on two elements: getElementById finds the first, so a script
                     meant for the second never reaches it
  games/*/*/*.html   nothing of the page's own before its <!-- tabs --> marker: the build puts
                     the tab bar there, and it belongs at the top of the page
  games/*/*/*.html   no text that names "the built site": a reader has only the page, and such a
                     line is a load-failure message that flashes up while the page loads
  kit/*/INSTALL.md   one section per system, and one measurements row per build on each kind
                     of computer in site/status.json: a run corrects them in place
  kit/skills/<platform>/steps   a row for every step the core skills hand to a platform's
                     tool, and every row the core skills name is one of them (kit/PLATFORMS.md)

Usage: check_docs.py      exit 1 on failure
"""
import glob, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

SUBJECT = [r"\$[0-9A-Fa-f]{4}\b", r"\bSID\b", r"\bVIC-?II\b", r"\b6502\b", r"\bcharset\b",
           r"\bsprites?\b", r"\bscreen RAM\b", r"\bzero page\b"]
NARRATION = [r"\bcorrect(ed|ion)\b", r"\bretract", r"\bmislabell?ed\b", r"\bmisread\b",
             r"\bwe (previously|originally|earlier|first)\b",
             r"\b(earlier|previous|first) (guess|assumption|annotation|reading)\b",
             r"\bturned out to be wrong\b", r"\bwas wrong\b", r"\bwritten off as\b",
             r"\bfound and fixed\b", r"\bused to (say|be labelled)\b"]
EXEMPT = re.compile(r"^\s*\|.*(kit/|skills/|games/)")
# Text the game prints, quoted as it appears, is not narration: Impossible Mission's
# "ORIENTATION CORRECTED" (#145). Backticks, double quotes, and words in capitals are blanked
# before NARRATION is matched, so the rest of the line is still read.
GAME_TEXT = re.compile(r"`[^`\n]*`|\"[^\"\n]*\"|\u201c[^\u201d\n]*\u201d|\b[A-Z]{2,}(?:[ '-]+[A-Z]{2,})*\b")
# The section of facts.md that reports the listing's error rate says how many comments were
# wrong and what was changed (kit/skills/core/60-verify): there the correction is the fact, and
# Uridium's and Mayhem in Monsterland's paragraphs had to talk round the plain words (#299, #307).
ERROR_RATE = re.compile(r"^(#{2,})\s.*\berror rate\b", re.I)
HOME = [r"(?<![\w.-])/(Users|home)/[^/\s\"'<>`]+", r"\b[A-Z]:[\\/]Users[\\/]"]   # macOS, Linux, Windows
SITE_CSS = os.path.join(ROOT, "site", "lib", "site.css")
TEMPLATE_PAGE = os.path.join(ROOT, "kit", "template", "index.html")
CLASS = re.compile(r"\.(-?[A-Za-z_][\w-]*)")


def css_rules(text, page=False):
    """(line, selector, {property: value}) for each rule of a stylesheet, or of a page's
    <style> blocks. A rule inside @media is read as one of its own."""
    blank = lambda s: re.sub(r"[^\n]", " ", s)   # line numbers stay where they were
    if page:
        kept, at = [], 0
        for m in re.finditer(r"(?is)<style\b[^>]*>(.*?)</style>", text):
            kept += [blank(text[at:m.start(1)]), m.group(1)]
            at = m.end(1)
        text = "".join(kept)
    text = re.sub(r"(?s)/\*.*?\*/", lambda q: blank(q.group(0)), text)
    for m in re.finditer(r"([^{};]*)\{([^{}]*)\}", text):   # innermost blocks: @media opens up
        sel = m.group(1).strip()
        if not sel or sel.startswith("@"):
            continue
        line = text.count("\n", 0, m.start(1) + len(m.group(1)) - len(m.group(1).lstrip())) + 1
        decls = dict((k.strip().lower(), " ".join(v.split())) for k, v in
                     (d.split(":", 1) for d in m.group(2).split(";") if ":" in d))
        yield line, sel, decls


def compounds(sel):
    """Each selector of a list as (its ancestors, the classes of its subject, its text)."""
    for s in sel.split(","):
        parts = re.split(r"\s*[\s>+~]\s*", s.strip())
        subject = re.sub(r":[\w-]+\((?:[^()]|\([^()]*\))*\)|\[[^\]]*\]", "", parts[-1])
        yield parts[:-1], set(CLASS.findall(subject)), " ".join(parts)


def page_styles(page):
    """The page's own styles: its <style> blocks, and each stylesheet of its own it links
    (reference/<slug>-page.css, shared by a game's pages), as (path, line, selector, rules)."""
    html = open(page, encoding="utf-8", errors="replace").read()
    for line, sel, decls in css_rules(html, page=True):
        yield page, line, sel, decls
    for tag in re.findall(r"<link\b[^>]*>", html):
        href = re.search(r'\bhref="([^"?#]+\.css)', tag)
        if "stylesheet" in tag and href and not re.match(r"[a-z]+:|/|\{|(.*/)?site\.css$", href.group(1)):
            sheet = os.path.normpath(os.path.join(os.path.dirname(page), href.group(1)))
            if os.path.isfile(sheet):
                for line, sel, decls in css_rules(open(sheet, encoding="utf-8").read()):
                    yield sheet, line, sel, decls


def class_collisions(site_css=SITE_CSS, template=TEMPLATE_PAGE, pages=None):
    """A class a game page styles as its own that site.css also styles. The build links site.css
    after the page's styles, so its rules apply as well, in the built site only: Delta's stage
    picker, .strip, collapsed under the catalogue's 8px strip (#143). The template's classes are
    the shared vocabulary, and a site rule the page carries word for word, so that it opens
    from disk, is a copy and not a collision."""
    site = [(line, cls, text, decls)
            for line, sel, decls in css_rules(open(site_css, encoding="utf-8").read())
            for anc, cls, text in compounds(sel)
            if cls and not any(re.search(r"[.#\[]", a) for a in anc)]   # not scoped to a site part
    tpl = open(template, encoding="utf-8").read()
    shared = set(CLASS.findall(" ".join(sel for _, sel, _ in css_rules(tpl, page=True))))
    shared |= set(" ".join(re.findall(r'class="([^"]*)"', tpl)).split())
    if pages is None:
        pages = sorted(glob.glob(os.path.join(ROOT, "games", "*", "*", "*.html")))
    bad, told = 0, set()
    for f in pages:
        own, carried = {}, {}
        for path, line, sel, decls in page_styles(f):
            for _, cls, text in compounds(sel):
                for c in cls:
                    own.setdefault(c, (path, line))
                carried.setdefault(text, {}).update(decls)
        for line, cls, text, decls in site:
            mine = tuple(sorted(cls - shared))
            if cls <= own.keys() and mine and not decls.items() <= carried.get(text, {}).items():
                path, at = own[mine[0]]
                if (path, mine) in told:   # a stylesheet several pages link is told of once
                    continue
                told.add((path, mine))
                print(f"  x  {os.path.relpath(path, ROOT)}:{at}  {', '.join('.' + c for c in mine)} is a class of the"
                      f" page's own, and site.css styles it too ({os.path.relpath(site_css, ROOT)}:{line})")
                print("        the built page gets both rules: give the page's class a name of its own (#143)")
                bad += 1
    return bad


LOOK = re.compile(r"(background|color|border|font|font-family|font-weight|font-style|box-shadow|text-shadow|outline|"
                  r"accent-color|appearance|-webkit-appearance)$|(background|border|outline)-[\w-]+$")
CONTROL = re.compile(r"(button|select|textarea|input)(?![\w-])", re.I)


def selectors(sel):
    """The selectors of a list, split at the commas outside brackets."""
    out, depth, cur = [], 0, ""
    for ch in sel:
        depth += ch in "([" and 1 or ch in ")]" and -1 or 0
        if ch == "," and not depth:
            out.append(cur.strip()); cur = ""
        else:
            cur += ch
    return [s for s in out + [cur.strip()] if s]


def control_names(html):
    """The classes and ids a page gives only to buttons, menus, fields and sliders, in its markup
    and in the markup its scripts write."""
    ctl, other = set(), set()
    for m in re.finditer(r"<([a-zA-Z][\w-]*)\b([^<>]*)>", html):
        names = set()
        for attr, mark in (("class", "."), ("id", "#")):
            a = re.search(r"\b" + attr + r"\s*=\s*[\"']([^\"']*)[\"']", m.group(2))
            if a:
                names |= {mark + n for n in a.group(1).split() if re.fullmatch(r"-?[A-Za-z_][\w-]*", n)}
        (ctl if CONTROL.fullmatch(m.group(1)) else other).update(names)
    # and the elements its scripts make: createElement('button') given a className on the same line,
    # or a helper called as el('button', 'name') or el('button', { class: 'name' })
    made = (r"createElement\(\s*['\"]([a-z][\w-]*)['\"]\s*\)[^\n]{0,160}?\.className\s*=\s*['\"]([^'\"]+)['\"]",
            r"\bel\(\s*['\"]([a-z][\w-]*)['\"]\s*,\s*['\"]([^'\"]+)['\"]",
            r"\bel\(\s*['\"]([a-z][\w-]*)['\"]\s*,\s*\{[^}]*?\bclass(?:Name)?['\"]?\s*:\s*['\"]([^'\"]+)['\"]")
    for pat in made:
        for m in re.finditer(pat, html):
            (ctl if CONTROL.fullmatch(m.group(1)) else other).update("." + n for n in m.group(m.lastindex).split())
    return ctl - other


def button_looks(pages=None):
    """A page rule that colours, borders, rounds or sets the typeface of a button, menu, field or
    slider. site.css draws every game page's controls from its --btn tokens, so they look alike
    across the site; a page gives its own only size and place. A rule may use the tokens, as
    var(--btn-on-bg) for a state of the page's own, and a widget whose buttons are the picture
    marks its container data-own-look and puts [data-own-look] in its rules' selectors."""
    if pages is None:
        pages = sorted(glob.glob(os.path.join(ROOT, "games", "*", "*", "*.html")))
    bad, told = 0, set()
    for f in pages:
        html = open(f, encoding="utf-8", errors="replace").read()
        names = control_names(html)
        for path, line, sel, decls in page_styles(f):
            if (path, line) in told:
                continue
            hit = []
            for s in selectors(sel):
                if "[data-own-look]" in s or "::" in s:
                    continue
                subject = re.split(r"\s*[\s>+~]\s*(?![^\[(]*[\])])", s)[-1]
                first = re.match(r"[#.]?[\w-]+", re.sub(r"^\*", "", subject))
                if CONTROL.match(subject) or (first and first.group(0) in names):
                    hit.append(s)
            looks = [k for k, v in decls.items() if LOOK.match(k) and not v.startswith("var(--btn-")]
            if hit and looks:
                told.add((path, line))
                print(f"  x  {os.path.relpath(path, ROOT)}:{line}  {hit[0]} sets {', '.join(looks)} on a control")
                print("        site.css gives every game page's buttons, menus and sliders one look: keep size and place,"
                      " use the --btn tokens for a state, or mark a picture-like widget data-own-look"
                      " (kit/skills/core/70-minisite)")
                bad += 1
    return bad


def scan(path, patterns, label, exempt=None, blank=None, only=None):
    bad = 0
    with open(path, encoding="utf-8", errors="replace") as fh:
        lines = list(fh)
    for n, line in enumerate(lines, 1):
        if only is not None and n not in only:
            continue
        if exempt and exempt.match(line):
            continue
        text = blank.sub(lambda q: " " * len(q.group(0)), line) if blank else line
        for p in patterns:
            m = re.search(p, text, re.I)
            if m:
                print(f"  x  {os.path.relpath(path, ROOT)}:{n}  {label}: {m.group(0)!r}")
                print(f"        {line.strip()[:88]}")
                bad += 1
                break
    return bad


def outside_error_rate(path):
    """The line numbers of a facts.md outside its section on the listing's error rate: the
    heading that names the error rate, down to the next heading of its level or above."""
    keep, inside = set(), None
    with open(path, encoding="utf-8", errors="replace") as fh:
        for n, line in enumerate(fh, 1):
            level = len(re.match(r"#*", line).group(0))
            if level and line[level:level + 1] == " " and (inside is None or level <= inside):
                m = ERROR_RATE.match(line)
                inside = len(m.group(1)) if m else None
                if m:
                    continue
            if inside is None:
                keep.add(n)
    return keep


MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December"
DATE = re.compile(rf"\b(?:\d{{1,2}} )?(?:{MONTHS})(?: \d{{1,2}},)? \d{{4}}\b|\b\d{{4}}-\d{{2}}-\d{{2}}\b")
# A cutoff is a rule ("games checked before 12 October 2026 keep that older check"), and a
# lesson's file name is where the record went.
CUTOFF = re.compile(r"\b(?:before|after|since|until)\s+$", re.I)
LESSON_PATH = re.compile(r"kit/lessons/[\w.-]+")


def skill_files(root, area="*"):
    """Every skill file of an area, and the core skills' text kept in the default style guide."""
    from skill_edits import STYLE_PARTS
    parts = [os.path.join(root, *p.split("/")) for p in STYLE_PARTS]
    return sorted(glob.glob(os.path.join(root, "kit", "skills", area, "*", "*.md"))) + [
        p for p in parts if os.path.isfile(p)]


def skill_dated_records(base=None, root=ROOT):
    """A core skill's lines that this branch adds carry no date. A dated test kept beside the
    rule it produced is read by every run long after its record went in kit/lessons/: 50-coverage
    kept the helpers' scores of 18 October 2026, 60-verify the checkers' of 11 October. Platform
    skills date what a tool did, as AGENTS.md asks, so they are not read here."""
    added = added_lines("kit", base, root)
    bad = 0
    for sk in skill_files(root, "core"):
        lines = (added or {}).get(os.path.normpath(sk))
        if not lines:
            continue
        with open(sk, encoding="utf-8", errors="replace") as fh:
            for n, line in enumerate(fh, 1):
                if n not in lines:
                    continue
                text = LESSON_PATH.sub(lambda q: " " * len(q.group(0)), line)
                for m in DATE.finditer(text):
                    if CUTOFF.search(text[:m.start()]):
                        continue
                    print(f"  x  {os.path.relpath(sk, root)}:{n}  a dated record in a core skill: {m.group(0)!r}")
                    print("        keep the rule and its reason; the test or run behind it goes in its lesson,")
                    print("        which the skill may name (AGENTS.md, \"Working on the kit\")")
                    bad += 1
                    break
    return bad


def added_lines(prefix, base=None, root=ROOT):
    """{path: line numbers} of the lines under prefix that this branch adds or changes since
    its merge base with base (skill_edits.py's: $GITHUB_BASE_REF on a pull request, else the
    main it was cut from), with work not yet committed and new files. None with no git or no
    such ref."""
    from skill_edits import git, base_ref
    mb = git("merge-base", base or base_ref(root), "HEAD", root=root)
    if mb.returncode:
        return None
    out, path = {}, None
    diff = git("diff", "-U0", "--no-color", "--no-ext-diff", "--src-prefix=a/", "--dst-prefix=b/",
               mb.stdout.strip(), "--", prefix, root=root).stdout
    for ln in diff.splitlines():
        if ln.startswith("+++ "):
            path = os.path.normpath(os.path.join(root, ln[6:])) if ln.startswith("+++ b/") else None
        elif ln.startswith("@@") and path:
            m = re.match(r"@@ -\S+ \+(\d+)(?:,(\d+))? @@", ln)
            start, count = int(m.group(1)), int(m.group(2) or 1)
            out.setdefault(path, set()).update(range(start, start + count))
    for rel in git("ls-files", "--others", "--exclude-standard", "--", prefix, root=root).stdout.splitlines():
        f = os.path.normpath(os.path.join(root, rel))
        with open(f, encoding="utf-8", errors="replace") as fh:
            out[f] = set(range(1, sum(1 for _ in fh) + 1))
    return out


# A game's folder or a file in it, as a skill gives one for a worked example.
GAME_PATH = re.compile(r"games/[a-z0-9]+/[a-z0-9][a-z0-9-]*(?:/[\w./-]*[\w/])?")


def skill_game_names(titles, base=None, root=ROOT):
    """A reusable skill names no game with a folder in games/, in the lines this branch adds.
    Every line was checked once, so a new game's folder failed whatever sentence already named
    it: the Spectrum reference's floating-bus note cited the FAQ's example, Arkanoid, and lost
    it when the C64 game arrived (#224). With nothing to compare, nothing fails."""
    added = added_lines("kit", base, root)
    bad = 0
    for sk in skill_files(root):
        lines = (added or {}).get(os.path.normpath(sk))
        if lines:
            bad += scan(sk, titles, "a specific game named in a reusable skill", only=lines,
                        blank=GAME_PATH)
    return bad


def skill_game_paths(root=ROOT):
    """A game path a skill gives as a worked example is there. The path carries no knowledge
    of the game, only where to look, so it may stand where the game's name may not; checking
    every line, not only a branch's, fails it on the branch that moves or removes the folder."""
    bad = 0
    for sk in skill_files(root):
        with open(sk, encoding="utf-8", errors="replace") as fh:
            for n, line in enumerate(fh, 1):
                for m in GAME_PATH.finditer(line):
                    if not os.path.exists(os.path.join(root, m.group(0))):
                        print(f"  x  {os.path.relpath(sk, root)}:{n}  a game path that is not there:"
                              f" {m.group(0)!r}")
                        print("        point the example at a folder or file that exists, or drop it")
                        bad += 1
    return bad


def duplicate_ids(pages=None):
    """An id that two elements of one page carry. getElementById returns the first, so a
    handler meant for the second goes on the first: Gribbly's Day Out's Outline the pieces
    button did nothing because the canvas before it had the same id. Markup only: an id a
    script writes, or one in a comment, is not read."""
    if pages is None:
        pages = sorted(glob.glob(os.path.join(ROOT, "games", "*", "*", "*.html")))
    blank = lambda m: re.sub(r"[^\n]", " ", m.group(0))   # line numbers stay where they were
    bad = 0
    for f in pages:
        html = open(f, encoding="utf-8", errors="replace").read()
        html = re.sub(r"(?is)<!--.*?-->|<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>", blank, html)
        seen = {}
        for m in re.finditer(r"<[a-zA-Z][^>]*?\sid\s*=\s*[\"']([^\"']+)[\"']", html):
            line = html.count("\n", 0, m.start()) + 1
            if m.group(1) in seen:
                print(f"  x  {os.path.relpath(f, ROOT)}:{line}  id=\"{m.group(1)}\" is already on the element at line"
                      f" {seen[m.group(1)]}")
                print("        getElementById finds only the first: give each element an id of its own")
                bad += 1
            else:
                seen[m.group(1)] = line
    return bad


def built_site_text(pages=None):
    """Text in a page's markup that names the built site. It is written for whoever opens the
    file from disk, and a reader of the site sees it until the page's data arrives: Atic Atac's
    "Open this page on the built site" flashed in red on every visit. Markup only: a line that
    a script writes when something is missing is shown only then."""
    if pages is None:
        pages = sorted(glob.glob(os.path.join(ROOT, "games", "*", "*", "*.html")))
    blank = lambda m: re.sub(r"[^\n]", " ", m.group(0))   # line numbers stay where they were
    bad = 0
    for f in pages:
        html = open(f, encoding="utf-8", errors="replace").read()
        text = re.sub(r"(?is)<!--.*?-->|<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>|<[a-zA-Z/][^>]*>", blank, html)
        for m in re.finditer(r"(?i)\bbuilt\s+(?:games\s+explained\s+)?site\b", text):
            line = html.count("\n", 0, m.start()) + 1
            print(f"  x  {os.path.relpath(f, ROOT)}:{line}  tells the reader about the built site")
            print("        say that the part has not loaded, in an element of class load-late, which stays unseen while")
            print("        the page loads (kit/skills/core/70-minisite)")
            bad += 1
    return bad


def tabs_below_content(pages=None):
    """A page whose <!-- tabs --> marker comes after its own content. The build puts the tab bar
    where the marker is, so a marker below the header leaves the bar halfway down the page,
    where Hammerfist's four tabs had it, instead of at the top as on every other game."""
    if pages is None:
        pages = sorted(glob.glob(os.path.join(ROOT, "games", "*", "*", "*.html")))
    blank = lambda m: re.sub(r"[^\n]", " ", m.group(0))   # line numbers stay where they were
    bad = 0
    for f in pages:
        html = open(f, encoding="utf-8", errors="replace").read()
        at = html.find("<!-- tabs -->")
        if at < 0:
            continue
        before = re.sub(r"(?is)<!--.*?-->|<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>", blank, html[:at])
        m = re.search(r"<(?!(?:html|head|body|meta|title|link|base)\b)[a-zA-Z][\w-]*", before, re.I)
        if m:
            line = before.count("\n", 0, m.start()) + 1
            print(f"  x  {os.path.relpath(f, ROOT)}:{line}  {m.group(0)}> comes before <!-- tabs -->, so the"
                  " tab bar lands below it")
            print("        put the marker first in the body, above the header, as kit/template/index.html has it")
            bad += 1
    return bad


def untitled_links(game):
    """The keys of game.json's links that have a url and no title. The About tab shows a
    link by its title, so a bare url, or a {"url"} without one, reads as "wiki" or "manual"."""
    bad = []
    for k, v in (game.get("links") or {}).items():
        url, title = (v.get("url"), v.get("title")) if isinstance(v, dict) else (v, None)
        if url and not (title or "").strip():
            bad.append(k)
    return bad


def host_cell(game, hosts):
    """Why the status page cannot count a game under the computer its game.json names, else None.
    The page finds the kind of computer in tools.host by site/status.json's hosts and counts the
    game only in a cell that works for its platform. A host that leaves out its processor, as a
    WSL2 run named "Windows 11 with WSL2 Ubuntu 26.04" did (#730), is found only as Windows, and
    test_build_status.py fails it in CI, after the pull request is open and the run has ended."""
    host = str((game.get("tools") or {}).get("host") or "")
    if not host:
        return None     # the page counts these under no computer
    rows = [h for h in hosts if re.search(h["match"], host, re.I)]
    if not rows:
        return "no kind of computer in site/status.json's hosts finds it"
    states = {f'{h["name"]} ({h["arch"]})': ((h.get("kits") or {}).get(game.get("platform")) or {}).get("state", "untested")
              for h in rows}
    if "works" in states.values():
        return None
    return "found only as " + ", ".join(f"{k}, where the {game.get('platform')} kit is {v}" for k, v in states.items())


def platform_notes(paths=None, hosts=None):
    """A platform's INSTALL.md keeps one section per system and one measurements row per build
    on each kind of computer, the kinds being site/status.json's hosts. A run that measures
    again corrects the row or the sentence; a dated section or row of its own each time grew
    kit/c64/INSTALL.md to three Linux sections and three rows of one release (kit/INSTALL.md)."""
    if hosts is None:
        hosts = json.load(open(os.path.join(ROOT, "site", "status.json"), encoding="utf-8"))["hosts"]
    if paths is None:
        paths = sorted(glob.glob(os.path.join(ROOT, "kit", "*", "INSTALL.md")))
    names = sorted({h["name"] for h in hosts}, key=len, reverse=True)
    bad = 0
    for path in paths:
        rel, sections, rows, table = os.path.relpath(path, ROOT), {}, {}, False
        for n, ln in enumerate(open(path, encoding="utf-8").read().splitlines(), 1):
            if ln.startswith("## "):
                system = next((s for s in names if re.match(re.escape(s) + r"\b", ln[3:])), None)
                if system in sections:
                    print(f"  x  {rel}:{n}  a second section for {system} (the first is line {sections[system]}):")
                    print(f"        correct that one in place (kit/INSTALL.md, 'The footprint principle')")
                    bad += 1
                sections.setdefault(system or ln, n)
            cells = [c.strip() for c in ln.strip().strip("|").split("|")] if ln.startswith("|") else []
            if cells[:2] == ["Build", "Machine"]:
                table = True
                continue
            if not cells:
                table = False
            if not table or set(ln) <= set("|-: "):
                continue
            kinds = tuple(h["id"] for h in hosts if re.search(h["match"], cells[1]))
            if not kinds:
                print(f"  x  {rel}:{n}  a Machine no host in site/status.json matches; name the kind of computer")
                print(f"        as its hosts' patterns do: {cells[1][:60]!r}")
                bad += 1
                continue
            version = re.search(r"\d+(?:\.\d+)+", cells[0])
            key = (version.group(0) if version else cells[0], "from source" in cells[0], kinds)
            if key in rows:
                print(f"  x  {rel}:{n}  a second row for {cells[0].split(',')[0]} on {', '.join(kinds)} (the first is"
                      f" line {rows[key]}):")
                print(f"        replace that row's date and count instead (the rule under the table)")
                bad += 1
            rows.setdefault(key, n)
    return bad


# The rows of each platform's steps table (kit/skills/<platform>/steps): the core skills say
# what a step needs and name the row; the platform's table says which tool does it there.
STEP_ROWS = ("snapshot", "media", "disassembler", "census", "references", "cpu", "simulator",
             "machine", "lockstep", "frame", "sound", "fixes", "page")
STEP_NAMED = re.compile(r"/steps`?,\s+\"([a-z]+)\"")


def steps_tables(root=ROOT):
    """Every platform's steps table has every row, and every row the core skills name exists.
    A machine without a tool for a step still has the row, saying so and what to do instead:
    the core skills point at it rather than at one machine's tool (kit/PLATFORMS.md)."""
    bad = 0
    for d in sorted(glob.glob(os.path.join(root, "kit", "skills", "*", ""))):
        if os.path.basename(os.path.dirname(d)) in ("core", "cpu"):
            continue
        path = os.path.join(d, "steps", "SKILL.md")
        rel = os.path.relpath(path, root)
        if not os.path.exists(path):
            print(f"  x  {rel}  missing: a platform says which tool does each core step (kit/PLATFORMS.md)")
            bad += 1
            continue
        rows = re.findall(r"^\|\s*`([a-z]+)`\s*\|", open(path, encoding="utf-8").read(), re.M)
        missing = [r for r in STEP_ROWS if r not in rows]
        if missing:
            print(f"  x  {rel}  no row for {', '.join(missing)}: a step with no tool says \"none yet\" and what to do")
            bad += 1
    for f in sorted(glob.glob(os.path.join(root, "kit", "skills", "core", "*", "*.md"))):
        for name in sorted(set(STEP_NAMED.findall(open(f, encoding="utf-8").read())) - set(STEP_ROWS)):
            print(f"  x  {os.path.relpath(f, root)}  names a steps row, \"{name}\", that no table has:"
                  f" {', '.join(STEP_ROWS)}")
            bad += 1
    return bad


def before_retro(game, ci=None):
    """True while a game's run has not reached its retrospective: game.json's tier is still the
    template's "none" (80-retro, step 7 sets it), and this is not a pull request's CI, where the
    run is meant to be finished. Until then kit-feedback.md's placeholder is expected (#343)."""
    ci = os.environ.get("GITHUB_ACTIONS") == "true" if ci is None else ci
    try:
        tier = json.load(open(os.path.join(game, "game.json"), encoding="utf-8")).get("tier", "none")
    except (OSError, ValueError):
        return False
    return tier == "none" and not ci


def main():
    fails = 0
    fails += scan(os.path.join(ROOT, "AGENTS.md"), SUBJECT, "subject matter in the rules file", EXEMPT)
    titles, heading_titles = [], []
    for gj in glob.glob(os.path.join(ROOT, "games", "*", "*", "game.json")):
        try:
            t = json.load(open(gj)).get("title")
            if t:
                pat = r"(?<!\w)" + re.escape(t) + r"(?!\w)"
                heading_titles.append(pat)  # a lesson's heading names its game, however short
                if len(t) > 3:
                    titles.append(pat)
        except Exception:
            pass
    hosts = json.load(open(os.path.join(ROOT, "site", "status.json"), encoding="utf-8"))["hosts"]
    for gj in sorted(glob.glob(os.path.join(ROOT, "games", "*", "*", "game.json"))):
        try:
            game = json.load(open(gj))
            bad = untitled_links(game)
        except Exception:
            continue
        if bad:
            print(f"  x  {os.path.relpath(gj, ROOT)}  links with no title: {', '.join(bad)}")
            print('        write each as {"title": "<the page\'s own title>", "url": "..."} (kit/skills/core/20-features)')
            fails += 1
        why = host_cell(game, hosts)
        if why:
            print(f"  x  {os.path.relpath(gj, ROOT)}  tools.host {game['tools']['host']!r}: {why}")
            print("        name the operating system and the processor (kit/skills/core/80-retro, step 7); a WSL2 run")
            print("        is Linux on x86_64 or arm64. A kind of computer new to the kit gets its cell (kit/INSTALL.md)")
            fails += 1
    fails += skill_game_paths()
    based = 0                               # failures that depend on what the branch is compared with
    if titles:
        based += skill_game_names(titles)
        for f in sorted(glob.glob(os.path.join(ROOT, "kit", "lessons", "*.md"))):
            if os.path.basename(f) == "README.md":
                continue
            rel = os.path.relpath(f, ROOT)
            lines = open(f, encoding="utf-8").read().splitlines()
            heads = [ln for ln in lines if ln.startswith("## ")]
            if len(heads) != 1 or not re.match(r"## (next|\d+\.\d+\.\d+) · ", lines[0] if lines else ""):
                print(f"  x  {rel}  a lesson file is one entry: its first line, and its only '## ' line, is")
                print(f"        ## next · <date> · <game> · <who>   (the kit-version workflow numbers 'next')")
                fails += 1
            elif not any(re.search(t, heads[0]) for t in heading_titles):
                print(f"  x  {rel}  a lesson that names no game: every lesson comes from one")
                print(f"        {heads[0].strip()[:88]}")
                fails += 1
    if os.path.exists(os.path.join(ROOT, "kit", "CHANGELOG.md")):
        print("  x  kit/CHANGELOG.md  lessons are one file each in kit/lessons/, so pull requests never")
        print("        conflict over them: python3 kit/scripts/changelog_to_lessons.py moves this branch's")
        fails += 1
    for f in glob.glob(os.path.join(ROOT, "games", "*", "*", "facts.md")) + \
             glob.glob(os.path.join(ROOT, "games", "*", "*", "features.md")):
        only = outside_error_rate(f) if os.path.basename(f) == "facts.md" else None
        fails += scan(f, NARRATION, "narrating a past mistake (belongs in agent-history.md)", blank=GAME_TEXT,
                      only=only)
    fails += class_collisions()
    fails += duplicate_ids()
    fails += built_site_text()
    fails += tabs_below_content()
    fails += button_looks()
    fails += platform_notes()
    fails += steps_tables()
    based += skill_dated_records()
    notes = sorted(os.path.basename(f) for f in glob.glob(os.path.join(ROOT, "kit", "template", "*.md")))
    notes.append("original-source.md")     # what the authors' own source shows, where it survives (build.py)
    for f in sorted(glob.glob(os.path.join(ROOT, "games", "*", "*", "*.md"))):
        if os.path.basename(f) not in notes:
            print(f"  x  {os.path.relpath(f, ROOT)}  a game folder's notes are the template's: {', '.join(notes)}.")
            print(f"        A check's result goes in facts.md, its working record in work/ (kit/skills/core/60-verify)")
            fails += 1
    published = [os.path.join(ROOT, f) for f in ("AGENTS.md", "README.md")]
    for top in ("games", "kit", "site"):
        for d, dirs, files in os.walk(os.path.join(ROOT, top)):
            dirs[:] = [x for x in dirs if x not in ("work", ".wrangler")]   # gitignored (work/ but for its README; .wrangler/ is wrangler dev's state)
            published += [os.path.join(d, f) for f in files if f.endswith((".md", ".json", ".html", ".js", ".css"))]
        published += glob.glob(os.path.join(ROOT, top, "*", "*", "work", "README.md"))
    for f in sorted(set(published)):
        fails += scan(f, HOME, "a path on the contributor's computer (name where it can be had instead)")
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from skill_usage import parse as named_skill_text
    for f in sorted(glob.glob(os.path.join(ROOT, "games", "*", "*", "kit-feedback.md"))):
        named = named_skill_text(f)
        if named["placeholder"] and before_retro(os.path.dirname(f)):
            print(f"  -  {os.path.relpath(f, ROOT)}  the template's placeholder stays until the retrospective"
                  " (tier none); a pull request fails it")
            continue
        for n, msg in named["problems"]:   # the words themselves: skill_usage.py --game
            print(f"  x  {os.path.relpath(f, ROOT)}:{n}  skill text that changed what I did: {msg}")
            fails += 1
    from skill_edits import check as skill_edits_check
    based += skill_edits_check()
    if based:
        from skill_edits import compared
        print("\n".join("        " + line for line in compared()))
    fails += based
    from models import check as models_check
    fails += models_check()
    from accuracy import check as accuracy_check
    fails += accuracy_check()
    from media import check as media_check
    fails += media_check()
    from maintainer_asks import check as asks_check
    fails += asks_check(sorted(glob.glob(os.path.join(ROOT, "games", "*", "*", "kit-feedback.md"))))
    if fails:
        print(f"\nFAILED - {fails} issue(s). Rules in AGENTS.md; workflow in kit/skills/core; platform in kit/skills/<platform>; game facts in games/.")
        sys.exit(1)
    print("OK - knowledge is where it belongs")


if __name__ == "__main__":
    main()
