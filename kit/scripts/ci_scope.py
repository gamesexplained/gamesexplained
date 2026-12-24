#!/usr/bin/env python3
"""What a pull request needs tested in CI: its own games, or everything.

A game's pages and tests use the files in its own folder and the shared ones in kit/ and
site/. So a pull request that changes only game folders and notes (`.md` files) cannot
change another game's result, and CI runs the checks of its own games. A change to any
other file runs every game's, and so does a push to main, before the site is deployed.
.github/workflows/ci.yml reads the answer and hands it to each job.

Usage:
  ci_scope.py REF    compare HEAD with where it left REF, and print, as lines for a
                     job's outputs:
                       scope=games or scope=all
                       games=games/c64/one games/nes/two   the games it changes that are
                                                           still there (scope=games)
                       shares=[1] or shares=[1, 2, 3, 4]   the computers to split the
                                                           tests and browser checks over
  ci_scope.py        with no REF: everything (a push to main, the daily run)
  ci_scope.py -h     this
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GAME = re.compile(r"(games/[a-z0-9-]+/[a-z0-9-]+)/")
SHARES = [1, 2, 3, 4]


def scope(changed):
    """(scope, games) for the files a pull request changes."""
    games = set()
    for f in changed:
        m = GAME.match(f)
        if m:
            games.add(m.group(1))
        elif not f.endswith(".md"):
            return "all", []
    # no file at all is more likely a comparison gone wrong than a pull request with nothing in it
    return ("games", sorted(games)) if changed else ("all", [])


def shares(what, games):
    """One computer for one game's checks (or for notes alone), all of them otherwise."""
    return SHARES if what == "all" or len(games) > 1 else SHARES[:1]


def changed_files(ref):
    """The files changed since HEAD left ref. A renamed file counts under both its names."""
    def git(*args):
        return subprocess.run(["git", "-C", ROOT, *args], check=True, capture_output=True, text=True).stdout
    base = git("merge-base", ref, "HEAD").strip()
    return [f for f in git("diff", "--name-only", "--no-renames", "-z", base, "HEAD").split("\0") if f]


def main(argv):
    if "-h" in argv or "--help" in argv:
        print(__doc__)
        return 0
    what, games = scope(changed_files(argv[0])) if argv else ("all", [])
    games = [g for g in games if os.path.isfile(os.path.join(ROOT, g, "game.json"))]    # not one it deletes
    print(f"scope={what}\ngames={' '.join(games)}\nshares={json.dumps(shares(what, games))}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
