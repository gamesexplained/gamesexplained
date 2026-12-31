#!/usr/bin/env python3
"""Name the labels and the words in a game's comments that look out of date.

  stale_names.py [game dir ...]      default: every game

Two lists, over the game's symbols.json and every part's:

  a label whose name ends in the four hex digits of an address other than its own, such as
  b_9157 at $8F02. Names carried from another version or part of a game keep the old address,
  and one game had 3,200 of them before its sample found one (#1357). A name may give another
  address on purpose (copy_of_9157), so read them.

  a word in a comment that is written like a label, small letters and digits joined by
  underscores, and is the name of no label in any part, nor of a register. Often it is a name the
  label no longer has, or one never given (#1405). Names from BASIC, a port or another program
  look the same, so read these too.

check_listing.py prints both for the games it is given, or, given none, for those the branch
changes. Neither fails: most of the words in the games on main are right.
"""
import glob, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

SUFFIX = re.compile(r"(?<![0-9A-Fa-f])([0-9A-F]{4}|[0-9a-f]{4})$")
WORD = re.compile(r"(?<![\w$./\\-])[a-z][a-z0-9]*(?:_[a-z0-9]+)+(?![\w/\\(-]|\.\w)")
SHOW = 12


def maps(gdir):
    """[(folder as the game names it, symbols.json)] of the game and each of its parts."""
    out = []
    for path in sorted(glob.glob(os.path.join(gdir, "symbols.json")) + glob.glob(os.path.join(gdir, "parts", "*", "symbols.json"))):
        with open(path, encoding="utf-8") as f:
            out.append((os.path.relpath(os.path.dirname(path), gdir), json.load(f)))
    return out


def moved(symbols):
    """[(address, name)] of the user labels that end in another address's four hex digits, one of
    them a digit: a word such as music_fade ends in four hex letters too."""
    out = []
    for s in symbols:
        m = SUFFIX.search(s["name"]) if s.get("kind") == "user" else None
        if m and re.search(r"\d", m.group(1)) and int(m.group(1), 16) != s["address"]:
            out.append((s["address"], s["name"]))
    return out


def unmatched(comments, known):
    """{word: address of the first comment with it} for the words like a label that known lacks."""
    out = {}
    for c in comments:
        for w in WORD.findall(c["text"]):
            if w not in known:
                out.setdefault(w, c["address"])
    return out


def warnings(gdir):
    """The lines to print for a game: one for each list that has anything in it, for each part."""
    from listing import register_names
    M = maps(gdir)
    known = {s["name"].lower() for _, S in M for s in S["symbols"]}
    for plat in {S.get("platform") for _, S in M}:
        known |= {str(n).lower() for n in register_names(plat).values()}
    out = []

    def some(rows):
        return ", ".join(rows[:SHOW]) + (f" and {len(rows) - SHOW} more" if len(rows) > SHOW else "")
    for part, S in M:
        where = gdir if part == "." else os.path.join(gdir, part)
        old = moved(S["symbols"])
        if old:
            out.append(f"{where}: {len(old)} label(s) end in an address that is not their own: "
                       + some([f"{n} at ${a:04X}" for a, n in old])
                       + ". Rename each one that was carried from another version or part")
        lost = unmatched(S["comments"], known)
        if lost:
            out.append(f"{where}: {len(lost)} word(s) in the comments look like labels and match none: "
                       + some([f"{w} (${a:04X})" for w, a in sorted(lost.items(), key=lambda x: x[1])])
                       + ". Correct each one that is a label's old name")
    return out


def main(argv):
    if argv and argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0
    for g in argv or sorted(os.path.dirname(p) for p in glob.glob(os.path.join(ROOT, "games", "*", "*", "game.json"))):
        for w in warnings(os.path.normpath(g)):
            print(f"  !  {w}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
