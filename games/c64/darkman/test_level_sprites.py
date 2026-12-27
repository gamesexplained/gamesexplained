#!/usr/bin/env python3
"""Hold the Maps tab's sprite drawings (DM_SPRITES in levels.html) against the level listings: every
shape the page draws must be the 63 bytes at $C000 + 64 x pointer in that level's listing, and every
object it draws must be one the page's object list holds."""
import json, os, re, sys
G = os.path.dirname(os.path.abspath(__file__))
page = open(os.path.join(G, 'levels.html')).read()
m = re.search(r'const DM_SPRITES = (\{.*?\}); // end of level-sprites', page, re.S)
assert m, 'DM_SPRITES not found in levels.html'
S = json.loads(m.group(1))
i = page.index('const DM_LEVELS = ') + len('const DM_LEVELS = ')
levels = {l['n']: l for l in json.loads(page[i:page.index('];\n', i) + 1])}
import base64
bad = 0
for n, d in S.items():
    L = json.load(open(os.path.join(G, 'parts', 'level' + n, 'listing.json')))
    mem = bytearray(0x10000)
    for r in L['records']:
        for k, b in enumerate(r.get('b') or []):
            if r['a'] + k < 0x10000:
                mem[r['a'] + k] = b
    for p, b64 in d['shapes'].items():
        a = 0xC000 + 64 * int(p)
        if base64.b64decode(b64) != bytes(mem[a:a + 63]):
            print('level', n, 'shape', p, 'differs from the listing'); bad += 1
    ids = {o['i'] for o in levels[int(n)]['objects']}
    for o, v in d['objects'].items():
        p, col = v[0], v[1]
        if int(o) not in ids or str(p) not in d['shapes'] or not 0 <= col < 16:
            print('level', n, 'object', o, 'is not drawable'); bad += 1
print('level sprites:', 'ok' if not bad else '%d problems' % bad)
sys.exit(1 if bad else 0)
