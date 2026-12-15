#!/usr/bin/env python3
"""Make each part's snapshot from the cassette, for listing.py.

  tape_snapshots.py --tape <image.tap>

Reads the cassette's turbo blocks with graphics_catalogue.tape_parts and writes
parts/<part>/work/tape.vsf: a minimal VICE snapshot (header and a C64MEM module) whose 64 KB
are the part's listing.json bytes with every byte the tape loads laid over them, so bytes the
tape does not load (screen RAM, some zero page) keep the listing's. It also writes
parts/<part>/work/tape-known.bin, one byte per address, 1 where the tape loads it. Then:

  python3 kit/scripts/listing.py games/c64/a-view-to-a-kill/parts/<part> \\
      games/c64/a-view-to-a-kill/parts/<part>/work/tape.vsf

Both files stay in the gitignored work/ folders. Pure Python, no packages.
"""
import importlib.util, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
MAGIC = b"VICE Snapshot File\x1a"


def catalogue():
    spec = importlib.util.spec_from_file_location("graphics_catalogue", os.path.join(HERE, "graphics_catalogue.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def snapshot(mem):
    head = (MAGIC + bytes([2, 0]) + b"C64SC".ljust(16, b"\0")).ljust(37, b"\0")
    body = bytes(4) + bytes(mem)
    module = b"C64MEM".ljust(16, b"\0") + bytes([0, 0]) + (22 + len(body)).to_bytes(4, "little") + body
    return head + module


def main():
    if len(sys.argv) != 3 or sys.argv[1] != "--tape":
        sys.exit(__doc__)
    g = catalogue()
    parts = g.tape_parts(sys.argv[2])
    for part in g.PARTS:
        loaded, known = parts[part]
        mem = bytearray(65536)
        for r in json.load(open(os.path.join(HERE, "parts", part, "listing.json")))["records"]:
            for i, v in enumerate(r.get("b") or []):
                mem[(r["a"] + i) & 0xFFFF] = v
        for a in range(65536):
            if known[a]:
                mem[a] = loaded[a]
        work = os.path.join(HERE, "parts", part, "work")
        os.makedirs(work, exist_ok=True)
        open(os.path.join(work, "tape.vsf"), "wb").write(snapshot(mem))
        open(os.path.join(work, "tape-known.bin"), "wb").write(bytes(known))
        print(part, sum(1 for k in known if k), "bytes from the tape")


if __name__ == "__main__":
    main()
