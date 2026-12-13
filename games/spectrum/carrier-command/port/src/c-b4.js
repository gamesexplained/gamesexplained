// Bank 4: the gauges the interrupt keeps up, the sight over the view, the four fonts (the panel's
// 6-pixel one, a 4-pixel one, an 8-pixel one and the same doubled), the options screen and the
// loading picture kept for the title ($C000-$DCFF; the title music is c-music.js).
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank4 = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const B = 4;
  const def = (a, name, f) => P.def(a, name, f, B);
  const inc8 = (hl, d) => (hl & 0xFF00) | ((hl + d) & 255);
  const sra = v => ((v & 0x80) | (v >> 1)) & 255;

  // next_row_buffer ($A50C, main code): HL one pixel row down the view's buffer, 24 bytes on.
  P.def(0xA50C, 'next_row_buffer', r => P.add_a({ hl: r.hl, a: 0x18 }));

  // keep_picture ($D104): the screen as it stands at the start (the loading picture) kept at
  // $E500; swap_picture ($D0EB) exchanges it with the screen.
  def(0xD104, 'keep_picture', () => {
    M.copyWithin(0xE500, 0x4000, 0x5B00);
    return { hl: 0x5B00, de: 0, bc: 0 };
  });
  def(0xD0EB, 'swap_picture', () => {
    for (let i = 0; i < 0x1B00; i++) { const t = M[0xE500 + i]; M[0xE500 + i] = M[0x4000 + i]; M[0x4000 + i] = t; }
    return { hl: 0x0000, de: 0x5B00, b: 0, c: 0 };
  });

  // options ($D110): the options screen, each frame of it (front_end): the screen number $FF;
  // keys 1 to 5 choose the controls ($B748, its line lit), 0 goes to the keys' choice ($B937).
  // There, the keys are listed, and the answer to "OK?" (Y keeps them, N starts again), then each
  // key in turn: its character at $AD68 up (SYMBOL SHIFT, CAPS SHIFT, SPACE and ENTER as $95 to
  // $98), its row and bit at $B710 up, refused when it is already taken.
  def(0xD110, 'options', () => {
    P.view_cyan({});
    M[0xB755] = 0xFF;
    if (M[0xB937]) return keys_screen();
    P.text_list({ hl: 0xDDE5 });
    P.fill14({ hl: 0x694D + ((M[0xB748] * 24) & 255) });
    const a = P.irqByte(0xB951);
    if (a >= 0x31) { if (a - 0x31 < 5) M[0xB748] = a - 0x31; return {}; }
    if (a === 0x30) M[0xB937] = 1;
    return {};
  });
  const keys_screen = () => {
    P.text_list({ hl: 0xE244 });
    let hl = 0xAD68, de = 0x61A6;
    for (let a; (a = M[hl]); hl++) {
      M[0xAD55] = a;
      P.text_buffer({ hl: 0xAD55, de, a: 0 });
      de = (de + 0xC0) & 0xFFFF;
    }
    if (M[0xB937] === 1) {
      const a = P.irqByte(0xB951);
      if (a === 0x59) { M[0xB937] = 0; M[0xE244] = 0x0A; return {}; }
      if (a !== 0x4E) return {};
      P.store(0xB950, 0);
      M[0xB937] = 2;
      M[0xE244] = 9;
      setw(0xD20F, 0xAD68); setw(0xD211, 0xB710); setw(0xD213, 0x6935);
      return {};
    }
    hl = w(0xD20F);
    if (!M[hl]) { M[0xB937] = 1; M[0xE244] = 0x0A; return {}; }
    P.fill14({ hl: w(0xD213) });
    if (!(P.irqByte(0xB950) & 1)) return { cf: false };
    let a = P.irqByte(0xB951);
    const de2 = P.irqByte(0xB952) | P.irqByte(0xB953) << 8;
    setw(0xD1EC, de2);
    if (a === 4) return { zf: true };
    if (a < 4) a = (a + 0x95) & 255;
    for (let n = (hl - 0xAD68) & 255, at = 0xAD68; n; n--, at++) if (M[at] === a) return done_key();
    M[hl] = a;
    setw(0xD20F, hl + 1);
    const p = w(0xD211);
    M[p] = de2 & 255; M[p + 1] = de2 >> 8;
    setw(0xD211, p + 2);
    setw(0xD213, w(0xD213) + 0x18);
    return done_key();
  };
  const done_key = () => { P.store(0xB950, 0); P.store(0xB951, 0); return { a: 0 }; };

  // speed_scale ($D215): on page $0A, the time scale (1, 2, 4 or 8 by $B8FF) written into the
  // text at $AD57 and drawn, a box's edges cleared and marked, and its three lines.
  def(0xD215, 'speed_scale', () => {
    if (M[0xB755] !== 0x0A) return { zf: false };
    M[0xAD66] = (1 << M[0xB8FF]) + 0x30;
    P.text_buffer({ hl: 0xAD57, de: 0x60C1, a: 0 });
    let hl = 0x60B4, de = 0x6144;
    for (let b = 12; b; b--) { M[de] = 0; M[hl] = 0; de = inc8(de, -1); hl = inc8(hl, -1); }
    for (let b = 7; b; b--) { M[hl] = (M[hl] & ~1) | 2; hl = (hl + 0x18) & 0xFFFF; }
    P.line_swapped({ hl: 0x0606, de: 0x0668 });
    P.line_swapped({ hl: 0x0668, de: 0x0E68 });
    return P.line_swapped({ hl: 0x0E68, de: 0x0E06 });
  });

  // gauges ($D26A): the interrupt's, each frame, on the first two pages of a vehicle's section:
  // the gauges the page's zones ask for ($B90B, a bit each), bars on the screen from $5337 up:
  // speed, height or fuel, the carrier's $B8F0, $B971, the vehicle's height, the Manta's set
  // height, and the set speed. A bar is 33 rows: empty above, $3C below; a centred one shows
  // -8 to 24 about its 25th row. With no vehicle under control a bar is drawn empty (off_or) except on
  // page 1.
  const down = (hl, v, n) => { for (; n; n--) { M[hl] = v; hl = P.next_row({ hl }).hl; } return hl; };
  // off_or ($D3DF): A, or 0 with nothing under control and not on page 1; centred bars then fall
  // into bar's drawing (the POP DE), so they too show empty.
  const live = a => (M[0xBB4C] || M[0xB754] === 1 ? a : null);
  const bar = (hl, a) => {
    a = a < 0x21 ? a : (a & 0x80 ? 0 : 0x20);
    const v = live(a);
    return draw_bar(hl, v === null ? 0 : v);
  };
  const draw_bar = (hl, a) => {
    if (a !== 0x21) hl = down(hl, 0, (0x21 - a) & 255);
    if (a) hl = down(hl, 0x3C, a);
    return hl;
  };
  const centred = (hl, a) => {
    a = a & 0x80 ? (a >= 0xF8 ? a : 0xF8) : (a < 0x19 ? a : 0x18);
    const v = live(a);
    if (v === null) return draw_bar(hl, 0);
    if (a & 0x80) {
      const c = ((-a) + 1) & 255;
      hl = down(hl, 0, 0x18);
      hl = down(hl, 0x3C, c);
      if (c !== 9) hl = down(hl, 0, (9 - c) & 255);
      return hl;
    }
    hl = down(hl, 0, 0x18 - a);
    hl = down(hl, 0x3C, a + 1);
    return down(hl, 0, 8);
  };
  def(0xD26A, 'gauges', () => {
    if (M[0xB754] >= 2 || !M[0xB753]) return {};
    const ix = w(0xB8F9), at = d => (ix + d) & 0xFFFF;
    const z = M[0xB90B], s = M[0xB753];
    if (z & 1) {
      const b = M[at(0x15)];
      if (s === 4) bar(0x533B, sra(sra(b)));
      else centred(0x533B, s === 3 ? b : sra((b + 1) & 255));
    }
    if (z & 2) {
      let a;
      if (M[0xB755] === 5) { a = M[0xBB36] >> 1; if (a >= 0x20) a = 0x1F; } else a = (M[at(0x18)] >> 3) & 0x1F;
      bar(0x5339, a);
    }
    if (z & 4) bar(0x533B, M[0xB8F0]);
    if (z & 8) bar(0x5337, M[0xB971]);
    if (z & 0x10) bar(0x5337, (((M[at(5)] << 8 | M[at(4)]) << 2) >> 8) & 255);
    if (z & 0x20) bar(0x533A, ((P.table_get({ hl: 0xB8DB, a: M[0xBB4E] & 3 }).hl << 2) >> 8) & 255);
    if (z & 0x40) {
      if (s < 3) centred(0x533C, sra((M[0xB8EF] + 1) & 255));
      else {
        const a = M[P.add_a({ hl: s === 3 ? 0xB8E5 : 0xB8E2, a: M[s === 3 ? 0xBB4D : 0xBB4E] & 3 }).hl];
        if (s === 3) centred(0x533C, a); else bar(0x533C, sra(sra(a)));
      }
    }
    return {};
  });

  // sight ($D3F0): the 3D view's sight drawn into the buffer: its corner marks, the blink of a
  // warning ($B9B9, with the sound $903C while its page shows), and the cross: centred for the
  // carrier's and the Manta's sections and other pages, otherwise moved by the vehicle's pitch
  // (byte $09, 24 either way) and roll (byte $0C, or the Walrus's $B8FB), down to the pixel; its
  // place kept at $B9BB and $B9BD.
  const marks = (hl, de, bc, a) => {
    for (; a; a--) { M[hl] |= 0x80; hl = (hl + bc) & 0xFFFF; M[de] |= 1; de = (de + bc) & 0xFFFF; }
    return { hl, de };
  };
  def(0xD3F0, 'sight', () => {
    M[0x60C7] = M[0x60D0] = M[0x682F] = M[0x6838] = 0xFF;
    marks(0x60DF, 0x60E8, 0x18, 7);
    marks(0x6787, 0x6790, 0x18, 7);
    const t = M[0xB9B9];
    if (t) {
      if (t === 0xFF && M[0xB755] === 0x0F) return { zf: true };
      M[0xB9B9] = (t - 1) & 255;
      if (!(M[0xB9B9] & 1) && M[0xB9BA] === M[0xB755]) return P.sfx_903C({});
    }
    const s = M[0xB753];
    if (s === 1 || s === 4 || M[0xB754]) return centre_cross();
    const ix = w(0xB8F9);
    let c = (M[(ix + 9) & 0xFFFF] * 2) & 255;
    const size = c & 0x80 ? (-c) & 255 : c;
    if (size >= 0x19) c = c & 0x80 ? 0xE8 : 0x18;
    M[0xB9BD] = (c + 0x30) & 255;
    M[0xB9BE] = M[0xB9BD] & 0x80 ? 0xFF : 0;
    let hl = ((((c + 0x28) & 255) * 24) + 0x600B) & 0xFFFF;
    c = (-(s === 2 ? M[0xB8FB] : M[(ix + 0x0C) & 0xFFFF])) & 255;
    M[0xB9BB] = (c + 0x60) & 255;
    M[0xB9BC] = M[0xB9BB] & 0x80 ? 0xFF : 0;
    hl = (hl + (((c & 0x80 ? c - 256 : c) >> 3) & 0xFFFF)) & 0xFFFF;
    if (!(c & 7)) return cross(hl);
    return fine_cross(hl, (-c) & 7);
  });
  const centre_cross = () => {
    setw(0xB9BD, 0x30);
    setw(0xB9BB, 0x60);
    return cross(0x63CB);
  };
  // the cross on a byte boundary ($D44C): the bars of four pixels each side of the centre
  // and three-row ticks above and below
  const cross = hl0 => {
    let hl = hl0, de = (hl0 + 1) & 0xFFFF;
    M[hl] |= 0xF0; hl = (hl + 0x18) & 0xFFFF; M[de] |= 0x0F; de = (de + 0x18) & 0xFFFF;
    marks(hl, de, 0x18, 3);
    hl = (hl0 + 0x168) & 0xFFFF; de = (hl + 1) & 0xFFFF;
    M[hl] |= 0xF0; hl = (hl - 0x48) & 0xFFFF; M[de] |= 0x0F; de = (de - 0x48) & 0xFFFF;
    return marks(hl, de, 0x18, 3);
  };
  // the cross between bytes ($D4FE): each half shifted into place, its ticks one column over;
  // the DEC HL at $D532 and the NOP at $D54E swap places between the halves
  const fine_cross = (pos, b) => {
    const half = (hl, de, a, b) => {
      for (let k = 0; k < b; k++) { hl = (hl << 1) & 0xFFFF; a = ((a << 1) | (a >> 7)) & 255; }
      const c = a;
      let at = de;
      M[at] |= hl >> 8; at = (at + 1) & 0xFFFF; M[at] |= hl & 255;
      if (M[0xD532] === 0x2B) at = (at - 1) & 0xFFFF;
      for (let n = 3; n; n--) { at = (at + 0x18) & 0xFFFF; M[at] |= c; }
      at = (at + 0xD8) & 0xFFFF;
      for (let n = 3; n; n--) { M[at] |= c; at = (at + 0x18) & 0xFFFF; }
      if (M[0xD54E] === 0x2B) at = (at - 1) & 0xFFFF;
      M[at] |= hl >> 8; at = (at + 1) & 0xFFFF; M[at] |= hl & 255;
      return at;
    };
    M[0xD532] = M[0xD558]; M[0xD54E] = 0;
    half(0x00F0, pos, 0x80, b);
    M[0xD54E] = M[0xD558]; M[0xD532] = 0;
    return { hl: half(0x000F, (pos + 1) & 0xFFFF, 1, b) };
  };

  // buffer_at ($D88B): the buffer's address of character row D, column E: $6000 + D x $C0 + E.
  def(0xD88B, 'buffer_at', r => {
    const d = r.de >> 8, e = r.de & 255;
    return { hl: (0x6000 + d * 0xC0 + e) & 0xFFFF, de: (0x6000 & 0xFF00) | e, a: e };
  });
  // text4 ($D559): text at HL in the 4-pixel font ($D5EE, two letters a byte, five rows), two
  // rows down from character row D, column E, a letter in each half of a byte in turn ($D5A0,
  // A the half to start in); columns off the left are skipped, and the text stops at the right.
  def(0xD559, 'text4', r => {
    M[0xD5A0] = r.a;
    let hl = r.hl, e = r.de & 255;
    const d = r.de >> 8;
    for (let c; (c = M[hl]); ) {
      hl++;
      if (!(e & 0x80)) {
        if (e >= 0x18) return { hl, a: e, cf: false };
        letter4(c, P.buffer_at({ de: d << 8 | e }).hl);
      }
      M[0xD5A0] = (~M[0xD5A0]) & 255;
      e = (e + (M[0xD5A0] & 1)) & 255;
    }
    return { hl, a: 0, zf: true };
  });
  const letter4 = (c, at) => {
    let hl = (at + 0x30) & 0xFFFF;
    const c2 = c === 0x20 ? 0x5B : c, k = (c2 - 0x41) & 255, odd = k & 1;
    const idx = (c2 < 0x41 ? 0x80 : 0) | (k >> 1);  // the RRA takes the SUB's borrow in
    let de = 0xD5EE + ((idx * 5) & 255);
    const left = M[0xD5A0] !== 0;
    for (let n = 5; n; n--) {
      const v = M[de++];
      let x;
      if (left) x = odd ? (v & 0x0F) << 4 : v & 0xF0;
      else x = odd ? v & 0x0F : (v & 0xF0) >> 4;
      M[hl] |= x;
      hl = (hl + 0x18) & 0xFFFF;
    }
  };
  // text8 ($D634): text at HL in the 8-pixel font ($D7AF, seven rows a letter) at character row
  // D, column E on, written over what is there.
  def(0xD634, 'text8', r => {
    let hl = r.hl, e = r.de & 255;
    const d = r.de >> 8;
    for (let c; (c = M[hl]); e = (e + 1) & 255) {
      hl++;
      if (e & 0x80) continue;
      if (e >= 0x18) return { hl, a: e, cf: false };
      let at = P.buffer_at({ de: d << 8 | e }).hl, g = font8(c);
      for (let b = 7; b; b--) { M[at] = M[g++]; at = (at + 0x18) & 0xFFFF; }
    }
    return { hl, a: 0, zf: true };
  });
  const font8 = c => {
    const a = ((c === 0x20 ? 0x5B : c) - 0x41) & 255;
    return 0xD7AF + (((a * 8) & 255) - a & 255);
  };
  // text_big ($D673): text at HL in the 8-pixel font doubled (each nibble through the table at
  // $D79F, each row twice), two columns a letter from column E of character row D; a letter half
  // off either edge has its half drawn ($D6A0 right, $D6ED left), and rows $0B and $FF are cut
  // to fit the buffer.
  def(0xD673, 'text_big', r => {
    let hl = r.hl, e = r.de & 255;
    const d = r.de >> 8;
    for (let c; (c = M[hl]); e = (e + 2) & 255) {
      hl++;
      if (!(e & 0x80)) {
        if (e === 0x17) big(c, d, e, 1);
        else if (e > 0x17) return { hl, cf: false };
        else big(c, d, e, 3);
      } else if (e === 0xFF) big(c, d, 0, 2);
    }
    return { hl, a: 0, zf: true };
  });
  // halves: 1 the left nibble at E, 2 the right nibble at E, 3 both (left at E, right at E + 1)
  const big = (c, d, e, halves) => {
    const row = d === 0xFF ? 0 : d;
    let hl = P.buffer_at({ de: row << 8 | e }).hl, g = font8(c), b = 7;
    if (d === 0x0B) b = 4; else if (d === 0xFF) { g += 4; b = 3; }
    const T = n => M[0xD79F + n];
    for (; b; b--) {
      const v = M[g++];
      if (halves === 3) {
        const hi = T(v >> 4), lo = T(v & 15);
        M[hl] = hi; M[hl + 1] = lo; M[hl + 0x19] = lo; M[hl + 0x18] = hi;
      } else {
        const x = T(halves === 1 ? v >> 4 : v & 15);
        M[hl] = x; M[hl + 0x18] = x;
      }
      hl = (hl + 0x30) & 0xFFFF;
    }
  };
  // spares_count ($D86C): for the Manta (A $0E) or the Walrus, the spares in store and the craft
  // not under repair (state other than 3) counted; carry when under six.
  def(0xD86C, 'spares_count', r => {
    const manta = r.a === 0x0E;
    let c = M[manta ? 0xBB32 : 0xBB33], hl = manta ? 0xBB7A : 0xBB77;
    for (let b = 3; b; b--, hl = inc8(hl, 1)) if (M[hl] !== 3) c = (c + 1) & 255;
    return { a: c, cf: c < 6, zf: c === 6, hl, b: 0, c };
  });

  // print_screen ($D929): text at HL on the screen at pixel x E, y D (its next-row calls at $DA0B
  // and $DA40 made the screen's while it draws); print_buffer2 ($D947) at $6030 in the buffer, two
  // pixels in; print_buffer ($D94C) at DE in the buffer, A pixels in.
  def(0xD929, 'print_screen', r => {
    setw(0xDA0B, 0xA4FC); setw(0xDA40, 0xA4FC);
    const q = P.screen_address({ de: r.de });
    const out = text(r.hl, q.hl, q.a);
    setw(0xDA0B, 0xA50C); setw(0xDA40, 0xA50C);
    return Object.assign(out, { de: 0xA50C });
  });
  def(0xD947, 'print_buffer2', r => text(r.hl, 0x6030, 2));
  def(0xD94C, 'print_buffer', r => text(r.hl, r.de, r.a));
  // the drawing ($D950): letters, digits and + - : , % in the 6-pixel font at $6E28 (five rows,
  // five bytes a character), placed at any pixel; a byte $80-$DF is a word from the list at $DA6B
  // and $E0 up a phrase whose words the table at $7Axx points to (its last letter with bit 7 set),
  // each drawn the same way.
  const text = (ix, hl, a) => {
    M[0xDA5B] = a; setw(0xDA59, hl);
    for (;;) {
      let c = M[ix];
      ix = (ix + 1) & 0xFFFF;
      if (!c) return { hl: ix };
      P.N.chr = (P.N.chr || 0) + 1;
      if (c & 0x80) {
        let sub;
        if (c >= 0xE0) {
          let at = 0x7A00 | M[0x7A00 | (c - 0xE0)], de = 0xD981, v;
          do { v = M[at]; at = inc8(at, 1); de++; M[de] = v; } while (!(v & 0x80));
          M[de] &= 0x7F; M[de + 1] = 0;
          sub = 0xD982;
        } else {
          let n = (c - 0xE0 + 0x61) & 255, at = 0xDA6B;
          do { while (M[at++] !== 0); n = (n - 1) & 255; } while (n);
          sub = at & 0xFFFF;
        }
        text(sub, w(0xDA59), M[0xDA5B]);
        continue;
      }
      draw6(glyph(c));
    }
  };
  const glyph = c => {
    const a = (c - 0x30) & 255;
    if (c >= 0x30) {
      if (a < 0x0A) return a;
      if (a - 7 >= 0x0A && a - 7 < 0x24) return a - 7;
    }
    switch (c) {
      case 0x2B: return 0x25;
      case 0x2D: return 0x26;
      case 0x3A: return 0x27;
      case 0x2C: return 0x28;
      case 0x25: return 0x29;
      default: return c === 0x7F ? 0x2A : 0x24;
    }
  };
  const draw6 = g => {
    let de = 0x6E00 | ((g * 5 + 0x28) & 255), hl = w(0xDA59);
    const shift = M[0xDA5B];
    const next = at => P.jump(w(0xDA0B), { hl: at }).hl;
    if (!shift) {
      for (let b = 5; b; b--) { M[hl] = (M[hl] & 3) | M[de]; de = inc8(de, 1); hl = next(hl); }
      M[0xDA5B] = 6;
      return;
    }
    const c = (-shift) & 7;
    for (let n = 5; n; n--) {
      const v = (M[de] << c) & 0xFFFF;
      de = inc8(de, 1);
      const mask = ((0xFF03 << c) | ((1 << c) - 1)) & 0xFFFF;
      const h1 = (hl + 1) & 0xFFFF;
      M[hl] &= mask >> 8;
      M[h1] = (M[h1] & mask & 255) | (v & 255);
      M[hl] |= v >> 8;
      hl = next(hl);
    }
    let a = shift + 6;
    hl = w(0xDA59);
    if (a & 8) hl = (hl + 1) & 0xFFFF;
    M[0xDA5B] = a & 7; setw(0xDA59, hl);
  };
  // print_list_screen ($DA5C): a count at HL, then each text's place (x, y) and its letters.
  def(0xDA5C, 'print_list_screen', r => {
    let hl = r.hl, b = M[hl++];
    do {
      const de = M[hl] | M[hl + 1] << 8;
      hl = P.print_screen({ hl: hl + 2, de, a: 0 }).hl;
      b = (b - 1) & 255;
    } while (b);
    return { hl, b: 0 };
  });
  // print_list ($DCDC): a count at HL, then each text's place in the buffer (a word) and its
  // letters, one pixel in.
  def(0xDCDC, 'print_list', r => {
    let hl = r.hl;
    for (let a = M[hl++]; ; ) {
      const de = M[hl] | M[hl + 1] << 8;
      hl = text(hl + 2, de, 1).hl;
      a = (a - 1) & 255;
      if (!a) return { hl, a: 0, zf: true };
    }
  });
  // skip_words ($DCD3): HL past A texts (each ending in 0); none means 256.
  def(0xDCD3, 'skip_words', r => {
    let n = r.a, hl = r.hl;
    do { while (M[hl] !== 0) hl = (hl + 1) & 0xFFFF; hl = (hl + 1) & 0xFFFF; n = (n - 1) & 255; } while (n);
    return { hl, a: 0, b: 0, zf: true };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
