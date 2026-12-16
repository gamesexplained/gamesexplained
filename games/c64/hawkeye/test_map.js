'use strict';
// Holds levels.html's map renderer, hkMapPixels, to the emulator: for each of the twelve levels it
// draws the 39 columns the play area showed when reference/play-level-NN.png was taken in VICE
// (the map column in $4D/$4E, the fine scroll $40 choosing the character set, and the scroll
// $49 shifting the picture, read from the same moment's snapshot), and compares every pixel of
// the 16 map rows with the screenshot. Sprites cover the rest, so at least 90 % must match.
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
const { hkMapPixels } = g.run('levels.html', 'hkMapPixels', 'hkMapPixels');
const PAL = ['#000000', '#ffffff', '#813338', '#75cec8', '#8e3c97', '#56ac4d', '#2e2c9b', '#edf171',
  '#8e5029', '#553800', '#c46c71', '#4a4a4a', '#7b7b7b', '#a9ff9f', '#706deb', '#b2b2b2'].map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)));
function png(file) {                       // 8-bit RGB or RGBA, not interlaced: what VICE writes
  const b = fs.readFileSync(file); let o = 8, w, h, ct, idat = [];
  while (o < b.length) { const n = b.readUInt32BE(o), t = b.toString('ascii', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + n);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } else if (t === 'IDAT') idat.push(d); o += 12 + n; }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), out = Buffer.alloc(w * h * bpp), st = w * bpp;
  for (let y = 0; y < h; y++) { const f = raw[y * (st + 1)];
    for (let x = 0; x < st; x++) { const v = raw[y * (st + 1) + 1 + x], a = x >= bpp ? out[y * st + x - bpp] : 0, u = y ? out[(y - 1) * st + x] : 0, c = x >= bpp && y ? out[(y - 1) * st + x - bpp] : 0;
      const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c);
      out[y * st + x] = (v + [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f]) & 255; } }
  return { w, bpp, px: (x, y) => { const k = (y * w + x) * bpp; return [out[k], out[k + 1], out[k + 2]]; } };
}
const near = c => { let best = 0, d = 1e9; PAL.forEach((p, i) => { const e = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (e < d) { d = e; best = i; } }); return best; };
// level, map column ($4D/$4E), fine scroll ($40), horizontal scroll ($49 & 7) at the screenshot
const SHOTS = [[1, 0, 4, 4], [2, 300, 4, 4], [3, 254, 4, 4], [4, 94, 4, 4], [5, 194, 4, 4], [6, 62, 4, 4],
  [7, 86, 4, 4], [8, 314, 4, 4], [9, 344, 4, 4], [10, 0, 4, 4], [11, 360, 4, 4], [12, 348, 4, 4]];
let bad = 0;
for (const [n, col0, fine, xs] of SHOTS) {
  const id = String(n).padStart(2, '0'), L = g.listing(`parts/level-${id}/listing.json`);
  const charset = 0xE000 + 0x800 * (3 - (fine >> 1));         // EOR #6 at $23BC: positions 0-1 use set 3
  const px = hkMapPixels(L.ram, col0, 39, charset, c => c), W = 39 * 8;
  const shot = png(path.join(__dirname, `reference/play-level-${id}.png`));
  let m = 0, t = 0;
  for (let y = 0; y < 128; y++) for (let x = 8; x < 300; x++) { t++; if (px[y * W + x] === near(shot.px(32 + xs + x, 99 + y))) m++; }
  const pct = 100 * m / t;
  if (pct < 90) { console.log(`FAIL level ${n}: ${pct.toFixed(1)} % of the map's pixels match the screenshot`); bad++; }
  else console.log(`level ${n}: ${pct.toFixed(1)} %`);
}
console.log(bad ? `${bad} failure(s)` : 'ok - the map renderer draws what the emulator showed');
process.exit(bad ? 1 : 0);
