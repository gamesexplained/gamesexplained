#!/usr/bin/env python3
"""Put the port's files into the game's pages, so that every page draws with the code the Play tab runs.

A Platinum game's widgets on How it works, Discoveries, Graphics and Levels draw with the port the
Play tab runs (kit/skills/core/70-minisite, "A widget that runs a mechanic is a claim too"). Each
page carries its own copy, since a page is one self-contained file. A copy is a block inside a
<script> that opens with a line naming the file it copies, by its path from the game's folder:

  <script>
  /* port/src/core.js */
  ...the file's text...
  </script>

The block ends at the end of its <script>, or before a line // end of port/src/core.js, as
kit/scripts/port_check.js reads it. This script writes the file's current text into every block
that names a file in the game's folder, on every .html page there, play.html among them. To give a
page a file it does not carry yet, add an empty block (the <script> and the line naming the file)
and run this. A block whose file is not in the folder is left alone, and so is a block that already
holds the file's text, byte for byte. Inside a page, "</script" is written "<\\/script".

build.py stops on a page whose block differs from its file, so run this after every change to a
file the pages copy. When a page holds newer code than its file, put that code in the file first.

  python3 kit/scripts/port_pages.py games/<platform>/<slug>            write the copies
  python3 kit/scripts/port_pages.py games/<platform>/<slug> --check    list the copies that differ, exit 1 if any
"""
import argparse
import os
import re
import sys

SCRIPT = re.compile(r"(<script\b[^>]*>)(.*?)(</script\s*>)", re.I | re.S)
HEADER = re.compile(r"^[ \t]*/\*[ \t]*([\w./-]+\.m?js)[ \t]*\*/[ \t]*$", re.M)
CLOSE = re.compile(r"</script", re.I)
OPEN_ESCAPED = re.compile(r"<\\/script", re.I)


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def copied_file(gdir, name):
    """The path of the file a block's header names, or None when the game's folder has no such file.
    work/ is gitignored, so a copy of a file there is never checked."""
    if name.startswith(("/", "work/")) or ".." in name.split("/"):
        return None
    path = os.path.join(gdir, name)
    return path if os.path.isfile(path) else None


def file_text(path, name):
    """The file's text as a page carries it: without a first line /* name */ of its own (the page's
    header stands for it) or a last line // end of name, with no blank lines round it."""
    text = read(path).replace("\r\n", "\n")
    m = HEADER.match(text)
    if m and m.group(1) == name:
        text = text[m.end():]
    text = re.sub(r"\n[ \t]*//[ \t]*end of " + re.escape(name) + r"[ \t]*\s*$", "\n", text)
    return text.strip("\n")


def blocks(gdir, body):
    """(name, start, end) for each block in a script element's body that names a file of the game:
    start is the end of its header line, end the start of its // end of name line or the body's end."""
    found = []
    for m in HEADER.finditer(body):
        name = m.group(1)
        if not copied_file(gdir, name):
            continue
        mark = re.compile(r"^[ \t]*//[ \t]*end of " + re.escape(name) + r"[ \t]*$", re.M).search(body, m.end())
        found.append((name, m.end(), mark.start() if mark else len(body)))
    return found


def page_text(text):
    """A block's text as the file would hold it."""
    return OPEN_ESCAPED.sub("</script", text.replace("\r\n", "\n")).strip("\n")


def refresh(gdir, page, write=True):
    """The names of the blocks in page that differ from their files; with write, the page with each
    of them holding its file's text is written back."""
    path = os.path.join(gdir, page)
    html = read(path)
    differ = []

    def element(m):
        body = m.group(2)
        out, at = [], 0
        for name, start, end in blocks(gdir, body):
            want = file_text(copied_file(gdir, name), name)
            if page_text(body[start:end]).strip() == want.strip():
                continue
            differ.append(name)
            out.append(body[at:start])
            out.append("\n" + CLOSE.sub("<\\/script", want) + "\n")
            at = end
        out.append(body[at:])
        return m.group(1) + "".join(out) + m.group(3)

    new = SCRIPT.sub(element, html)
    if write and new != html:
        with open(path, "w", encoding="utf-8") as f:
            f.write(new)
    return differ


def pages(gdir):
    return sorted(f for f in os.listdir(gdir) if f.endswith(".html") and os.path.isfile(os.path.join(gdir, f)))


def stale(gdir):
    """(page, name) for every block in the game's pages that differs from the file it names."""
    return [(p, n) for p in pages(gdir) for n in refresh(gdir, p, write=False)]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("game", help="the game's folder, games/<platform>/<slug>")
    ap.add_argument("--check", action="store_true", help="write nothing; list the copies that differ, exit 1 if any")
    a = ap.parse_args()
    if not os.path.isfile(os.path.join(a.game, "game.json")):
        sys.exit(f"{a.game}: not a game's folder (no game.json)")
    changed = 0
    for p in pages(a.game):
        names = refresh(a.game, p, write=not a.check)
        changed += len(names)
        for n in names:
            print(f"{p}: {n} {'differs from the file' if a.check else 'copied in'}")
    if a.check:
        if changed:
            print(f"{changed} block(s) differ; run python3 kit/scripts/port_pages.py {a.game}")
        return 1 if changed else 0
    print(f"{changed} block(s) copied in" if changed else "every copy already holds its file's text")
    return 0


if __name__ == "__main__":
    sys.exit(main())
