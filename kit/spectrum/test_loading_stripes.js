'use strict';
// The border of site/lib/spectrum.js's loading picture, on a made-up picture: with two colours it
// turns over at every edge of the signal, as the ROM's loader does, and with eight it moves on to
// the next at every edge, as a loader that steps through the colours does (#1070). Each band's
// colour is the one its edge starts, counted from the picture's first byte.
// Exits 1 on any failure.  node kit/spectrum/test_loading_stripes.js
require('../../site/lib/spectrum.js');
const S = globalThis.Spectrum;
let fails = 0;
const check = (what, got, want) => {
  const ok = String(got) === String(want);
  if (!ok) fails++;
  console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : `: got ${got}, want ${want}`));
};

const bit0 = 855, bit1 = 1710, pic = Uint8Array.from({ length: 6912 }, (_, i) => (i * 37 + 11) & 255);
const before = new Uint8Array(6912), ends = S.tapeTimes(pic, bit0, bit1);
// the edges of byte k: the first starts at the end of byte k - 1, each lasts one pulse
const edgesOf = (k) => { const out = []; let at = k ? ends[k - 1] : 0; for (let e = 0; e < 16; e++) { out.push(at); at += (pic[k] >> (7 - (e >> 1))) & 1 ? bit1 : bit0; } return out; };

const k = 100, starts = edgesOf(k);
check('edgeAt counts the edges from the first byte', [0, 5, 15].map((e) => S.edgeAt(pic, ends, bit0, bit1, starts[e] + 1)).join(), [1600, 1605, 1615].join());
check('edgeAt once the picture is in', S.edgeAt(pic, ends, bit0, bit1, ends[6911] + 1), 6912 * 16);
check('stripe is the edge\'s count, turned over each edge', [0, 5, 15].map((e) => S.stripe(pic, ends, bit0, bit1, starts[e] + 1)).join(), '0,1,1');

// the border's colour at time t: the pixel the beam draws then, on the top border's line
const at = (stripes, t) => {
  const frame = Math.floor(t / 69888) * 69888, y = Math.floor((t - frame) / 224) - 64 + 16;
  if (y < 0 || y >= 16) return null;                       // only the top border, for a clean read
  const x = 16 + Math.floor(((t - frame) % 224) * 2);
  if (x >= 288) return null;
  const img = S.loadingPixels(before, pic, ends, bit0, bit1, t, { stripes });
  const o = 4 * (y * img.width + x), hex = '#' + [0, 1, 2].map((i) => img.data[o + i].toString(16).padStart(2, '0')).join('');
  return S.PAL.indexOf(hex);
};
const two = [1, 6], eight = [0, 1, 2, 3, 4, 5, 6, 7];
const twoSeen = [], eightSeen = [], twoWant = [], eightWant = [];
for (let b = 50; b < 6000 && eightSeen.length < 40; b += 7) {
  for (const [e, t] of edgesOf(b).entries()) {
    const c2 = at(two, t + 2), c8 = at(eight, t + 2);
    if (c2 === null || c8 === null) continue;
    twoSeen.push(c2); twoWant.push(two[(b * 16 + e) % 2]);
    eightSeen.push(c8); eightWant.push(eight[(b * 16 + e) % 8]);
  }
}
check('the border was read at 40 edges or more', eightSeen.length >= 40, true);
check('two colours: turned over at every edge', twoSeen.join(), twoWant.join());
check('eight colours: the next at every edge', eightSeen.join(), eightWant.join());
check('eight colours: all eight drawn', new Set(eightSeen).size, 8);
const done = S.loadingPixels(before, pic, ends, bit0, bit1, ends[6911], { stripes: eight, borderColour: 2 });
check('once the picture is in, the border is borderColour', [done.data[0], done.data[1], done.data[2]].join(), '215,0,0');

console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
