#!/usr/bin/env python3
"""The media ledger (kit/scripts/media.py) on a made-up disk and cartridge.

The disk holds an engine whose bytes the game's listing holds, two levels with the same bytes
under two names, a boot program, and a sector the disk's map marks as used that no file holds.
The scan must list each once, answer the engine as the part, keep every answer on a second scan,
and the rules must hold a new Silver game to an answer for every item while an older one only
shows what is open. The cartridge's blank bank answers itself; a 1581 disk is listed as unread.
"""
import json
from pathlib import Path
import random
import struct
import subprocess
import sys
import tempfile
import unittest

KIT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KIT / 'scripts'))
sys.path.append(str(KIT / 'c64'))       # after the kit's scripts: both have a media.py
import media as M  # noqa: E402
import disk  # noqa: E402

ENGINE = bytes((i * 37 + 11) & 255 for i in range(600))
LEVEL = bytes((i * 91 + 5) & 255 for i in range(300))
BOOT = b"\x01\x08\x0b\x08\x0a\x00\x9e\x32\x30\x36\x31\x00\x00\x00"
STRAY = bytes((i * 13) & 255 for i in range(256))


def write_d64(path, files, stray):
    """files: [(name, load, data)] on tracks 17 down, one entry each; stray: (track, sector, bytes),
    or a list of them."""
    S = {(t, s): bytearray(256) for t in range(1, 36) for s in range(disk.SPT[t])}
    bam = S[(18, 0)]
    bam[0:4] = bytes([18, 1, 0x41, 0])
    for t in range(1, 36):
        n = disk.SPT[t]
        bits = (1 << n) - 1
        bam[4 * t:4 * t + 4] = bytes([n, bits & 255, bits >> 8 & 255, bits >> 16 & 255])

    def use(t, s):
        bam[4 * t] -= 1
        bam[4 * t + 1 + s // 8] &= ~(1 << (s % 8)) & 255
    use(18, 0); use(18, 1)
    bam[0x90:0xA0] = b"TEST".ljust(16, b"\xa0")
    S[(18, 1)][0:2] = bytes([0, 255])
    track = 17
    for i, (name, load, data) in enumerate(files):
        blob = bytes([load & 255, load >> 8]) + data
        chunks = [blob[p:p + 254] for p in range(0, len(blob), 254)]
        for s, c in enumerate(chunks):
            use(track, s)
            last = s == len(chunks) - 1
            S[(track, s)][0:2] = bytes([0, len(c) + 1]) if last else bytes([track, s + 1])
            S[(track, s)][2:2 + len(c)] = c
        e = bytearray(32)
        e[2], e[3], e[4] = 0x82, track, 0
        e[5:21] = name.ljust(16, b"\xa0")
        e[30] = len(chunks)
        S[(18, 1)][i * 32:i * 32 + 32] = e
        track -= 1
    for t, s, b in stray if isinstance(stray, list) else [stray]:
        use(t, s)
        S[(t, s)][:] = b
    with open(path, "wb") as f:
        for t in range(1, 36):
            for s in range(disk.SPT[t]):
                f.write(S[(t, s)])


def write_crt(path, banks):
    head = bytearray(b"C64 CARTRIDGE   " + struct.pack(">IHHBB", 0x40, 0x0100, 19, 0, 0) + bytes(6))
    head += b"TEST".ljust(32, b"\0")
    body = b"".join(b"CHIP" + struct.pack(">IHHHH", 16 + len(d), 0, n, 0x8000, len(d)) + d
                    for n, d in banks)
    Path(path).write_bytes(bytes(head) + body)


def run(*args, ok=True):
    r = subprocess.run([sys.executable, str(KIT / 'scripts' / 'media.py'), *map(str, args)],
                       capture_output=True, text=True)
    if ok and r.returncode:
        raise AssertionError(f"media.py {' '.join(map(str, args))}\n{r.stdout}{r.stderr}")
    return r


class Ledger(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.g = self.tmp / 'game'
        self.g.mkdir()
        self.game = {"platform": "c64", "tier": "silver", "created": "2099-01-01"}
        (self.g / 'game.json').write_text(json.dumps(self.game))
        (self.g / 'listing.json').write_text(json.dumps({"records": [{"a": 0x1000, "b": list(ENGINE)}]}))
        self.d64 = self.tmp / 'side one.d64'
        write_d64(self.d64, [(b"BOOT", 0x0801, BOOT), (b"ENGINE", 0x1000, ENGINE),
                             (b"LEVEL01", 0x4000, LEVEL), (b"LEVEL02", 0x4000, LEVEL)], (20, 5, STRAY))

    def items(self):
        return {i["label"]: i for i in json.loads((self.g / 'media.json').read_text())["items"]}

    def test_scan_answer_and_rules(self):
        run('scan', self.g, f'side1={self.d64}')
        led = json.loads((self.g / 'media.json').read_text())
        self.assertEqual(led["images"][0]["name"], "side1")
        self.assertEqual(led["images"][0]["file"], "side one.d64")        # the name, never a path
        it = self.items()
        self.assertEqual(sorted(it), ["BOOT", "ENGINE", "LEVEL01", "track 20, sector 5"])
        self.assertEqual((it["ENGINE"]["answer"], it["ENGINE"]["at"], it["ENGINE"]["matched"]),
                         ("part", "$1000", len(ENGINE)))
        self.assertNotIn("part", it["ENGINE"])                             # a game of one load
        self.assertEqual(it["LEVEL01"]["also"], ["side1: LEVEL02"])
        self.assertEqual((it["LEVEL01"]["load"], it["LEVEL01"]["bytes"]), ("$4000", len(LEVEL)))
        self.assertEqual(it["track 20, sector 5"]["answer"], "open")
        self.assertTrue(any("open item" in p for p in M.problems(str(self.g), self.game)))
        old = dict(self.game, created="2026-01-01")
        self.assertEqual(M.problems(str(self.g), old), [])                # an older game shows them only

        run('answer', self.g, 'LEVEL*', 'data', '--why', 'a level the engine loads at $4000')
        run('answer', self.g, 'BOOT', 'loader')
        self.assertTrue(any("loader with no why" in p for p in M.problems(str(self.g), self.game)))
        run('answer', self.g, 'BOOT', 'loader', '--why', 'the BASIC line that starts the engine')
        run('answer', self.g, 'track *', 'unused', '--why', 'the game loads every file by name')
        self.assertEqual(M.problems(str(self.g), self.game), [])
        self.assertNotEqual(run('answer', self.g, 'NOTHING*', 'data', ok=False).returncode, 0)
        part = run('answer', self.g, 'LEVEL', 'data', ok=False)            # part of a label (#1437)
        self.assertIn("'*LEVEL*' matches 'LEVEL01'", part.stderr)
        self.assertNotEqual(run('answer', self.g, 'BOOT', 'part', '--part', 'x', ok=False).returncode, 0)

        before = (self.g / 'media.json').read_text()
        run('scan', self.g, f'side1={self.d64}')
        self.assertEqual((self.g / 'media.json').read_text(), before)      # every answer kept

        s = M.summary(str(self.g))
        self.assertEqual((s["files"], s["runs"], s["count"]["part"], s["count"]["open"]), (3, 1, 1, 0))
        import build
        row = build.media_row(str(self.g))
        self.assertIn("Counting each copy once, the disk side holds 3 files and 1 run of sectors", row)
        self.assertIn("1 is in the listings", row)

        led = json.loads(before)
        led["items"][0]["answer"] = "maybe"
        led["images"][0]["file"] = "/home/someone/side one.d64"
        (self.g / 'media.json').write_text(json.dumps(led))
        found = " ".join(M.problems(str(self.g), self.game))
        self.assertIn("not one of", found)
        self.assertIn("keep the file's name only", found)

    def test_files_no_directory_names(self):
        """A fast loader's own files: chains of sectors no directory entry names, plain and EORed
        with $FF (#1384), and a directory's file whose bytes and links are EORed with $FF (#1395)."""
        def chain(blob, at, key=0):
            parts = [blob[p:p + 254] for p in range(0, len(blob), 254)]
            out = []
            for i, c in enumerate(parts):
                link = (0, len(c) + 1) if i == len(parts) - 1 else at[i + 1]
                out.append((*at[i], bytes(b ^ key for b in bytes(link) + c).ljust(256, b"\x33")))
            return out
        tune = bytes(random.Random(5).choices(range(256), k=1000))
        hidden = b"\x00\x50" + bytes((i * 59 + 3) & 255 for i in range(700))
        stray = (chain(b"\x00\x10" + ENGINE, [(21, 3), (21, 9), (22, 1)])
                 + chain(b"\x00\x60" + tune, [(24, 2), (24, 12), (24, 5), (25, 0)], 0xFF)
                 + chain(hidden + bytes(200), [(17, 0), (30, 4), (30, 9), (31, 1)], 0xFF)
                 + [(20, 5, STRAY)])
        # START is one sector under the same constant, which SPRITES' four sectors establish
        stray += chain(b"\x00\xc0" + BOOT, [(16, 0)], 0xFF)
        write_d64(self.d64, [(b"SPRITES", 0x5000, b""), (b"START", 0xC000, b"")], stray)
        run('scan', self.g, f'side1={self.d64}')
        it = self.items()
        self.assertEqual(sorted(it), ["SPRITES", "START", "chain from track 21, sector 3", "chain from track 24, sector 2",
                                      "track 20, sector 5"])
        self.assertEqual((it["SPRITES"]["load"], it["SPRITES"]["bytes"], it["SPRITES"]["place"]["key"]), ("$5000", 900, "$FF"))
        self.assertEqual((it["START"]["load"], it["START"]["bytes"]), ("$C000", len(BOOT)))
        self.assertNotIn("problem", it["SPRITES"])
        plain, keyed = it["chain from track 21, sector 3"], it["chain from track 24, sector 2"]
        self.assertEqual((plain["answer"], plain["at"], plain["matched"], plain["load"]), ("part", "$1000", len(ENGINE), "$1000"))
        self.assertEqual((keyed["load"], keyed["bytes"], keyed["place"]["key"]), ("$6000", len(tune), "$FF"))
        self.assertEqual(M.summary(str(self.g))["files"], 4)
        run('answer', self.g, 'chain*', 'data', '--why', 'the fast loader reads it by its first sector')
        before = (self.g / 'media.json').read_text()
        run('scan', self.g, f'side1={self.d64}')
        self.assertEqual((self.g / 'media.json').read_text(), before)

    def test_noise_makes_no_chain(self):
        rnd = random.Random(1384)
        noise = [(t, s, bytes(rnd.choices(range(256), k=256))) for t in range(1, 36) if t != 18 for s in range(disk.SPT[t])]
        filler = [(t, s, b"\x4b" + b"\x01" * 255) for t, s, _ in noise]
        for stray in (noise, filler):
            write_d64(self.d64, [], stray)
            d = disk.Disk(str(self.d64))
            self.assertEqual([c for c in d.chains(d.unowned()) if len(c[1]) > 2 or c[0]], [])

    def test_silver_needs_a_ledger(self):
        self.assertTrue(M.problems(str(self.g), self.game))
        self.assertEqual(M.problems(str(self.g), dict(self.game, tier="bronze")), [])
        self.assertEqual(M.problems(str(self.g), dict(self.game, platform="zx")), [])   # no reader

    def test_cartridge_and_unread_image(self):
        crt = self.tmp / 'game.crt'
        write_crt(crt, [(0, ENGINE[:512]), (1, b"\xff" * 512)])
        d81 = self.tmp / 'game.d81'                 # a 1581's disk, which the C64 has no reader for
        d81.write_bytes(bytes(819200))
        r = run('scan', self.g, crt, d81)
        it = self.items()
        self.assertEqual(it["bank 0"]["answer"], "part")
        self.assertEqual((it["bank 1"]["answer"], it["bank 1"]["why"]), ("unused", "every byte holds $FF"))
        img = json.loads((self.g / 'media.json').read_text())["images"]
        self.assertEqual([i["name"] for i in img], ["game", "game-2"])
        self.assertIn("unread", img[1])
        self.assertIn("not listed", r.stdout)


SCORES = bytes((i * 29 + 3) & 255 for i in range(256))


class Traced(unittest.TestCase):
    """A high-score table the game writes with the drive's block commands to a sector the disk's
    map marks free is in no item a scan lists. `trace` adds it, a scan keeps it while its bytes
    are the same and opens it when they are not, and a sector a scan lists already is refused
    (#902)."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.g = self.tmp / 'game'
        self.g.mkdir()
        self.game = {"platform": "c64", "tier": "silver", "created": "2099-01-01"}
        (self.g / 'game.json').write_text(json.dumps(self.game))
        (self.g / 'listing.json').write_text(json.dumps({"records": [{"a": 0x1000, "b": list(ENGINE)}]}))
        self.d64 = self.tmp / 'side.d64'
        write_d64(self.d64, [(b"ENGINE", 0x1000, ENGINE)], (20, 5, STRAY))
        self.put(SCORES)
        run('scan', self.g, f'side1={self.d64}')
        run('answer', self.g, 'track 20*', 'unused', '--why', 'nothing reads it')

    def put(self, data):
        """The scores at track 18, sector 18, which the disk's map leaves free."""
        blob = bytearray(self.d64.read_bytes())
        at = (sum(disk.SPT[1:18]) + 18) * 256
        blob[at:at + 256] = data
        self.d64.write_bytes(bytes(blob))

    def items(self):
        return {i["label"]: i for i in json.loads((self.g / 'media.json').read_text())["items"]}

    def test_trace_scan_keeps_it_and_a_change_opens_it(self):
        self.assertNotIn("track 18, sector 18", self.items())
        why = 'the title writes one block from $67FF at $900C and the intro reads it back at $90A2'
        run('trace', self.g, f'side1={self.d64}', 18, 18, 'saved', '--why', why)
        t = self.items()["track 18, sector 18"]
        self.assertEqual((t["answer"], t["why"], t["traced"], t["bytes"], t["place"]),
                         ("saved", why, True, 256, {"track": 18, "sectors": [18, 18]}))
        self.assertEqual(M.problems(str(self.g), self.game), [])

        before = (self.g / 'media.json').read_text()
        run('scan', self.g, f'side1={self.d64}')
        self.assertEqual((self.g / 'media.json').read_text(), before)      # kept as it was

        self.put(SCORES[::-1])                                              # a new high score
        r = run('scan', self.g, f'side1={self.d64}')
        t = self.items()["track 18, sector 18"]
        self.assertEqual(t["answer"], "open")
        self.assertIn("bytes changed", t["why"])
        self.assertIn("is open again", r.stdout)

    def test_what_trace_refuses(self):
        self.assertIn("lists those sectors already",
                      run('trace', self.g, f'side1={self.d64}', 20, 5, 'saved', '--why', 'x', ok=False).stderr)
        self.assertIn("--why", run('trace', self.g, f'side1={self.d64}', 18, 18, 'saved', ok=False).stderr)
        other = self.tmp / 'other.d64'
        other.write_bytes(self.d64.read_bytes()[:-1] + b"\x01")
        self.assertIn("none of the images",
                      run('trace', self.g, other, 18, 18, 'saved', '--why', 'x', ok=False).stderr)


BLOB = random.Random(985).randbytes(4 * 254)     # what a fast loader reads to $6000


def loader_sectors(track, key):
    """BLOB as a fast loader keeps it: 254 bytes a sector after a two-byte header, the sectors in
    an order of its own, and every byte EORed with `key`."""
    order = [2, 0, 3, 1]                  # sector s holds the 254 bytes of chunk order[s]
    return [(track, s, bytes(b ^ key for b in bytes([0x4B, s]) + BLOB[254 * c:254 * c + 254]))
            for s, c in enumerate(order)]


class LoaderSectors(unittest.TestCase):
    """A run of sectors no file holds, stored in the loader's own order, as it is and EORed
    with one byte: the scan looks for each sector on its own and tries the 256 keys (#985)."""

    def test_sectors_found_one_at_a_time_and_through_a_key(self):
        tmp = Path(tempfile.mkdtemp())
        g = tmp / 'game'
        g.mkdir()
        (g / 'game.json').write_text(json.dumps({"platform": "c64"}))
        (g / 'listing.json').write_text(json.dumps({"records": [{"a": 0x1000, "b": list(ENGINE)},
                                                                 {"a": 0x6000, "b": list(BLOB)}]}))
        d64 = tmp / 'disk.d64'
        write_d64(d64, [(b"ENGINE", 0x1000, ENGINE)],
                  loader_sectors(21, 0) + loader_sectors(22, 0xC9) + [(20, 5, STRAY)])
        out = run('scan', g, d64).stdout
        it = {i["label"]: i for i in json.loads((g / 'media.json').read_text())["items"]}
        plain, keyed = it["track 21, sectors 0-3"], it["track 22, sectors 0-3"]
        for item in (plain, keyed):
            self.assertEqual(item["answer"], "open")        # a stray sector only hints
            self.assertGreaterEqual(item["near"]["matched"], len(BLOB))
        self.assertNotIn("key", plain["near"])
        self.assertEqual(keyed["near"]["key"], "$C9")
        self.assertIn("each EORed with $C9", out)
        self.assertNotIn("near", it["track 20, sector 5"])  # bytes no listing holds, under any key


if __name__ == '__main__':
    unittest.main()
