#!/usr/bin/env python3
"""Tell Vercel whether a push needs a new preview, so a change no page is built from gets none.

Vercel deploys a preview of the whole site for every push to a pull request
(preview.py), and building it takes about two minutes. A push that changes
only files no page is built from (a skill, a lesson, a check, a test, a
workflow, AGENTS.md) would give the same site as before. vercel.json runs
this script as its ignoreCommand at the start of each build: exit 0 tells
Vercel to cancel the build, exit 1 to go on. Vercel still counts a
cancelled build as a deployment, so this saves the build's time and not a
place in the plan's deployments a day.

The files a page is built from:
  - everything in games/ and site/, but the reaction counter's Worker in
    site/reactions/, which its own workflow deploys
  - vercel.json, and .mailmap, which gives the names of the people on the pages
  - build.py and the kit modules it imports, as far as the imports lead
  - every file under kit/ that those modules name in a string of their own,
    such as kit/models.json and the processor models the site serves in lib/
  - a kit/<platform>/tools.py added or deleted, which adds or removes a
    machine on the status page
The list comes from reading build.py each time, so a module the build
starts to import counts from then on.

What changed is measured from the last commit of the branch that Vercel
built (VERCEL_GIT_PREVIOUS_SHA), when the clone holds it. Otherwise it is
measured from the commit where the branch left main, which the script
fetches from the repository site/config.json names, because Vercel clones
only the last ten commits. When neither can be found, or anything fails,
the build goes on: an extra preview costs two minutes, and a missing one
leaves a reviewer without the page. A production build always goes on.

Usage:
  preview_skip.py            decide for the commit checked out (what Vercel runs)
  preview_skip.py <commit>   decide as if the last preview were of <commit>
  preview_skip.py --inputs   list the files under kit/ that a page is built from
"""
import ast, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SCRIPTS = os.path.join(ROOT, "kit", "scripts")
FOLDERS = ("games/", "site/")
NOT_PAGES = ("site/reactions/",)   # the reaction counter's Worker, which its own workflow deploys
FILES = ("vercel.json", ".mailmap")
TOOLS = re.compile(r"kit/[^/]+/tools\.py")
MAIN_DEPTH = 300          # commits of main fetched to find where the branch left it


def modules(start="build"):
    """build.py and the kit modules it imports, as far as the imports lead, by name."""
    seen, todo = [], [start]
    while todo:
        name = todo.pop(0)
        if name in seen:
            continue
        seen.append(name)
        with open(os.path.join(SCRIPTS, name + ".py"), encoding="utf-8") as f:
            tree = ast.parse(f.read())
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                names = [a.name for a in node.names]
            elif isinstance(node, ast.ImportFrom) and node.module and not node.level:
                names = [node.module]
            else:
                continue
            todo += [n.split(".")[0] for n in names if os.path.isfile(os.path.join(SCRIPTS, n.split(".")[0] + ".py"))]
    return seen


def inputs():
    """The files under kit/ that a page is built from, as paths from the repository's root."""
    out = set()
    for name in modules():
        path = os.path.join(SCRIPTS, name + ".py")
        out.add(os.path.relpath(path, ROOT).replace(os.sep, "/"))
        with open(path, encoding="utf-8") as f:
            tree = ast.parse(f.read())
        for node in ast.walk(tree):
            names = []
            if isinstance(node, ast.Constant) and isinstance(node.value, str):
                names = [node.value]                                   # "kit/cpu/cpu6502.js"
            elif isinstance(node, ast.Call):                           # os.path.join(ROOT, "kit", "models.json")
                parts = [a.value if isinstance(a, ast.Constant) and isinstance(a.value, str) else None
                         for a in node.args]
                if "kit" in parts:
                    tail = parts[parts.index("kit"):]
                    tail = tail[:tail.index(None)] if None in tail else tail
                    names = ["/".join(tail)]
            for rel in names:
                if (rel.startswith("kit/") and ".." not in rel.split("/")
                        and os.path.isfile(os.path.join(ROOT, *rel.split("/")))):
                    out.add(rel)
    return sorted(out)


def page_changes(changes, kit_inputs):
    """The paths among changes, (status, path) pairs from git diff --name-status, that a page is built from."""
    hits = []
    for status, path in changes:
        if ((path.startswith(FOLDERS) and not path.startswith(NOT_PAGES)) or path in FILES or path in kit_inputs
                or (status in ("A", "D") and TOOLS.fullmatch(path))):
            hits.append(path)
    return hits


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)


def has_commit(sha):
    return bool(sha) and git("cat-file", "-e", sha + "^{commit}").returncode == 0


def repo_url():
    with open(os.path.join(ROOT, "site", "config.json"), encoding="utf-8") as f:
        return json.load(f)["repo"].rstrip("/") + ".git"


def base(previous, fetch=True):
    """The commit to measure the change from, and what it is; (None, why) when there is none."""
    if has_commit(previous):
        return previous, "the last commit Vercel built on this branch"
    if fetch and git("fetch", "--quiet", "--no-tags", f"--depth={MAIN_DEPTH}", repo_url(), "main").returncode == 0:
        mb = git("merge-base", "HEAD", "FETCH_HEAD").stdout.strip()
        if mb:
            return mb, "the commit where this branch left main"
    return None, "neither the last commit Vercel built nor where this branch left main is in the clone"


def changes(since):
    """(status, path) for each file that differs between commit since and HEAD."""
    out = git("diff", "--name-status", "--no-renames", "-z", since, "HEAD")
    if out.returncode:
        raise RuntimeError(out.stderr.strip())
    f = out.stdout.split("\0")
    return [(f[i][:1], f[i + 1]) for i in range(0, len(f) - 1, 2)]


def decide(previous, fetch=True):
    """(build?, the reason) for the commit checked out."""
    since, what = base(previous, fetch)
    if not since:
        return True, f"{what}, so it builds"
    since = git("rev-parse", "--verify", since + "^{commit}").stdout.strip() or since
    hits = page_changes(changes(since), set(inputs()))
    if hits:
        more = f" and {len(hits) - 1} more file(s)" if len(hits) > 1 else ""
        return True, f"{hits[0]}{more} changed since {since[:7]}, {what}"
    return False, f"nothing a page is built from changed since {since[:7]}, {what}"


def main(argv):
    if argv[1:] in (["-h"], ["--help"]):
        print(__doc__.strip())
        return 0
    if argv[1:] == ["--inputs"]:
        print("\n".join(inputs()))
        return 0
    if len(argv) > 2:
        print(__doc__.strip(), file=sys.stderr)
        return 1
    if os.environ.get("VERCEL_ENV") == "production":
        print("preview_skip.py: a production build always goes on")
        return 1
    previous = argv[1] if len(argv) == 2 else os.environ.get("VERCEL_GIT_PREVIOUS_SHA", "")
    try:
        build, why = decide(previous)
    except Exception as e:                # anything unexpected: build, as before this script
        build, why = True, f"the check failed ({e}), so it builds"
    print(f"preview_skip.py: {'building the preview' if build else 'no new preview'}: {why}")
    return 1 if build else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
