'use strict';
// The Graphics tab, held to the listing. graphics.html carries stretches of the game's memory (the
// animations and sets of sprites with their pictures and masks, the items, the bell, the
// searchlight's pool and the zoom box's tiles: tg_data.js checks them against listing.json and
// that none is an instruction) and reads them with its block /* tg-sprites */. Here:
// - every frame of the five sets of sprites (stove and crate, prisoners, dogs, guards, commandant)
//   and every animation of the 24 is read again from the listing as setup_plotting ($E420) and
//   choose_anim ($B6C2) read them, and must agree with the page's;
// - each picture the page draws, mirrored and not, is the listing's bytes bit for bit: a pixel is
//   ink where the picture has a bit, and the scenery shows only where the mask has one and the
//   picture none (plot_line: the window's byte AND the mask, OR the picture);
// - the loading picture the page carries is the screen at the loader's hand-over, which hashed as
//   below on 12 December 2026 (work/entry.sna, $4000-$5AFF; the tape's block decrypts as it loads,
//   so no bytes on the tape match it).
//   node games/spectrum/the-great-escape/test_graphics.js [--write]
const path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { carry } = require('./tg_data.js');
const g = game(__dirname);
const RANGES = [[0xA147, 0xA15F], [0xAF3E, 0xAF8E], [0xCDF2, 0xDB9E], [0xDD69, 0xE0D7]];
const PM = carry(g, 'graphics.html', RANGES, process.argv.includes('--write'));
globalThis.atob = globalThis.atob || (s => Buffer.from(s, 'base64').toString('binary'));
const { tgFrame, tgAnim, tgPixels } = g.run('graphics.html', 'tg-sprites', 'tgFrame', 'tgAnim', 'tgPixels');
const L = g.listing().ram;
let fails = 0, n = 0;
const fail = w => { fails++; console.log('FAIL ' + w); };
const SETS = [[0xCE22, 1], [0xCE28, 1], [0xCE2E, 12], [0xCE76, 8], [0xCEA6, 8], [0xCED6, 8]];
const rev = b => { let r = 0; for (let k = 0; k < 8; k++) if (b & (1 << k)) r |= 0x80 >> k; return r; };
for (const [set, count] of SETS) for (let f = 0; f < count; f++) {
  const a = set + 6 * f, F = tgFrame(PM, set, f);
  const want = { wb: L[a] - 1, h: L[a + 1], pic: L[a + 2] | L[a + 3] << 8, mask: L[a + 4] | L[a + 5] << 8 };
  if (JSON.stringify(F) !== JSON.stringify(want)) fail(`set $${set.toString(16)} frame ${f}: ${JSON.stringify(F)} for ${JSON.stringify(want)}`);
  for (const flip of [false, true]) {
    const px = tgPixels(PM, F.pic, F.mask, F.wb, F.h, flip);
    for (let y = 0; y < F.h; y++) for (let j = 0; j < F.wb; j++) {
      let p = L[F.pic + y * F.wb + j], m = L[F.mask + y * F.wb + j], col = j;
      if (flip) { p = rev(p); m = rev(m); col = F.wb - 1 - j; }
      for (let k = 0; k < 8; k++) {
        const pb = (p >> (7 - k)) & 1, mb = (m >> (7 - k)) & 1, v = px[y * F.wb * 8 + col * 8 + k];
        if (v !== (pb ? 1 : mb ? 0 : 2)) { fail(`set $${set.toString(16)} frame ${f}${flip ? ' mirrored' : ''}: line ${y}, pixel ${col * 8 + k}`); y = F.h; break; }
      }
    }
    n++;
  }
}
for (let i = 0; i < 24; i++) {
  const A = tgAnim(PM, i), a = L[0xCDF2 + 2 * i] | L[0xCDF3 + 2 * i] << 8;
  if (A.frames.length !== L[a] || A.from !== L[a + 1] || A.back !== L[a + 2] || A.scroll !== L[a + 3]) fail('animation ' + i + ': its head');
  A.frames.forEach((f, k) => { const b = a + 4 + 4 * k; if (((f.dx & 0xFF) !== L[b]) || ((f.dy & 0xFF) !== L[b + 1]) || ((f.dh & 0xFF) !== L[b + 2]) || f.sprite !== L[b + 3]) fail(`animation ${i} frame ${k}`); });
}
const pic = Buffer.from(JSON.parse(/<script type="application\/json" id="tg-loading">([^<]*)<\/script>/.exec(g.read('graphics.html'))[1]), 'base64');
const sha = crypto.createHash('sha256').update(pic).digest('hex');
if (pic.length !== 6912 || sha !== '7eff616121a684dd0c0e9e7642181129aadb2dc9951c8a4c804c86dd8c55803d') fail(`the loading picture: ${pic.length} bytes, SHA-256 ${sha}`);
console.log(`${n} pictures, 24 animations and the loading picture`);
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
