#!/usr/bin/env python3
"""The C64's reader of a .t64 (kit/c64/media.py, t64_items) on made-up containers.

A .t64 is a tape's files copied into one file by an emulator: a 64-byte header, a directory of
32-byte entries, then each file's bytes. Many carry a wrong end address ($C3C6 whatever the
size), so the reader takes each file's length as VICE's tape/t64.c does: up to the next file's
bytes, and for the last file the rest of the container when its end address runs past it.
Each item's label, place, address and bytes are checked, a header that counts no entry in use
reads its first, `media.py` lists the items, and the media ledger (kit/scripts/media.py) takes
them for a C64 game. No game's bytes are here.
"""
import json, os, subprocess, sys, tempfile
from pathlib import Path

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import media  # noqa: E402

BASIC = bytes((i * 13 + 7) & 255 for i in range(300))
CODE = bytes((i * 7 + 3) & 255 for i in range(500))
TAIL = bytes(40)                       # what some containers carry after the last file


def t64(entries, slots=30, used=None, magic=b"C64S tape image file"):
    """A .t64: entries [(name, load, end, data)], whose bytes follow the directory in reverse
    order, so that the directory's order and the order of the bytes differ."""
    head = magic.ljust(32, b"\0") + bytes([1, 1]) + slots.to_bytes(2, "little") + \
        (len(entries) if used is None else used).to_bytes(2, "little") + bytes(2) + b"MADE UP".ljust(24, b" ")
    directory = bytearray(32 * slots)
    body, at = b"", 64 + 32 * slots
    for n, (name, load, end, data) in reversed(list(enumerate(entries))):
        directory[32 * n:32 * n + 32] = bytes([1, 0x82]) + load.to_bytes(2, "little") + end.to_bytes(2, "little") + \
            bytes(2) + (at + len(body)).to_bytes(4, "little") + bytes(4) + name.ljust(16, b" ")
        body += data
    return head + bytes(directory) + body


def run(*args):
    r = subprocess.run([sys.executable, os.path.join(KIT, *args[0].split("/")), *map(str, args[1:])],
                       capture_output=True, text=True)
    assert r.returncode == 0, r.stderr + r.stdout
    return r.stdout


def main():
    tmp = Path(tempfile.mkdtemp())
    # GAME's entry says $C3C6, as CONV64 wrote, and its bytes come first; CODE's end address is
    # right, and the container carries bytes after it, which are not the file's
    good = tmp / "game.t64"
    good.write_bytes(t64([(b"CODE", 0xC000, 0xC000 + len(CODE), CODE), (b"GAME", 0x0801, 0xC3C6, BASIC)]) + TAIL)
    got = media.items(str(good))
    assert got["what"] == "tape" and "unread" not in got, got
    it = {i["label"]: i for i in got["items"]}
    assert list(it) == ["CODE", "GAME"], list(it)
    assert (it["GAME"]["load"], it["GAME"]["data"], it["GAME"]["place"]) == \
        (0x0801, BASIC, {"file": "GAME", "type": "PRG", "entry": 1}), it["GAME"]["place"]
    assert (it["CODE"]["load"], it["CODE"]["data"], it["CODE"]["place"]["entry"]) == (0xC000, CODE, 0)
    assert not any("problem" in i for i in got["items"]), got["items"]

    # the last file's end address runs past the container: the rest of the container is its bytes
    short = tmp / "short.t64"
    short.write_bytes(t64([(b"CODE", 0xC000, 0xC000 + len(CODE) + 99, CODE)]))
    assert [i["data"] for i in media.items(str(short))["items"]] == [CODE]

    # a header that counts no entry in use, and one that counts no entry at all: VICE reads one
    for slots, used in ((30, 0), (1, 0)):
        p = tmp / f"zero-{slots}.t64"
        p.write_bytes(t64([(b"GAME", 0x0801, 0x0801 + len(BASIC), BASIC)], slots=slots, used=used))
        assert [i["label"] for i in media.items(str(p))["items"]] == ["GAME"], slots

    # the older signature VICE takes, a free entry, and a frozen machine in place of a file
    p = tmp / "old.t64"
    blob = bytearray(t64([(b"GAME", 0x0801, 0x0801 + len(BASIC), BASIC), (b"FREE", 0, 0, b""),
                          (b"FROZEN", 0, 0, CODE)], magic=b"C64 tape image file"))
    blob[64 + 32] = 0                    # entry 1 free
    blob[64 + 64] = 3                    # entry 2 a C64S memory snapshot
    p.write_bytes(bytes(blob))
    items = media.items(str(p))["items"]
    assert [i["label"] for i in items] == ["GAME", "FROZEN"], items
    assert items[1]["load"] is None and "memory snapshot" in items[1]["problem"], items[1]

    bad = tmp / "bad.t64"
    bad.write_bytes(b"not a tape at all".ljust(96, b"\0"))
    r = subprocess.run([sys.executable, os.path.join(HERE, "media.py"), bad], capture_output=True, text=True)
    assert r.returncode and "not a T64" in r.stderr, r.stderr

    # the tool lists it
    out = run("c64/media.py", good)
    assert "a tape, 2 items" in out and "GAME" in out and f"{len(BASIC)} bytes at $0801" in out, out

    # through the ledger: a C64 game whose listing holds the code
    g = tmp / "game"
    g.mkdir()
    game = {"platform": "c64", "tier": "silver", "created": "2099-01-01"}
    (g / "game.json").write_text(json.dumps(game))
    (g / "listing.json").write_text(json.dumps({"records": [{"a": 0xC000, "b": list(CODE)}]}))
    run("scripts/media.py", "scan", g, good)
    led = json.loads((g / "media.json").read_text())
    assert "unread" not in led["images"][0], led["images"]
    got = {i["label"]: i for i in led["items"]}
    assert (got["CODE"]["answer"], got["CODE"]["at"], got["CODE"]["load"]) == ("part", "$C000", "$C000"), got["CODE"]
    assert got["GAME"]["answer"] == "open" and got["GAME"]["bytes"] == len(BASIC), got["GAME"]

    print("ok - media.py: a .t64's files read with VICE's lengths (a $C3C6 end address, bytes after the last "
          "file, an end past the container, no entry counted in use), listed, and taken by the ledger")
    return 0


if __name__ == "__main__":
    sys.exit(main())
