#!/usr/bin/env python3
"""names.py on two made-up games: one load, and one of two parts, the case the first sweep missed
because an address chip opens source.html and a name opens the part's own page; and a name of one
word, whose own address after it goes too. Exits non-zero on a failure."""
import json, os, shutil, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import names  # noqa: E402

PAGE = """<!doctype html><html><body><main>
<p>The game draws the room (<code>$1000</code>).</p>
<p>The room is kept at <code>$1000</code> while it is drawn.</p>
<p>Each tile goes through the port of <code>drawTile</code> (<code>$2000</code>), one at a time.</p>
<p>The bytes from <code>$1000</code> to <code>$1FFF</code> hold the code.</p>
<p>The sentence is about the address here (<code data-address>$1000</code>).</p>
<p>A routine with no name of its own runs first (<code>$3000</code>).</p>
<p>The sound starts in its own routine (<code>$0800</code>).</p>
<p>The taxi (<code>taxi</code>, <code>$4000</code>) runs anywhere.</p>
<p>The game calls <code>draw_room</code>, at <code>$1000</code>, for each room.</p>
<p>A cab stops one time in four (<code>taxi</code> at <code>$4000</code>).</p>
<p>The cab's code starts here (<code>$4000</code>).</p>
<p>The routine at <code>$1000</code> works alone.</p>
<p>The code at <code>$1000</code> draws it.</p>
<p>The game's drawing code at <code>$2000</code> copies tiles, and an interrupt at <code>$1000</code> waits.</p>
<p>The tape loads code at <code>$1000</code>.</p>
<p>The table at <code>$1000</code> holds tiles, picked by a colour table at <code>$2000</code>.</p>
<p>The game's tables at <code>$1000</code> and <code>$2000</code> hold sizes.</p>
<p>Three tables at <code>$1000</code> hold sizes.</p>
<p>The tables at <code>$1000</code> and <code>$3000</code> hold sizes.</p>
<p>The table at <code>$1000</code> + 1 is read first.</p>
<p>The list at <a href="source.html#1000"><code>$1000</code></a> is short.</p>
<p>The driver at <code>$1000</code>-<code>$1FFF</code> is long.</p>
<p>The code of <code>taxi</code> at <code>$4000</code>-<code>$40FF</code> is short.</p>
</main></body></html>
"""
WANT = """<!doctype html><html><body><main>
<p>The game draws the room (<code>draw_room</code>).</p>
<p>The room is kept at <code>$1000</code> while it is drawn.</p>
<p>Each tile goes through the port of <code>drawTile</code>, one at a time.</p>
<p>The bytes from <code>$1000</code> to <code>$1FFF</code> hold the code.</p>
<p>The sentence is about the address here (<code data-address>$1000</code>).</p>
<p>A routine with no name of its own runs first (<code>$3000</code>).</p>
<p>The sound starts in its own routine (<code>start_sound</code>).</p>
<p>The taxi (<code>taxi</code>) runs anywhere.</p>
<p>The game calls <code>draw_room</code> for each room.</p>
<p>A cab stops one time in four (<code>taxi</code>).</p>
<p>The cab's code starts here (<code>$4000</code>).</p>
<p>The routine <code>draw_room</code> works alone.</p>
<p><code>draw_room</code> draws it.</p>
<p>The game's drawing code (<code>drawTile</code>) copies tiles, and an interrupt (<code>draw_room</code>) waits.</p>
<p>The tape loads code at <code>$1000</code>.</p>
<p>The table <code>draw_room</code> holds tiles, picked by a colour table (<code>drawTile</code>).</p>
<p>The game's tables <code>draw_room</code> and <code>drawTile</code> hold sizes.</p>
<p>Three tables at <code>$1000</code> hold sizes.</p>
<p>The tables at <code>$1000</code> and <code>$3000</code> hold sizes.</p>
<p>The table at <code>$1000</code> + 1 is read first.</p>
<p>The list <a href="source.html#draw_room" title="$1000"><code>draw_room</code></a> is short.</p>
<p>The driver at <code>$1000</code>-<code>$1FFF</code> is long.</p>
<p>The code of <code>taxi</code> at <code>$4000</code>-<code>$40FF</code> is short.</p>
</main></body></html>
"""
RECORDS = [{"a": 0x0800, "t": "code", "l": "start_sound"}, {"a": 0x1000, "t": "code", "l": "draw_room"},
           {"a": 0x2000, "t": "code", "l": "drawTile"}, {"a": 0x3000, "t": "code", "l": "s_3000"},
           {"a": 0x4000, "t": "code", "l": "taxi"}]


def game(root, slug, parts):
    g = os.path.join(root, "games", "c64", slug)
    os.makedirs(g)
    json.dump({"title": slug}, open(os.path.join(g, "game.json"), "w"))
    if not parts:
        json.dump({"records": RECORDS}, open(os.path.join(g, "listing.json"), "w"))
    else:   # the code in the first part, the sound in the second
        for i, (pid, recs) in enumerate([("main", RECORDS[1:]), ("music", RECORDS[:1])]):
            d = os.path.join(g, "parts", pid)
            os.makedirs(d)
            json.dump({"title": pid, "order": i + 1}, open(os.path.join(d, "part.json"), "w"))
            json.dump({"records": recs}, open(os.path.join(d, "listing.json"), "w"))
    open(os.path.join(g, "how-it-works.html"), "w").write(PAGE)
    return g


def main():
    root = tempfile.mkdtemp()
    fails = []
    try:
        for slug, parts in (("one", False), ("several", True)):
            g = game(root, slug, parts)
            got = names.problems(g)
            # a one-word name alone stays an address, but loses one written after it
            want = 14 if not parts else 13   # in a game of parts start_sound is in a part no plain chip opens
            if len(got) != want:
                fails.append(f"{slug}: {len(got)} chips to change, expected {want}: {got}")
            names.convert(g, write=True)
            page = open(os.path.join(g, "how-it-works.html")).read()
            expect = WANT if not parts else WANT.replace("<code>start_sound</code>", "<code>$0800</code>")
            if page != expect:
                fails.append(f"{slug}: the page after --write is\n{page}")
            if names.problems(g):
                fails.append(f"{slug}: still to change after --write: {names.problems(g)}")
    finally:
        shutil.rmtree(root)
    for f in fails:
        print("FAIL", f)
    if fails:
        sys.exit(1)
    print("OK - names.py names routines, drops a name's own address after it, keeps addresses about memory, and works in a game of parts")


if __name__ == "__main__":
    main()
