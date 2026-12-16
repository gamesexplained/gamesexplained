#!/usr/bin/env python3
"""Holds the C64 version tab (c64.html) to both games' listings: every instruction it quotes
is the one at that address, every link into the Commodore 64 game's Source pages names a
label or an address that part has, the numbers the page gives for the scroll, the maps and
the attack lists are the ones the listings give, and the scroll steps it replays add up to
what the page says. Run from anywhere: python3 games/spectrum/r-type/test_c64_page.py"""
import html
import json
import re
import struct
import sys
from pathlib import Path

GAME = Path(__file__).resolve().parent
ROOT = GAME.parents[2]
C64 = ROOT / "games" / "c64" / "r-type"
PAGE = (GAME / "c64.html").read_text(encoding="utf-8")
fails = []


def check(ok, what):
    if not ok:
        fails.append(what)


def listing(folder, part):
    L = json.loads((folder / "parts" / part / "listing.json").read_text(encoding="utf-8"))
    mem, recs = {}, {}
    for r in L["records"]:
        recs[r["a"]] = r
        for i, b in enumerate(r.get("b", [])):
            mem[r["a"] + i] = b
    return mem, recs


def labels(folder, part):
    S = json.loads((folder / "parts" / part / "symbols.json").read_text(encoding="utf-8"))
    return {s["name"]: s["address"] for s in S["symbols"]}, S


def norm(op, rec):
    """An operand as the page writes it: a label the listing gives becomes its address."""
    op = op or ""
    if rec.get("oa") is not None:
        op = re.sub(r"(?<![$0-9A-Za-z_])[A-Za-z_][A-Za-z0-9_]*", lambda m: m.group(0) if m.group(0).lower() in ("a", "b", "c", "d", "e", "h", "l", "x", "y", "hl", "de", "bc", "ix", "iy", "sp", "af", "z", "nz", "nc") else f"${rec['oa']:04X}", op)
    return op.replace(" ", "").lower()


# 1. The quoted code: each line "$ADDR  mnemonic operand" is that instruction in that part's listing
blocks = re.findall(r'<pre data-game="(\w+)" data-part="([\w-]+)">(.*?)</pre>', PAGE, re.S)
check(len(blocks) == 2, f"two quoted listings, found {len(blocks)}")
lines_checked = 0
for game, part, body in blocks:
    folder = GAME if game == "spectrum" else C64
    _, recs = listing(folder, part)
    text = html.unescape(re.sub(r"<[^>]+>", "", body))
    for ln in text.splitlines():
        m = re.match(r"\$([0-9A-F]{4})\s+(\w+)\s*([^;]*?)\s*(;.*)?$", ln)
        if not m:
            continue
        a, mn, op = int(m.group(1), 16), m.group(2), m.group(3)
        r = recs.get(a)
        lines_checked += 1
        if not r or r.get("t") != "code":
            fails.append(f"{game} {part} ${a:04X}: no instruction there")
            continue
        check(r.get("m") == mn, f"{game} ${a:04X}: the page has {mn}, the listing {r.get('m')}")
        check(norm(r.get("o"), r) == op.replace(" ", "").lower(), f"{game} ${a:04X}: the page has '{op}', the listing '{r.get('o')}'")
check(lines_checked >= 50, f"only {lines_checked} quoted lines found")

# 2. Every link into the Commodore 64 game's listings names a label or an address of that part
c64_labels = {}
for m in re.finditer(r'href="\.\./\.\./c64/r-type/source(?:-([\w-]+))?\.html#(\w+)"', PAGE):
    part, name = m.group(1) or "game", m.group(2)
    if part not in c64_labels:
        c64_labels[part] = (labels(C64, part)[0], listing(C64, part)[1])
    names, recs = c64_labels[part]
    ok = name in names or (re.fullmatch(r"[0-9A-F]{4}", name) and int(name, 16) in recs)
    check(ok, f"link to the C64's {part} listing at #{name}: no such label or address")
for m in re.finditer(r'href="\.\./\.\./c64/r-type/([\w-]+\.html)(?:#([\w-]+))?"', PAGE):
    f, anchor = m.groups()
    if f.startswith("source"):
        continue
    src = C64 / f
    check(src.exists(), f"link to the C64's {f}: no such page")
    if src.exists() and anchor:
        check(f'id="{anchor}"' in src.read_text(encoding="utf-8"), f"link to the C64's {f}#{anchor}: no such section")

# 3. The scroll: the C64 starts at column $27 and stops at stage 1's end column, a pixel every
# second frame; the Spectrum's steps, replayed from the page, add up to what it says
gmem, grecs = listing(C64, "game")
gnames, _ = labels(C64, "game")
check(grecs[0x1544]["o"] == "#$27" and grecs[0x1546].get("oa") == 0x0201, "the C64's scroll starts at column $27 ($1544)")
end = gmem[gnames["stage_end_column_lo"]] | gmem[gnames["stage_end_column_hi"]] << 8
cols = end - 0x9A00 - 0x27
check(cols * 8 == 3232, f"C64 stage 1 scrolls {cols * 8} pixels, the page says 3,232")
check("3,232" in PAGE and "6,464 frames" in PAGE and "129 seconds" in PAGE, "the C64's 3,232 pixels, 6,464 frames and 129 seconds")
check(cols * 16 == 6464 and round(cols * 16 / 50) == 129, "6,464 frames is 129 seconds")
steps = re.search(r"const STEPS = '([0-9a-z]+)';", PAGE).group(1)
d = [int(c, 36) for c in steps]
check(len(d) == 2937 and sum(d) == 11105, f"{len(d)} steps in {sum(d)} frames, the page says 2,937 and 11,105")
check(round(sum(d) / 50) == 222 and f"{sum(d) / len(d):.2f}" == "3.78", "222 seconds, 3.78 frames a step")
hist = {k: sum(1 for x in d if x == k) for k in set(d)}
groups = {"1 or 2": hist.get(1, 0) + hist.get(2, 0), "3": hist.get(3, 0), "4": hist.get(4, 0), "5": hist.get(5, 0),
          "6": hist.get(6, 0), "7 to 10": sum(v for k, v in hist.items() if k >= 7)}
for k, v in groups.items():
    check(f"<tr><td>{k}</td><td class=\"n\">{v:,}</td></tr>" in PAGE, f"the steps table's row {k}: {v:,}")
check(max(d) <= 10, "a step of more than 10 frames, outside the table")
# the map behind the C64's strip is 444 columns of 8 pixels, so the strip's last view, 3,232
# pixels on from x = 8 and 304 wide, stays inside it
png = (C64 / "reference" / "maps" / "stage-1.png").read_bytes()
w, h = struct.unpack(">II", png[16:24])
check((w, h) == (3552, 152) and 8 + 3232 + 304 <= w, f"the C64 stage 1 map is {w} by {h}")
# the Spectrum's strip: 107 map columns of 32 pixels, the view 240 wide from x = 240
check(240 + 2937 + 240 <= 107 * 32, "the Spectrum's strip runs past its map")

# 4. The maps table: level 1's map and tiles, stage 1's list and blocks, and the tiles drawn upside down
zl1, _ = listing(GAME, "level-1")
zn1, _ = labels(GAME, "level-1")
base = zl1[0xC4BC] | zl1[0xC4BD] << 8
check(base == zn1["l1_map"] and base + 107 * 5 <= max(zl1), "level 1's map is 107 columns from l1_map")
check(zn1["l1_map"] - zn1["l1_tiles"] == 22 * 144, "level 1 has 22 tiles of 144 bytes below its map")
top = [zl1[base + n * 5] for n in range(107)]
check(sum(1 for v in top if v & 0x80) == 53, "53 of level 1's top tiles drawn upside down")
cm1, _ = listing(C64, "level-1")
cn1, _ = labels(C64, "level-1")
a, n = cn1["block_list"], 0
while cm1[a] != 0xFF:
    a += 5 if cm1[a] & 0x80 else 3
    n += 1
check(n == 98 and a + 1 - cn1["block_list"] == 311, f"stage 1's block list: {n} entries, {a + 1 - cn1['block_list']} bytes")
check(cn1["block_list"] - cn1["map_blocks"] == 912, "stage 1's 20 blocks take 912 bytes")
check(cn1["stage_colours"] - cn1["stage_chars"] == 192 * 8, "stage 1's 192 characters")

# 5. The attack lists: the Spectrum's aliens from the start of each level to the command that
# ends it, and the C64's entries in each stage's script
want = {1: (227, 137), 2: (248, 240), 3: (50, 55), 4: (203, 152), 5: (207, 187), 6: (112, 292), 7: (213, 503), 8: (33, 199)}
for lv, (zx, c64) in want.items():
    zm, _ = listing(GAME, f"level-{lv}")
    a, aliens = zm[0xC4B4] | zm[0xC4B5] << 8, 0
    while zm.get(a, 0xFF) != 0xFF:
        if zm[a + 2] == 0x63:
            if zm[a + 3] == 5:
                break
        else:
            aliens += 1
        a += 5
    check(aliens == zx, f"Spectrum level {lv}: {aliens} aliens, the page says {zx}")
    names, S = labels(C64, f"level-{lv}")
    cm, _ = listing(C64, f"level-{lv}")
    st = names["stage_script"]
    said = re.search(r"(\d+) pairs", next(c["text"] for c in S["comments"] if c["address"] == st))
    if said:
        count = int(said.group(1))
    else:
        a, count = st, 0
        while not (cm[a] == 0 and cm[a + 1] == 0):
            count += 1
            if cm[a + 1] >= 0x80 and cm[a + 1] not in (0xFE, 0xFF):
                break
            a += 2
    check(count == c64, f"C64 stage {lv}: {count} script entries, the page says {c64}")
    check(f'<tr><td>{lv}</td><td class="n">{zx}</td><td class="n">{c64}</td></tr>' in PAGE, f"the attack table's row for level {lv}")

if fails:
    print("test_c64_page: " + str(len(fails)) + " failed\n  " + "\n  ".join(fails))
    sys.exit(1)
print(f"ok: {lines_checked} quoted instructions, {sum(1 for _ in re.finditer('c64/r-type/source', PAGE))} links into the C64's listings, "
      "the scroll, the maps and the attack lists")
