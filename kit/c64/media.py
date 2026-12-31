#!/usr/bin/env python3
"""What a C64 game's media hold, item by item: the reader kit/scripts/media.py asks.

  items(path) -> {"what": ..., "items": [item, ...], "missing": n}

what is "disk side", "cartridge", "program file" or "tape"; missing counts the sectors the disk's
allocation map marks as used that no file holds and that the image lacks or cannot read (a
format of the game's own). Each item is a dict:

  label    how a person names it: a file's name as the directory shows it, up to its first
           shifted space ($A0), with printable PETSCII as it is and any other byte as {hex}
           (as kit/c64/loads.py writes the names the game asks for); "chain from track 17,
           sector 1" for a file no directory names; "track 17, sectors 3-7"
           for sectors no file holds; "bank 3" for a cartridge's bank; a tape file's name
           without the spaces that pad it, "NAME (header)" for what its header carries after
           the name, "pulses 52187-60000" for a stretch of tape the kit cannot decode
  place    where it is: {"file": label, "type": "PRG", "track": t, "sector": s},
           the same with "type": "chain" for a file no directory names, and "key": "$FF" where
           each of its bytes, links included, is EORed with that constant;
           {"track": 17, "sectors": [3, 7]}, {"bank": 3}, {"file": label, "type": "program",
           "pulse": n} (n the first pulse of a tape file's first byte, counted from the tape's
           start), {"pulses": [first, last]}, or {"file": label, "type": "PRG", "entry": n} (n
           the entry's place in a .t64's directory, from 0)
  load     the address it says it loads at: a file's first two bytes, a bank's lowest chip's,
           the one in a tape file's header or a .t64's directory entry, $033C for a header (None for sectors, a stretch
           of tape, and a SEQ, USR or data file)
  data     its bytes as they reach memory: a PRG without its two-byte address
  raw      its bytes on the medium, which the ledger hashes
  problem  why it cannot be read whole (a decoy's chain that leaves the disk), or absent
  blank    True for a bank of one value throughout
  pieces   [(None, bytes)]: for a run of sectors no file holds, each sector, which the ledger
           looks for in the listings on its own, since a fast loader keeps its sectors in an
           order of its own (#985)

  sectors(path, track, first, last) -> the bytes of a run of sectors, for a traced item

A .d64 or .g64 (kit/c64/disk.py): every directory entry whose chain starts on the disk,
scratched ones too, then the files that the sectors in use outside the directory make when each
one's link is followed (a fast loader's own, #1384), then each run of the consecutive sectors left
on a track (what a game reads with the drive's block commands). A chain in or out of the directory
that holds only with every byte EORed with one constant is read that way (#1395). A side of a SCUMM
game the kit knows (kit/scumm/game.py) has an item for each room, costume, script and sound its index
names instead of the chains, side 2 through the side 1 in the same folder. A sector the 1541's DOS cannot read is in no item: a disk the game reads in a format
of its own needs a log of what the drive reads. A .crt (kit/c64/crt.py): every bank. A .prg,
or a .p00 (a PRG behind a 26-byte header): the file. A .tap (kit/c64/tap.py): every file in
the KERNAL's own format, a header that carries more than spaces after its name as an item of its
own, every block in a turbo format of that module's table, and every other stretch of 32 pulses
or more that is not a tone as an item of no bytes with "problem" saying so: a loader's own fast
format the table does not hold, to be answered by hand. A .t64 (a tape's files, copied into one
container by an emulator): every directory entry in use, read as VICE reads it. Many .t64 files
carry a wrong end address ($C3C6 whatever the size), so a file's length is the distance to the
next file's bytes, and the last file's the rest of the container when its end address runs past
it. A .t64 holds files and nothing else: what a turbo loader keeps on the tape outside the
KERNAL's files is not in it, and the original .tap is the medium to answer.

  python3 kit/c64/media.py <image>     the items, one a line
"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import disk as disk_mod   # noqa: E402
import crt as crt_mod     # noqa: E402
import tap as tap_mod     # noqa: E402

KINDS = {0: "DEL", 1: "SEQ", 2: "PRG", 3: "USR", 4: "REL"}


def petscii(raw):
    """A name as text: printable PETSCII as it is, any other byte as {hex} (kit/c64/loads.py)."""
    return "".join(chr(b) if 0x20 <= b <= 0x5F else f"{{{b:02X}}}" for b in raw)


def runs(numbers):
    """[[first, last]] of a sorted list of whole numbers, consecutive ones joined."""
    out = []
    for n in numbers:
        if out and n == out[-1][1] + 1:
            out[-1][1] = n
        else:
            out.append([n, n])
    return out


def scumm_items(path):
    """(items, sectors, side) of a side of a SCUMM game (kit/scumm/game.py): what its index names,
    a resource an item, and the sectors that hold them; None for any other disk."""
    sys.path.insert(0, os.path.join(os.path.dirname(HERE), "scumm"))
    import game as scumm_game
    found = scumm_game.identify(path)
    if not found:
        return None
    g, side = found
    order = [(t, s) for t in range(1, 36) for s in range(disk_mod.SPT[t])]
    out, used = [], set()
    for a, b, label in g.layout(side):
        t, s = order[a // 256]
        raw = bytes(g.sides[side].blob[a:b])
        out.append({"label": label, "place": {"track": t, "sector": s, "offset": a % 256}, "load": None,
                    "data": raw, "raw": raw})
        used.update(order[a // 256:(b + 255) // 256])
    return out, used, side


def disk_items(path):
    d = disk_mod.Disk(path)
    scumm = scumm_items(path)
    out, seen, keyed = [], set(), {} if scumm else d.keyed_files()
    if scumm:
        out, seen = scumm[0], set(scumm[1])
    for e in d.directory() if not scumm or scumm[2] == 1 else []:      # side 2 has no directory
        if not e["track"]:
            continue                                   # a separator: an entry with no sectors
        raw_name = e["name"].encode("latin-1").split(b"\xa0")[0]
        kind = KINDS.get(e["type"] & 7, f"type {e['type']:02X}")
        key = keyed.get((e["track"], e["sector"]), 0)
        sectors, problem = d.follow(e["track"], e["sector"], key)
        raw = d.payload(sectors, key)
        plain = bytes(b ^ key for b in raw)
        item = {"label": petscii(raw_name), "place": {"file": petscii(raw_name), "type": kind,
                                                       "track": e["track"], "sector": e["sector"]},
                "raw": raw}
        if key:
            item["place"]["key"] = f"${key:02X}"
        if kind == "PRG" and len(raw) >= 2:
            item["load"], item["data"] = plain[0] | plain[1] << 8, plain[2:]
        else:
            item["load"], item["data"] = None, plain
        if problem:
            item["problem"] = problem
        if not e["type"] & 0x80:
            item["problem"] = (item.get("problem", "") + "; " if item.get("problem") else "") + "scratched"
        out.append(item)
        seen.update(sectors)
    loose, by_track, missing = [], {}, 0
    bam = d.sectors[(18, 0)]
    for t in range(1, 36):
        for s in range(disk_mod.SPT[t]):
            if scumm and scumm[2] == 2:
                used = any(d.sectors.get((t, s), b""))          # and no map: its track 18 is the game's data
            else:
                used = not (bam[4 * t + 1 + s // 8] >> (s % 8)) & 1
            if not used or t == 18 and not (scumm and scumm[2] == 2) or (t, s) in seen:
                continue
            if (t, s) in d.sectors and (t, s) not in d.bad:
                loose.append((t, s))
            else:
                missing += 1
    chains = [] if scumm else d.chains(loose)           # a SCUMM disk links no sectors
    for key, chain in chains:
        (t, s), raw = chain[0], d.payload(chain, key)
        plain = bytes(b ^ key for b in raw)
        name = f"chain from track {t}, sector {s}"
        item = {"label": name, "place": {"file": name, "type": "chain", "track": t, "sector": s}, "raw": raw}
        if key:
            item["place"]["key"] = f"${key:02X}"
        load = plain[0] | plain[1] << 8
        if load + len(plain) - 2 <= 0x10000:          # two bytes that can be an address, as a PRG's
            item["load"], item["data"] = load, plain[2:]
        else:
            item["load"], item["data"] = None, plain
        out.append(item)
    held = {ts for _, chain in chains for ts in chain}
    for t, s in loose:
        if (t, s) not in held:
            by_track.setdefault(t, []).append(s)
    for t in sorted(by_track):
        for a, b in runs(sorted(by_track[t])):
            raw = b"".join(bytes(d.sectors[(t, s)]) for s in range(a, b + 1))
            label = f"track {t}, sector {a}" if a == b else f"track {t}, sectors {a}-{b}"
            out.append({"label": label, "place": {"track": t, "sectors": [a, b]}, "load": None,
                        "data": raw, "raw": raw,
                        "pieces": [(None, bytes(d.sectors[(t, s)])) for s in range(a, b + 1)]})
    return {"what": "disk side", "items": out, "missing": missing}


def crt_items(path):
    info = crt_mod.info(path)
    out = []
    for n in sorted(info["banks"]):
        chips = sorted(info["banks"][n])
        raw = b"".join(data for _, data in chips)
        item = {"label": f"bank {n}", "place": {"bank": n}, "load": chips[0][0], "data": raw, "raw": raw}
        if raw and len(set(raw)) == 1:
            item["blank"] = True
        out.append(item)
    return {"what": "cartridge", "items": out}


def program_items(path):
    with open(path, "rb") as f:
        blob = f.read()
    name = os.path.basename(path)
    if path.lower().endswith(".p00"):
        if not blob.startswith(b"C64File\0") or len(blob) < 28:
            sys.exit(f"{path}: not a PC64 file (expected C64File at the start)")
        name, blob = petscii(blob[8:24].split(b"\0")[0]), blob[26:]
    if len(blob) < 2:
        sys.exit(f"{path}: too short to hold a load address")
    return {"what": "program file", "items": [{"label": name, "place": {"file": name, "type": "PRG"},
                                               "load": blob[0] | blob[1] << 8, "data": blob[2:], "raw": blob}]}


T64_MAGIC = (b"C64 tape image file", b"C64S tape file", b"C64S tape image file")   # VICE's tape/t64.c


def t64_items(path):
    """Every directory entry of a .t64 that is in use, as VICE's tape/t64.c reads it: a 64-byte
    header (the count of entries at $22, of those in use at $24, each 0 read as 1), then an entry
    of 32 bytes each (its type at +0, 0 free, 1 a file; the load and end address at +2 and +4;
    where its bytes start in the container at +8; its name at +16, padded with spaces)."""
    with open(path, "rb") as f:
        blob = f.read()
    if not blob.startswith(T64_MAGIC) or len(blob) < 64:
        sys.exit(f"{path}: not a T64 (expected one of {', '.join(m.decode() for m in T64_MAGIC)} at the start)")
    word = lambda at: blob[at] | blob[at + 1] << 8
    slots, used = max(word(0x22), 1), max(word(0x24), 1)
    entries = []
    for n in range(min(slots, used)):
        e = blob[0x40 + 32 * n:0x60 + 32 * n]
        if len(e) < 32 or e[0] == 0:
            continue
        name = petscii(e[16:32].rstrip(b"\x20\xa0"))
        start = int.from_bytes(e[8:12], "little")
        entries.append({"n": n, "type": e[0], "load": word(0x40 + 32 * n + 2),
                        "size": (word(0x40 + 32 * n + 4) - word(0x40 + 32 * n + 2)) & 0xFFFF,
                        "start": start, "name": name})
    by_start = sorted(entries, key=lambda e: e["start"])
    for e, nxt in zip(by_start, by_start[1:] + [None]):
        room = (nxt["start"] if nxt else len(blob)) - e["start"]
        e["size"] = room if nxt or e["size"] > room else e["size"]
    out = []
    for e in entries:
        raw = blob[e["start"]:e["start"] + max(e["size"], 0)]
        item = {"label": e["name"], "place": {"file": e["name"], "type": "PRG", "entry": e["n"]},
                "load": e["load"], "data": raw, "raw": raw}
        if e["type"] != 1:
            item["load"], item["problem"] = None, f"entry type {e['type']}, a memory snapshot rather than a file"
        elif e["start"] >= len(blob) or e["size"] <= 0:
            item["problem"] = "its bytes lie outside the container"
        out.append(item)
    return out


def sectors(path, track, first, last):
    """The bytes of sectors first..last of a track on a .d64 or .g64, as the drive's block
    commands read them: what kit/scripts/media.py's `trace` lists when the game reads or writes
    sectors that no file holds and the disk's map marks free. Exits on an image that is not a
    disk, and on a sector the image lacks or cannot read."""
    if not path.lower().endswith((".d64", ".g64")):
        sys.exit(f"{path}: only a disk (.d64 or .g64) has sectors to trace")
    d = disk_mod.Disk(path)
    out = bytearray()
    for s in range(first, last + 1):
        if (track, s) not in d.sectors or (track, s) in d.bad:
            sys.exit(f"{path}: track {track}, sector {s} is not on the image, or cannot be read")
        out += d.sectors[(track, s)]
    return bytes(out)


def items(path):
    """What one image holds; for an image the kit cannot read yet, no items and "unread", why."""
    low = path.lower()
    if low.endswith((".d64", ".g64")):
        return disk_items(path)
    if low.endswith(".crt"):
        return crt_items(path)
    if low.endswith((".prg", ".p00")):
        return program_items(path)
    if low.endswith(".tap"):
        return {"what": "tape", "items": tap_mod.read(path)}
    if low.endswith(".t64"):
        return {"what": "tape", "items": t64_items(path)}
    return {"what": "image", "items": None,
            "unread": f"the kit has no reader for a {os.path.splitext(low)[1] or 'file'} yet"}


def main():
    if len(sys.argv) != 2 or sys.argv[1] in ("-h", "--help"):
        print(__doc__)
        return 0
    got = items(sys.argv[1])
    if got.get("unread"):
        print(f"{sys.argv[1]}: {got['unread']}")
        return 0
    its = got["items"]
    print(f"{sys.argv[1]}: a {got['what']}, {len(its)} items"
          + (f", {got['missing']} used sectors it cannot read" if got.get("missing") else ""))
    for it in its:
        at = f" at ${it['load']:04X}" if it.get("load") is not None else ""
        print(f"  {it['label']:<24} {len(it['data']):6} bytes{at}" + (f"  ({it['problem']})" if it.get("problem") else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
