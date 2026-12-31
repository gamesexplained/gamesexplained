// The cavern drawn from above from the game's own rows, characters and shapes, as colour numbers, any
// part of it: a view the game never shows, since its screen holds one column and four bands. The
// stage's things and Harry go over it where the game has them. ../../test_stages.js holds it to the
// picture of the game's own screen, pixel for pixel. No DOM.
//
//   PFDraw.cavern(M)            the whole of it, 2560 by 1536, M a stage's memory (or its stock's)
//   PFDraw.band(px, w, ox, oy, M, row, col)     one band, 320 by 48; row is the template row, 0-31
//   PFDraw.water(px, w, x0, y0, h, M, phase)    the rivers' surface rows over it, at phase (the game's $59)
//   PFDraw.sprite(px, w, h, x, y, M, shape, colour, tall)
//   PFDraw.scene(px, w, h, x0, y0, whole, st, things)   a w by h view from (x0, y0): the cavern, things
//                               and, with a stage, Harry and its own bands' things
(function (root) {
'use strict';
const WIDE = 2560, TALL = 1536;
// The interrupt sets a row's two colours 43 lines before its characters begin (band_sprites), so all but
// the first LEAD lines of a row are in the next one's: the trunks, row 2, are orange and not light green
const LEAD = 4, SET = [2, 3, 4].map(row => [row >= 3 ? 8 : 13, 9, row >= 4 ? 6 : 5, 0]);
const colours = (row, line) => SET[Math.max(0, Math.min(2, row - 2 + (line >= LEAD ? 1 : 0)))];
function glyph(px, w, x, y, M, c, row, line, h = 1e9) {
  for (let r = 0; r < 8; r++) {
    if (y + r < 0 || y + r >= h) continue;
    const cols = colours(row, line + r), b = M[0x7000 + 8 * c + r];
    let o = (y + r) * w + x;
    for (let i = 6; i >= 0; i -= 2) { const k = cols[b >> i & 3]; px[o++] = k; px[o++] = k; }
  }
}
const rowAt = (M, row, col, r) => { const t = 0xA7BB + 12 * (M[0xA9E3 + 8 * row + col] & 0x3F) + 2 * r; return M[t] | M[t + 1] << 8; };
function band(px, w, ox, oy, M, row, col) {
  for (let r = 0; r < 6; r++) { const a = rowAt(M, row, col, r); for (let c = 0; c < 40; c++) glyph(px, w, ox + 8 * c, oy + 8 * r, M, M[a + c], row, 8 * r); }
}
function cavern(M) {
  const px = new Uint8Array(WIDE * TALL);
  for (let row = 0; row < 32; row++) for (let col = 0; col < 8; col++) band(px, WIDE, 320 * col, 48 * row, M, row, col);
  return px;
}
// the cells whose template has a river's surface in it, and in which of its six rows
let surface = null;
function surfaces(M) {
  if (!surface) { surface = []; for (let row = 0; row < 32; row++) for (let col = 0; col < 8; col++) for (let r = 0; r < 6; r++) if (rowAt(M, row, col, r) & 1) surface.push([row, col, r]); }
  return surface;
}
function water(px, w, x0, y0, h, M, phase) {
  const k = (phase & 0x38) >> 3, pg = M[0x8858 + k], src = ((M[0x8894 + pg] | M[0x8896 + pg] << 8) + M[0x8850 + k]) & 0xFFFF;
  for (const [row, col, r] of surfaces(M)) {
    const y = 48 * row + 8 * r - y0;
    if (y <= -8 || y >= h) continue;
    let kind = (8 * row + col - 0x20) & 255; if (kind >= 0xC0) kind -= 0xC0;
    const last = M[0x8898 + kind], n = M[0x88B0 + kind];
    for (let c = last; c >= last - n; c--) { const x = 320 * col + 8 * c - x0; if (x >= 0 && x + 8 <= w) glyph(px, w, x, y, M, M[src + c], row, 8 * r, h); }
  }
}
function sprite(px, w, h, x, y, M, shape, colour, tall) {
  const at = 0x4000 + 64 * shape, cols = [0, 8, colour, 9];
  for (let r = 0; r < (tall ? 42 : 21); r++) {
    const Y = y + r;
    if (Y < 0 || Y >= h) continue;
    for (let b = 0; b < 3; b++) for (let i = 6, k = 0; i >= 0; i -= 2, k++) {
      const c = M[at + 3 * (tall ? r >> 1 : r) + b] >> i & 3;
      if (!c) continue;
      for (let d = 0; d < 2; d++) { const X = x + 8 * b + 2 * k + d; if (X >= 0 && X < w) px[Y * w + X] = cols[c]; }
    }
  }
}
function thing(px, w, h, x0, y0, M, t) { sprite(px, w, h, t.x - x0, t.y - y0, M, t.shape, t.colour, t.tall); }
function harry(px, w, h, x0, y0, st) {
  const a = st.harry();
  if (a.balloon) sprite(px, w, h, a.x - x0, a.y - 21 - y0, st.M, a.balloon, 6);
  if (a.shape) sprite(px, w, h, a.x - x0, a.y - y0, st.M, a.shape, 5);
}
function scene(px, w, h, x0, y0, whole, st, things, mem) {
  const M = st ? st.M : mem;
  const l = Math.max(0, -x0), r = Math.min(w, WIDE - x0);
  for (let y = 0; y < h; y++) {
    const Y = y + y0;
    if (Y < 0 || Y >= TALL || l || r < w) px.fill(0, y * w, y * w + w);
    if (Y >= 0 && Y < TALL && r > l) px.set(whole.subarray(Y * WIDE + x0 + l, Y * WIDE + x0 + r), y * w + l);
  }
  water(px, w, x0, y0, h, M, M[0x59]);
  if (things) for (const t of things) thing(px, w, h, x0, y0, M, t);
  if (st) { for (const t of st.things()) thing(px, w, h, x0, y0, M, t); harry(px, w, h, x0, y0, st); }
}
root.PFDraw = { WIDE, TALL, cavern, band, water, surfaces, sprite, scene, glyph, colours, rowAt };
})(typeof window !== 'undefined' ? window : globalThis);
