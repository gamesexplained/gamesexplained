// The raster interrupt, irq_band ($9DBC), through the KERNAL's IRQ vector: five bands of 48 lines
// that follow the scroll. At the first it sets the scroll and the screen buffer; at every band the
// band's colours and sprites (band_sprites), the collisions of the band just drawn (latch_hits)
// and the next interrupt's line (next_band_line); after the last it clears band_busy.
(function (root) {
'use strict';
const G = root.PFGroups = root.PFGroups || {};
G.irq = function (P) {
  const M = P.M;
  const io = P.io;
  const vic = r => io.vicRead(r);
  const vicW = (r, v) => io.vicWrite(r, v & 255);
  const BAND_LINE = 0x08, BAND_COUNT = 0x09, FINE = 0x1E, VIEW = 0x1D;

  // first_band_line ($97C7)
  P.first_band_line = function () {
    let a = (0x3D - M[FINE] - 1) & 255;
    if (a >= 0x3B) a = (a - 0x30) & 255;
    M[BAND_LINE] = a;
    M[BAND_COUNT] = 0;
  };
  // band_sprites ($97D9): the sprites and colours of band x (band_count)
  P.band_sprites = function () {
    let x = M[BAND_COUNT];
    if (x) {
      const y = (P.zp(0x9A, x - 1) & 0x84) === 0x84 ? 0x36 : 0;
      M[0x7BFB] = y; M[0x7FFB] = y;
    }
    const row = (M[VIEW] + M[BAND_COUNT] + (M[FINE] >= 2 ? 1 : 0)) & 255;
    vicW(0x23, row >= 4 ? 6 : 5);
    vicW(0x21, row >= 3 ? 8 : 0x0D);
    if (!x) {
      vicW(0x01, 0x3E); vicW(0x03, 0x3E); vicW(0x05, 0x3E);
      M[0x7BF8] = M[0x7FF8] = 0x80;
      M[0x7BF9] = M[0x7FF9] = 0x81;
      vicW(0x1C, vic(0x1C) | 3);
    } else if (x === 2) {
      vicW(0x1C, vic(0x1C) & 0xFC);
      vicW(0x01, 0xDF); vicW(0x03, 0xDF);
      const play = M[0x02] === 0x80;
      M[0x7BF8] = M[0x7FF8] = play ? 0x54 : 0x6E;
      M[0x7BF9] = M[0x7FF9] = play ? 0x52 : 0x6A;
    }
    const things = P.zp(0x33, x);
    const kind = things & 0x0F;
    vicW(0x0D, (M[BAND_LINE] + M[0x1F + kind]) & 255);
    const cx = P.zp(0x29, x) << 1;
    vicW(0x0C, cx & 255);
    vicW(0x10, cx > 255 ? vic(0x10) | 0x40 : vic(0x10) & 0xBF);
    vicW(0x2D, kind === 7 ? io.sidRead(0x1B) & 1 : M[0xA387 + kind]);
    const f = P.zp(0x38, x);
    M[0x7BFE] = f; M[0x7FFE] = f;
    const taken = M[0x74 + row] & M[0xA3B7 + M[0x4E]];
    const item = (taken ? 0 : things) & 0xF0;
    vicW(0x17, item === 0x70 ? 0x80 : 0);
    const k = item >> 4;
    const ix = M[0xA3A7 + k] << 1;
    vicW(0x0E, ix & 255);
    vicW(0x10, ix > 255 ? vic(0x10) | 0x80 : vic(0x10) & 0x7F);
    vicW(0x0F, (M[BAND_LINE] + M[0xA3AF + k]) & 255);
    vicW(0x2E, M[0xA397 + k]);
    const fi = P.zp(0x3F, x);
    M[0x7BFF] = fi; M[0x7FFF] = fi;
    vicW(0x07, (0x31 + M[BAND_LINE]) & 255);
    return x;
  };
  // irq_band ($9DBC)
  P.irq_band = function () {
    if (!M[BAND_COUNT]) {
      P.first_band_line();
      vicW(0x18, M[0x9E42 + P.buffer_d018(M[0x4E])]);
      let a = (M[FINE] & 7) ^ 0x17;
      if (M[0x49] & 0x80) a &= 0xEF;
      vicW(0x11, a);
      vicW(0x15, 0xFF);
    }
    const x = P.band_sprites();
    // latch_hits ($9915): the collisions of the band just drawn
    P.zpw(0x93, x, vic(0x1E));
    // next_band_line ($990C)
    const n = M[BAND_LINE] + 0x30;
    M[BAND_COUNT] = (x + 1) & 255;
    if (n <= 255 && n < 0xF6) {
      M[BAND_LINE] = n;
      vicW(0x12, n);
      M[0x07] = (M[0x07] + 1) & 255;
    } else {
      M[0x07] = 0;
      M[BAND_COUNT] = 0;
      vicW(0x12, (0x30 + M[BAND_LINE]) & 255);
    }
    vicW(0x19, 0x81);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
