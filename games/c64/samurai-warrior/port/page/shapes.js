// The figures' shapes as the game builds them into their sprites (frame_build, piece_place,
// piece_unpack), for the Maps and Graphics tabs. A frame is three columns of three pieces: the
// left and right columns are a figure's two sprites, the third a sprite of figure 3's pair that a
// wide frame (a sword held out) borrows. A piece is one sprite's block, 24 by 21 pixels, packed: a
// byte below $80 is a count of bytes that follow, copied; $80 + n repeats the next byte n times;
// until 63 bytes. The second set of pieces (type_piece_set) reads its piece tables at $1900/$1B00
// instead of $1800/$1A00, and its frames are 126 ($7E) on in the nine frame tables.
//   SWShapes.piece(M, p, set): piece p's 63 bytes
//   SWShapes.frame(M, f, set): { px, w: 72, h: 63, wide } - each pixel 0 (none), 1 (sprite colour
//     $D025, white in play), 2 (the figure's own colour), 3 ($D026, black), the multicolour sprite's
//     four values; the third column at x 48-71, wide when it holds a piece
//   SWShapes.paint(img, x0, y0, W, s, colours, flip): s (a frame) into RGBA img (W pixels wide) at
//     x0, y0, with colours[v] as [r, g, b] (none for v 0); flip draws it facing left, as the game
//     does (each byte's four pixels reversed through pair_mirror, each row's bytes reversed through
//     mirror_index, the third column put 48 pixels back): the two sprites at x0 to x0 + 47 and the
//     third column at x0 - 24.
(function (root) {
'use strict';
const TABLES = [['frame_top_left', 'frame_mid_left', 'frame_bottom_left'],
  ['frame_top_right', 'frame_mid_right', 'frame_bottom_right'],
  ['frame_top_third', 'frame_mid_third', 'frame_bottom_third']];
function piece(M, p, set) {
  const a = M[0x1800 + 0x100 * set + p] | M[0x1A00 + 0x100 * set + p] << 8;
  const out = new Uint8Array(63);
  let i = a, y = 0;
  while (y < 63) {
    const b = M[(i++) & 0xFFFF];
    if (b & 0x80) { const v = M[(i++) & 0xFFFF]; for (let k = 0; k < (b & 0x7F) && y < 63; k++) out[y++] = v; }
    else for (let k = 0; k < b && y < 63; k++) out[y++] = M[(i++) & 0xFFFF];
  }
  return out;
}
function frame(M, f, set) {
  const N = root.SWNames;
  const g = set ? (f + 0x7E) & 255 : f;
  const px = new Uint8Array(72 * 63);
  let wide = false;
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) {
    const p = M[N[TABLES[c][r]] + g];
    if (c === 2 && p) wide = true;
    const d = piece(M, p, set);
    for (let y = 0; y < 21; y++) for (let k = 0; k < 12; k++) {
      const v = (d[y * 3 + (k >> 2)] >> (6 - 2 * (k & 3))) & 3;
      px[(r * 21 + y) * 72 + c * 24 + 2 * k] = px[(r * 21 + y) * 72 + c * 24 + 2 * k + 1] = v;
    }
  }
  return { px, w: 72, h: 63, wide };
}
function paint(img, x0, y0, W, s, colours, flip) {
  const H = img.length / 4 / W;
  for (let y = 0; y < 63; y++) for (let x = 0; x < 72; x++) {
    const v = s.px[y * 72 + x];
    if (!v) continue;
    const X = flip ? (x < 48 ? x0 + 47 - x : x0 - 1 - (x - 48)) : x0 + x, Y = y0 + y;
    if (X < 0 || X >= W || Y < 0 || Y >= H) continue;
    const o = (Y * W + X) * 4, c = colours[v];
    img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; img[o + 3] = 255;
  }
}
root.SWShapes = { piece, frame, paint };
})(typeof window !== 'undefined' ? window : globalThis);
