#!/usr/bin/env python3
"""Graphics #figures draws only shapes the game carries: every shape in the page's
rt-fig-data is 63 bytes found at a sprite pointer ($C000 + 64 * p) in the game part or a
stage part, and each boss is the sprite rows its stage's boss record ($7AC0) names."""
import base64, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
def load(p):
    mem = bytearray(0x10000)
    for r in json.load(open(os.path.join(HERE, 'parts', p, 'listing.json')))['records']:
        for i, b in enumerate(r.get('b') or []):
            if r['a'] + i < 0x10000: mem[r['a'] + i] = b
    return mem
html = open(os.path.join(HERE, 'graphics.html')).read()
D = json.loads(re.search(r'<script type="application/json" id="rt-fig-data">(.*?)</script>', html, re.S).group(1))
parts = {p: load(p) for p in ['game'] + ['level-%d' % i for i in range(1, 9)]}
known = set()
for m in parts.values():
    for p in range(0x40, 0x100): known.add(bytes(m[0xC000 + 64 * p:0xC000 + 64 * p + 63]))
shapes = [base64.b64decode(s) for s in D['shapes']]
bad = [i for i, s in enumerate(shapes) if s not in known]
fail = 0
if bad: print('FAIL  %d shapes are not at any sprite pointer: %s' % (len(bad), bad[:10])); fail = 1
else: print('ok  %d shapes, each at a sprite pointer of a part' % len(shapes))
G = parts['game']
for a in D['anims']:
    if a['group'] != 'Bosses': continue
    lv = int(a['name'].split()[-1]); m = bytearray(parts['level-%d' % lv])
    m[0xD000:0xE000] = G[0xD000:0xE000]      # pointers $40-$7F: the game part's shapes
    w = lambda x: m[x] | m[x + 1] << 8
    shp, col, rows = w(0x7AC9), w(0x7ACB), m[0x7AC4]
    want = sorted((bytes(m[0xC000 + 64 * m[shp + s * 7 + r]:0xC000 + 64 * m[shp + s * 7 + r] + 63]), m[col + s * 7 + r] & 15) for r in range(rows) for s in range(5) if m[col + s * 7 + r] & 15)
    got = sorted((shapes[e['runs'][0][0]], e['runs'][0][2]) for e in a['elems'])
    if want != got:
        print('FAIL  stage %d boss: the page has %d sprites, the record names %d, or their shapes or colours differ' % (lv, len(got), len(want))); fail = 1
    else: print('ok  stage %d boss: %d sprites, the shapes and colours its record gives' % (lv, len(got)))
sys.exit(fail)
