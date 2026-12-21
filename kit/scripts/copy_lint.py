#!/usr/bin/env python3
"""Suggest passages to reread using the latest recorded writer's profile.

Every profile includes a read of the rendered page. The Astra profile highlights sentences opening with
a routine name. The Opus profile keeps the original wording checks, whose rules are in
kit/writing/opus.md: an Opus writer fixes each line it prints or keeps it for a reason it can say. A game
with no writing record in game.json gets them too, since every game made before writers were recorded
was written under them:

  dash           a dash joining two clauses (an em-dash, or a hyphen or en-dash with spaces round it)
  announcer      a sentence that announces the next one ("Here's the odd part", "It turns out")
  imperative     an instruction to the reader that is not a control ("Notice", "Listen to", "Imagine")
  contrast       "it's not X, it's Y", "not just", "more than just", "not only ... but"
  no-x           "no X", "nothing" or "nobody" standing in for a thing: as the one acting ("no gate
                 leads to it", "nothing in the game calls it", "tunes nobody hears"), behind "by"
                 ("an exit found by no player"), or after "belongs to"
  hype           a hype word (elegant, clever, fascinating, remarkable, brilliant, ...)
  pay            "pay", "paid" or "payout" for points, a bonus, a life or time ("a star pays 500", "the box
                 pays out twice"), unless the sentence names money or a cost (gold, credits, a price, a
                 shop, action points), where "pay" is the right word

A heading is checked whole. Whether a heading is an inventory or a telegram (kit/writing/opus.md,
"Section headings"), and whether a sentence is compressed (kit/writing/opus.md, "Sentences"), needs a
reader, and the edit pass reads for both. Length is not checked: on the pages it was tried on, a
long sentence was as often clear as not, and the hard ones were as often short.

It reads the text a reader sees in the page's HTML: not scripts, styles or code blocks, not the
game's own words (<blockquote>, <q>, any element marked data-copy-lint="off", text in quotation
marks, capitals-only lines, and a line that ends with a space before its "?" or "!", as many
games print them), and not the strings a widget writes from script, which the edit
reads by eye. It prints file:line, the rule and the sentence, and a count for each rule. It exits 0
whatever it finds, so a run can keep a line it has a reason for; --strict exits 1 on any finding.

  python3 kit/scripts/copy_lint.py games/<platform>/<slug> [--profile NAME] [--page index.html ...] [--strict]
"""
import argparse
import html.parser
import re
import sys
from pathlib import Path

from record_model import PROFILES, last_profile

SKIP = {"script", "style", "pre", "svg", "math", "blockquote", "q", "template", "noscript", "head", "title"}
INLINE_CODE = {"code", "kbd", "samp", "var"}
BLOCK = {"p", "li", "td", "th", "dt", "dd", "figcaption", "caption", "h1", "h2", "h3", "h4", "h5", "h6",
         "div", "section", "article", "header", "footer", "aside", "ul", "ol", "table", "tr", "figure",
         "details", "summary", "label", "button", "option", "br", "hr", "nav", "main", "dl"}
HEADINGS = {"h1", "h2", "h3", "h4", "h5", "h6"}
VOID = {"br", "hr", "img", "input", "meta", "link", "source", "wbr", "area", "base", "col", "embed", "track"}

HYPE = ("elegant", "elegantly", "clever", "cleverly", "fascinating", "remarkable", "remarkably", "brilliant",
        "brilliantly", "masterful", "masterfully", "beautiful", "beautifully", "ingenious", "ingeniously")

# "No X" standing in for a thing. ACTS are verbs that make the "no X" before them the one acting;
# after "nothing" or "nobody" any verb in -s or -ed counts, except the ones in STATES, which read
# naturally there ("nothing happens", "nothing else matters").
ACTS = (r"leads|reach(?:es|ed)|reads|tells|uses|plays|knows|sees|draws|calls|selects|points|sets|starts|writes"
        r"|clear(?:s|ed)|loads|checks|kills|names|mentions|refers|finds|asks|jumps|shows|prints|puts|adds|gives"
        r"|comes|scales|mirrors|chooses|says|joined|heard?s?|wrote|noticed")
STATES = (r"is|was|has|does|happens|happened|changes|changed|goes|matters|mattered|remains|remained|seems|seemed"
          r"|looks|works|worked|stays|stayed|means|fits|survives|else|less|needs|needed|exists|existed")
# Words that make "pay" right: money, prices and costs in the game, or a person paid in the real world.
MONEY = (r"money|cash|gold|silver|platinum|coins?|credits?|crowns?|dollars?|pounds|pence|cents?|wages?|salary"
         r"|royalt(?:y|ies)|advance|fees?|fares?|prices?|costs?|costing|shops?|shopkeepers?|sells?|selling|sold"
         r"|buys?|buying|bought|debts?|tickets?|purse|wallet|bills?|tax|action\s+points")
NOTHING = r"(?:nothing|nobody|no\s+one)"
WORD_ = r"(?!(?:it|its|what|which|who|he|she|they|we|you|that|this)\b)[\w'’-]+"
PLACE = r"(?:\s+(?:in|on|of|at|from|inside|outside)\s+(?:the\s+|its\s+|this\s+|that\s+)?" + WORD_ + r"(?:\s+" + WORD_ + r")?)?"
NO_X = (r"no\s+(?!longer\b|more\b|matter\b|doubt\b|way\b|less\b)[a-z][\w-]*"
        r"(?:\s+(?!(?:to|in|on|at|for|of|from|with|by|during|after|before|and|or)\b)[a-z][\w-]*)?"
        r"(?:\s+(?:of|in|on)\s+(?:the\s+)?[a-z][\w'’-]*)?")

RULES = [
    ("dash", re.compile(r"—|[A-Za-z]\s+[–-]\s+[A-Za-z]")),
    ("announcer", re.compile(
        r"^(?:and\s+|but\s+|so\s+)?(?:here(?:'s|’s| is| are)\s+(?:the|where|what|how|why|a)\b"
        r"|(?:as\s+)?it\s+turns\s+out\b|let(?:'s|’s)\b|let\s+us\b"
        r"|the\s+(?:odd|interesting|clever|surprising|strange|curious|tricky|real|best|fun)\s+(?:part|thing|bit)\s+is\b"
        r"|(?:in\s+other\s+words|put\s+simply|simply\s+put|spoiler\s+alert|buckle\s+up)\b)",
        re.I)),
    ("imperative", re.compile(
        r"^(?!(?-i:[A-Z]{2,})\b)(?:notice|note\s+(?:that|how)|listen\s+(?:to|for)|look\s+(?:at|closely|again)|imagine|consider"
        r"|remember|watch\s+(?:how|what|as|the|for))\b(?!['’])\W*\w+\W+\w+", re.I)),
    ("contrast", re.compile(
        r"\b(it|this|that|they)(?:'s|’s|\s+is|\s+are|\s+was|\s+were)\s*n(?:o|'|’)t\b[^.;]{1,60}?[,;:—]\s*"
        r"\1(?:'s|’s|\s+is|\s+are|\s+was|\s+were)\b"
        r"|\b(it|this|that)\s+isn(?:'|’)t\b[^.;]{1,60}?[,;:—]\s*\2(?:'s|’s|\s+is)\b"
        r"|(?<!has )(?<!have )(?<!had )\bnot\s+just\b|\bmore\s+than\s+just\b|\bnot\s+(?:only|merely)\b[^.]{1,80}\bbut\b",
        re.I)),
    ("no-x", re.compile(
        # "no X" as the subject, after the start of a clause: "no gate leads to it", "no player is told"
        r"(?:^|[.;:,]\s+|\b(?:and|but|so|because|since|when|where|that|which)\s+)(?<!there is )(?<!there are )"
        r"(?<!there was )(?<!there were )" + NO_X + r"\s+(?:ever\s+)?(?:is|are|was|were|can|could|will|would|does|did"
        r"|has|have)\b"
        # "no X" before a verb of action anywhere, a "that" left out included: "rooms no doorway reaches"
        r"|(?<!there is )(?<!there are )\b" + NO_X + r"\s+(?:ever\s+)?(?:" + ACTS + r")\b"
        # "nothing" or "nobody" acting: "nothing reads it", "tunes nobody hears", "nothing in the game calls it"
        r"|(?<!there is )(?<!there was )(?<!with )(?<!has )(?<!have )(?<!had )\b" + NOTHING + r"(?:\s+else)?" + PLACE + r"\s+(?:ever\s+)?"
        r"(?:(?!(?:" + STATES + r")\b)(?:[a-z]+s|[a-z]+ed(?=\s+[\w\[]))|wrote|saw|heard|knew|found|gave|took|told|sent|ran|chose|drew"
        r"|(?:is|are|was|were)\s+(?:ever\s+)?[a-z]+ed"
        r"|(?<=nobody )(?:can|could|will|would)\s+[a-z]+|(?<=no one )(?:can|could|will|would)\s+[a-z]+)\b"
        # behind "by", or as what a thing belongs to: "found by no player", "belongs to no room"
        r"|\bby\s+(?:no\s+(?!means\b|chance\b|accident\b)[a-z][\w-]*|nothing|nobody|no\s+one|none)\b"
        r"|\bbelong(?:s|ed|ing)?\s+to\s+(?:no\s+[a-z][\w-]*|nothing|nobody|no\s+one|none)\b",
        re.I)),
    ("hype", re.compile(r"\b(?:" + "|".join(HYPE) + r")\b", re.I)),
    # "pay" for points: any form of the word, unless the sentence names money or a cost, or the
    # word is in "pays off" or "pay attention"
    ("pay", re.compile(
        r"^(?!.*(?:\b(?:" + MONEY + r")\b|[£€¥]|\$\d{1,3}(?:,\d{3})+\b|\$[1-9]\d{2}\b(?![0-9A-Fa-f])))"
        r".*\b(?:pay|pays|paid|paying|payouts?|pay-outs?)\b(?!\s+(?:off|attention)\b)", re.I)),
]


ABBREV = re.compile(r"\b(?:e\.g|i\.e|etc|vs|cf|Mr|Mrs|Ms|Dr|St|No|approx|fig|vol|ed)\.$", re.I)


class Text(html.parser.HTMLParser):
    """Collect each block of visible text with the line it starts on and whether it is a heading."""

    def __init__(self, profile):
        super().__init__(convert_charrefs=True)
        self.blocks = []
        self.parts = []
        self.start = None
        self.skip_tag = None
        self.skip_depth = 0
        self.heading = 0
        self.code = 0
        self.profile = profile
        self.identifier = []

    def flush(self):
        text = re.sub(r"\s+", " ", "".join(self.parts)).strip()
        if text:
            self.blocks.append((self.start, text, self.heading > 0))
        self.parts, self.start = [], None

    def handle_starttag(self, tag, attrs):
        if self.skip_tag:
            if tag == self.skip_tag:
                self.skip_depth += 1
            return
        if (tag in SKIP or dict(attrs).get("data-copy-lint") == "off") and tag not in VOID:
            self.flush()
            self.skip_tag, self.skip_depth = tag, 1
            return
        if tag in BLOCK:
            self.flush()
        if tag in HEADINGS:
            self.heading += 1
        if tag in INLINE_CODE:
            if self.code == 0:
                self.identifier = []
                self.add("[code]")
            self.code += 1

    def handle_endtag(self, tag):
        if self.skip_tag:
            if tag == self.skip_tag:
                self.skip_depth -= 1
                if self.skip_depth == 0:
                    self.skip_tag = None
            return
        if tag in INLINE_CODE and self.code:
            self.code -= 1
            # Preserve routine names only for the profile that reads them.
            if not self.code and tag == "code" and self.profile == "astra" and self.parts:
                value = "".join(self.identifier).strip()
                if re.fullmatch(r"[a-z][a-z0-9]*_[a-z0-9_]+", value):
                    self.parts[-1] = f"[code:{value}]"
        if tag in BLOCK:
            self.flush()
        if tag in HEADINGS and self.heading:
            self.heading -= 1

    def add(self, data):
        if self.start is None:
            self.start = self.getpos()[0]
        self.parts.append(data)

    def handle_data(self, data):
        if self.skip_tag:
            return
        if self.code:
            self.identifier.append(data)
            return
        if data.strip() or self.parts:
            self.add(data)


def sentences(text):
    """Split a block into sentences, keeping abbreviations and addresses whole."""
    out, cur = [], ""
    for piece in re.split(r"(?<=[.!?])\s+(?=[\"“‘(\[A-Z0-9$])", text):
        cur = f"{cur} {piece}".strip() if cur else piece
        if ABBREV.search(cur):
            continue
        out.append(cur)
        cur = ""
    if cur:
        out.append(cur)
    return out


QUOTED = re.compile(r"\"[^\"]*\"|\u201c[^\u201d]*\u201d")


def game_words(s):
    """True for a line in the game's own capitals, which the page quotes and the style does not govern."""
    letters = [c for c in s if c.isalpha()]
    return len(letters) >= 4 and sum(c.isupper() for c in letters) / len(letters) > 0.7


def own_words(s):
    """The sentence with quoted text taken out, including a quotation the sentence split cut in two."""
    own = QUOTED.sub('""', s)
    if "\u201d" in own:
        own = own[own.rindex("\u201d") + 1:]
    if "\u201c" in own:
        own = own[:own.index("\u201c")]
    if own.count('"') % 2:
        i = own.rindex('"') if own.count('"') == 1 else own.index('"')
        closing = i + 1 == len(own) or not own[i + 1].isalnum()
        own = own[i + 1:] if closing else own[:i]
    return own


def check_sentence(s):
    if game_words(s) or re.search(r"\w\s[?!]$", s.rstrip()):
        return []
    own = own_words(s)
    found = [name for name, rx in RULES if rx.search(own)]
    return found


def lint_text(page_html, profile):
    """[(line, rule, sentence)] for one page's HTML."""
    if profile == "shared":
        return []
    p = Text(profile)
    p.feed(page_html)
    p.close()
    p.flush()
    out = []
    for line, text, heading in p.blocks:
        for s in ([text] if heading else sentences(text)):
            if profile == "astra":
                if not heading and own_words(s).startswith("[code:"):
                    out.append((line, "routine-first", s))
                continue
            for rule in check_sentence(s):
                out.append((line, rule, s))
    return out


LAYOUTS = ("about-layout.html",)  # the About tab's template, which build.py fills in; not a page of its own


def pages(folder, names):
    if names:
        return [folder / n for n in names]
    return sorted(f for f in folder.glob("*.html") if f.is_file() and f.name not in LAYOUTS)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], epilog=__doc__.split("\n\n", 1)[1],
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("game", help="the game's folder, games/<platform>/<slug>")
    ap.add_argument("--page", action="append", help="lint only this page (repeatable), e.g. index.html")
    ap.add_argument("--profile", choices=PROFILES, help="try a profile without changing game.json")
    ap.add_argument("--strict", action="store_true", help="exit 1 when anything is found")
    a = ap.parse_args(argv)
    folder = Path(a.game)
    if not folder.is_dir():
        ap.error(f"{folder} is not a folder")
    profile = a.profile or last_profile(folder)
    print(f"Copy profile: {profile}")
    if profile == "shared":
        print("No automatic wording checks. Read the rendered pages against kit/style.md.")
        return 0
    counts = {}
    for f in pages(folder, a.page):
        for line, rule, s in lint_text(f.read_text(encoding="utf-8"), profile):
            key = rule.split(" ")[0]
            counts[key] = counts.get(key, 0) + 1
            shown = s if len(s) <= 160 else s[:157] + "..."
            print(f"{f}:{line}  {rule}  {shown}")
    total = sum(counts.values())
    if total:
        print("\n" + ", ".join(f"{k} {v}" for k, v in sorted(counts.items())) + f"; {total} in all")
    else:
        print("copy_lint: nothing found")
    return 1 if a.strict and total else 0


if __name__ == "__main__":
    sys.exit(main())
