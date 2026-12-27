#!/usr/bin/env python3
"""Find the page of a scanned magazine or manual on the Internet Archive that holds some words.

The Overview's scores and quotations are read off the scanned page and
linked to it (kit/skills/core/70-minisite/overview.md). An item's
`_djvu.txt` has the words of the whole scan but no page breaks, many items
have no `_page_numbers.json`, and the site's search inside a book does not
always answer. The `_djvu.xml` has one <OBJECT> per leaf (scanned page),
counted from 0 as the viewer's `page/n<N>` counts them. This script reads
it, so a search gives the leaf, the link to that page of the scan and the
address of its image, which is what you read the scores off.

The printed number on the page is usually the leaf plus one, but not
always (covers, inserts, missing leaves): look at the image.

Usage:
  scan_find.py [--cache DIR] <regex> <archive.org id> [<id> ...]

Each item's `_djvu.xml` is downloaded once into DIR (default
/tmp/scan_find). The regex is matched without regard to case, against each
leaf's words joined by single spaces, so it can cross a line break.
"""
import json, os, re, sys, urllib.parse, urllib.request

WORD = re.compile(r"<WORD[^>]*>([^<]*)</WORD>")


def leaves(xml):
    """The words of each leaf, in order, from a _djvu.xml."""
    return [" ".join(WORD.findall(o)) for o in xml.split("<OBJECT")[1:]]


def find(xml, pattern, around=100):
    """(leaf, excerpt) for every match of pattern in the scan."""
    q = re.compile(pattern, re.I)
    for n, words in enumerate(leaves(xml)):
        for m in q.finditer(words):
            yield n, words[max(0, m.start() - around):m.end() + around]


def page_links(ident, n):
    return (f"https://archive.org/details/{ident}/page/n{n}/mode/2up",
            f"https://archive.org/download/{ident}/page/n{n}_w1600.jpg")


def fetch_xml(ident, cache):
    path = os.path.join(cache, ident + ".xml")
    if not os.path.exists(path):
        meta = json.loads(urllib.request.urlopen(f"https://archive.org/metadata/{ident}", timeout=60).read())
        names = [f["name"] for f in meta.get("files", []) if f["name"].endswith("_djvu.xml")]
        if not names:
            return None
        os.makedirs(cache, exist_ok=True)
        urllib.request.urlretrieve(f"https://archive.org/download/{ident}/{urllib.parse.quote(names[0])}", path)
    with open(path, encoding="utf-8", errors="ignore") as f:
        return f.read()


def main(argv):
    cache = "/tmp/scan_find"
    if argv[:1] == ["--cache"]:
        cache, argv = argv[1], argv[2:]
    if len(argv) < 2:
        sys.exit(__doc__)
    pattern, ids = argv[0], argv[1:]
    found = 0
    for ident in ids:
        xml = fetch_xml(ident, cache)
        if xml is None:
            print(f"{ident}: no _djvu.xml")
            continue
        for n, text in find(xml, pattern):
            found += 1
            view, image = page_links(ident, n)
            print(f"{ident} leaf n{n}\n  {view}\n  {image}\n  …{text}…")
    if not found:
        print("no match")
    return 0 if found else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
