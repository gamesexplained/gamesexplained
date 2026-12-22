'use strict';
// Holds levels.html's stage renderer, bcDrawStage, to the emulator: for stages 1, 3, 4 and 5 it
// draws the map around the screen the game showed when reference/play-stageN.png was taken in
// VICE (the view's top-left at map row $12 and column $10, read from the same moment's memory),
// tries each offset of up to 7 pixels across and 20 down or up (the screen on show can be two
// characters behind the map row, which moves with the screen being built), and compares the play area (screen rows 5
// to 24, columns 1 to 38) with the screenshot. VICE's palette is not the site's, so a pixel
// agrees when its colour number maps to the screenshot colour that number most often has there;
// sprites cover the rest, so at least 90 % must agree (85 % in stage 4, below), and no two colour numbers may share one
// screenshot colour.
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const g = game(__dirname);
const { bcDrawStage } = g.run('levels.html', 'bc-map', 'bcDrawStage', 'BC_STAGES');
function png(file) {                       // 8-bit RGB or RGBA, not interlaced: what VICE writes
  const b = fs.readFileSync(file); let o = 8, w, h, ct, idat = [];
  while (o < b.length) { const n = b.readUInt32BE(o), t = b.toString('ascii', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + n);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } else if (t === 'IDAT') idat.push(d); o += 12 + n; }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), out = Buffer.alloc(w * h * bpp), st = w * bpp;
  for (let y = 0; y < h; y++) { const f = raw[y * (st + 1)];
    for (let x = 0; x < st; x++) { const v = raw[y * (st + 1) + 1 + x], a = x >= bpp ? out[y * st + x - bpp] : 0, u = y ? out[(y - 1) * st + x] : 0, c = x >= bpp && y ? out[(y - 1) * st + x - bpp] : 0;
      const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c);
      out[y * st + x] = (v + [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f]) & 255; } }
  return { w, bpp, px: (x, y) => { const k = (y * w + x) * bpp; return (out[k] << 16) | (out[k + 1] << 8) | out[k + 2]; } };
}
const E = g.listing('parts/engine/listing.json');
const PART = { 1: E, 3: g.listing('parts/stage-3/listing.json'), 4: g.listing('parts/stages-4-5/listing.json') };
PART[5] = PART[4];
// stage, map row, map column at the screenshot (both in characters), and the share that must agree:
// stage 4 draws columns of characters $0D-$10 into the screen over the map (animate_columns), two
// of them in this screenshot, so less of its play area is the map's.
const SHOTS = [[1, 140, 0, 0.9], [3, 88, 0, 0.9], [4, 140, 0, 0.85], [5, 140, 0, 0.9]];
let bad = 0;
for (const [n, row, col, want] of SHOTS) {
  const shot = png(path.join(__dirname, `reference/play-stage${n}.png`));
  const { w, px } = bcDrawStage(PART[n].ram, E.ram, n, false);
  let best = null;
  for (let dy = -20; dy <= 20; dy++) for (let dx = -7; dx <= 7; dx++) {
    const tally = new Map(); let total = 0;
    for (let y = 0; y < 160; y++) for (let x = 8; x < 312; x++) {
      const my = row * 8 + y - dy, mx = col * 8 + x - dx;
      if (my < 0 || mx < 0 || my >= 1280 || mx >= w) continue;
      const k = px[my * w + mx] * 0x1000000 + shot.px(32 + x, 35 + 40 + y);
      tally.set(k, (tally.get(k) || 0) + 1); total++;
    }
    const top = new Map();
    for (const [k, v] of tally) { const c = Math.floor(k / 0x1000000); if (!top.has(c) || top.get(c)[1] < v) top.set(c, [k % 0x1000000, v]); }
    let agree = 0; const used = new Map(); let clash = false;
    for (const [c, [rgb, v]] of top) { agree += v; if (used.has(rgb) && v > 50 && used.get(rgb) > 50) clash = true; used.set(rgb, Math.max(v, used.get(rgb) || 0)); }
    const r = agree / total;
    if (!clash && (!best || r > best.r)) best = { r, dx, dy };
  }
  if (!best || best.r < want) { console.log(`Stage ${n}: best agreement ${best ? (best.r * 100).toFixed(1) : 0} %, want ${want * 100} %`); bad++; continue; }
  console.log(`Stage ${n}: ${(best.r * 100).toFixed(1)} % of the play area agrees with the screenshot (offset ${best.dx}, ${best.dy})`);
}
if (bad) { console.log(`FAILED: ${bad} stage(s)`); process.exit(1); }
console.log('OK - every stage drawn agrees with the emulator');
