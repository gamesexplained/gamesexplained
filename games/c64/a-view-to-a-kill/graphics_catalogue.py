#!/usr/bin/env python3
"""Draw every graphic of A View to a Kill from the cassette release, for the Graphics tab.

  graphics_catalogue.py --tape <image.tap>

Reads the cassette's turbo blocks (pilot $61, sync $DE, first and end address, the bytes; a
pulse over 400 cycles is a 1 bit, most significant bit first), which hold each program as it
loads, draws each entry of CATALOGUE from them in the colours the game's code sets for it,
writes reference/graphics/<id>.png and puts the table rows between the CATALOGUE markers of
graphics.html. The addresses are the same in the disk release, whose listings the Source pages
show; only City Hall's Bond, its spare shapes $C2-$CF, its font, two icons and the screen's gauge
box differ there. Pure Python, no packages.
"""
import html, json, os, re, struct, sys, zlib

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

# ---------------------------------------------------------------- memory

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


def energy_figures(m):
    """The outlines and filled figures, then each at half energy as the game builds it."""
    def two(a):
        return stack(m, [(a, 1, 0, False, 0, 0), (a + 64, 1, 21, False, 0, 0)])
    def half(outline, filled):
        mm = bytearray(m)
        for y in range(0x7E, 0x7E - 21 * 3, -1):        # 21 rows from the bottom up
            mm[outline + y] = m[filled + y]
        return stack(mm, [(outline, 1, 0, False, 0, 0), (outline + 64, 1, 21, False, 0, 0)])
    return sheet([two(0x8999), two(0x8A19), half(0x8A19, 0x8999),
                  two(0x8A99), two(0x8B19), half(0x8B19, 0x8A99)], 6, back=12)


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


CNAME = ["black", "white", "red", "cyan", "purple", "green", "blue", "yellow",
         "orange", "brown", "light red", "dark grey", "grey", "light green", "light blue", "light grey"]
ROOMS = 0x4222      # room n's record at ROOMS + 14n: byte 1 the wall colour, furniture at bytes 4-7 and 8-11


def furniture_uses(m, type_):
    """[(room, wall colour, object colour)] for every room whose record names this furniture type."""
    out = []
    for room in range(1, 76):
        r = m[ROOMS + 14 * room: ROOMS + 14 * room + 14]
        for t, c in ((r[4], r[7]), (r[8], r[11])):
            if t == type_:
                out.append((room, r[1], c))
    return out


def ch_furniture(m, a, w, h, type_):
    """Drawn as in the first room that has it: the object's colour from the room record goes to
    colour RAM, so below 8 the characters are hi-res in that colour on the wall, and from 8 up
    they are multicolour, with the shared cyan and red ($D022/$D023) and the colour's low three bits."""
    room, wall, c = furniture_uses(m, type_)[0]
    if c < 8:
        return block(m, a, w, h, fg=c, bg=wall)
    return block(m, a, w, h, fg=c & 7, bg=wall, mc=True, c1=3, c2=2)


def furn_note(m, type_, w, h):
    uses = furniture_uses(m, type_)
    room, wall, c = uses[0]
    if c < 8:
        how = "hi-res: its pixels take the object's colour, the rest show the wall"
        look = "%s on %s" % (CNAME[c], CNAME[wall])
    else:
        how = "multicolour: the shared cyan and red, the wall, and the object's colour"
        look = "%s, cyan and red on %s" % (CNAME[c & 7], CNAME[wall])
    others = sorted(set(u[0] for u in uses[1:]))
    more = (" Rooms %s have it too, in their own colours." % ", ".join(map(str, others))) if len(others) > 1 else \
           (" Room %d has it too, in its own colours." % others[0]) if others else ""
    return ("Furniture bitmap, %d x %d characters, copied into the room canvas by blit_object. The room record gives "
            "it a colour, and this one is drawn %s. Shown as in room %d (%s).%s"
            % (w, h, how, room, look, more))


def mine_icons(m):
    out = []
    for i in list(range(0x20, 0x78, 4)) + [0x78]:
        codes = [m[0x3600 + i + k] for k in range(4)]
        im = new(16, 16, 0)
        for k, g in enumerate(codes):
            paste(im, glyph(m, 0x4800 + g * 8, 1, 0), (k & 1) * 8, (k >> 1) * 8)
        out.append(im)
    return sheet(out, 12)


FTYPE = {"ch-stairs": 10, "ch-stairs-up": 8, "ch-stairs-down": 9, "ch-table": 11, "ch-small-table": 12,
         "ch-bookcase": 17, "ch-swivel-chair": 13, "ch-chair-side": 14, "ch-chair-front": 15,
         "ch-filing-cabinet": 22, "ch-terminal": 18, "ch-desk": 19, "ch-desk-drawers": 20, "ch-plant": 5,
         "ch-pot-plant": 16, "ch-cupboard-open": 2, "ch-cupboard": 2, "ch-vending-broken": 3, "ch-vending": 3,
         "ch-water-cooler": 7, "ch-lift-shaft": 1, "ch-lift-doors": 6, "ch-box": 4}
CH = None           # City Hall's memory from the cassette, set by main before catalogue() runs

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
        "Multicolour bitmap, white on black as it loads; blood_step later turns it red a pixel line at a time. The swirl and the barrel sit at the two sides of the bitmap until the scroll brings them together.",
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
            "Eight frames of two sprites, one above the other (shapes $%02X-$%02X): the upper one multicolour in black, light red and white, the legs hi-res black." % (0x80 + (a - 0x2000) // 64, 0x8F + (a - 0x2000) // 64),
            lambda m, a=a: ch_bond_tape(m, a), 2)
    add("city-hall", "ch-bond-still", "Bond standing", 0x3000, 0x307F,
        "Shapes $C0 and $C1, in the same colours.",
        lambda m: sheet([stack(m, [(0x3000, 0, 0, True, 10, 1), (0x3040, 0, 21, False, 0, 0)])], 1, back=12))
    add("city-hall", "ch-unused-c2", "Unused sprite shapes", 0x3080, 0x33FF,
        "Shapes $C2-$CF: seven pairs of an upper and a lower half of Bond, the leftovers of an earlier set; no code points a sprite at them.",
        lambda m: sheet([stack(m, [(0x3080 + i * 128, 1, 0, True, 10, 1), (0x30C0 + i * 128, 1, 21, False, 0, 0)])
                         for i in range(7)], 7, back=12))
    add("city-hall", "ch-font", "Screen characters", 0x3800, 0x3A7F,
        "Characters $00-$4F: the frame and panel pieces, A-Z at $1A-$33, digits, the building's window ($19) and fire ($3E) characters, the thermometer and menu edges.",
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
        "2 x 2 hi-res characters each, drawn black on white: " + ", ".join(n for _, n in icons) + ".",
        lambda m: ch_icons(m, [(a, 0, False) for a, _ in icons]), 3)
    furn = [("ch-stairs", "Stairs, both ways (type 10)", 0x49E0, 6, 6), ("ch-stairs-up", "Stairs up (type 8)", 0x4B00, 3, 6),
            ("ch-stairs-down", "Stairs down (type 9)", 0x4B90, 3, 6), ("ch-table", "Table (type 11)", 0x4C20, 4, 3),
            ("ch-small-table", "Small table (type 12)", 0x4C80, 2, 2), ("ch-bookcase", "Bookcase (type 17)", 0x4CA0, 4, 5),
            ("ch-swivel-chair", "Swivel chair (type 13)", 0x4D40, 2, 4), ("ch-chair-side", "Chair from the side (type 14)", 0x4D80, 2, 4),
            ("ch-chair-front", "Chair from the front (type 15)", 0x4DC0, 3, 4), ("ch-unused-4e20", "Unused furniture piece", 0x4E20, 2, 4),
            ("ch-filing-cabinet", "Filing cabinet (type 22)", 0x4E60, 2, 5), ("ch-terminal", "Computer terminal (type 18)", 0x4EB0, 3, 5)]
    for id_, name, a, w, h in furn:
        t = FTYPE.get(id_)
        if t is None:
            add("city-hall", id_, name, a, a + w * h * 8 - 1,
                "%d x %d characters in the furniture bitmaps, which no furniture type points at, so no room gives it a colour; drawn hi-res in black on white." % (w, h),
                lambda m, a=a, w=w, h=h: block(m, a, w, h, fg=0, bg=1), 3)
            continue
        add("city-hall", id_, name, a, a + w * h * 8 - 1, furn_note(CH, t, w, h),
            lambda m, a=a, w=w, h=h, t=t: ch_furniture(m, a, w, h, t), 3)
    add("city-hall", "ch-buckets", "Fire buckets", 0x4F28, 0x4F67,
        "The empty and the full bucket, 2 x 2 multicolour characters in black and cyan (item colour 8).",
        lambda m: ch_icons(m, [(0x4F28, 8, True), (0x4F48, 8, True)]), 3)
    furn2 = [("ch-desk", "Desk (type 19)", 0x4F68, 7, 3), ("ch-desk-drawers", "Desk with drawers (type 20)", 0x5010, 6, 3),
             ("ch-plant", "Plant (type 5)", 0x50A0, 2, 6), ("ch-pot-plant", "Pot plant (type 16)", 0x5100, 4, 4),
             ("ch-cupboard-open", "Open cupboard", 0x5180, 4, 6), ("ch-cupboard", "Cupboard (types 2, 23-27)", 0x5240, 4, 6),
             ("ch-vending-broken", "Broken vending machine", 0x5300, 4, 6), ("ch-vending", "Vending machine (types 3, 28, 29)", 0x53C0, 4, 6),
             ("ch-water-cooler", "Water cooler (type 7)", 0x5480, 3, 6), ("ch-lift-shaft", "Lift shaft doors (type 1)", 0x5510, 6, 6),
             ("ch-lift-doors", "Lift doors (type 6)", 0x5630, 6, 6), ("ch-box", "Box (type 4)", 0x5750, 5, 4)]
    for id_, name, a, w, h in furn2:
        t = FTYPE[id_]
        note = furn_note(CH, t, w, h)
        last = a + w * h * 8 - 1
        if id_ == "ch-cupboard-open":
            note = "What use_cupboard_key switches a cupboard to: 4 x 6 characters from $5180, running on into the next bitmap. Shown in the cupboard's colours in room 5."
            last = 0x51FF
        if id_ == "ch-vending-broken":
            note = "What use_crowbar shows in room 21 instead of the vending machine: 4 x 6 characters, in room 21's colours."
        add("city-hall", id_, name, a, last, note, lambda m, a=a, w=w, h=h, t=t: ch_furniture(m, a, w, h, t), 3)
    codes = [(0x57F0, "blank")] + [(0x5810 + i * 32, "code number %d" % (84 + i)) for i in range(6)] \
        + [(0x58D0, "mine security pass"), (0x58F0, "filing cabinet")]
    add("city-hall", "ch-icons-2", "More item icons", 0x57F0, 0x590F,
        "The empty slot, the six code numbers, the mine security pass and the filing cabinet.",
        lambda m: ch_icons(m, [(a, 0, False) for a, _ in codes]), 3)
    add("city-hall", "ch-code-holder", "Empty code holder", 0x1210, 0x122F,
        "The code holder's icon at the start of a game (multicolour frame), copied to $4860; each code number found is ORed into it.",
        lambda m: ch_icons(m, [(0x1210, 8, True)]), 3)
    add("city-hall", "ch-energy-figures", "Energy figures", 0x8999, 0x8B98,
        "Bond filled ($8999) and in outline ($8A19), Stacey filled ($8A99) and in outline ($8B19), two sprites each, white. As energy changes the game copies the outline into shapes $D0-$D3 ($3400-$34FF), which sprites 4-7 show, and fills it from the feet up, one row for each point of energy (Bond's at $1B5B, Stacey's at $1B5C). Energy starts at 42, a full figure, and drains by one every 1024 frames ($9640, $8900), about 20 seconds, so the figure slowly empties from the head down. A drink sets Bond's energy to 128 ($83DD), far more than the 42 rows the figure has; giving one to Stacey sets hers to 42 ($84A7). Stacey's figure shows only while she is in Bond's room, and is cleared when she is not ($898E). Nothing happens when a figure is empty: no code but this one reads the energy. Last in each set: the figure at half energy.",
        energy_figures, 3)
    add("city-hall", "ch-screen", "Room screen", 0x8D20, 0x94EF,
        "1000 screen codes ($8D20-$9107) and 1000 colours ($9108-$94EF); the game copies rows 0-18. The room view at the top left is a canvas of characters $50-$BF, empty here until a room is drawn, and the building below it lights the window of Bond's room and blinks the burning ones ($6A20). On the right, from the top: the item window and the word window that fire opens; the clock; the black box where the energy figures stand; and the thermometer, showing the heat of the room Bond is in ($69E0). The clock is a time of day, not a countdown: it starts at 10 00 00 ($86DA), counts up a second every 60 frames ($6E40) and goes back to 00 00 00 after 23 59 59, and nothing reads it. Nine NOPs sit where the code would act at midnight ($6EA1).",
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
        "Panel rows 0-10 as screen codes, with their colours at $BB01-$BCB7 (copied to colour RAM). On the left, the game's logo, there only to look at. In the middle, the clock counting down from 90:00:00 ($1C20; its digits are written in play, so only the two colons show here) above the chooser: fire shows Bond's items and then the words RETURN, EXAMINE, USE, GET LIFT, WINCH UP, WINCH DOWN, PAUSE and ABORT between the two bars, the arrow marks the one picked, and RETURN closes it with nothing done. On the right, the GEIGER meter, which looks like a guide to the bomb and is none: its needle only rises as Bond goes right and up the map ($3000), wherever the bomb is and whether or not he found the Geiger counter in City Hall.",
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


def code(text, part=None):
    """$ABCD in a note becomes its name in the listing, linked to the Source tab; an address
    with no name stays a code chip, which the site links itself."""
    out = html.escape(text, quote=False)
    if part is None:
        return re.sub(r"\$([0-9A-F]{2,4})\b", r"<code>$\1</code>", out)
    names = all_labels(part)

    def name_link(a):
        return '<a class="lbl" href="source-%s.html#%04X"><code>%s</code></a>' % (part, a, names[a])

    def one_range(m):
        a = int(m.group(1), 16)
        if a not in names:
            return "<code>$%s</code>-<code>$%s</code>" % (m.group(1), m.group(2))
        return '%s <code data-nolink>$%s</code>-<code data-nolink>$%s</code>' % (name_link(a), m.group(1), m.group(2))

    def one(m):
        a = int(m.group(1), 16)
        return name_link(a) if len(m.group(1)) == 4 and a in names else "<code>$%s</code>" % m.group(1)

    out = re.sub(r"\$([0-9A-F]{4})-\$([0-9A-F]{4})\b", one_range, out)
    return re.sub(r"(?<![>$])\$([0-9A-F]{2,4})\b", one, out)


ALL = {}


def all_labels(part):
    """{address: name} for every label in the part's symbol map."""
    if part not in ALL:
        syms = json.load(open(os.path.join(HERE, "parts", part, "symbols.json")))["symbols"]
        ALL[part] = {s["address"]: s["name"] for s in syms}
    return ALL[part]


# A screen of each playable part as the player sees it, with its parts numbered: (picture in
# reference/, caption, [(left %, top %, name, what it does)]). Positions are the centres of the
# areas in the 384 x 272 frame.
SCREENS = {
    "paris": ("reference/paris-chase.png", "The chase in Paris", [
        (15.6, 14.7, "Locator lamp", "Flashes and beeps, more often the closer May Day is: the gap is her distance across plus her distance down, divided by 16, plus 1 ($4A50)."),
        (9.0, 32.4, "Altimeter", "May Day's height, starting at 900 and dropping one for every 21 of her steps ($5315). Below 060 she can be caught; at 000 she has landed and the chase is lost."),
        (50.0, 25.0, "3D view", "The street ahead of the car, built from the map cells in front of it for its heading ($4600)."),
        (40.0, 46.0, "Speed gauge", "A mark that moves along with the car's speed ($4500)."),
        (68.0, 47.0, "Clock", "A time of day, starting at 10:18:00 and counting a second every 60 frames ($4170)."),
        (93.0, 30.0, "Damage gauge", "Rises an eighth of a cell for each crash or roadblock ($4530). Crashes that take it to 40 lose the chase; roadblocks lose it at 47 ($49A0)."),
        (50.0, 68.0, "Map", "The streets around the car, 13 rows of 40 cells ($5D52), with the police cars and May Day's parachute."),
    ]),
    "city-hall": ("reference/city-hall-tape.png", "City Hall, first room", [
        (33.0, 34.0, "Room view", "The room Bond is in, drawn when he enters it."),
        (33.0, 72.0, "Building", "The window of Bond's room is lit, and the windows of burning rooms blink ($6A20)."),
        (61.0, 20.0, "Item window", "Fire opens it: three of Bond's items at a time, scrolling, and the arrow marks the one picked ($7A00)."),
        (61.0, 31.0, "Word window", "Then the words: RETURN, DROP, SEARCH, USE, FOLLOW, STAY, GIVE and ABORT ($8000). RETURN closes it with nothing done."),
        (71.0, 57.0, "Clock", "A time of day, starting at 10 00 00 and counting up a second every 60 frames ($6E40). Nothing reads it."),
        (79.0, 66.0, "Energy", "Bond's figure, and Stacey's beside it while she is in his room. Each empties from the head down, a row about every 20 seconds ($8900), and nothing happens when it is empty."),
        (86.5, 55.0, "Thermometer", "How hot Bond's room is ($69E0). A room catches fire at 15 ($954E): the one gauge here worth watching."),
    ]),
    "mine": ("reference/mine-play.png", "The mine", [
        (6.0, 28.7, "Logo", "The game's logo, there only to look at."),
        (31.0, 17.5, "Clock", "Counts down from 90:00:00, two hundredths a frame ($1C20). At zero the mine starts again from the beginning ($1B24)."),
        (38.0, 33.0, "Chooser", "Fire shows Bond's items, then the words RETURN, EXAMINE, USE, GET LIFT, WINCH UP, WINCH DOWN, PAUSE and ABORT; the arrow marks the one picked ($2E80, $2D00)."),
        (91.5, 28.0, "GEIGER meter", "Looks like a guide to the bomb and is none: the needle only rises as Bond goes right and up the map ($3000)."),
        (50.0, 65.0, "Mine", "The part of the mine around Bond, scrolling as he moves."),
    ]),
}


def screen_html(part):
    if part not in SCREENS:
        return []
    img, cap, pins = SCREENS[part]
    w, h = png_size(os.path.join(HERE, img))
    out = ['  <figure class="screen"><div class="scrshot"><img src="%s" width="%d" height="%d" alt="%s, with its parts numbered">' % (img, w * 2, h * 2, html.escape(cap))]
    for i, (x, y, name, _) in enumerate(pins, 1):
        out.append('    <span class="pin" style="left:%.1f%%;top:%.1f%%" title="%s">%d</span>' % (x, y, html.escape(name), i))
    out.append('  </div><figcaption>%s, with each part numbered.</figcaption></figure>' % html.escape(cap))
    out.append('  <ol class="keys">')
    for name_, (_, _, name, what) in zip(range(len(pins)), pins):
        out.append('    <li><b>%s</b>: %s</li>' % (html.escape(name), code(what, part)))
    out.append('  </ol>')
    return out


LISTED = {}


def data_labels(part):
    """{address: name} for the labels the part's listing puts on data, not on code."""
    if part not in LISTED:
        recs = json.load(open(os.path.join(HERE, "parts", part, "listing.json")))["records"]
        LISTED[part] = {r["a"]: r["l"] for r in recs if r.get("l") and r["t"] != "code"}
    return LISTED[part]


# Graphics whose cassette bytes the listing (built from the disk) holds something else at
NOT_IN_LISTING = {"ch-energy-figures": "not in the listing: on the disk it reads, these addresses hold "
                  "the code that writes STACEY IS WITH YOU, and the figures are the cassette's own"}


def label_html(part, r):
    """The listing's name for the graphic, linked to it, with a count of the names inside."""
    if r["id"] in NOT_IN_LISTING:
        return '<span class="nolbl">%s</span><br>' % NOT_IN_LISTING[r["id"]]
    labels = data_labels(part)
    inside = sorted(a for a in labels if r["first"] <= a <= r["last"])
    if not inside:
        return ""
    links = ['<a class="lbl" href="source-%s.html#%04X"><code>%s</code></a>' % (part, a, labels[a])
             for a in inside]
    if len(links) <= SHOWN:
        return '<div class="lbls">%s</div>' % "".join(links)
    # a long list: the first few, then the rest behind a See all toggle
    return ('<div class="lbls">%s</div><details class="lbls-all"><summary>See all %d names</summary>'
            '<div class="lbls many">%s</div></details>' % ("".join(links[:SHOWN]), len(links), "".join(links[SHOWN:])))


SHOWN = 4


def address_html(part, r):
    """Names linked to the listing; the address range plain beside them, linked only when no name is shown."""
    names = label_html(part, r)
    plain = ' data-nolink' if 'class="lbl"' in names else ""
    return '%s<code%s>$%04X</code>-<code%s>$%04X</code>' % (names, plain, r["first"], plain, r["last"])


def write_page(rows):
    page = os.path.join(HERE, "graphics.html")
    text = open(page).read()
    a, b = text.index("<!-- CATALOGUE -->"), text.index("<!-- /CATALOGUE -->")
    out = []
    for part in PARTS:
        out.append('<section id="%s" data-part="%s">' % (part, part))
        n = len(rows[part])
        out.append('  <h2 class="t">%s</h2>' % PART_NAMES[part])
        out.extend(screen_html(part))
        out.append('  <table class="t gfx">')
        out.append('    <tr><th>Graphic</th><th>Address</th><th>Picture</th></tr>')
        for r in rows[part]:
            imgs = []
            for suffix, label in (("", ""),):
                f = "reference/graphics/%s%s.png" % (r["id"], suffix)
                if not os.path.exists(os.path.join(HERE, f)):
                    continue
                w, h = png_size(os.path.join(HERE, f))
                cap = '<figcaption>%s</figcaption>' % label if label else ""
                imgs.append('<figure><img src="%s" width="%d" height="%d" alt="%s%s">%s</figure>'
                            % (f, w, h, html.escape(r["name"]), " (%s)" % label.lower() if label else "", cap))
            out.append('    <tr id="%s"><td><b>%s</b><br>%s</td><td class="ad">%s</td><td class="pic">%s</td></tr>'
                       % (r["id"], html.escape(r["name"]), code(r["note"], part), address_html(part, r),
                          "".join(imgs)))
        out.append('  </table>')
        out.append('</section>')
    text = text[:a] + "<!-- CATALOGUE -->\n" + "\n".join(out) + "\n" + text[b:]
    open(page, "w").write(text)


def main(argv):
    if "--tape" not in argv:
        sys.exit("usage: graphics_catalogue.py --tape <the cassette's .tap>")
    tape = tape_parts(argv[argv.index("--tape") + 1])
    os.makedirs(OUT, exist_ok=True)
    rows = {p: [] for p in PARTS}
    global CH
    CH = tape["city-hall"][0]
    for part, id_, name, first, last, note, draw, scale, _ in catalogue():
        t, known = tape[part]
        missing = [a for a in range(first, last + 1) if not known[a]]
        if missing:
            sys.exit("%s: $%04X is not on the cassette" % (id_, missing[0]))
        write_png(os.path.join(OUT, id_ + ".png"), scaled(draw(t), scale))
        rows[part].append(dict(id=id_, name=name, first=first, last=last, note=note))
    write_page(rows)
    print(sum(len(r) for r in rows.values()), "graphics drawn")


if __name__ == "__main__":
    main(sys.argv[1:])
