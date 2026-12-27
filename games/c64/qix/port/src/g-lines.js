// The two line routines (Bresenham's, a multicolour pixel at a time) and what they draw: the field's
// border, the message box and the Qix. The masks at $150B, $150F and $1513 are a pixel in colours 3,
// 1 and 2, and those at $1517 clear one.
(function (root) {
'use strict';
root.QixGroups.lines = function (P) {
  const M = P.M, REST = P.REST;
  const C3 = 0x150B, C1 = 0x150F, C2 = 0x1513, CLEAR = 0x1517;

  // the cell of the bitmap that holds x,y at $53/$54, and the pixel's place in it at $49/$4A
  P.line_cell = (x, y) => {
    M[0x42] = x; M[0x43] = y;
    P.setWord(0x53, 0x2000 + (x & 0xFC) * 2 + P.word(0x151B + (y >> 2 & 0xFE)));
    M[0x49] = x & 3; M[0x4A] = y & 7;
  };
  const mode = plot => { M[0x4E] = (plot ? 0x80 : 0) | M[0x4E] >> 1; };

  P.line_begin_common = (a, x, y) => { mode(true); M[0x15C7] = a; P.line_cell(x, y); P.plot_all(x & 3, y & 7); };
  P.line_begin_erase = (x, y) => P.line_begin_common(0x80, x, y);
  P.line_begin_all = (x, y) => P.line_begin_common(0, x, y);
  // a pixel in all three planes, each in its own pattern ($51, $50, $4F); in the bitmap alone with
  // $15C7 bit 7
  P.plot_all = (x, y) => {
    const m = M[C3 + x], on = M[0x4E] & 0x80;
    const put = (p, pattern) => { const v = M[p]; M[p] = ((on ? v ^ pattern : v) & m) ^ v; };
    if (!(M[0x15C7] & 0x80)) {
      M[0x55] = M[0x53];
      put((M[0x54] | 0x60) << 8 | M[0x53] + y, M[0x51]);
      M[0x56] = M[0x54] | 0xE0;
      put(M[0x56] << 8 | M[0x53] + y, M[0x50]);
    }
    put(P.word(0x53) + y, M[0x4F]);
  };

  // a line from the last point to x,y; a pixel that ends it early (pixel_op) returns true
  const setUp = (x, y) => {
    M[0x44] = x; M[0x45] = y;
    const dx = x - M[0x42], dy = y - M[0x43], w = Math.abs(dx), h = ~Math.abs(dy) & 255;
    M[0x4B] = (dy > 0 ? 0x80 : 0) | (dx >= 0 ? 0x40 : 0) | M[0x4B] >> 2;
    M[0x46] = M[0x48] = w; M[0x47] = h;
    M[0x4C] = h - w; M[0x4D] = h >= w ? 0x80 : 0;
    return { x: M[0x49], y: M[0x4A], a: h };
  };
  // one step along the line in s: false at its end
  const step = s => {
    const sum = s.a + M[0x48] + 1;
    let across = sum > 255;
    M[0x48] = sum;
    M[0x4C]++;
    if (!M[0x4C]) { const last = M[0x4D] & 0x80; M[0x4D] <<= 1; if (last) return false; across = false; }
    if (across) {
      if (M[0x4B] & 0x40) { if (++s.x > 3) { s.x = 0; P.addWord(0x53, 8); } }
      else if (--s.x < 0) { s.x = 3; P.addWord(0x53, -8); }
      s.a = M[0x47];
    } else {
      if (M[0x4B] & 0x80) { if (++s.y > 7) { s.y = 0; P.addWord(0x53, 0x140); } }
      else if (--s.y < 0) { s.y = 7; P.addWord(0x53, -0x140); }
      s.a = M[0x46];
    }
    return true;
  };
  P.line_step = step;
  P.line_all_step = s => step(s);
  P.line_all_to = (x, y) => { const s = setUp(x, y); while (P.line_all_step(s)) P.plot_all(s.x, s.y); };

  P.line_start = plot => (x, y) => { mode(plot); P.line_cell(x, y); P.pixel_op(x & 3, y & 7); };
  P.line_start_plot = P.line_start(true);
  P.line_start_test = P.line_start(false);
  P.line_begin = (x, y) => { M[0x0285] = 0; if (M[0xB3] & 0x80) P.line_start_plot(x, y); else P.line_start_test(x, y); };
  P.line_to = (x, y) => {
    const s = setUp(x, y);
    while (P.line_step(s)) if (P.pixel_op(s.x, s.y)) return;
    M[0x0270] = 0;
  };
  // One pixel of a Qix's line. Testing ($0286 bit 7), a pixel of colour 3 in the $E000 plane ends the
  // line. Drawing or erasing, a pixel of the marker's line in the $6000 plane kills the marker; a
  // pixel goes on only where the $E000 plane is empty, and comes off only where the Qix put it.
  P.pixel_op = (x, y) => {
    const m3 = M[C3 + x], m1 = M[C1 + x], m2 = M[C2 + x], clear = M[CLEAR + x];
    M[0x55] = M[0x53];
    if (M[0x0286] & 0x80) {
      M[0x56] = M[0x54] | 0xE0;
      if ((M[P.word(0x55) + y] & m3) !== m3) return false;
      M[0x0285] = 0x80;
      return true;
    }
    if ((M[(M[0x54] & 0x3F | 0x60) << 8 | M[0x55] + y] & m3) === m1) M[0x1E] = 0x80;
    M[0x56] = M[0x54] | 0xE0;
    const q = P.word(0x55) + y, p = P.word(0x53) + y, was = M[q] & m3;
    if (!(M[0x4E] & 0x80)) { if (was === m2) { M[q] &= clear; M[p] &= clear; } }
    else if (was !== m1 && was !== m3) { M[q] = M[q] & clear | m2; M[p] ^= M[0x4F] & m3; }
    return false;
  };

  // ---- the field's border
  const line = (x0, y0, x1, y1) => { P.line_begin_all(x0 & 255, y0 & 255); P.line_all_to(x1 & 255, y1 & 255); };
  const rect = function* (d) {
    const l = M[0x1575] - d, r = M[0x1576] + d, t = M[0x1577] - d, b = M[0x1578] + d;
    const sides = d ? [[r, t, r, b], [l, t, l, b], [l, t, r, t], [l, b, r, b]] : [[l, t, l, b], [r, t, r, b], [l, t, r, t], [l, b, r, b]];
    for (const s of sides) { line(...s); yield REST; }
  };
  const patterns = (a, b, c) => { M[0x4F] = a; M[0x50] = b; M[0x51] = c; };
  P.draw_rect = function* () { yield* rect(0); };
  P.draw_rect_outer = function* () { yield* rect(1); };
  P.draw_border = function* () { patterns(0xFF, 0xFF, 0xFF); yield* P.draw_rect(); patterns(0xFF, 0x55, 0); yield* P.draw_rect_outer(); };
  P.draw_border_solid = function* () { patterns(0xFF, 0xFF, 0xFF); yield* P.draw_rect(); patterns(0xFF, 0xFF, 0xFF); yield* P.draw_rect_outer(); };
};
})(typeof window !== 'undefined' ? window : globalThis);
