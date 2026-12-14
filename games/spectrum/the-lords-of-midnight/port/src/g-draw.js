// The drawing ($F140-$F64C): the landscape images plotted line by line from their foot up, the 31
// squares of the view, the characters of the text and the figures.
(function (root) {
'use strict';
const G = root.LOMGroups = root.LOMGroups || {};

G.draw = function (P) {
  const M = P.M, def = P.def, w = P.w, setw = P.setw;
  // a write the game makes wherever HL points: below $4000 it is the ROM, and lost
  const poke = (a, v) => { if (a >= 0x4000) M[a] = v & 255; };

  // pixel_address: pixel C of the line at DE, from the image's left edge ($FF00). On the screen
  // only when the position is 256 to 511; off it, HL is the position less 256 and the mask A is the
  // pixel number itself, and the callers write there all the same.
  const pixel = (a, de) => {
    const c = a & 255;
    let hl = (w(0xFF00) + c) & 0xFFFF;
    const h = ((hl >> 8) - 1) & 255;
    hl = (h << 8) | (hl & 255);
    if (h !== 0) return { a: c, hl, zf: false };
    const l = hl & 255;
    return { a: M[0xF000 + (l & 7)], hl: (de + (l >> 3)) & 0xFFFF, zf: true };
  };
  def(0xF140, 'pixel_address', r => pixel(r.a, r.de));
  def(0xF161, 'plot_or', r => { const a = (r.a | M[r.hl]) & 255; poke(r.hl, a); return { a }; });
  def(0xF15E, 'plot', r => { const p = pixel(r.a, r.de); return P.plot_or({ a: p.a, hl: p.hl }); });
  def(0xF164, 'plot_pen', r => {
    const p = pixel(r.a, r.de);
    if (M[0xFF09] !== 0) return P.plot_or({ a: p.a, hl: p.hl });
    const a = ((p.a ^ 0xFF) & M[p.hl]) & 255;
    poke(p.hl, a);
    return { a };
  });
  // span: pixels B to C of the line at DE filled with the pen ($FF09), clipped to the screen
  def(0xF175, 'span', r => {
    const de = r.de & 0xFFFF, b = r.b & 255, c = r.c & 255;
    const set = M[0xFF09] !== 0;
    let hl = (w(0xFF00) + c) & 0xFFFF, h = ((hl >> 8) - 1) & 255, l = hl & 255;
    if (h & 0x80) return {};
    if (h !== 0) l = 0xFF;
    M[0xFF04] = l;
    hl = (w(0xFF00) + b) & 0xFFFF; h = ((hl >> 8) - 1) & 255; l = hl & 255;
    if (h !== 0) {
      if (!(h & 0x80)) return {};
      l = 0;
    }
    M[0xFF03] = l;
    M[0xFF05] = l >> 3; M[0xFF07] = l & 7;
    M[0xFF06] = M[0xFF04] >> 3; M[0xFF08] = M[0xFF04] & 7;
    let at = (de + M[0xFF05]) & 0xFFFF;
    const apply = (mask) => { poke(at, set ? (mask | M[at]) : ((mask ^ 0xFF) & M[at])); };
    if (M[0xFF06] === M[0xFF05]) {
      apply(M[0xF010 + (((M[0xFF07] << 3) & 255) | M[0xFF08])]);
      return {};
    }
    apply(M[0xF008 + M[0xFF07]]);
    let bb = M[0xFF05];
    const cc = M[0xFF06];
    for (;;) {
      at = (at + 1) & 0xFFFF;
      bb = (bb + 1) & 255;
      if (bb === cc) break;
      poke(at, M[0xFF09]);
    }
    apply(M[0xF010 + M[0xFF08]]);
    return {};
  });
  // line_address: the screen address of line 175 - ($FF02 + $FF0A)
  const lineAddress = () => {
    const y = (0xAF - ((M[0xFF0A] + M[0xFF02]) & 255)) & 255;
    const d = ((y & 7) | 0x40) | ((y >> 3) & 0x18);
    const e = (y << 2) & 0xE0;
    return (d << 8) | e;
  };
  def(0xF304, 'line_address', () => ({ de: lineAddress() }));
  // draw_image: terrain $FF10 at size $FF11, its foot on line $FF02, its left edge at $FF00
  def(0xF23C, 'draw_image', () => {
    const t = M[0xFF10];
    if (((t - 0x0F) & 0x80) === 0) return {};
    const k = ((((t << 3) & 255) + M[0xFF11]) << 1) & 255;
    M[0xFF0E] = M[0xF050 + k]; M[0xFF0F] = M[0xF051 + k];
    M[0xFF0A] = 0;
    let de = lineAddress();
    let ix = w(0xFF0E);
    M[0xFF0B] = M[ix];
    P.count('lines', M[ix]);
    for (;;) {
      // $F271: a run
      ix = (ix + 1) & 0xFFFF;
      M[0xFF0C] = 0;
      M[0xFF09] = 0xFF;
      let b = M[ix];
      if (b & 0x80) M[0xFF0C] = 1;
      if (b & 0x40) M[0xFF09] = 0;
      M[0xFF0D] = b & 0x3F;
      ix = (ix + 1) & 0xFFFF;
      b = M[ix];
      ix = (ix + 1) & 0xFFFF;
      let c = M[ix];
      P.span({ b, c, de });
      P.plot({ a: M[(ix - 1) & 0xFFFF], de });
      P.plot({ a: M[ix], de });
      M[0xFF09] ^= 0xFF;
      P.count('runs');
      if (M[0xFF0D] !== 0) {
        do {
          ix = (ix + 1) & 0xFFFF;
          const a = M[ix];
          if (!(a & 0x80)) P.plot_pen({ a: a & 0x7F, de });
          else {
            b = a & 0x7F;
            ix = (ix + 1) & 0xFFFF;
            c = M[ix];
            P.span({ b, c, de });
          }
          P.count('points');
          M[0xFF0D] = (M[0xFF0D] - 1) & 255;
        } while (M[0xFF0D] !== 0);
      }
      if (M[0xFF0C] !== 0) continue;
      M[0xFF0A] = (M[0xFF0A] + 1) & 255;
      de = lineAddress();
      M[0xFF0B] = (M[0xFF0B] - 1) & 255;
      if (M[0xFF0B] === 0) return {};
    }
  });

  // map_address: the terrain map's byte for x C, y B
  const mapAddress = (x, y) => (0x6FC0 + (y << 6) + x) & 0xFFFF;
  def(0xF436, 'map_address', r => ({ hl: mapAddress(r.c & 255, r.b & 255) }));
  // read_map: the square at ($FF13, $FF14) into $FF15-$FF19; frozen wastes off the map
  def(0xF3E4, 'read_map', () => {
    const x = M[0xFF13], y = M[0xFF14];
    if (y === 0 || y > 0x3D || x > 0x3F) {
      M[0xFF15] = 0x0A; M[0xFF16] = 0; M[0xFF17] = 0; M[0xFF18] = 0; M[0xFF19] = 0;
      return { a: 0 };
    }
    let hl = mapAddress(x, y);
    let d = M[hl];
    M[0xFF15] = d & 0x0F;
    M[0xFF16] = d >> 4;
    hl = (hl + 0x0F40) & 0xFFFF;
    d = M[hl];
    M[0xFF17] = d & 0x3F;
    M[0xFF18] = d & 0x40;
    M[0xFF19] = d & 0x80;
    return { a: d & 0x80, hl };
  });
  // view_offset: B moved by rule A (0 + ahead, 1 - ahead, 2 + aside, 3 - aside)
  const offset = (rule, b) => {
    if (rule === 0) return (M[0xFF23] + b) & 255;
    if (rule === 1) return (b - M[0xFF23]) & 255;
    if (rule === 2) return (M[0xFF24] + b) & 255;
    return (b - M[0xFF24]) & 255;
  };
  def(0xF4D8, 'view_offset', r => ({ a: offset(r.a & 255, r.b & 255) }));
  // draw_view_square: view_positions entry $FF2A on side $FF1A
  def(0xF44A, 'draw_view_square', () => {
    const e = 0xF32A + ((M[0xFF2A] * 6) & 255);
    M[0xFF23] = M[e]; M[0xFF24] = M[e + 1]; M[0xFF25] = M[e + 2]; M[0xFF26] = M[e + 3];
    M[0xFF02] = M[e + 4]; M[0xFF11] = M[e + 5];
    M[0xFF13] = offset(M[0xFF1D], M[0xFF27]);
    M[0xFF14] = offset(M[0xFF20], M[0xFF28]);
    P.read_map();
    const bc = w(0xFF25), side = M[0xFF1A];
    let hl = 0x0140;
    if (side === 0) hl = hl + bc;
    else if (side === 1) hl = hl - bc;
    else if (side === 2) hl = hl + bc - 0x64;
    else hl = hl - bc + 0x64;
    setw(0xFF00, hl & 0xFFFF);
    M[0xFF10] = M[0xFF15];
    P.draw_image();
    return {};
  });
  // draw_landscape: the 31 squares, each on both sides, farthest first
  def(0xF4FC, 'draw_landscape', () => {
    M[0xFF1B] = 1; M[0xFF1C] = 0;
    if (M[0xFF29] & 1) { M[0xFF1B] = 2; M[0xFF1C] = 3; }
    const c = M[0xFF29];
    M[0xFF1E] = M[0xF574 + c]; M[0xFF1F] = M[0xF575 + c];
    M[0xFF21] = M[0xF57D + c]; M[0xFF22] = M[0xF57E + c];
    M[0xFF2A] = 0;
    do {
      M[0xFF1A] = M[0xFF1B]; M[0xFF1D] = M[0xFF1E]; M[0xFF20] = M[0xFF21];
      P.draw_view_square();
      M[0xFF1A] = M[0xFF1C]; M[0xFF1D] = M[0xFF1F]; M[0xFF20] = M[0xFF22];
      P.draw_view_square();
      M[0xFF2A] = (M[0xFF2A] + 1) & 255;
    } while (M[0xFF2A] !== 0x1F);
    return {};
  });

  // cell_address: HL the attribute and DE the screen address of the cell ($FF2B, $FF2C)
  const cell = () => {
    const row = M[0xFF2C], col = M[0xFF2B];
    const d = (row & 0x18) | 0x40;
    const hl = (((row >> 3) | 0x58) << 8) | ((((row & 7) << 5) & 255) | col);
    return { hl: hl & 0xFFFF, de: (d << 8) | (hl & 255) };
  };
  def(0xF586, 'cell_address', () => cell());
  // print_char: character $FF2E in colour $FF2D at ($FF2B, $FF2C), from the font at CHARS, each line
  // turned over by $FF2F
  def(0xF5A8, 'print_char', () => {
    const c = P.cell_address();
    poke(c.hl, M[0xFF2D]);
    let hl = ((M[0xFF2E] << 3) + w(0x5C36)) & 0xFFFF, de = c.de;
    const x = M[0xFF2F];
    for (let k = 0; k < 8; k++) {
      poke(de, M[hl] ^ x);
      hl = (hl + 1) & 0xFFFF;
      de = (de + 0x100) & 0xFFFF;
    }
    P.count('chars');
    return {};
  });
  // draw_shape: figure $FF30, its bottom row at $FF35, its left column at $FF34
  def(0xF5CB, 'draw_shape', () => {
    const chars = w(0x5C36);
    setw(0x5C36, 0xD403);
    M[0xFF2F] = 0;
    const t = 0xD0EA + ((M[0xFF30] * 6) & 255);
    M[0xFF32] = M[t]; M[0xFF33] = M[t + 1];
    M[0xFF2C] = (M[0xFF35] - M[0xFF33] + 1) & 255;
    let bc = M[t + 2] << 8 | M[t + 3], de = M[t + 4] << 8 | M[t + 5];
    let h = 0;
    do {
      let l = 0;
      M[0xFF2B] = M[0xFF34];
      do {
        M[0xFF2E] = M[bc];
        if (M[bc] !== 0) {
          M[0xFF2D] = (M[de] & M[0xFF31]) | M[0xFF12];
          P.print_char();
        }
        de = (de + 1) & 0xFFFF; bc = (bc + 1) & 0xFFFF;
        M[0xFF2B] = (M[0xFF2B] + 1) & 255;
        l = (l + 1) & 255;
      } while (M[0xFF32] !== l);
      h = (h + 1) & 255;
      M[0xFF2C] = (M[0xFF2C] + 1) & 255;
    } while (M[0xFF33] !== h);
    setw(0x5C36, chars);
    return {};
  });
};

// The screen's areas, the shields, the view as a whole and the think page's top ($FA41-$FD03), and
// the copy to the ZX Printer ($F64D), with the ROM's COPY-BUFF.
G.view = function (P) {
  const M = P.M, def = P.def, w = P.w, setw = P.setw;

  // fill_rect: columns B to D - 1 of rows C to H - 1 with spaces, the game's font made CHARS
  def(0xFB0D, 'fill_rect', r => {
    setw(0x5C36, 0xD91B);
    M[0xFF2E] = 0x20;
    let l = r.c & 255;
    const b = r.b & 255, d = r.d & 255, h = r.h & 255;
    M[0xFF2C] = l;
    do {
      let e = b;
      M[0xFF2B] = e;
      do {
        P.print_char();
        e = (e + 1) & 255;
        M[0xFF2B] = e;
      } while (e !== d);
      l = (l + 1) & 255;
      M[0xFF2C] = l;
    } while (l !== h);
    return {};
  });
  // clear_screen: white paper, black ink, white border
  def(0xFB41, 'clear_screen', () => {
    M[0xFF2F] = 0; M[0xFF2D] = 0x38;
    P.io.out(0xFE, 0x07);
    return P.fill_rect({ b: 0, c: 0, d: 0x20, h: 0x18 });
  });
  // fill_sky_ground: the sky (rows 8-13) and the ground (14-23) in $FF56
  def(0xFB86, 'fill_sky_ground', () => {
    M[0xFF2F] = 0xFF; M[0xFF2D] = 0x49;
    P.fill_rect({ b: 0, c: 8, d: 0x20, h: 0x0E });
    M[0xFF2D] = M[0xFF56]; M[0xFF2F] = 0;
    return P.fill_rect({ b: 0, c: 0x0E, d: 0x20, h: 0x18 });
  });
  // draw_sky: a green border, rows 0-7 solid blue, then the sky and the ground
  def(0xFB58, 'draw_sky', () => {
    P.io.out(0xFE, 0x04);
    M[0xFF2F] = 0xFF; M[0xFF2D] = 0x79;
    P.fill_rect({ b: 0, c: 0, d: 0x20, h: 0x08 });
    return P.fill_sky_ground();
  });
  const paint = v => { for (let a = 0x5900; a < 0x5B00; a++) M[a] = v; return {}; };
  def(0xFBAC, 'paint_day', () => paint(0x79));
  def(0xFBBF, 'paint_night', () => paint(0x41));
  // draw_block: block $FF36 of the shields' font at column 25 + $FF34, row 1 + $FF35
  def(0xFA41, 'draw_block', () => {
    const t = 0xDE8C + ((M[0xFF36] << 2) & 255);
    let de = M[t] | M[t + 1] << 8;
    M[0xFF32] = M[t + 2]; M[0xFF33] = M[t + 3];
    let b = M[t + 2], c = M[t + 3];
    M[0xFF2D] = ((M[0xFF53] | 0x40) + M[0xFF54]) & 255;
    M[0xFF34] = (M[0xFF34] + 0x19) & 255; M[0xFF35] = (M[0xFF35] + 1) & 255;
    M[0xFF2B] = M[0xFF34]; M[0xFF2C] = M[0xFF35];
    for (;;) {
      do {
        const a = M[de];
        if (a !== 0) { M[0xFF2E] = a; P.print_char(); }
        M[0xFF2B] = (M[0xFF2B] + 1) & 255;
        de = (de + 1) & 0xFFFF;
        b = (b - 1) & 255;
      } while (b !== 0);
      M[0xFF2B] = M[0xFF34];
      b = M[0xFF32];
      M[0xFF2C] = (M[0xFF2C] + 1) & 255;
      c = (c - 1) & 255;
      if (c === 0) return {};
    }
  });
  // draw_shield: lord $FF55's shield, from the shields table ($DEA8)
  def(0xFAA8, 'draw_shield', () => {
    const chars = w(0x5C36);
    setw(0x5C36, 0xDD1B);
    let hl = 0xDEA8 + ((M[0xFF55] << 3) & 255);
    M[0xFF53] = (M[hl] << 3) & 255;
    M[0xFF2F] = 0xFF;
    M[0xFF36] = 0; M[0xFF34] = 0; M[0xFF35] = 0; M[0xFF54] = 1;
    for (;;) {
      P.draw_block();
      hl = (hl + 1) & 0xFFFF;
      const a = M[hl];
      if (a === 0) break;
      M[0xFF36] = a & 7; M[0xFF54] = a >> 3;
      hl = (hl + 1) & 0xFFFF;
      const b = M[hl];
      M[0xFF34] = b & 7; M[0xFF35] = b >> 3;
    }
    setw(0x5C36, chars);
    return {};
  });
  // draw_view: the current lord's view, from the working copy
  def(0xFC6A, 'draw_view', () => {
    M[0xFF56] = M[0xFF63] === 0 ? 0x40 : 0x7F;
    P.draw_sky();
    M[0xFF55] = M[0xFF57];
    P.draw_shield();
    P.set_window({ at: 0xFC88 });
    M[0xFF42] = 1;
    P.say_name_title();
    P.print_buffer();
    P.set_window({ at: 0xFC9C });
    P.say_stands();
    P.print_buffer();
    P.draw_landscape();
    return M[0xFF63] === 0 ? P.paint_night() : P.paint_day();
  });
  // think_header: the top of a think page
  def(0xFCB6, 'think_header', () => {
    P.clear_screen();
    M[0xFF10] = M[0xFF15];
    M[0xFF11] = 0;
    setw(0xFF00, 0x0180);
    M[0xFF02] = 0x60;
    P.draw_image();
    P.set_window({ at: 0xFCD4 });
    M[0xFF12] = 0;
    P.append_capital();
    P.say_name_title();
    P.print_buffer();
    M[0xFF34] = 0x0A; M[0xFF35] = 0x09;
    M[0xFF31] = 0x3F;
    M[0xFF30] = M[0xFF67];
    P.draw_shape();
    P.set_window({ at: 0xFCFD });
    return {};
  });

  // The ROM's COPY-BUFF ($0ECD): the printer buffer's eight lines to the ZX Printer, when one is
  // attached (P.io.printer, given the 256 bytes), then the buffer cleared (CLEAR-PRB): PR-CC to $00,
  // bit 1 of FLAGS2 cleared, and the print position set as CL-SET leaves it for line 0, column $21.
  def(0x0ECD, 'copy_buff', () => {
    if (P.io.printer) P.io.printer(M.slice(0x5B00, 0x5C00));
    M[0x5C80] = 0x00;
    M.fill(0, 0x5B00, 0x5C00);
    M[0x5C6A] &= ~2;
    let hl;
    if (M[0x5C3B] & 2) hl = 0x5B00;
    else {
      let b = 0;
      if (M[0x5C3C] & 1) b = (b + M[0x5C6B] - 0x18) & 255;
      const d = (0x18 - b) & 255;
      hl = ((((d & 0x18) | 0x40) << 8) | ((((d >> 3) | (d << 5)) & 0xE0))) & 0xFFFF;
    }
    if (M[0x5C3B] & 2) { M[0x5C7F] = 0x21; setw(0x5C80, hl); return {}; }
    if (!(M[0x5C3C] & 1)) { setw(0x5C88, 0x0021); setw(0x5C84, hl); }
    else { setw(0x5C8A, 0x0021); setw(0x5C82, 0x0021); setw(0x5C86, hl); }
    return {};
  });
  // copy_screen: each character row of the screen through the printer buffer to COPY-BUFF, then a
  // blank line
  def(0xF64D, 'copy_screen', () => {
    M[0xFF2C] = 0; M[0xFF2B] = 0;
    do {
      let de = P.cell_address().de;
      let hl = 0x5B00;
      for (let c = 8; c > 0; c--) {
        for (let k = 0; k < 32; k++) M[hl++] = M[(de + k) & 0xFFFF];
        de = (de + 0x100) & 0xFFFF;
      }
      P.copy_buff();
      M[0xFF2C] = (M[0xFF2C] + 1) & 255;
    } while (M[0xFF2C] !== 0x18);
    M.fill(0, 0x5B00, 0x5C00);
    return P.copy_buff();
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
