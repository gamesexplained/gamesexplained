#!/usr/bin/env python3
"""Draw every graphic of A View to a Kill from the five listings, for the Graphics tab.

  graphics_catalogue.py [--tape <image.tap>]

Reads parts/<part>/listing.json, draws each entry of CATALOGUE from the listing's bytes in the
colours the game's code sets for it, writes reference/graphics/<id>.png and puts the table rows
between the CATALOGUE markers of graphics.html. With --tape, also reads the cassette release
(its turbo blocks: pilot $61, sync $DE, first and end address, the bytes, a pulse over 400
cycles a 1 bit, most significant bit first), compares each entry's bytes with it and draws the
cassette's version of every entry whose bytes differ. Pure Python, no packages.
"""
import json, os, struct, sys, zlib, html

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "reference", "graphics")
PARTS = ["intro", "paris", "city-hall", "mine", "finale"]
PART_NAMES = {"intro": "Intro", "paris": "Paris", "city-hall": "City Hall", "mine": "The mine",
              "finale": "Finale"}
# The site's C64 palette (site/lib/c64.js).
PAL = ["000000", "ffffff", "813338", "75cec8", "8e3c97", "56ac4d", "2e2c9b", "edf171",
       "8e5029", "553800", "c46c71", "4a4a4a", "7b7b7b", "a9ff9f", "706deb", "b2b2b2"]
RGB = [bytes.fromhex(c) for c in PAL]
GAP = bytes((40, 40, 40))       # between frames on a sheet: darker than any C64 colour but black

# Entries whose bytes differ from the cassette's only where play rewrote them before the
# snapshot the listing was made from: the junction arrows and patched cells of the Paris map,
# and the animated characters of the mine (belts and hazards).
PLAY_CHANGES = {"paris-town-map", "mine-playfield-font"}

# ---------------------------------------------------------------- memory

def load_part(part):
    L = json.load(open(os.path.join(HERE, "parts", part, "listing.json")))
    m = bytearray(65536)
    for x in L["records"]:
        for i, v in enumerate(x.get("b") or []):
            m[(x["a"] + i) & 0xFFFF] = v
    return m


def tape_parts(path):
    """Each part's memory as the cassette loads it, from its turbo blocks."""
    sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "kit", "c64"))
    import tap
    bits = bytes(1 if w > 400 else 0 for w in tap.waves(open(path, "rb").read(), path))

    def byte(i):
        v = 0
        for k in range(8):
            v = v << 1 | bits[i + k]
        return v
    pat = bytes([0, 1, 1, 0, 0, 0, 0, 1]) * 8 + bytes([1, 1, 0, 1, 1, 1, 1, 0])
    blocks, pos = [], 0
    while True:
        j = bits.find(pat, pos)
        if j < 0:
            break
        k = j + len(pat)
        st = byte(k) | byte(k + 8) << 8
        en = byte(k + 16) | byte(k + 24) << 8
        k += 32
        n = (en - st) & 0xFFFF
        if 0 < n and k + n * 8 <= len(bits):
            blocks.append((st, bytes(byte(k + 8 * q) for q in range(n))))
            pos = k + n * 8
        else:
            pos = j + 8
    # The tape holds the parts in the disk's order, each a short block at $0300 first.
    parts, cur = [], None
    for st, data in blocks:
        if st == 0x0300 or cur is None:
            cur = [bytearray(65536), bytearray(65536)]
            parts.append(cur)
        for q, v in enumerate(data):
            cur[0][(st + q) & 0xFFFF] = v
            cur[1][(st + q) & 0xFFFF] = 1
    # A stray first part (the loader's own block at $0100) is folded into the intro.
    parts = [p for p in parts if sum(p[1]) > 4096]
    return dict(zip(PARTS, parts))

# ---------------------------------------------------------------- pixels
# An image is (w, h, rows); a row is a list of palette indices, None for "nothing drawn".

def new(w, h, c=None):
    return [w, h, [[c] * w for _ in range(h)]]


def paste(dst, src, x0, y0, opaque=True):
    for y in range(src[1]):
        row = dst[2][y0 + y]
        for x, c in enumerate(src[2][y]):
            if c is not None or opaque:
                row[x0 + x] = c


def pairs(v):
    return [(v >> s) & 3 for s in (6, 4, 2, 0)]


def sprite(m, a, col, mc=False, m0=0, m1=1):
    im = new(24, 21)
    for y in range(21):
        for xb in range(3):
            v = m[a + y * 3 + xb]
            if mc:
                for k, p in enumerate(pairs(v)):
                    c = [None, m0, col, m1][p]
                    im[2][y][xb * 8 + k * 2] = im[2][y][xb * 8 + k * 2 + 1] = c
            else:
                for k in range(8):
                    if v & (0x80 >> k):
                        im[2][y][xb * 8 + k] = col
    return im


def glyph(m, a, fg, bg, mc=False, c1=0, c2=0):
    im = new(8, 8, bg)
    for y in range(8):
        v = m[a + y]
        if mc:
            for k, p in enumerate(pairs(v)):
                im[2][y][k * 2] = im[2][y][k * 2 + 1] = [bg, c1, c2, fg & 7][p]
        else:
            for k in range(8):
                if v & (0x80 >> k):
                    im[2][y][k] = fg
    return im


def block(m, a, w, h, **kw):
    im = new(w * 8, h * 8)
    for r in range(h):
        for c in range(w):
            paste(im, glyph(m, a + (r * w + c) * 8, **kw), c * 8, r * 8)
    return im


def sheet(items, cols, gap=2, back=None):
    """Lay images out in a grid on the gap colour; None cells inside an image show `back`."""
    w = max(i[0] for i in items)
    h = max(i[1] for i in items)
    rows = (len(items) + cols - 1) // cols
    out = new(cols * (w + gap) + gap, rows * (h + gap) + gap, "gap")
    for n, i in enumerate(items):
        cell = new(w, h, back)
        paste(cell, i, 0, 0, opaque=False)
        paste(out, cell, gap + (n % cols) * (w + gap), gap + (n // cols) * (h + gap))
    return out


def charset(m, a, n, cols=16, **kw):
    return sheet([glyph(m, a + i * 8, **kw) for i in range(n)], cols, gap=1)


def bitmap(m, a, rows, colour, mc=False, bg=0, cols=40):
    """colour(cell) -> (screen high nibble, screen low nibble, colour RAM)."""
    im = new(cols * 8, rows * 8, bg)
    for r in range(rows):
        for cx in range(cols):
            hi, lo, cr = colour(r * 40 + cx)
            for y in range(8):
                v = m[a + (r * 40 + cx) * 8 + y]
                row = im[2][r * 8 + y]
                if mc:
                    for k, p in enumerate(pairs(v)):
                        row[cx * 8 + k * 2] = row[cx * 8 + k * 2 + 1] = [bg, hi, lo, cr][p]
                else:
                    for k in range(8):
                        row[cx * 8 + k] = hi if v & (0x80 >> k) else lo
    return im


def text_screen(m, scr, col, rows, chars, bg, mc=False, c1=0, c2=0, cols=40, stride=40):
    im = new(cols * 8, rows * 8, bg)
    for r in range(rows):
        for c in range(cols):
            code = m[scr + r * stride + c]
            fg = m[col + r * stride + c] & 15 if isinstance(col, int) else col(r, c)
            cmc = mc and fg >= 8
            paste(im, glyph(m, chars + code * 8, fg if cmc else fg & 15 if not mc else fg & 7,
                            bg, mc=cmc, c1=c1, c2=c2), c * 8, r * 8)
    return im


def scaled(im, s):
    w, h, rows = im
    out = []
    for row in rows:
        r = [c for c in row for _ in range(s)]
        out += [r] * s
    return [w * s, h * s, out]


def write_png(path, im, back=11):
    w, h, rows = im
    raw = bytearray()
    for row in rows:
        raw.append(0)
        for c in row:
            raw += GAP if c == "gap" else RGB[back if c is None else c]
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) \
        + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    open(path, "wb").write(data)

# ---------------------------------------------------------------- composite shapes

def sprites(m, base, n, col, mc=False, m0=0, m1=1, cols=8):
    return sheet([sprite(m, base + i * 64, col, mc, m0, m1) for i in range(n)], cols)


def stack(m, layers, dy=21):
    """One frame from several sprites: layers = [(address, colour, y, mc, m0, m1)], first on top."""
    h = max(l[2] for l in layers) + 21
    im = new(24, h)
    for a, col, y, mc, m0, m1 in reversed(layers):
        paste(im, sprite(m, a, col, mc, m0, m1), 0, y, opaque=False)
    return im

# ---------------------------------------------------------------- the catalogue
# Each entry: id, part, name, first and last address, what it is (with the colours), how to draw.

def shape(n):
    return n * 64


def S(m, *specs):
    return specs


def intro_bond(m):
    walk = [stack(m, [(0x0880 + f * 0xC0 + l * 64, 0, l * 20, False, 0, 0) for l in range(3)])
            for f in range(8)]
    return sheet(walk, 8, back=1)


def intro_turn(m):
    frames = [stack(m, [(0x0E80 + f * 0xC0 + l * 64, 0, l * 20, False, 0, 0) for l in range(3)])
              for f in range(2)]
    return sheet(frames, 2, back=1)


def intro_logo(m):
    # Sprites 2-7 take shapes $40-$45: top-left, bottom-left, top-middle, bottom-middle,
    # top-right, bottom-right; assembled side by side, top over bottom.
    im = new(72, 42)
    for i in range(6):
        paste(im, sprite(m, 0x1000 + i * 64, 2, True, 0, 1), (i // 2) * 24, (i % 2) * 21,
              opaque=False)
    return sheet([im], 1, back=0)


def barrel(m):
    """Pairs %01 black and %10 red from the colour matrix ($02), %11 white from colour RAM."""
    return bitmap(m, 0x2000, 25, lambda c: (0, 2, 1), mc=True, bg=0)


def ch_bond(m, base):
    frames = [stack(m, [(base + f * 128, 0, 0, False, 0, 0), (base + f * 128 + 64, 0, 21, False, 0, 0)])
              for f in range(8)]
    return sheet(frames, 8, back=12)


def ch_bond_tape(t, base):
    """The cassette's Bond: the upper sprite multicolour (black, light red, white), legs hi-res."""
    frames = [stack(t, [(base + f * 128, 0, 0, True, 10, 1), (base + f * 128 + 64, 0, 21, False, 0, 0)])
              for f in range(8)]
    return sheet(frames, 8, back=12)


def mine_bond(m, index, n=1):
    """Bond in the mine: layers 0-2 overlaid (0 on top) in cyan, brown and light red, the legs
    (layer 3) in cyan below; each layer holds 35 shapes from $5800, $58C0, $6980, $7240."""
    bases = [0x5800, 0x60C0, 0x6980, 0x7240]
    cols = [3, 9, 10, 3]
    out = []
    for i in range(index, index + n):
        out.append(stack(m, [(bases[0] + i * 64, 3, 0, False, 0, 0), (bases[1] + i * 64, 9, 0, False, 0, 0),
                             (bases[2] + i * 64, 10, 0, False, 0, 0), (bases[3] + i * 64, 3, 21, False, 0, 0)]))
    return out


def mine_mayday(m):
    frames = [stack(m, [(0x4400 + f * 128, 13, 0, False, 0, 0), (0x4440 + f * 128, 14, 21, False, 0, 0)])
              for f in range(8)]
    frames.append(stack(m, [(0x7F80, 13, 0, False, 0, 0), (0x7FC0, 14, 21, False, 0, 0)]))
    return sheet(frames, 9, back=0)


def mine_map(m):
    """The mine, 150 x 100 tiles of 2 x 2 characters through the tile tables, playfield set."""
    cache = {}
    im = new(300 * 8, 200 * 8, 0)
    for ty in range(100):
        for tx in range(150):
            t = m[0x8000 + ty * 150 + tx]
            for q, tab in enumerate((0x1200, 0x1280, 0x1300, 0x1380)):
                g = m[tab + t]
                if g not in cache:
                    cache[g] = glyph(m, 0x5000 + g * 8, 15, 0, mc=True, c1=8, c2=9)
                paste(im, cache[g], tx * 16 + (q & 1) * 8, ty * 16 + (q >> 1) * 8)
    return im


def paris_map(m):
    cache = {}
    im = new(126 * 8, 124 * 8, 11)
    for y in range(124):
        for x in range(126):
            g = m[0x92F8 + y * 126 + x]
            if g not in cache:
                cache[g] = glyph(m, 0x3800 + (g & 0x7F) * 8, 14, 11, mc=True, c1=7, c2=5)
            paste(im, cache[g], x * 8, y * 8)
    return im


def paris_strips(m, a, n):
    """3D view graphics: columns of eight screen codes, drawn with the cockpit set ($3000)."""
    im = new(n * 8, 64, 15)
    for c in range(n):
        for r in range(8):
            paste(im, glyph(m, 0x3000 + m[a + c * 8 + r] * 8, 9, 15, mc=True, c1=8, c2=9), c * 8, r * 8)
    return im


def finale_pic(m, a):
    return bitmap(m, a, 25, lambda c: (0, 14, 0))


def ch_icons(m, entries, back=1):
    out = []
    for a, fg, mc in entries:
        out.append(block(m, a, 2, 2, fg=fg, bg=1, mc=mc, c1=3, c2=2))
    return sheet(out, len(out), back=back)


def ch_furniture(m, a, w, h):
    return block(m, a, w, h, fg=14, bg=1, mc=True, c1=3, c2=2)


def mine_icons(m):
    out = []
    for i in list(range(0x20, 0x78, 4)) + [0x78]:
        codes = [m[0x3600 + i + k] for k in range(4)]
        im = new(16, 16, 0)
        for k, g in enumerate(codes):
            paste(im, glyph(m, 0x4800 + g * 8, 1, 0), (k & 1) * 8, (k >> 1) * 8)
        out.append(im)
    return sheet(out, 12)


FURN = ("Furniture bitmap, %d x %d multicolour characters, copied into the room canvas by blit_object. "
        "Drawn on a white wall with the shared cyan and red; the blue is the object's own colour, "
        "which in the game changes from room to room, like the wall.")


def catalogue():
    """[(part, id, name, first, last, note, draw(m) -> image, scale)]"""
    E = []
    def add(part, id_, name, first, last, note, draw, scale=3, tape=None):
        E.append((part, id_, name, first, last, note, draw, scale, tape))
    # ---- intro
    add("intro", "intro-dot", "Rolling dot", 0x0800, 0x083F,
        "Sprite shape $20, white, on sprites 0 and 1 before the gun barrel.",
        lambda m: sprites(m, 0x0800, 1, 1, cols=1))
    add("intro", "intro-unused-21", "Unused shape $21", 0x0840, 0x087F,
        "Sprite shape $21; no code points a sprite at it.",
        lambda m: sprites(m, 0x0840, 1, 1, cols=1))
    add("intro", "intro-bond-walk", "Bond walking in", 0x0880, 0x0E7F,
        "Eight frames, each three black sprites stacked: head, body, legs (shapes $22-$39), on the white barrel.",
        intro_bond, 2)
    add("intro", "intro-bond-turn", "Bond turning and firing", 0x0E80, 0x0FFF,
        "Two frames of three sprites (shapes $3A-$3F); the gunshot sounds with the second.",
        intro_turn, 2)
    add("intro", "intro-domark-logo", "Domark logo", 0x1000, 0x117F,
        "Six multicolour sprites (shapes $40-$45) in red and white, which slide in from the top and bottom edges and meet.",
        intro_logo)
    add("intro", "intro-sparkle", "Sparkle", 0x1180, 0x123F,
        "Three white frames (shapes $46-$48) cycled on sprites 0 and 1 over the logo.",
        lambda m: sprites(m, 0x1180, 3, 1, cols=3))
    add("intro", "intro-unused-shapes", "Unused sprite shapes", 0x1240, 0x17FF,
        "Shapes $49-$5F, multicolour fragments no code points at; drawn in the logo's colours.",
        lambda m: sprites(m, 0x1240, 23, 2, True, 0, 1, cols=8), 2)
    add("intro", "intro-credits-font", "Credits font", 0x1800, 0x1BFF,
        "128 characters laid out like the ROM's lower-case set, glyph 0 a copyright sign; white on black.",
        lambda m: charset(m, 0x1800, 128, fg=1, bg=0), 2)
    add("intro", "intro-gun-barrel", "Gun barrel", 0x2000, 0x3F3F,
        "Multicolour bitmap. The listing holds it as it is at the end of the intro, after blood_step has turned it red a pixel line at a time; the cassette's copy shows it as it loads, white on black. The swirl and the barrel sit at the two sides of the bitmap until the scroll brings them together.",
        barrel, 2)
    add("intro", "intro-title-fragment", "Unused title picture", 0xB000, 0xB9FF,
        "Eight rows of a hi-res bitmap with 'A VIEW TO A KILL' in large letters; the intro never shows it.",
        lambda m: bitmap(m, 0xB000, 8, lambda c: (1, 0, 0)), 2)
    # ---- Paris
    add("paris", "paris-car", "Bond's car", 0x2000, 0x21FF,
        "Shapes $80-$87, the car from above in eight headings, light blue on the map.",
        lambda m: sprites(m, 0x2000, 8, 14))
    add("paris", "paris-police", "Police car", 0x2200, 0x23FF,
        "Shapes $88-$8F in eight headings; sprites 0, 1 and 2 are light red, light grey and white.",
        lambda m: sprites(m, 0x2200, 8, 10))
    add("paris", "paris-mayday", "May Day's parachute", 0x2400, 0x25FF,
        "Shapes $90-$97, one per drift direction, black.",
        lambda m: sheet([sprite(m, 0x2400 + i * 64, 0) for i in range(8)], 8, back=11))
    add("paris", "paris-unused-98", "Unused shapes $98-$9F", 0x2600, 0x27FF,
        "Scattered dots and striped fill; no pointer uses them.",
        lambda m: sprites(m, 0x2600, 8, 1), 2)
    add("paris", "paris-wheel", "Steering wheel", 0x2800, 0x28FF,
        "Shapes $A0-$A3: the wheel's left and right halves, straight and turned, white, in the cockpit.",
        lambda m: sheet([sheet([sprite(m, 0x2800, 1), sprite(m, 0x2840, 1)], 2, gap=0),
                         sheet([sprite(m, 0x2880, 1), sprite(m, 0x28C0, 1)], 2, gap=0)], 2, back=15))
    add("paris", "paris-wheel-copies", "Unused wheel copies", 0x2900, 0x29FF,
        "Shapes $A4-$A7, near copies of the wheel that nothing selects.",
        lambda m: sprites(m, 0x2900, 4, 1, cols=4))
    add("paris", "paris-unused-a8", "Unused shapes $A8-$AB", 0x2A00, 0x2AFF,
        "Striped fill.", lambda m: sprites(m, 0x2A00, 4, 1, cols=4), 2)
    add("paris", "paris-bullet", "Bullet and shot police car", 0x2B00, 0x2BFF,
        "Shape $AC the bullet (black); $AD and $AE the shot car's blink frames, multicolour in red and yellow; $AF a frame nothing selects.",
        lambda m: sheet([sprite(m, 0x2B00, 0)] + [sprite(m, 0x2B00 + i * 64, 10, True, 2, 7) for i in (1, 2, 3)], 4, back=11))
    add("paris", "paris-unused-b0", "Unused shapes $B0-$BF", 0x2C00, 0x2FFF,
        "Striped fill like uninitialised memory.", lambda m: sprites(m, 0x2C00, 16, 1), 2)
    add("paris", "paris-cockpit-font", "Cockpit and text characters", 0x3000, 0x37FF,
        "256 characters: the dashboard pieces, the digits, A-Z at $80-$99, the 3D view's pieces and the damage gauge. Multicolour where the colour RAM says so; drawn here in the cockpit's orange and brown on light grey.",
        lambda m: charset(m, 0x3000, 256, fg=9, bg=15, mc=True, c1=8, c2=9), 2)
    add("paris", "paris-map-font", "Map characters", 0x3800, 0x3BFF,
        "128 multicolour characters: roofs, blocks, roads, junction arrows, water and the roadblock hatches, yellow and green on dark grey with the colour RAM's blue; $3C00-$3FFF is a byte-for-byte copy.",
        lambda m: charset(m, 0x3800, 128, fg=14, bg=11, mc=True, c1=7, c2=5), 2)
    add("paris", "paris-view-strips", "3D view strips", 0x6000, 0x67FF,
        "Columns of eight cockpit characters, one per kind of map cell and depth, that build_3d_view copies into the windscreen.",
        lambda m: paris_strips(m, 0x6000, 256), 1)
    add("paris", "paris-view-walls", "3D view walls (type $10)", 0x7000, 0x73FF,
        "The wall-ahead pieces for the second kind of wall at each depth, in the same eight-character columns.",
        lambda m: paris_strips(m, 0x7000, 128), 2)
    add("paris", "paris-cockpit", "Cockpit screen", 0x8B28, 0x92F7,
        "1000 screen codes ($8B28-$8F0F) and their 1000 colours ($8F10-$92F7); drawn here are rows 0-11, since the map covers the rows below in play.",
        lambda m: text_screen(m, 0x8B28, 0x8F10, 12, 0x3000, 15, mc=True, c1=8, c2=9), 2)
    add("paris", "paris-town-map", "Town map", 0x92F8, 0xCFFF,
        "124 rows of 126 map characters; the map band shows 13 rows of 40 at a time.",
        paris_map, 1)
    # ---- City Hall
    for d, a, label in (("left", 0x2000, "walking left"), ("right", 0x2400, "walking right"),
                        ("away", 0x2800, "walking into the room"), ("towards", 0x2C00, "walking towards you")):
        add("city-hall", "ch-bond-" + d, "Bond " + label, a, a + 0x3FF,
            "Eight frames of two black sprites, one above the other (shapes $%02X-$%02X)." % (0x80 + (a - 0x2000) // 64, 0x8F + (a - 0x2000) // 64),
            lambda m, a=a: ch_bond(m, a), 2, lambda t, a=a: ch_bond_tape(t, a))
    add("city-hall", "ch-bond-still", "Bond standing", 0x3000, 0x307F,
        "Shapes $C0 and $C1.", lambda m: sheet([stack(m, [(0x3000, 0, 0, False, 0, 0), (0x3040, 0, 21, False, 0, 0)])], 1, back=12),
        3, lambda t: sheet([stack(t, [(0x3000, 0, 0, True, 10, 1), (0x3040, 0, 21, False, 0, 0)])], 1, back=12))
    add("city-hall", "ch-bond-detail", "Bond's hi-res detail", 0x3080, 0x337F,
        "Shapes $C2-$CD, laid over him by bond_overlay on sprites 4 (orange) and 5 (white): standing, facing up, and four each walking left and right. On the cassette these shapes hold a standing figure in six frames instead, the energy gauge that version shows on sprites 4 and 5.",
        lambda m: sheet([sprite(m, 0x3080 + i * 64, 8 if i % 2 == 0 else 1) for i in range(12)], 12, back=12),
        3, lambda t: sheet([stack(t, [(0x3080 + i * 128, 1, 0, True, 10, 1), (0x30C0 + i * 128, 1, 21, False, 0, 0)])
                            for i in range(6)], 6, back=12))
    add("city-hall", "ch-menu-bar", "Menu bar", 0x3380, 0x33BF,
        "Shape $CE, a solid block, yellow and stretched across on sprites 2 and 3 behind the word menu. The cassette keeps one more upper half of the gauge figure here.",
        lambda m: sprites(m, 0x3380, 1, 7, cols=1), 3, lambda t: sprites(t, 0x3380, 1, 1, True, 10, 1, cols=1))
    add("city-hall", "ch-hand", "Pointing hand", 0x33C0, 0x33FF,
        "Shape $CF, white, the ABORT screen's pointer. The cassette has no ABORT screen and keeps a lower half of the gauge figure here.", lambda m: sprites(m, 0x33C0, 1, 1, cols=1), 3,
        lambda t: sprites(t, 0x33C0, 1, 1, cols=1))
    add("city-hall", "ch-figure", "Unused Bond figure", 0x3400, 0x347F,
        "Shapes $D0 and $D1, a filled figure of Bond; sprites 4 and 5 point here at the start but bond_overlay moves them on before a frame is seen.",
        lambda m: sheet([stack(m, [(0x3400, 8, 0, False, 0, 0), (0x3440, 8, 21, False, 0, 0)])], 1, back=12))
    add("city-hall", "ch-font", "Screen characters", 0x3800, 0x3A7F,
        "Characters $00-$4F: the frame and panel pieces, A-Z at $1A-$33, digits, the building's window ($19) and fire ($3E) characters, the thermometer and menu edges. The cassette's letters are thinner.",
        lambda m: charset(m, 0x3800, 80, fg=1, bg=6), 2)
    add("city-hall", "ch-fire-frames", "Burning window", 0x6DF0, 0x6E07,
        "Three frames copied in turn into character $3E so the burning rooms on the building picture flicker.",
        lambda m: sheet([glyph(m, 0x6DF0 + i * 8, 2, 0) for i in range(3)], 3), 6)
    add("city-hall", "ch-outline-font", "Building outline characters", 0x3E00, 0x3FFF,
        "Characters $C0-$FF: the three icon slots of the item window ($C0-$CB, filled in play), then the building picture's outline and more panel pieces.",
        lambda m: charset(m, 0x3E00, 64, fg=1, bg=6), 2)
    icons = [(0x47A0, "bullet"), (0x47C0, "door key"), (0x47E0, "cupboard key"), (0x4800, "gun"),
             (0x4820, "fire hose"), (0x4840, "coin"), (0x4860, "code holder"), (0x4880, "typewriter"),
             (0x48A0, "tape"), (0x48C0, "Stacey's head"), (0x48E0, "torch"), (0x4900, "drink"),
             (0x4920, "crowbar"), (0x4940, "security pass"), (0x4960, "dynamite"),
             (0x4980, "Geiger counter"), (0x49A0, "safe comb 1"), (0x49C0, "safe comb 2")]
    add("city-hall", "ch-icons", "Item icons", 0x47A0, 0x49DF,
        "2 x 2 hi-res characters each, drawn black on white: " + ", ".join(n for _, n in icons) + ". The disk's torch is damaged: its last seven bytes ($48F9-$48FF) are the letters TOPZOOM; the cassette's torch is whole.",
        lambda m: ch_icons(m, [(a, 0, False) for a, _ in icons]), 3)
    furn = [("ch-stairs", "Stairs, both ways (type 10)", 0x49E0, 6, 6), ("ch-stairs-up", "Stairs up (type 8)", 0x4B00, 3, 6),
            ("ch-stairs-down", "Stairs down (type 9)", 0x4B90, 3, 6), ("ch-table", "Table (type 11)", 0x4C20, 4, 3),
            ("ch-small-table", "Small table (type 12)", 0x4C80, 2, 2), ("ch-bookcase", "Bookcase (type 17)", 0x4CA0, 4, 5),
            ("ch-swivel-chair", "Swivel chair (type 13)", 0x4D40, 2, 4), ("ch-chair-side", "Chair from the side (type 14)", 0x4D80, 2, 4),
            ("ch-chair-front", "Chair from the front (type 15)", 0x4DC0, 3, 4), ("ch-unused-4e20", "Unused furniture piece", 0x4E20, 2, 4),
            ("ch-filing-cabinet", "Filing cabinet (type 22)", 0x4E60, 2, 5), ("ch-terminal", "Computer terminal (type 18)", 0x4EB0, 3, 5)]
    for id_, name, a, w, h in furn:
        add("city-hall", id_, name, a, a + w * h * 8 - 1,
            FURN % (w, h),
            lambda m, a=a, w=w, h=h: ch_furniture(m, a, w, h), 3)
    add("city-hall", "ch-buckets", "Fire buckets", 0x4F28, 0x4F67,
        "The empty and the full bucket, 2 x 2 multicolour characters in black and cyan (item colour 8). Two bytes of the disk's full bucket ($4F54, $4F5B) differ from the cassette's.",
        lambda m: ch_icons(m, [(0x4F28, 8, True), (0x4F48, 8, True)]), 3)
    furn2 = [("ch-desk", "Desk (type 19)", 0x4F68, 7, 3), ("ch-desk-drawers", "Desk with drawers (type 20)", 0x5010, 6, 3),
             ("ch-plant", "Plant (type 5)", 0x50A0, 2, 6), ("ch-pot-plant", "Pot plant (type 16)", 0x5100, 4, 4),
             ("ch-cupboard-open", "Open cupboard", 0x5180, 4, 6), ("ch-cupboard", "Cupboard (types 2, 23-27)", 0x5240, 4, 6),
             ("ch-vending-broken", "Broken vending machine", 0x5300, 4, 6), ("ch-vending", "Vending machine (types 3, 28, 29)", 0x53C0, 4, 6),
             ("ch-water-cooler", "Water cooler (type 7)", 0x5480, 3, 6), ("ch-lift-shaft", "Lift shaft doors (type 1)", 0x5510, 6, 6),
             ("ch-lift-doors", "Lift doors (type 6)", 0x5630, 6, 6), ("ch-box", "Box (type 4)", 0x5750, 5, 4)]
    for id_, name, a, w, h in furn2:
        note = FURN % (w, h)
        last = a + w * h * 8 - 1
        if id_ == "ch-cupboard-open":
            note = "What use_cupboard_key switches a cupboard to: 4 x 6 characters from $5180, running on into the next bitmap."
            last = 0x51FF
        if id_ == "ch-vending-broken":
            note = "What use_crowbar shows in room 21 instead of the vending machine: 4 x 6 characters."
        add("city-hall", id_, name, a, last, note, lambda m, a=a, w=w, h=h: ch_furniture(m, a, w, h), 3)
    codes = [(0x57F0, "blank")] + [(0x5810 + i * 32, "code number %d" % (84 + i)) for i in range(6)] \
        + [(0x58D0, "mine security pass"), (0x58F0, "filing cabinet")]
    add("city-hall", "ch-icons-2", "More item icons", 0x57F0, 0x590F,
        "The empty slot, the six code numbers, the mine security pass and the filing cabinet.",
        lambda m: ch_icons(m, [(a, 0, False) for a, _ in codes]), 3)
    add("city-hall", "ch-code-holder", "Empty code holder", 0x1210, 0x122F,
        "The code holder's icon at the start of a game (multicolour frame), copied to $4860; each code number found is ORed into it.",
        lambda m: ch_icons(m, [(0x1210, 8, True)]), 3)
    add("city-hall", "ch-old-figures", "Unused Bond and Stacey figures", 0x8A19, 0x8B98,
        "Three two-sprite figures nothing reads: Bond in outline, Stacey filled, Stacey in outline.",
        lambda m: sheet([stack(m, [(a, 0, 0, False, 0, 0), (a + 64, 0, 21, False, 0, 0)]) for a in (0x8A19, 0x8A99, 0x8B19)], 3, back=12))
    add("city-hall", "ch-screen", "Room screen", 0x8D20, 0x94EF,
        "1000 screen codes ($8D20-$9107) and 1000 colours ($9108-$94EF); the game copies rows 0-18. The room view is a canvas of characters $50-$BF, empty here until a room is drawn. The cassette's screen has a filled box at the bottom right, where its energy gauge stands.",
        lambda m: text_screen(m, 0x8D20, 0x9108, 19, 0x3800, 6, mc=True, c1=3, c2=2), 2)
    # ---- the mine
    add("mine", "mine-mayday", "May Day walking", 0x4400, 0x47FF,
        "Eight frames of two sprites (shapes $10-$1F), and standing at $7F80-$7FFF (shapes $FE, $FF). The mine never sets their colours; these are the colours seen in play.",
        mine_mayday, 2)
    add("mine", "mine-bond", "Bond", 0x5800, 0x7AFF,
        "35 frames, each four hi-res sprites: three laid over each other in cyan, brown and light red, and the legs in cyan below. Layer 0 is shapes $60-$82, layer 1 $83-$A5, layer 2 $A6-$C8, the legs $C9-$EB. In order: standing, walking left (8 frames), walking right (8), jumping left and right (2 each), falling (4), climbing (8), hurt facing left and right.",
        lambda m: sheet(mine_bond(m, 0, 35), 12, back=0), 2)
    add("mine", "mine-hand", "Pointing hand", 0x7EC0, 0x7EFF,
        "Shape $FB, the ABORT screen's pointer.", lambda m: sprites(m, 0x7EC0, 1, 1, cols=1))
    add("mine", "mine-panel-font", "Panel characters", 0x4800, 0x4FFF,
        "256 characters for the status panel: hi-res or multicolour cell by cell; the item icons at $80-$AB, the action box's letters, the meter's needle ($6E). Drawn hi-res, white on black.",
        lambda m: charset(m, 0x4800, 256, fg=1, bg=0), 2)
    add("mine", "mine-icons", "Item icons", 0x3600, 0x3677,
        "Four panel characters each, through the table item_list reads: dynamite ($3620), grapnel gun, helmets, plank, conveyor handle, winch, winch rope, winch drum, hook, lighter, detonator ($3648), three more pointers, the numbers 1-7 ($3658-$3670, the clock's big digits) and the RETURN entry ($3678). The eight entries from $3600, for the rock falls, point at an empty character.",
        mine_icons, 3)
    add("mine", "mine-playfield-font", "Mine characters", 0x5000, 0x57FF,
        "256 multicolour characters: rock, conveyor belts, deadly floor, ladder, the three animated hazards, the lift; from $5660 the code prompt's code shares the set. Orange and brown on black with the colour RAM's yellow.",
        lambda m: charset(m, 0x5000, 256, fg=15, bg=0, mc=True, c1=8, c2=9), 2)
    add("mine", "mine-conveyor", "Conveyor belt frames", 0x1975, 0x19F4,
        "Four frames of four characters, the belt shifted a step each frame, copied into the belt characters.",
        lambda m: sheet([block(m, 0x1975 + f * 32, 4, 1, fg=15, bg=0, mc=True, c1=8, c2=9) for f in range(4)], 1), 4)
    add("mine", "mine-hazards", "Hazard patterns", 0x2461, 0x2531,
        "The moving pattern of hazard b ($2461, 31 rows), and the single glyphs that hazards a ($24CA) and c ($252A) move along their characters.",
        lambda m: sheet([block(m, 0x2461, 1, 4, fg=15, bg=0, mc=True, c1=8, c2=9),
                         glyph(m, 0x24CA, 15, 0, mc=True, c1=8, c2=9), glyph(m, 0x252A, 15, 0, mc=True, c1=8, c2=9)], 3), 4)
    add("mine", "mine-panel", "Status panel", 0x1D50, 0x1F17,
        "Panel rows 0-10 as screen codes, with their colours at $BB01-$BCB7 (copied to colour RAM).",
        lambda m: text_screen(m, 0x1D50, 0xBB00, 11, 0x4800, 0, mc=True, c1=8, c2=9), 2)
    add("mine", "mine-map", "The mine", 0x8000, 0xBA97,
        "150 x 100 tiles, one byte each; each tile is 2 x 2 characters from the tile tables at $1200-$13FF.",
        mine_map, 1)
    # ---- finale
    names = ["back of the head (low)", "back of the head (high)", "turning 1a", "turning 1b", "turning 1c",
             "turning 1d", "turning 2a", "turning 2b", "turning 2c", "turning 2d", "bar, short",
             "bar, long", "ball, small", "ball, filling the frame", "ball, shown doubled"]
    add("finale", "finale-sprites", "Ending animation shapes", 0x0800, 0x0BBF,
        "Shapes $20-$2E, black, laid over the pictures step by step: " + ", ".join(names) + ".",
        lambda m: sheet([sprite(m, 0x0800 + i * 64, 0) for i in range(15)], 15, back=15), 2)
    add("finale", "finale-shower", "Shower picture", 0x2000, 0x3F3F,
        "Hi-res bitmap, black on light blue (the screen is filled with $0E).",
        lambda m: finale_pic(m, 0x2000), 2)
    add("finale", "finale-cracked", "Cracked-lens picture", 0x6000, 0x7F3F,
        "Hi-res bitmap in the same colours, shown by ending_crack.",
        lambda m: finale_pic(m, 0x6000), 2)
    return E


def png_size(path):
    return struct.unpack(">II", open(path, "rb").read()[16:24])


def code(text):
    """$ABCD in a note becomes a code chip, which the site links to the Source tab."""
    import re
    return re.sub(r"\$([0-9A-F]{2,4})\b", r"<code>$\1</code>", html.escape(text, quote=False))


def write_page(rows):
    page = os.path.join(HERE, "graphics.html")
    text = open(page).read()
    a, b = text.index("<!-- CATALOGUE -->"), text.index("<!-- /CATALOGUE -->")
    out = []
    for part in PARTS:
        out.append('<section id="%s" data-part="%s">' % (part, part))
        n = len(rows[part])
        out.append('  <h2 class="t">%s</h2>' % PART_NAMES[part])
        out.append('  <table class="t gfx">')
        out.append('    <tr><th>Graphic</th><th>Address</th><th>Picture</th></tr>')
        for r in rows[part]:
            imgs = []
            for suffix, label in (("", "Disk" if r["tape"] else ""), ("-tape", "Cassette")):
                f = "reference/graphics/%s%s.png" % (r["id"], suffix)
                if not os.path.exists(os.path.join(HERE, f)):
                    continue
                w, h = png_size(os.path.join(HERE, f))
                cap = '<figcaption>%s</figcaption>' % label if label else ""
                imgs.append('<figure><img src="%s" width="%d" height="%d" alt="%s%s">%s</figure>'
                            % (f, w, h, html.escape(r["name"]), " (%s)" % label.lower() if label else "", cap))
            out.append('    <tr id="%s"><td><b>%s</b><br>%s</td><td class="ad"><code>$%04X</code>-<code>$%04X</code></td><td class="pic">%s</td></tr>'
                       % (r["id"], html.escape(r["name"]), code(r["note"]), r["first"], r["last"], "".join(imgs)))
        out.append('  </table>')
        out.append('</section>')
    text = text[:a] + "<!-- CATALOGUE -->\n" + "\n".join(out) + "\n" + text[b:]
    open(page, "w").write(text)


def main(argv):
    tape = None
    if "--tape" in argv:
        tape = tape_parts(argv[argv.index("--tape") + 1])
    os.makedirs(OUT, exist_ok=True)
    mem = {p: load_part(p) for p in PARTS}
    rows = {p: [] for p in PARTS}
    for part, id_, name, first, last, note, draw, scale, tdraw in catalogue():
        m = mem[part]
        write_png(os.path.join(OUT, id_ + ".png"), scaled(draw(m), scale))
        diff = None
        if tape and part in tape:
            t, known = tape[part]
            span = range(first, last + 1)
            if all(known[a] for a in span):
                diff = sum(1 for a in span if t[a] != m[a])
                if diff and id_ not in PLAY_CHANGES:
                    write_png(os.path.join(OUT, id_ + "-tape.png"), scaled((tdraw or draw)(t), scale))
        rows[part].append(dict(id=id_, name=name, first=first, last=last, note=note, tape=diff))
    write_page(rows)
    for p in PARTS:
        for r in rows[p]:
            print(p, r["id"], "$%04X-$%04X" % (r["first"], r["last"]), "tape diff", r["tape"])


if __name__ == "__main__":
    main(sys.argv[1:])
