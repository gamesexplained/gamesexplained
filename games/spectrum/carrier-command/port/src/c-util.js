// The panel's drawing, the pointer, the keyboard and the small routines everything shares
// ($9E41-$AC9D).
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.util = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const sb = v => (v & 0x80) !== 0;
  const sra = v => ((v & 0x80) | (v >> 1)) & 255;
  const inc8 = (hl, d) => (hl & 0xFF00) | ((hl + d) & 255);   // INC L / DEC L

  // time_lapse_icon ($9E41): Icon $41, the time lapse: the message TIME LAPSE ACTIVE ($E2E1, through
  // $AAC1), and 25 passes of the world run at once on its next turn ($B98E, objects_turn in bank 6);
  // a click while that message still shows makes the click's sound first.
  P.def(0x9E41, 'time_lapse_icon', () => {
    if (w(0xB911) === 0xE2E1 && M[0xB913]) P.sfx_901F({});
    M[0xB98E] = 0x19;
    return P.jump(0xAAC1, { hl: 0xE2E1, de: w(0xB911) });
  });
  // icon_frame ($9E5E): B icon frames' attributes, two cells across and two down, black on bright
  // yellow ($70), at HL, each three rows below the last.
  P.def(0x9E5E, 'icon_frame', r => {
    let hl = r.hl, b = r.b;
    do {
      M[hl] = 0x70; hl = inc8(hl, 1); M[hl] = 0x70;
      hl = (hl + 0x20) & 0xFFFF; M[hl] = 0x70; hl = inc8(hl, -1); M[hl] = 0x70;
      hl = (hl + 0x40) & 0xFFFF;
      b = (b - 1) & 255;
    } while (b);
    return { a: 0x70, hl, b: 0, de: 0x20 };
  });
  // icon_light ($9E6F) and icon_unlight ($9E75): icon A lit (attribute $4F, BRIGHT white on
  // blue) or unlit ($70). Icons 8 to 17 are the side columns' (five a side, three rows apart);
  // the others are found in the screen's table at ($B93F): a count, then each icon's number, its
  // count of cells and their offsets from $5A00.
  const light = (r, v) => {
    const a = r.a;
    if (a >= 0x08 && a < 0x12) {
      let k = a - 8;
      const right = k >= 5;
      if (right) k -= 5;
      let hl = (0x5821 + 0x60 * k + (right ? 0x1C : 0)) & 0xFFFF;
      M[hl] = v; hl = inc8(hl, 1); M[hl] = v; hl = (hl + 0x20) & 0xFFFF; M[hl] = v; hl = inc8(hl, -1); M[hl] = v;
      return { a, cf: true, hl, de: 0x20, af_: v << 8 };
    }
    let hl = w(0xB93F), b = M[hl];
    if (!b) return { a, zf: true, hl, b, af_: v << 8 };
    for (;;) {
      hl++;
      const match = M[hl] === a;
      hl++;
      const e = M[hl];
      if (match) {
        for (let n = e; n; n--) { hl++; M[0x5A00 | M[hl]] = v; }
        return { a, cf: true, hl, b: 0, de: 0x5A00 | M[hl], af_: v << 8 };
      }
      hl = (hl + e) & 0xFFFF;
      b = (b - 1) & 255;
      if (!b) return { a, hl, b, de: e, af_: v << 8 };
    }
  };
  P.def(0x9E6F, 'icon_light', r => light(r, 0x4F));
  P.def(0x9E75, 'icon_unlight', r => light(r, 0x70));

  // draw_icons ($9EC9, $9ECC): five 16 x 16 icons, the picture addresses in the list at HL, down
  // the screen from DE ($403D at $9EC9: the right-hand column), three rows apart.
  P.def(0x9EC9, 'draw_icons_right', r => P.draw_icons(Object.assign({}, r, { de: 0x403D })));
  P.def(0x9ECC, 'draw_icons', r => {
    let hl = r.hl, de = r.de;
    for (let b = 5; b; b--) {
      const src = w(hl); hl = (hl + 2) & 0xFFFF;
      P.draw_block({ hl: src, de, b: 2, c: 2 });
      const e = (de & 255) + 0x60;
      de = e > 255 ? (((de & 0xFF00) + 0x800) | (e & 255)) & 0xFFFF : (de & 0xFF00) | e;
    }
    return { hl, de, b: 0 };
  });
  // draw_block ($9EED): a picture of B rows of C characters, eight bytes each in turn (the
  // picture's address counting in its low byte only), onto the screen at DE; or, with its LD A,(HL)
  // at $9EF4 made XOR A, the block cleared.
  P.def(0x9EED, 'draw_block', r => {
    let hl = r.hl, de = r.de, rows = r.b, a = 0;
    const clear = M[0x9EF4] === 0xAF;  // the LD A,(HL) made XOR A: the block cleared
    do {
      let e = de;
      for (let c = r.c; ; ) {
        let d = e;
        for (let k = 0; k < 8; k++) { M[d] = clear ? 0 : M[hl]; hl = inc8(hl, 1); d = (d + 0x100) & 0xFFFF; }
        e = inc8(e, 1);
        c = (c - 1) & 255;
        if (!c) break;
      }
      const lo = (de & 255) + 0x20;
      a = lo & 255;
      if (lo > 255) { de = (((de & 0xFF00) + 0x800) | a) & 0xFFFF; a = de >> 8; } else de = (de & 0xFF00) | a;
      rows = (rows - 1) & 255;
    } while (rows);
    return { hl, de, a: 0, af_: a << 8, b: r.b, c: r.c };
  });
  // pointer_home ($9F10): the pointer to x = 124, y = 8 and drawn, the click cleared.
  P.def(0x9F10, 'pointer_home', () => {
    setw(0xB733, 0x087C);
    P.jump(0xA6E6, {});
    P.store(0xB751, 0);
    return { a: 0 };
  });
  // draw_boxes ($9F1F): the panel's boxes from a list at HL: a count, then six bytes a box: its
  // corner in pixels (x, y), its size in characters (width, height; bit 7 of the height set: no
  // picture) and its picture's address. Each is drawn into the buffer ($6000 up: the screen's
  // layout less $2000), its attributes set to white on black ($70) and its frame drawn round it
  // with bank 6's lines: two sides, the top, and a shadow three lines deep below.
  P.def(0x9F1F, 'draw_boxes', r => {
    let hl = r.hl;
    let n = M[hl];
    if (!n) return { a: 0, zf: true, hl };
    do {
      hl = (hl + 1) & 0xFFFF;
      const de0 = w(hl); hl = (hl + 2) & 0xFFFF;
      const at = P.jump(0xAA2D, { de: de0 }).hl;
      let c = M[hl], b = M[(hl + 1) & 0xFFFF];
      const pic = M[(hl + 2) & 0xFFFF] | M[(hl + 3) & 0xFFFF] << 8;
      hl = (hl + 3) & 0xFFFF;
      if (b & 0x80) b &= 0x7F;
      else P.draw_block({ hl: pic, de: at, b, c });
      let q = P.box_attrs({ hl: de0, b, c });
      b = ((((b << 2) + 1) & 255) << 1) & 255;
      c = ((((c << 2) + 1) & 255) << 1) & 255;
      const d = ((de0 >> 8) - 1) & 255, e = ((de0 & 255) - 1) & 255;
      q = P.far(6, 0xEB03, { a: q.a, b, c, d, e, hl: q.hl });
      q = P.far(6, 0xEB03, { a: (e + c - 1) & 255, b, c, d, e: (e + c - 1) & 255, hl: q.hl });
      q = P.far(6, 0xEAD5, { a: q.a, b: c, c, d, e, hl: q.hl });
      let dd = (d + b - 1) & 255, ee = e, bb = c;
      for (let k = 3; k; k--) {
        q = P.far(6, 0xEAD5, { a: dd, b: bb, c, d: dd, e: ee, hl: q.hl });
        dd = (dd + 1) & 255; ee = (ee + 1) & 255; bb = (bb - 2) & 255;
      }
      bb = (bb + 2) & 255; dd = (dd - 2) & 255; ee = (ee - 1) & 255;
      P.far(6, 0xEAEB, { a: 0, b: bb, c, d: dd, e: ee, hl: q.hl });
      n = (n - 1) & 255;
    } while (n);
    return { hl: (hl + 1) & 0xFFFF, b: 0 };
  });
  // box_attrs ($9FB2): B rows of C attribute cells, black on bright yellow ($70), in the attribute
  // buffer at $6800 from the cell under pixel (L, H).
  P.def(0x9FB2, 'box_attrs', r => {
    let hl = (P.attr_offset({ hl: r.hl }).hl + 0x6800) & 0xFFFF;
    let rows = r.b;
    do {
      let x = hl, k = r.c;
      do { M[x] = 0x70; x = inc8(x, 1); k = (k - 1) & 255; } while (k);
      hl = (hl + 0x20) & 0xFFFF;
      rows = (rows - 1) & 255;
    } while (rows);
    return { hl, a: 0, b: 0, c: r.c, de: 0x20, af_: 0x7000 };
  });
  // attr_offset ($9FCE): the attribute cell's offset (row x 32 + column) under pixel x = L,
  // y = H.
  P.def(0x9FCE, 'attr_offset', r => ({ hl: (((r.hl >> 8) >> 3) << 5) + ((r.hl & 255) >> 3) }));
  // side_icon_at ($9FE1): whether pixel x = L, y = H is on one of the side columns' icons above
  // y = 120: carry and the icon (8-12 on the left, 13-17 on the right).
  P.def(0x9FE1, 'side_icon_at', r => {
    const y = r.hl >> 8, x = r.hl & 255;
    if (y >= 0x78 || y < 0x08) return { cf: false, c: 8 };
    const bands = [[0x18, 0x20], [0x30, 0x38], [0x48, 0x50], [0x60, 0x68]];
    let c = 8;
    for (const [end, next] of bands) {
      if (y < end) break;
      c++;
      if (y < next) return { cf: false, c };
    }
    if (x < 0x08) return { cf: false, c };
    if (x < 0x18) return { a: c, cf: true, c };
    if (x < 0xE8 || x >= 0xF8) return { cf: false, c };
    return { a: c + 5, cf: true, c };
  });
  // frame_icons ($A026, $A039, $A04A): the frames round the left-hand buttons unlit: $A04A the
  // four vehicle buttons' (three cells apart from $5A23), $A026 those and two more below, $A039
  // eight and a frame two cells on.
  const frames = (bc, more) => () => {
    const q = P.icon_frames({ b: bc >> 8, c: bc & 255, hl: 0x5A23 });
    if (more) more(q.hl);
    return {};
  };
  P.def(0xA026, 'frame_icons_two', frames(0x0203, hl => P.icon_frame({ hl: (hl + 0x11) & 0xFFFF, b: 2 })));
  P.def(0xA039, 'frame_icons_eight', frames(0x0108, hl => P.icon_frame({ hl: inc8(hl, 2), b: 1 })));
  P.def(0xA04A, 'frame_icons', frames(0x0103, null));
  // icon_frames ($A056): C frames of B icons each, three cells apart from HL.
  P.def(0xA056, 'icon_frames', r => {
    let hl = r.hl, c = r.c;
    do { P.icon_frame({ hl, b: r.b }); hl = inc8(hl, 3); c = (c - 1) & 255; } while (c);
    return { hl, b: r.b, c: 0 };
  });
  // in_view ($A064): carry when pixel x = L, y = H is in the 3D view: x 32-223, y 16-111.
  P.def(0xA064, 'in_view', r => {
    const x = r.hl & 255, y = r.hl >> 8;
    return { hl: r.hl, cf: x >= 0x20 && x < 0xE0 && y >= 0x10 && y < 0x70 };
  });
  // fire ($A074): carry when the chosen control's fire is held, by $B748: 0 Sinclair stick (0),
  // 1 cursor keys and 4 the keyboard (the key at $B718), 2 Kempston mouse (left button), 3
  // Kempston stick.
  P.def(0xA074, 'fire', () => P.jump(w(0xA07D + 2 * M[0xB748]), {}));
  P.def(0xA087, 'fire_sinclair', () => ({ cf: !(P.io.in(0xEFFE) & 1), bc: 0xEFFE }));
  P.def(0xA08F, 'fire_mouse', () => ({ cf: !(P.io.in(0xFADF) & 2), bc: 0xFADF }));
  P.def(0xA098, 'fire_kempston', () => { const v = P.io.in(0x981F); return { cf: !!(v & 0x10), c: v }; });
  P.def(0xA0A0, 'fire_key', () => P.key_held(w(0xB718)));
  // key_held ($A0A3): carry when the key whose half-row port byte is L and mask H is held.
  P.key_held = hl => ({ cf: (P.io.in(((hl & 255) << 8) | 0xFE) & (hl >> 8)) === 0, hl });
  // control_key ($A0AA): carry when the control key (the one that swaps pointer and view) is
  // held: the key at $B71A, the mouse's right button; never while $B936 says the game is busy.
  P.def(0xA0AA, 'control_key', () => {
    if (M[0xB936] & 1) return { cf: false };
    return P.jump(w(0xA0B9 + 2 * M[0xB748]), {});
  });
  P.def(0xA0C3, 'control_mouse', () => ({ cf: !(P.io.in(0xFADF) & 1), bc: 0xFADF }));
  P.def(0xA0CB, 'control_key_held', () => P.key_held(w(0xB71A)));
  // pointer_read ($A0D0): the chosen control's directions read into bits (0 fire, 1 up, 2 down,
  // 3 right, 4 left) and turned into the pointer's speed, $B743 across and $B744 down: one pixel
  // a frame at first, one more every four frames held, up to eight; the mouse gives its own
  // movement. $B749 keeps the bits.
  P.def(0xA0D0, 'pointer_read', () => P.jump(w(0xA0D9 + 2 * M[0xB748]), {}));
  P.def(0xA0E3, 'pointer_sinclair', () => P.pointer_speed((~P.io.in(0xEFFE)) & 255));
  P.def(0xA0EA, 'pointer_cursor', () => {
    const a = P.io.in(0xF7FE), b = P.io.in(0xEFFE), s = P.io.in(0x7FFE);
    const e = ((a >> 4) & 1) << 4 | ((b >> 2) & 1) << 3 | ((b >> 4) & 1) << 2 | ((b >> 3) & 1) << 1 | (s & 1);
    return P.pointer_speed((~e) & 255);
  });
  P.def(0xA1BD, 'pointer_mouse', () => {
    const last = w(0xB761);
    const e = ((P.io.in(0xFBDF) & 0x7F) * 2) & 255, d = (~P.io.in(0xFFDF)) & 255;
    M[0xB761] = e; M[0xB762] = d;
    const h = (d - (last >> 8)) & 255, l = (e - (last & 255)) & 255;
    M[0xB743] = l; M[0xB744] = h;
    return { a: l, hl: h << 8 | l, de: d << 8 | e };
  });
  P.def(0xA1DD, 'pointer_kempston', () => {
    const v = P.io.in(0xDD1F);
    return P.pointer_speed((v << 3 | ((v >> 2) & 1) << 2 | ((v >> 3) & 1) << 1 | ((v >> 4) & 1)) & 255);
  });
  P.def(0xA1EE, 'pointer_keys', () => {
    let d = 0;
    for (let k = 0, hl = 0xB710; k < 5; k++, hl += 2) d = (d << 1 | ((P.io.in(M[hl] << 8 | 0xFE) & M[hl + 1]) === 0 ? 1 : 0)) & 255;
    return P.pointer_speed(d);
  });
  // $A10E: the bits to speeds
  P.pointer_speed = bits => {
    let c = bits & 0x1F;
    const axis = (mask, at, cnt, up) => {
      const a = c & mask;
      if (a === 0 || a === mask) { if (a) c &= ~mask; M[at] = 0; M[cnt] = 4; return; }
      const neg = !!(a & up);
      if ((M[0xB749] & mask) !== a) { M[at] = neg ? 0xFF : 1; M[cnt] = 4; return; }
      M[cnt] = (M[cnt] - 1) & 255;
      if (M[cnt]) return;
      M[cnt] = 4;
      let v = M[at];
      if (neg) { if (v >= 0xF9) v = (v - 1) & 255; } else if (v < 0x08) v++;
      M[at] = v;
    };
    axis(0x06, 0xB744, 0xB74B, 0x02);
    axis(0x18, 0xB743, 0xB74A, 0x10);
    M[0xB749] = c;
    return { a: c, c };
  };

  // The 3D view's buffer: 96 lines of 24 bytes from $6000, drawn into while the interrupt shows
  // the last one.
  // line_swapped ($A37E): a line from (L, H) to (E, D), the coordinates given the other way round.
  P.def(0xA37E, 'line_swapped', r => {
    r = P.pairs(Object.assign({}, r));
    return P.line({ h: r.l, l: r.h, d: r.e, e: r.d });
  });
  // line_clipped ($A386): the same, drawn only when both ends are in the buffer (x below 192, y
  // below 96).
  P.def(0xA386, 'line_clipped', r => {
    r = P.pairs(Object.assign({}, r));
    if (r.h >= 0x60 || r.l >= 0xC0 || r.d >= 0x60 || r.e >= 0xC0) return { cf: false };
    return P.line({ h: r.l, l: r.h, d: r.e, e: r.d });
  });
  // line ($A39A): a line from x = H, y = L to x = D, y = E in the view buffer, ORed in: drawn left
  // to right by Bresenham's method, a byte at a time along a shallow line (the pixel's bit noted at
  // $A4CB, a straight down line drawn by a SET instruction it writes at $A4B0).
  P.def(0xA39A, 'line', r => {
    r = P.pairs(Object.assign({}, r));
    let h = r.h, l = r.l, d = r.d, e = r.e;
    if (d < h) { [h, l, d, e] = [d, e, h, l]; }
    const dx = (d - h) & 255;
    let dy = (e - l) & 255, step = 0x18;
    if (e < l) { dy = (l - e) & 255; step = 0xFFE8; }
    P.N.dot = (P.N.dot || 0) + Math.max(dx, dy);
    let hl = (0x6000 + l * 24 + (h >> 3)) & 0xFFFF;
    const off = h & 7;
    M[0xA4CB] = off;
    let c = 0x80 >> off;
    let pix = M[hl];
    let wrap = false;
    const rot = () => { wrap = !!(c & 1); c = ((c >> 1) | (c << 7)) & 255; };
    const down = () => { hl = (hl + step) & 0xFFFF; };
    if (dy === 0) {
      if (dx === 0) { M[hl] = pix | c; return {}; }
      const n = (dx + 1) & 255;
      if (n === 0xD0) { for (let k = 0; k < 0x1A; k++) { M[hl] = 0xFF; hl = (hl + 1) & 0xFFFF; } return {}; }
      if (n < 0x10) {
        for (let b = n; ; ) {
          pix |= c; rot();
          if (wrap) { M[hl] = pix; hl = (hl + 1) & 0xFFFF; pix = M[hl]; if (!--b) return {}; }
          else if (!--b) { M[hl] = pix; return {}; }
        }
      }
      let b = n;
      if (!(c & 0x80)) {
        do { pix |= c; b = (b - 1) & 255; rot(); } while (!wrap);
        M[hl] = pix; hl = (hl + 1) & 0xFFFF;
      }
      const rest = b;
      for (let k = b >> 3; k; k--) { M[hl] = 0xFF; hl = (hl + 1) & 0xFFFF; }
      const rem = rest & 7;
      if (rem) M[hl] |= (0xFF00 >> rem) & 255;
      return {};
    }
    if (dx === 0) {
      M[0xA4B1] = 0xC6 | (7 - off) << 3;
      for (let b = (dy + 1) & 255 || 256; b; b--) { M[hl] |= c; down(); }
      return {};
    }
    if (dx === dy) {
      for (let b = dy; b; b--) { M[hl] |= c; rot(); if (wrap) hl = (hl + 1) & 0xFFFF; down(); }
      M[hl] |= c;
      return {};
    }
    if (dx > dy) {
      let err = dx >> 1;
      for (let b = dx; b; b--) {
        const below = err < dy;
        err = (err - dy) & 255;
        pix |= c; rot();
        if (wrap) { M[hl] = pix; hl = (hl + 1) & 0xFFFF; pix = M[hl]; }
        if (below) { err = (err + dx) & 255; M[hl] = pix; down(); pix = M[hl]; }
      }
      M[hl] = pix | c;
      return {};
    }
    let err = dy >> 1;
    for (let b = dy; b; b--) {
      const below = err < dx;
      err = (err - dx) & 255;
      M[hl] |= c;
      if (below) { err = (err + dy) & 255; rot(); hl = (hl + step + (wrap ? 1 : 0)) & 0xFFFF; }
      else down();
    }
    M[hl] |= c;
    return {};
  });
  // plot_flip ($A4CD): a point at x = L, y = $60 - H (y counted up from the bottom).
  P.def(0xA4CD, 'plot_flip', r => P.plot({ hl: (((0x60 - (r.hl >> 8)) & 255) << 8) | (r.hl & 255) }));
  // plot ($A4D1): a point at x = L, y = H in the view buffer, when inside it.
  P.def(0xA4D1, 'plot', r => {
    const y = r.hl >> 8, x = r.hl & 255;
    if (y >= 0x60) return { a: y, cf: false };
    if (x >= 0xC0) return { a: x, cf: false };
    const hl = (0x6000 + y * 24 + (x >> 3)) & 0xFFFF;
    return P.plot_mask({ hl, e: x });
  });
  // plot_mask ($A4F0): the pixel E AND 7 of the byte at HL set, from the masks at $6E20.
  P.def(0xA4F0, 'plot_mask', r => {
    const e = ((r.e & 7) + 0x20) & 255;
    const a = M[0x6E00 | e] | M[r.hl];
    M[r.hl] = a;
    return { a, de: 0x6E00 | e, hl: r.hl };
  });
  // next_row ($A4FC): HL one pixel row down the screen's layout.
  P.def(0xA4FC, 'next_row', r => {
    let hl = (r.hl + 0x100) & 0xFFFF;
    if ((hl >> 8) & 7) return { hl, a: (hl >> 8) & 7 };
    const lo = (hl & 255) + 0x20;
    let h = hl >> 8;
    if (lo <= 255) h = (h - 8) & 255;
    hl = h << 8 | (lo & 255);
    return { hl, a: h };
  });

  // view_setup ($A206): each pass, on a screen's first page or screens $12 and $17: the view's
  // place copied from the vehicle in control ($B723, 14 bytes) and, from a Walrus's or Manta's
  // state, the view drawn, a message instead (destroyed, $DE5C; docked, $DE60) or static (lost
  // contact: rows of the code at $C0xx copied in at random, with the noise at $B9E3); the carrier's
  // view raised and turned by its turret's bearing.
  P.def(0xA206, 'view_setup', () => {
    if (M[0xB754] && M[0xB755] !== 0x12 && M[0xB755] !== 0x17) return { zf: false };
    M[0xB9E3] = 0; setw(0xA32E, 0); M[0xB959] = 0; M[0xB757] = 0;
    let manta;
    if (!M[0xBB4C]) manta = M[0xB753] === 4;
    else {
      P.jump(0xA361, { hl: w(0xB8F9), de: 0xB723 });
      const t = M[0xB730];
      if (t === 1) return P.view_turret();
      manta = t === 0x0A;
    }
    const a = M[(manta ? 0xBB7A : 0xBB77) + ((M[manta ? 0xBB76 : 0xBB6F] - 1) & 255)];
    if (a === 0) return P.view_done();
    if (a === 2) return P.view_direct();
    P.view_attrs({ a: 0x47 });
    if (a === 1) return P.jump(0xACB4, { hl: 0xDE5C });
    if (a === 4) return P.jump(0xACB4, { hl: 0xDE60 });
    M[0xB9E3] = 0xF8;
    let de = 0x6000;
    for (let b = 0x60; b; b--) {
      const l = P.random({}).a;
      for (let k = 0; k < 24; k++) { M[de] = M[0xC000 + l + k]; de = (de + 1) & 0xFFFF; }
    }
    return {};
  });
  // $A292, a vehicle of type 1: the view turned by the sight's bearing ($BB4F on the carrier's screens,
  // $B904 otherwise), and moved back along it by 1.75 times its sine and cosine, and up by 120
  P.view_turret = () => {
    let hl = w(0xB72D);
    if (M[0xB753] !== 1) {
      const de = hl;
      const t = M[0xB753] === 2 ? w(0xBB4F) : w(0xB904);
      setw(0xA32E, t);
      setw(0xB72D, (t + de) & 0xFFFF);
      hl = de;
    }
    const sc = P.trig_fine({ hl }).hl;              // L the sine, H the cosine
    const sub24 = (at, a) => {
      const q = P.scale175({ a });
      const v = (M[at] | M[at + 1] << 8 | M[at + 2] << 16) - ((q.c << 16) | q.de);
      setw(at, v & 0xFFFF); M[at + 2] = (v >> 16) & 255;
    };
    sub24(0xB724, sc & 255);
    sub24(0xB729, sc >> 8);
    setw(0xB727, (w(0xB727) + 0x78) & 0xFFFF);
    return P.view_direct();
  };
  // $A2E6: on a first page, the view is a vehicle's own (direct control) unless it is docked
  P.view_direct = () => {
    if (!M[0xB754] && !(M[(w(0xB8F9) + 0x19) & 0xFFFF] & 0x20)) M[0xB758] = 1;
    return P.view_done();
  };
  // $A2FB: the view to be drawn ($B757), its attributes cyan ($68)
  P.view_done = () => {
    M[0xB757] = 1;
    if (M[0x6900] === 0x68) return { a: 0x68, zf: true };
    return P.view_attrs({ a: 0x68 });
  };
  // scale175 ($A30C): A (signed) times 1.75, in DE with C its sign.
  P.def(0xA30C, 'scale175', r => {
    const a = r.a, e2 = (a * 2) & 255, d = a & 0x80 ? 0xFF : 0;
    const e = (e2 - sra(sra(a))) & 255;
    return { de: d << 8 | e, c: d, a: e };
  });
  // view_angle_back ($A31C): once a pass, with a vehicle in control: its heading given back
  // without the turret's turn ($A32E), and its pitch and roll from the view.
  P.def(0xA31C, 'view_angle_back', () => {
    if (!M[0xBB4C] || M[0xB959]) return {};
    M[0xB959] = 1;
    const hl = (w(0xB72D) - w(0xA32E)) & 0xFFFF;
    const ix = w(0xB8F9);
    M[(ix + 0x0A) & 0xFFFF] = hl & 255; M[(ix + 0x0B) & 0xFFFF] = hl >> 8;
    M[(ix + 0x09) & 0xFFFF] = M[0xB72C]; M[(ix + 0x0C) & 0xFFFF] = M[0xB72F];
    return { hl, ix };
  });
  // copy_bytes ($A34A-$A37B): an unrolled run of LDIs, each entry copying (end - entry) / 2 bytes:
  // $A34D 24, $A355 20, $A361 14, $A365 12, $A36D 8, $A371 6, $A375 4; $A34A 30.
  const ldi = n => r => {
    let hl = r.hl, de = r.de, bc = r.bc !== undefined ? r.bc : (r.b << 8 | r.c);
    for (let k = 0; k < n; k++) { M[de] = M[hl]; hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; bc = (bc - 1) & 0xFFFF; }
    return { hl, de, bc, pf: bc !== 0 };
  };
  P.def(0xA34A, 'copy30', ldi(30));
  for (let a = 0xA34D; a <= 0xA37B; a += 2) P.def(a, 'copy' + ((0xA37D - a) / 2), ldi((0xA37D - a) / 2));
  // view_attrs ($A786): the view's attribute buffer, $6900-$6A1F, to A; view_cyan ($A77E) to
  // cyan, keeping AF.
  P.def(0xA786, 'view_attrs', r => { M.fill(r.a, 0x6900, 0x6A20); return { hl: 0x6A1F, de: 0x6A20, bc: 0 }; });
  P.def(0xA77E, 'view_cyan', () => { M.fill(0x68, 0x6900, 0x6A20); return { hl: 0x6A1F, de: 0x6A20, bc: 0 }; });
  // view_attrs_screen ($A688): the 3D view's attributes on the screen itself cyan, 12 rows of 24.
  P.def(0xA688, 'view_attrs_screen', () => {
    let hl = 0x5844;
    for (let c = 12; c; c--) { for (let b = 0; b < 24; b++) { M[hl] = 0x68; hl = inc8(hl, 1); } hl = (hl + 8) & 0xFFFF; }
    return { a: 0x68, hl, c: 0, b: 0 };
  });
  // view_to_screen ($A511): the view buffer to the screen, 96 lines of 24 bytes from $4044, its
  // attributes from $6900 a character row at a time; then, as the copy has drawn over the
  // pointer, what is under the pointer now saved again ($B700).
  P.def(0xA511, 'view_to_screen', () => {
    let hl = 0x6000, de = 0x4044, ah = 0x6900, ad = 0x5844;
    for (let b = 0x60; b; b--) {
      for (let k = 0; k < 24; k++) M[(de + k) & 0xFFFF] = M[hl + k];
      hl += 24;
      de = (de + 0x100) & 0xFFFF;
      if (!((de >> 8) & 7)) {
        for (let k = 0; k < 24; k++) M[ad + k] = M[ah + k];
        ah += 24; ad += 32;
        const lo = (de & 255) + 0x20;
        de = lo > 255 ? (de & 0xFF00) | (lo & 255) : (((de >> 8) - 8) << 8) | lo;
      }
    }
    return P.pointer_save();
  });
  // The pointer's place ($B733 across, $B734 down), which the interrupt moves: the main program
  // reads it through irqByte, as the game's read it, the interrupt (P.inIrq) as it stands.
  P.pointerAt = () => (P.inIrq ? w(0xB733) : P.irqByte(0xB733) | P.irqByte(0xB734) << 8);
  // $A5A4: the view's bytes under the pointer into its saved background ($B700), the rows of the
  // pointer that are inside the view only
  P.pointer_save = () => {
    if (!(M[0xA76E] & 1)) return {};
    const pos = P.pointerAt();
    let x = pos & 255, y = pos >> 8, b = 8, c = 0;
    if (x < 0x19 || x >= 0xE0 || y < 0x09 || y >= 0x70) return {};
    if (y < 0x10) { b = (y - 8) & 255; c = (-(y - 8)) & 7; y = 0x10; }
    else if (y >= 0x69) b = (0x70 - y) & 255;
    const at = (xx, yy) => (0x6000 + 24 * ((((yy - 0x10) * 2) & 255) >> 1) + (((xx - 0x20) & 255) >> 3)) & 0xFFFF;
    if (x >= 0x20 && x < 0xD9) {
      let hl = at(x, y);
      if (M[0xA76D] & 1) {
        let de = 0xB700 + 2 * c;
        do { M[de] = M[hl]; de = inc8(de, 1); M[de] = M[(hl + 1) & 0xFFFF]; de = inc8(de, 1); hl = (hl + 0x18) & 0xFFFF; b = (b - 1) & 255; } while (b);
      } else {
        let de = 0xB700 + c;
        do { M[de] = M[hl]; hl = (hl + 0x18) & 0xFFFF; de = inc8(de, 1); b = (b - 1) & 255; } while (b);
      }
      return {};
    }
    if (x < 0x20) { x = 0x20; c = (c << 1 | 1) & 255; } else c = (c << 1) & 255;
    let hl = at(x, y), de = 0xB700 | c;
    do { M[de] = M[hl]; de = inc8(de, 2); hl = (hl + 0x18) & 0xFFFF; b = (b - 1) & 255; } while (b);
    return {};
  };
  // pointer_erase ($A6BA): the pointer off the screen: the background saved under it put back
  // at ($B75F), one byte a row or two ($A76D bit 0); $A76E (showing) cleared.
  P.def(0xA6BA, 'pointer_erase', () => {
    M[0xA76E] = 0;
    let hl = w(0xB75F), de = 0xB700;
    const two = M[0xA76D] & 1;
    for (let b = 8; b; b--) {
      M[hl] = M[de]; de = inc8(de, 1);
      if (two) { M[(hl + 1) & 0xFFFF] = M[de]; de = inc8(de, 1); }
      hl = P.next_row({ hl }).hl;
    }
    return { a: 0, de, b: 0 };
  });
  // pointer_redraw ($A6E3): erased and drawn again.
  P.def(0xA6E3, 'pointer_redraw', () => { P.pointer_erase(); return P.pointer_draw(); });
  // pointer_draw ($A6E6): the pointer drawn at ($B733): the screen's bytes under it saved at
  // $B700, then its 8 rows (a mask and the pixels, from $6ABC) put in, shifted across two bytes
  // when it is not on a byte's edge (the shifts an unrolled run at $A76F, entered part way along
  // through calls whose addresses it writes at $A72B and $A734). $A76E (showing) set.
  P.def(0xA6E6, 'pointer_draw', () => {
    const q = P.screen_address({ de: P.pointerAt() });
    let hl = q.hl;
    const off = q.a;
    setw(0xB75F, hl);
    let save = 0xB700, img = 0x6ABC;
    if (!off) {
      M[0xA76D] = 0;
      for (let b = 8; b; b--) {
        const a = M[hl];
        M[save] = a; save = inc8(save, 1);
        M[hl] = (a & M[img]) | M[img + 1]; img += 2;
        hl = P.next_row({ hl }).hl;
      }
      M[0xA76E] = 1;
      return { a: 1, hl };
    }
    M[0xA76D] |= 1;
    setw(0xA734, 0xA76D + 2 * off);
    setw(0xA72B, 0xA76D + 16 - 2 * off);
    for (let b = 8; b; b--) {
      const c = M[img], bb = M[img + 1]; img += 2;
      const d = M[hl], e = M[(hl + 1) & 0xFFFF];
      M[save] = d; save = inc8(save, 1); M[save] = e; save = inc8(save, 1);
      let v = (e << 16 | d << 8 | e) << off;          // A:H:L shifted left
      let h = ((v >> 8) & 255 & c) | bb;
      v = ((v & 0xFF00FF) | h << 8) << (8 - off);
      const a = (v >> 16) & 255, dd = (v >> 8) & 255;
      M[(hl + 1) & 0xFFFF] = dd;
      M[hl] = a;
      hl = P.next_row({ hl }).hl;
    }
    M[0xA76E] = 1;
    return { a: 1 };
  });
  // shift_down ($A76D): the unrolled shift the pointer's drawing enters part way along; $A76D
  // and $A76E are the pointer's two flags, NOPs when run.
  // trig_fine ($A98B) and trig ($A97E) are below.
  // scale8 ($A7D7): E and D, signed, times 8: E's in BC, D's in the other set's BC, which it
  // leaves in front (EXX).
  P.def(0xA7D7, 'scale8', r => {
    const s8 = v => ((((v & 255) ^ 0x80) - 0x80) * 8) & 0xFFFF;
    const e8 = s8(r.e), d8 = s8(r.d);
    return { bc: e8, de: r.de_, hl: r.hl_, bc_: d8, de_: r.de, hl_: d8, a: (r.d & 0x80) ? 0xFF : 0 };
  });
  // times6_hi ($A7ED): the 24-bit number at HL (low byte first) times 6, its top two bytes in DE;
  // HL left on its last byte.
  P.def(0xA7ED, 'times6_hi', r => {
    const v = M[r.hl] | M[(r.hl + 1) & 0xFFFF] << 8 | M[(r.hl + 2) & 0xFFFF] << 16;
    const x = (v * 6) & 0xFFFFFF;
    return { de: x >> 8, hl: (r.hl + 2) & 0xFFFF, a: x & 255, c: M[r.hl] };
  });
  // recip ($A802): H as a signed whole number, divided into $C00000 by restoring division over
  // 22 bits: the 24-bit result in C, D and E of the other register set, which it leaves in front;
  // negative when H was.
  // recip_hl ($A804) is the same with the whole of HL.
  const recip = (h0, r) => {
    let hl = h0 & 0xFFFF;
    const neg = !!(hl & 0x8000);
    if (neg) hl = (-hl) & 0xFFFF;
    let num = hl << 8;                     // HL:A, A = 0
    let div = 0xC00000;                    // DE:C
    let q = 0;
    for (let b = 22; b; b--) {
      const t = num - div;
      if (t >= 0) { num = t; q = ((q << 1) | 1) & 0xFFFFFF; } else q = (q << 1) & 0xFFFFFF;
      div >>>= 1;
    }
    if (neg) q = (-q) & 0xFFFFFF;
    const a = neg ? (~(((-q) & 0xFFFFFF) & 255)) & 255 : (((h0 >> 8) << 1) | (r.cf ? 1 : 0)) & 255;
    return { b: ((r.bc_ || 0) >> 8) & 255, c: q >> 16, de: q & 0xFFFF, hl: r.hl_, bc_: div & 255, de_: (div >> 8) & 0xFFFF,
      hl_: (num >> 8) & 0xFFFF, a };
  };
  P.def(0xA802, 'recip', r => recip((r.h << 8) & 0xFFFF, r));
  P.def(0xA804, 'recip_hl', r => recip(P.pairs(Object.assign({}, r)).hl, r));
  // vehicle_slots ($A841): the list of the chosen vehicle's slots ($B89D for the carrier, $B8A4
  // or $B8B9 by the Walrus's or Manta's number) through bank 6 ($EDD3).
  P.def(0xA841, 'vehicle_slots', () => {
    if (M[0xB753] === 1) return { hl: 0xB89D, zf: true, a: 0 };
    const hl = M[0xB753] === 3 ? 0xB8A4 : 0xB8B9;
    return P.far(6, 0xEDD3, { hl, a: (M[0xB943] + 1) & 255 });
  });
  // sin16 ($A9C5): the sine of the 16-bit angle HL (a full turn is $10000), $4000 the largest:
  // the quarter's table at $6B00 (low bytes) and $6C00 (high), 256 steps, with the mean of two
  // neighbours for a half step (bit 7 of L after the doublings); in the second quarter read
  // backwards; negative (the return through $A8A2) in the second half.
  const sinq = hl => {
    const tab = l => M[0x6B00 + l] | M[0x6C00 + l] << 8;
    const neg = !!(hl & 0x8000);
    let v = (hl << 1) & 0xFFFF;
    const second = !!(v & 0x8000);
    v = (v << 1) & 0xFFFF;
    const half = !!(v & 0x80);
    let h = v >> 8, out;
    if (!second) {
      const de = tab(h);
      if (!half) out = de;
      else if (((h + 1) & 255) === 0) out = 0x4000;
      else out = ((tab(h + 1) + de) & 0xFFFF) >> 1;
    } else if (!h) out = 0x4000;
    else {
      const a = (-h) & 255, de = tab(a);
      out = half ? ((tab((a - 1) & 255) + de) & 0xFFFF) >> 1 : de;
    }
    return neg ? (-out) & 0xFFFF : out;
  };
  P.def(0xA9C5, 'sin16', r => ({ hl: sinq(r.hl) }));
  // sincos16 ($A9B7): HL the sine and DE the cosine of the angle HL; sincos_a ($A9B4) of A x 256.
  P.def(0xA9B7, 'sincos16', r => ({ de: sinq((r.hl + 0x4000) & 0xFFFF), hl: sinq(r.hl) }));
  P.def(0xA9B4, 'sincos_a', r => P.sincos16({ hl: (r.a & 255) << 8 }));
  // vehicle_slots_of ($A849): the same, the carrier's check left out.
  P.def(0xA849, 'vehicle_slots_of', () => {
    const hl = M[0xB753] === 3 ? 0xB8A4 : 0xB8B9;
    return P.far(6, 0xEDD3, { hl, a: (M[0xB943] + 1) & 255 });
  });
  // random ($A861): the three words at $B8F2 a lagged Fibonacci generator moves on (each the sum
  // of the two before), and the new word's bytes EORed, plus the refresh register.
  P.def(0xA861, 'random', r => {
    const de = w(0xB8F2);
    let hl = w(0xB8F4);
    setw(0xB8F2, hl);
    const s1 = (hl + de) & 0xFFFF;
    hl = w(0xB8F6);
    setw(0xB8F4, hl);
    const s2 = (hl + s1) & 0xFFFF;
    setw(0xB8F6, s2);
    const h = (s2 & 255) ^ (s2 >> 8);
    const sum = P.readR() + h;
    return { a: sum & 255, cf: sum > 255, zf: !(sum & 255), sf: !!(sum & 0x80), hl: r.hl, de: r.de };
  });
  // table_word ($A882): the word for A from the split table at $5B00 (low bytes) and $5C00 (high).
  P.def(0xA882, 'table_word', r => ({ hl: M[0x5C00 | r.a] << 8 | M[0x5B00 | r.a], a: M[0x5B00 | r.a], zf: false, sf: false }));
  // neg_de ($A88A) and abs_de ($A88F): DE made negative, or its size.
  // The zero and sign flags are left by the BIT 7 test at the start: zero when DE was positive.
  const negate = (v, k) => ({ [k]: (-v) & 0xFFFF, a: (~v) & 255, zf: !(v & 0x8000), sf: !!(v & 0x8000) });
  // negate_de ($A892) and negate_hl ($A8A2): the pair's negative, A its low byte inverted.
  P.def(0xA892, 'negate_de', r => ({ de: (-r.de) & 0xFFFF, a: (~r.de) & 255 }));
  P.def(0xA8A2, 'negate_hl', r => ({ hl: (-r.hl) & 0xFFFF, a: (~r.hl) & 255 }));
  P.def(0xA88A, 'neg_de', r => (r.de & 0x8000 ? { zf: false, sf: true } : negate(r.de, 'de')));
  // plot_dot ($A4D9): the pixel at x L, y H set in the buffer at $6000 (rows of $18 bytes), by
  // the masks at $6E20.
  P.def(0xA4D9, 'plot_dot', r => {
    const x = r.hl & 255, y = r.hl >> 8;
    const hl = (0x6000 + y * 24 + (x >> 3)) & 0xFFFF;
    M[hl] |= M[0x6E20 + (x & 7)];
    return { hl, de: 0x6E20 + (x & 7), a: M[hl] };
  });
  P.def(0xA88F, 'abs_de', r => (r.de & 0x8000 ? negate(r.de, 'de') : { zf: true, sf: false, de: r.de }));
  P.def(0xA89A, 'neg_hl', r => (r.hl & 0x8000 ? { zf: false, sf: true } : negate(r.hl, 'hl')));
  P.def(0xA89F, 'abs_hl', r => (r.hl & 0x8000 ? negate(r.hl, 'hl') : { zf: true, sf: false, hl: r.hl }));
  // dispatch ($A8AA): jumps to the word at HL + 2A; table_add ($A8B2): HL + 2A (the doubling an
  // 8-bit addition); add_a ($A8B3): HL + A; table_get ($A8B8): the word at HL + 2A.
  // The flags are the ADD's to L, or the INC H's after a carry (which leaves the carry set).
  const addL = (hl, n) => {
    const s = (hl & 255) + n, l = s & 255;
    if (s < 256) return { hl: (hl & 0xFF00) | l, a: l, cf: false, zf: !l, sf: !!(l & 0x80) };
    const h = ((hl >> 8) + 1) & 255;
    return { hl: h << 8 | l, a: l, cf: true, zf: !h, sf: !!(h & 0x80) };
  };
  P.def(0xA8B2, 'table_add', r => addL(r.hl, (r.a * 2) & 255));
  P.def(0xA8B3, 'add_a', r => addL(r.hl, r.a));
  P.def(0xA8B8, 'table_get', r => { const q = P.table_add(r); return Object.assign(q, { hl: w(q.hl), a: M[q.hl] }); });
  P.def(0xA8AA, 'dispatch', r => { const q = P.table_get(r); return P.jump(q.hl, Object.assign({}, r, { a: q.a, hl: q.hl })); });
  // sign ($A8C0): A's sign as -1, 0 or 1; abs_a ($A8C9): A's size.
  P.def(0xA8C0, 'sign', r => ({ a: r.a & 0x80 ? 0xFF : r.a ? 1 : 0, zf: !r.a, cf: !!(r.a & 0x80), sf: !!(r.a & 0x80) }));
  P.def(0xA8C9, 'abs_a', r => {
    if (!(r.a & 0x80)) return { a: r.a, zf: !r.a, cf: false, sf: false };
    const a = (-r.a) & 255;
    return { a, zf: false, cf: true, sf: !!(a & 0x80) };
  });
  // vehicle_ready ($A8CE): the chosen vehicle's state (vehicle_state); carry when it is 0 or 2.
  P.def(0xA8CE, 'vehicle_ready', () => {
    const q = P.vehicle_state();
    if (q.a >= 4) return { a: q.a, cf: false, zf: q.a === 4, hl: q.hl };
    return { a: 0x80 | (q.a >> 1), cf: !(q.a & 1), zf: false, hl: q.hl };
  });
  // vehicle_state ($A8D7): the state of the Walrus or Manta numbered $B943 (from 0): $BB77 up
  // for the Walrus, $BB7A up for the Manta.
  P.def(0xA8D7, 'vehicle_state', () => {
    const q = P.add_a({ hl: M[0xB753] === 3 ? 0xBB77 : 0xBB7A, a: M[0xB943] });
    return Object.assign(q, { a: M[q.hl] });
  });
  // vehicle_record ($A8EC): the record of that vehicle, from the words at $BB69 (Walrus) or
  // $BB70 (Manta).
  P.def(0xA8EC, 'vehicle_record', () => P.table_get({ hl: M[0xB753] === 3 ? 0xBB69 : 0xBB70, a: M[0xB943] }));
  // control_record ($A909): carry and the record ($BD20 the carrier's) of the vehicle the section
  // shows, when it is there to control.
  P.def(0xA909, 'control_record', () => {
    if (M[0xB753] === 1) return { hl: 0xBD20, cf: true, zf: true };
    const a = M[((M[0xB753] - 1) & 1) ? 0xBB4E : 0xBB4D];
    M[0xB943] = (a - 1) & 255;
    const q = P.vehicle_ready();
    if (!q.cf) return { hl: q.hl, cf: false, zf: q.zf, a: q.a };
    return { hl: P.vehicle_record().hl, cf: true };
  });
  // dots_a ($A928) and dots_b ($A94F): two short dotted marks of five points each, at the place
  // H, L gives, in the view buffer (plot).
  const dots = (hl, de) => {
    for (let b = 5; b; b--) { P.plot({ hl }); hl = ((((hl >> 8) + (de >> 8)) & 255) << 8) | (((hl & 255) + (de & 255)) & 255); }
    return hl;
  };
  P.def(0xA93D, 'dots', r => ({ hl: dots(r.hl, r.de), b: 0 }));
  P.def(0xA928, 'dots_a', r => {
    let hl = (((0x2E - (r.hl >> 8)) & 255) << 8) | (((r.hl & 255) + 0x5E) & 255);
    hl = dots(hl, 0x0101);
    hl = ((((hl >> 8) - 5) & 255) << 8) | (((hl & 255) - 1) & 255);
    return { hl: dots(hl, 0x01FF) };
  });
  P.def(0xA94F, 'dots_b', r => {
    let hl = (((0x30 - (r.hl >> 8)) & 255) << 8) | (((r.hl & 255) + 0x5E) & 255);
    hl = dots(hl, 0x0001);
    hl = ((((hl >> 8) - 2) & 255) << 8) | (((hl & 255) - 3) & 255);
    return { hl: dots(hl, 0x0100) };
  });
  // seconds ($A967): Every 49 interrupts taken ($A97D; one lost while the view is copied is not
  // counted), the 32 countdowns at $BB10-$BB2F, each in its low seven bits, one less until 0.
  P.def(0xA967, 'seconds', () => {
    if (--M[0xA97D] & 255) return {};
    M[0xA97D] = 0x31;
    for (let a = 0xBB10; a < 0xBB30; a++) if (M[a] & 0x7F) M[a]--;
    return {};
  });
  // trig ($A97E): the sine (L) and cosine (H) of angle A from the table at $6D00.
  P.def(0xA97E, 'trig', r => ({ hl: M[0x6D00 | ((r.a + 0x40) & 255)] << 8 | M[0x6D00 | r.a], de: r.de, a: (r.a + 0x40) & 255 }));
  // trig_fine ($A98B): the same for the angle in H with L's top bit a half step: then each the
  // mean of two neighbours in the table.
  P.def(0xA98B, 'trig_fine', r => {
    if (!(r.hl & 0x80)) return P.trig({ a: r.hl >> 8, de: r.de });
    const mean = (x, y) => {
      const s = (((x ^ 0x80) - 0x80) + ((y ^ 0x80) - 0x80));
      return (s >> 1) & 255;
    };
    const l = r.hl >> 8;
    const e = mean(M[0x6D00 | l], M[0x6D00 | ((l + 1) & 255)]);
    const d = mean(M[0x6D00 | ((l + 0x40) & 255)], M[0x6D00 | ((l + 0x41) & 255)]);
    return { hl: d << 8 | e, de: r.de, a: d };
  });

  // screen_address ($A69D): the screen's address of pixel x = E, y = D in HL, and the pixel's
  // place in its byte (E AND 7) in A. $A6A9, an ADD's operand, is added to the high byte (0, or
  // $10 while the title's text is drawn into the buffer).
  P.def(0xA69D, 'screen_address', r => {
    const d = r.de >> 8, e = r.de & 255;
    const h = ((0x40 | ((d >> 3) & 0x18) | (d & 7)) + M[0xA6A9]) & 255;
    const l = ((d & 0x38) << 2) | (e >> 3);
    const a = e & 7;
    return { hl: h << 8 | l, a, zf: a === 0, de: r.de };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
