#!/usr/bin/env python3
"""Check the figures on Platoon's Graphics tab (graphics.html, pl-fig-data) against the listings.

Every shape the page draws must be the 63 bytes at $4000 + 64 x pointer in its load's listing,
every sheet must hold every shape of $40-$FF that is not empty, and each tunnel picture the
animations show must be the thirteen sprites show_attacker ($C301) sets from the load's tables.
Exits non-zero on the first difference."""
import base64, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def fail(msg):
    print('FAIL', msg)
    sys.exit(1)


def load(part):
    L = json.load(open(os.path.join(HERE, 'parts', part, 'listing.json')))
    mem = bytearray(0x10000)
    for r in L['records']:
        for i, b in enumerate(r.get('b') or []):
            if r['a'] + i < 0x10000:
                mem[r['a'] + i] = b
    return mem, {r['l']: r['a'] for r in L['records'] if r.get('l')}


html = open(os.path.join(HERE, 'graphics.html')).read()
m = re.search(r'<script type="application/json" id="pl-fig-data">(.*?)</script>', html, re.S)
if not m:
    fail('graphics.html has no pl-fig-data')
D = json.loads(m.group(1))
mems = {p: load(p) for p in ('load1', 'load3', 'load4')}

shape_bytes = []
for part, p, b64 in D['shapes']:
    b = base64.b64decode(b64)
    want = bytes(mems[part][0][0x4000 + 64 * p:0x4000 + 64 * p + 63])
    if b != want:
        fail('shape $%02X of %s differs from the listing' % (p, part))
    shape_bytes.append((part, p))
print('ok  %d shapes match their listings' % len(shape_bytes))

for sh in D['sheets']:
    mem = mems[sh['part']][0]
    want = [p for p in range(0x40, 0x100) if any(mem[0x4000 + 64 * p:0x4000 + 64 * p + 63])]
    got = [it[0] for it in sh['items']]
    if got != want:
        fail('the %s sheet lists %d shapes, the listing has %d' % (sh['part'], len(got), len(want)))
    for p, sid in [(it[0], it[1]) for it in sh['items']]:
        if shape_bytes[sid] != (sh['part'], p):
            fail('sheet %s shows the wrong shape for $%02X' % (sh['part'], p))
print('ok  each sheet holds every shape that is not empty')

# The tunnel pictures, rebuilt from load 3's tables the way show_attacker reads them.
mem, lab = mems['load3']
w = lambda a: mem[a] | mem[a + 1] << 8


def picture(k):
    pos, col, fr = w(lab['attacker_layout1'] + 2 * k), w(lab['attacker_layout2'] + 2 * k), w(lab['attacker_layout3'] + 2 * k)
    mc = [mem[lab['attacker_multicolour'] + 2 * k], mem[lab['attacker_multicolour'] + 2 * k + 1], 0xDC]
    xe = [mem[lab['attacker_expand_x'] + 2 * k], mem[lab['attacker_expand_x'] + 2 * k + 1], mem[lab['attacker_expand3'] + 2 * k]]
    out = set()
    for i in range(13):
        band, s = (0, i + 1) if i < 7 else (1, i - 5) if i < 10 else (2, i - 5)
        x, y = mem[pos + 2 * i], mem[pos + 2 * i + 1]
        if y:
            out.add((('load3', mem[fr + i]), x, y, mem[col + i] & 15, mc[band] >> s & 1, xe[band] >> s & 1))
    return out


pictures = {k: picture(k) for k in range(29)}
n = 0
for a in D['anims']:
    if a['part'] != 'load3':
        continue
    for f in a['frames']:
        got = {(shape_bytes[s[0]], s[1], s[2], s[3], s[4], s[5]) for s in f[0]}
        if not got:
            continue
        if not any(got == pic or (got - pic and all(s[1] == 0x57 and s[2] == 0x6A for s in got - pic)) for pic in pictures.values()):
            fail('a frame of "%s" is none of the tunnel pictures' % a['name'])
        n += 1
print('ok  %d tunnel frames are pictures show_attacker sets (the thrown object added at $57, $6A)' % n)
