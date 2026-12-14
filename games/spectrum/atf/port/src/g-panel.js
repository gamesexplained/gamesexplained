// The flight screen's panels: the text printer, the frames, the score, the head-up display's
// figures and scales, the scanner, the switches and lamps, the SAMs, the flight computer's four
// screens, the detectors and the landing aids, and the message line beneath the view.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};

G.panel = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const HL = r => (r.hl !== undefined ? r.hl : ((r.h & 255) << 8 | (r.l & 255)));
  const DE = r => (r.de !== undefined ? r.de : ((r.d & 255) << 8 | (r.e & 255)));
  const keys = port => P.io.in(port);
  P.STACK_ARGS = Object.assign(P.STACK_ARGS || {}, { draw_corners: 4 });

  // next_pixel_line ($85DE): HL down one pixel line of the screen
  const npl = hl => {
    let h = hl >> 8, l = hl & 255;
    if ((h & 7) !== 7) h++;
    else { if ((l & 0xE0) === 0xE0) h++; else h &= 0xF8; l = (l + 0x20) & 255; }
    return (h & 255) << 8 | l;
  };
  P.npl = npl;
  P.def(0x85DE, 'next_pixel_line', function (r) { return { hl: npl(HL(r)) }; });

  // --- the text printer ($F169-$F2DE): characters six pixels wide at any pixel column, from the
  // font at $F2E5; the position is the screen address $F2DF, the attribute address $F2E1, the
  // colour $F2E3 and the pixel offset in the byte $F2E4

  // print_text ($F16D): the text at HL to its 0. Codes: $10 c, the colour; $16 row column, the
  // position; $13 c n, n of character c; $0D and the others below $20 skipped
  P.def(0xF16D, 'print_text', function (r) {
    let hl = HL(r), de = DE(r), b = r.b, ix = r.ix, iy = 0;
    for (;;) {
      iy = w(0xF2DF);
      const a = M[hl];
      if (a >= 0x20) {
        ix = (0xF2E5 + ((a - 0x20) << 3)) & 0xFFFF;
        const off = M[0xF2E4];
        // the work for the page's clock: a character, its 8 lines each shifted off places, and
        // the second byte written from a shift of 3
        P.count('chars'); P.count('charShifts', 8 * off); if (off >= 3) P.count('charWide');
        for (let k = 0; k < 8; k++) {
          let d = M[ix], e = 0, h = 0x03, l = 0xFF;
          if (off) {
            const v = (d << 8) >> off;
            d = v >> 8; e = v & 255;
            const m = ((0x03FF >> off) | ((0xFFFF << (16 - off)) & 0xFFFF)) & 0xFFFF;
            h = m >> 8; l = m & 255;
          }
          M[iy] = (h & M[iy]) | d;
          if (off >= 3) { const i2 = (iy + 1) & 0xFFFF; M[i2] = (l & M[i2]) | e; }
          iy = (iy + 0x100) & 0xFFFF; ix = (ix + 1) & 0xFFFF;
        }
        de = 0x0100; b = 0;
        let at = w(0xF2E1);
        M[at] = M[0xF2E3];
        if (M[0xF2E4] >= 3) M[(at + 1) & 0xFFFF] = M[0xF2E3];
        const o = (M[0xF2E4] + 6) & 7;
        M[0xF2E4] = o;
        if (o !== 6) { setw(0xF2DF, w(0xF2DF) + 1); setw(0xF2E1, w(0xF2E1) + 1); }
        hl = (hl + 1) & 0xFFFF;
        continue;
      }
      if (a === 0) return { a: 0, zf: true, cf: false, hl, de, b, ix, iy };
      if (a === 0x10) { hl = (hl + 1) & 0xFFFF; M[0xF2E3] = M[hl]; }
      else if (a === 0x16) {
        const row = M[(hl + 1) & 0xFFFF], col = M[(hl + 2) & 0xFFFF];
        hl = (hl + 2) & 0xFFFF;
        de = P.set_print_position({ hl: row << 8 | col }).de;
      } else if (a === 0x13) {
        const ch = M[(hl + 1) & 0xFFFF];
        let n = M[(hl + 2) & 0xFFFF];
        hl = (hl + 2) & 0xFFFF;
        do { const o = P.print_character({ a: ch }); de = o.de; ix = o.ix; n = (n - 1) & 255; } while (n);
        b = 0;
      }
      hl = (hl + 1) & 0xFFFF;
    }
  });

  // print_character ($F169): the character in A, through the one-character string at $F243
  P.def(0xF169, 'print_character', function (r) {
    M[0xF243] = r.a & 255;
    return P.print_text({ hl: 0xF243, de: DE(r), b: r.b, ix: r.ix });
  });

  // set_print_position ($F245): character row H, column L in columns six pixels wide
  P.def(0xF245, 'set_print_position', function (r) {
    let hl = HL(r);
    const row = hl >> 8, col = hl & 255;
    setw(0xF2E1, (0x57E0 + 32 * (((row + 1) & 255) || 256)) & 0xFFFF);
    let scr = 0x3800, a = row, t;
    do { scr = (scr + 0x800) & 0xFFFF; t = a; a = (a - 8) & 255; } while (t >= 8);
    a = (a + 8) & 255;
    let de = 0x0800;
    if (a) { scr = (scr + 32 * a) & 0xFFFF; de = 0x20; }
    setw(0xF2DF, scr);
    M[0xF2E4] = 0;
    for (let b = col; b > 0; b--) {
      const o = (M[0xF2E4] + 6) & 7;
      M[0xF2E4] = o;
      if (o !== 6) { setw(0xF2DF, w(0xF2DF) + 1); hl = (w(0xF2E1) + 1) & 0xFFFF; setw(0xF2E1, hl); }
    }
    return { hl, de, b: 0 };
  });

  // print_digit_of ($F2A5): the digit of A in units of B; the remainder back in A
  P.def(0xF2A5, 'print_digit_of', function (r) {
    let a = r.a & 255, c = 0x2F;
    const b = r.b & 255;
    let t;
    do { c++; t = a - b; a = t & 255; } while (t >= 0);
    a = (a + b) & 255;
    const o = P.print_character({ a: c });
    return { a, c, b: 0, de: o.de };
  });
  // print_number_byte ($F297): A in decimal, three digits with the carry set, two without
  P.def(0xF297, 'print_number_byte', function (r) {
    let a = r.a & 255;
    if (r.cf || (r.f & 1)) a = P.print_digit_of({ a, b: 100 }).a;
    a = P.print_digit_of({ a, b: 10 }).a;
    return P.print_digit_of({ a, b: 1 });
  });
  // print_digit_of_word ($F2D0): the digit of HL in units of DE; the remainder back in HL
  P.def(0xF2D0, 'print_digit_of_word', function (r) {
    let hl = HL(r), a = 0x2F, t;
    const de = DE(r);
    do { a++; t = hl - de; hl = t & 0xFFFF; } while (t >= 0);
    hl = (hl + de) & 0xFFFF;
    const o = P.print_character({ a });
    return { hl, a: 0, de: o.de };
  });
  // print_number_word ($F2B3): HL in decimal, five digits with the carry set, four without; $F2C1
  // prints three
  P.def(0xF2B3, 'print_number_word', function (r) {
    let hl = HL(r);
    if (r.cf || (r.f & 1)) hl = P.print_digit_of_word({ hl, de: 10000 }).hl;
    hl = P.print_digit_of_word({ hl, de: 1000 }).hl;
    return P.print_number_3({ hl });
  });
  P.print_number_3 = function (r) {
    let hl = HL(r);
    hl = P.print_digit_of_word({ hl, de: 100 }).hl;
    hl = P.print_digit_of_word({ hl, de: 10 }).hl;
    return P.print_digit_of_word({ hl, de: 1 });
  };
  P.CODE[0xF2C1] = 'print_number_3';

  // --- the flight screen

  // draw_cockpit ($83FD): the screen cleared, the frames, the labels, the ATF symbol (in the
  // report glyphs), the fuel gauge, the score and the aircraft left
  P.def(0x83FD, 'draw_cockpit', function (r) {
    P.clear_screen({});
    P.io.out(0xFE, 0);
    P.draw_view_frame({});
    P.draw_panel_frames({});
    P.draw_message_frame({});
    P.print_text({ hl: 0x843F });
    P.set_print_position({ hl: 0x0126 });
    P.swap_report_glyphs({});
    P.print_text({ hl: 0x7AB5 });
    P.swap_report_glyphs({});
    P.fuel_gauge({});
    return P.show_score_and_aircraft({});
  });
  // show_score_and_aircraft ($8427)
  P.def(0x8427, 'show_score_and_aircraft', function (r) {
    P.show_score({});
    M[0x843D] = (M[0xFF5E] + 0x30) & 255;
    return P.print_text({ hl: 0x8439 });
  });
  // show_score ($86EE): five digits; DE comes back $0100, as a character leaves it
  P.def(0x86EE, 'show_score', function (r) {
    P.print_text({ hl: 0x86FC });
    return P.print_number_word({ hl: w(0xFF5B), cf: true });
  });
  // swap_report_glyphs ($7949): the font's characters $61-$7C swapped with the report glyphs
  P.def(0x7949, 'swap_report_glyphs', function (r) {
    for (let k = 0; k < 0xE0; k++) { const t = M[0xF4ED + k]; M[0xF4ED + k] = M[0x79B5 + k]; M[0x79B5 + k] = t; }
    return { hl: 0xF4ED + 0xE0, de: 0x79B5 + 0xE0, b: 0 };
  });

  const frameSide = (hl, b) => {
    for (; b > 0; b--) {
      for (let k = 0; k < 8; k++) M[(hl + 0x100 * k) & 0xFFFF] = 0x64;
      hl = (hl + 0x20) & 0xFFFF;
      if (hl & 0x100) hl = (hl + 0x700) & 0xFFFF;
    }
  };
  const frameTop = (hl, b) => {
    for (; b > 0; b--) {
      M[(hl + 0x200) & 0xFFFF] = 0xFF; M[(hl + 0x500) & 0xFFFF] = 0xFF; M[(hl + 0x600) & 0xFFFF] = 0xFF;
      hl = (hl + 1) & 0xFFFF;
    }
  };
  P.def(0x859E, 'draw_frame_side', function (r) { frameSide(HL(r), (r.b & 255) || 256); return {}; });
  P.def(0x85B8, 'draw_frame_top', function (r) { frameTop(HL(r), (r.b & 255) || 256); return { a: 0xFF }; });
  // draw_corners ($85C9): the four corners from $85FD at the four addresses pushed, the last first
  P.def(0x85C9, 'draw_corners', function (r) {
    let de = 0x85FD;
    for (let c = 0; c < 4; c++) {
      let hl = r.args[c];
      for (let k = 0; k < 8; k++) { M[hl] = M[de++]; hl = (hl + 0x100) & 0xFFFF; }
    }
    return {};
  });
  const corners = (a, b, c, d) => P.draw_corners({ args: [d, c, b, a] });
  const join = (hl, v) => { for (let k = 0; k < 5; k++) M[(hl + 0x100 * k) & 0xFFFF] = v[k]; };
  P.def(0x848E, 'draw_view_frame', function (r) {
    frameSide(0x4021, 0x11); frameSide(0x4036, 0x11); frameTop(0x4002, 0x14); frameTop(0x5042, 0x14);
    corners(0x4001, 0x4016, 0x5041, 0x5056);
    return {};
  });
  P.def(0x84C2, 'draw_panel_frames', function (r) {
    frameSide(0x4037, 0x11); frameSide(0x403F, 0x11);
    frameTop(0x4018, 7); frameTop(0x4078, 7); frameTop(0x4878, 7); frameTop(0x5058, 7);
    corners(0x4017, 0x401F, 0x5057, 0x505F);
    P.draw_left_join({ hl: 0x4277 }); P.draw_right_join({ hl: 0x427F });
    P.draw_left_join({ hl: 0x4A77 }); P.draw_right_join({ hl: 0x4A7F });
    return {};
  });
  P.def(0x851E, 'draw_left_join', function (r) { join(HL(r), [0x67, 0x60, 0x60, 0x67, 0x67]); return { hl: 0x4A7F }; });
  P.def(0x8530, 'draw_right_join', function (r) { join(HL(r), [0xE4, 0x04, 0x04, 0xE4, 0xE4]); return {}; });
  P.def(0x853F, 'draw_message_frame', function (r) {
    frameSide(0x5081, 3); frameSide(0x509F, 3);
    frameTop(0x5062, 0x1D); frameTop(0x50A2, 0x1D); frameTop(0x50E2, 0x1D);
    corners(0x5061, 0x507F, 0x50E1, 0x50FF);
    join(0x52A1, [0x67, 0x60, 0x60, 0x67, 0x67]);
    join(0x52BF, [0xE4, 0x04, 0x04, 0xE4, 0xE4]);
    return {};
  });

  // colour_view ($861D): the view coloured, its scales and marks, and the horizon
  P.def(0x861D, 'colour_view', function (r) {
    P.colour_view_rows({}); P.draw_hud_scales({}); P.draw_hud_marks({});
    return P.draw_horizon({});
  });
  P.def(0x8629, 'colour_view_rows', function (r) {
    let hl = 0x5822;
    for (let row = 0; row < 0x11; row++) { M.fill(M[0x8646 + row], hl, hl + 0x14); hl += 0x20; }
    return {};
  });
  P.def(0x8657, 'draw_hud_marks', function (r) {
    for (const a of [0x414D, 0x434D, 0x41AD, 0x43AD]) M[a] = 0xE0;
    M[0x424D] = 0xA0; M[0x42AD] = 0xA0;
    return {};
  });
  P.def(0x866E, 'draw_hud_scales', function (r) {
    let hl = 0x4147;
    for (let b = 0; b < 0x24; b++) { M[hl] = 8; M[(hl + 9) & 0xFFFF] = 8; hl = npl(hl); }
    hl = 0x4246;
    let de = 0x86AA;
    for (let b = 0; b < 0x11; b++) {
      M[hl] = M[de++]; M[hl + 2] = M[de++]; M[hl + 9] = M[de++]; M[hl + 11] = M[de++];
      hl = npl(hl);
    }
    return P.draw_missile_type({});
  });

  // clear_view ($8D30): the view coloured A and its pixels cleared
  P.def(0x8D30, 'clear_view', function (r) {
    let hl = 0x5822;
    for (let c = 0; c < 0x11; c++) { M.fill(r.a & 255, hl, hl + 0x14); hl += 0x20; }
    hl = 0x4022;
    for (let c = 0; c < 0x88; c++) { M.fill(0, hl, hl + 0x14); hl = npl(hl); }
    return { a: 0 };
  });

  // --- moving over the map

  // move_over_map ($A993): the heading's quarter picks an east or west step and a north or south
  // one; each takes its part of the move from the sine table at $AAB5 (its index written into
  // the instruction that reads it), scaled by the speed, into $FF16 or $FF17, and a carry moves X
  // or Y a unit, the scanner told the new low bits ($AC8D) and the terrain under the ATF found
  const step = (indexAt, acc, add, coord, mask) => {
    const d = M[indexAt];
    const s = P.scale_by_speed({ a: M[(0xAAB5 + (d < 128 ? d : d - 256)) & 0xFFFF] }).a;
    let v = M[acc] + (add ? s : -s);
    M[acc] = v & 255;
    if (v >= 0 && v <= 255) return;
    const hl = (w(coord) + (add ? 1 : -1)) & (mask << 8 | 255);
    setw(coord, hl);
    M[0xAC8D] = hl & 7;
    P.terrain_under_atf({});
  };
  P.def(0xA9BE, 'east_step', function (r) {
    let a = M[0xFF18];
    if (a & 0x40) a = (0x80 - a) & 255;
    M[0xA9CE] = a;
    step(0xA9CE, 0xFF16, true, 0xFF0E, 7);
    return {};
  });
  P.def(0xA9F0, 'west_step', function (r) {
    let a = (M[0xFF18] - 0x80) & 255;
    if (a & 0x40) a = (0x80 - a) & 255;
    M[0xAA02] = a;
    step(0xAA02, 0xFF16, false, 0xFF0E, 7);
    return {};
  });
  P.def(0xAA24, 'north_step', function (r) {
    let a = M[0xFF18];
    if (!(a & 0x80)) { a = (0x40 - a) & 255; if (a !== 0x40) a &= 0x3F; } else a &= 0x3F;
    M[0xAA3A] = a;
    step(0xAA3A, 0xFF17, true, 0xFF10, 3);
    return {};
  });
  P.def(0xAA5C, 'south_step', function (r) {
    let a = (M[0xFF18] - 0x40) & 255;
    if (a & 0x40) a = (0x80 - a) & 255;
    M[0xAA6E] = a;
    step(0xAA6E, 0xFF17, false, 0xFF10, 3);
    return {};
  });
  P.def(0xA993, 'move_over_map', function (r) {
    const q = M[0xFF18] & 0xC0;
    if (q === 0) { P.east_step({}); return P.north_step({}); }
    if (q === 0x40) { P.east_step({}); return P.south_step({}); }
    if (q === 0x80) { P.west_step({}); return P.south_step({}); }
    P.west_step({}); return P.north_step({});
  });

  // show_heading ($AAF6): the heading in degrees when it has changed
  P.def(0xAAF6, 'show_heading', function (r) {
    const b = M[0xFF18];
    if (M[0xAB1D] === b) return {};
    M[0xAB1D] = b;
    P.print_text({ hl: 0xAB17 });
    const d = P.heading_to_degrees({ hl: b << 1 });
    return P.print_number_3({ hl: d.hl });
  });

  // --- the scanner

  // scanner_origin ($AC72)
  P.def(0xAC72, 'scanner_origin', function (r) {
    M[0xAD8A] = (P.world_to_square({ hl: w(0xFF0E) }).a - 3) & 0x7F;
    M[0xAD8B] = (P.world_to_square({ hl: w(0xFF10) }).a - 3) & 0x3F;
    return {};
  });
  // scanner_update ($AB4F): drawn whole in the middle of a new square, otherwise only blinked
  P.def(0xAB4F, 'scanner_update', function (r) {
    P.scanner_origin({});
    if (M[0xAC8D] !== 4) return P.scanner_blink({});
    return scannerBody();
  });
  P.def(0xAB5C, 'scanner_draw', function (r) { P.scanner_origin({}); return scannerBody(); });
  const scannerBody = () => {
    let hl = 0x4098;
    for (let c = 0; c < 0x38; c++) { M.fill(0, hl, hl + 7); hl = npl(hl); }
    const X = (w(0xFF0E) - 0x30) & 0x7FF, Y = (w(0xFF10) + 0x30) & 0x3FF;
    hl = P.map_cell_address({ hl: Y, de: X }).hl;
    let b = 0xC0 >> (2 * ((X >> 4) & 3));
    const rrc = v => ((v >> 1) | (v << 7)) & 255;
    let ix = 0x5898;
    for (let d = 7; d > 0; d--) {
      const hl0 = hl, b0 = b;
      for (let e = 7; e > 0; e--) {
        let a = M[hl] & b, bb = b;
        for (;;) { bb = rrc(rrc(bb)); if (bb & 0x80) break; a >>= 2; }
        M[0xABCA] = a;
        M[ix++] = M[(0xAC8E + a) & 0xFFFF];
        b = rrc(rrc(b));
        if (b & 0x80) {
          hl = (hl + 1) & 0xFFFF;
          if (!(hl & 0x1F)) hl = (hl - 0x20) & 0xFFFF;
        }
      }
      hl = hl0; b = b0;
      ix += 0x19;
      hl = (hl + 0x20) & 0xFFFF;
      if (hl >= 0x6500) hl = (hl - 0x800) & 0xFFFF;
    }
    for (let k = 0, o = 0x6500; k < 0x40; k++, o += 6) if (M[o] !== 0xFF) P.scanner_dot({ ix: o });
    return P.scanner_blink({});
  };
  // $AC25: the interceptors' dots blinked (shown at the fifth of eight passes, or on a redraw in
  // the second half; wiped at the first), and the ATF's arrow for its heading drawn
  P.scanner_blink = function (r) {
    const a = (M[0xAD8C] + 1) & 7;
    M[0xAD8C] = a;
    if (((a & 4) && M[0xAC8D] === 4) || a === 4) P.scanner_interceptors({});
    else if (a === 0) P.wipe_interceptors({});
    const off = (((M[0xFF18] + 0x10) & 255) >> 2) & 0xF8;
    let ix = 0xAC92 + off, hl = 0x40FB;
    for (let k = 0; k < 8; k++) { M[hl] = M[ix++]; hl += 0x100; }
    M[0xAC8D] = 0;
    return {};
  };
  P.CODE[0xAC25] = 'scanner_blink';
  // scanner_dot ($AD18): the object at IX plotted on the scanner; its screen address, or 0
  P.def(0xAD18, 'scanner_dot', function (r) {
    const ix = r.ix;
    const t = M[ix];
    if (t === 0xFF || t === 0xFE) return { hl: 0 };
    let a = (P.world_to_square({ hl: w(ix + 3) }).a - M[0xAD8A]) & 0x7F;
    if (a >= 7) return { hl: 0 };
    let hl = 0x4398 + a;
    a = (P.world_to_square({ hl: w(ix + 1) }).a - M[0xAD8B]) & 0x3F;
    if (a >= 7) return { hl: 0 };
    const o = ((6 - a) * 2) & 255;
    M[0xAD6A] = o; M[0xAD6D] = o + 1;
    hl = (hl + w(0xAD8D + o)) & 0xFFFF;
    M[hl] = 0x18; M[(hl + 0x100) & 0xFFFF] = 0x18;
    return { hl };
  });
  P.def(0xACD2, 'scanner_interceptors', function (r) {
    for (let k = 0, ix = 0xFF7A; k < 4; k++, ix += 8) {
      const hl = P.scanner_dot({ ix }).hl;
      setw(ix + 5, hl);
      if (!hl) { M[ix + 3] = 0; M[ix + 4] = 0; }
    }
    return {};
  });
  P.def(0xACF5, 'wipe_interceptors', function (r) {
    for (let k = 0, ix = 0xFF7A; k < 4; k++, ix += 8) {
      const hl = w(ix + 5);
      if (hl) { M[hl] = 0; M[(hl + 0x100) & 0xFFFF] = 0; }
    }
    return {};
  });

  // --- the head-up display

  const scaleLine = (hl, a) => { let b = (0x20 - a) & 255; do { hl = npl(hl); b = (b - 1) & 255; } while (b); return hl; };
  P.def(0xAEB2, 'scale_to_hud', function (r) {
    let b = r.a & 255;
    b >>= 1; let a = b; b >>= 1; a += b; b >>= 2; a += b; b >>= 1; a += b;
    return { a: a & 255 };
  });
  P.def(0xAEC2, 'erase_marker', function (r) {
    let hl = scaleLine(HL(r), r.a & 255), de = DE(r);
    for (let b = 0; b < 5; b++) { M[hl] &= ~M[de++] & 255; hl = npl(hl); }
    return {};
  });
  P.def(0xAED2, 'draw_marker', function (r) {
    let hl = scaleLine(HL(r), r.a & 255), de = DE(r);
    for (let b = 0; b < 5; b++) { M[hl] |= M[de++]; hl = npl(hl); }
    return {};
  });
  const marker = (now, last, hl, de, scaled) => {
    const b = M[now];
    if (M[last] === b) return;
    P.erase_marker({ hl, de, a: scaled ? P.scale_to_hud({ a: M[last] }).a : M[last] });
    M[last] = b;
    P.draw_marker({ hl, de, a: scaled ? P.scale_to_hud({ a: b }).a : b });
  };
  // show_hud ($AD9B): the target's bearing and range (or dashes), the speed, ground height,
  // altitude and thrust markers where they changed, and the fuel gauge
  P.def(0xAD9B, 'show_hud', function (r) {
    P.print_text({ hl: 0xAEF6 });
    if (M[0xFF3B] !== 0xFF) {
      const br = P.bearing_and_range({ args: [w(0xFF32), w(0xFF10), w(0xFF30), w(0xFF0E)] });
      P.print_number_3({ hl: P.heading_to_degrees({ hl: br.a << 1 }).hl });
      P.set_print_position({ hl: 0x060E });
      P.print_number_word({ hl: br.hl, cf: false });
    } else P.print_text({ hl: 0xAEFC });
    marker(0xFF19, 0xAF08, 0x4047, 0xAEF1, false);
    marker(0x917B, 0xAF0B, 0x4050, 0xAEEC, true);
    marker(0xFF0D, 0xAF0A, 0x4050, 0xAEF1, true);
    marker(0xFF20, 0xAF07, 0x4047, 0xAEEC, false);
    return P.fuel_gauge({});
  });
  // $AE6A: the fuel gauge, three pixels to a unit of fuel, when it changes
  P.fuel_gauge = function (r) {
    if (M[0xFF21] === 0xFF) return {};
    const f = M[0xFF21], same = M[0xAF09] === f;
    M[0xAF09] = f;
    if (same) return {};
    let hl = 0x51C6, a = (f * 3) & 255;
    while (a >= 8) { for (let k = 0; k < 6; k++) M[hl + 0x100 * k] = 0xFF; hl++; a -= 8; }
    let v = 0;
    for (let k = 0; k < a; k++) v = (v >> 1) | 0x80;
    for (let k = 0; k < 6; k++) M[hl + 0x100 * k] = v;
    hl++;
    for (let k = 0; k < 6; k++) M[hl + 0x100 * k] &= 0x3F;
    return {};
  };
  P.CODE[0xAE6A] = 'fuel_gauge';

  // --- switches and lamps

  // switches ($AF0C): each acts once a press. T: terrain following ($FF24), in the air. C: the
  // computer's next screen ($FF26, bit 7 asking for it to be drawn). U: the undercarriage, in the
  // air. SYMBOL SHIFT: $FF34. L: the automatic landing ($BBB3), with a base in reach; its stage
  // starts again and the interceptors are told to come back to the scanner
  P.def(0xAF0C, 'switches', function (r) {
    if (!(keys(0xFBFE) & 0x10) && M[0xFF0D]) {
      if (!M[0xB027]) {
        M[0xB027] = 1;
        M[0xFF24] ^= 1;
        P.print_text({ hl: M[0xFF24] ? 0xB084 : 0xB07C });
      }
    } else M[0xB027] = 0;
    if (!(keys(0xFEFE) & 8)) {
      if (!M[0xB02B]) { M[0xB02B] = 1; M[0xFF26] = ((M[0xFF26] + 1) & 3) | 0x80; }
    } else M[0xB02B] = 0;
    if (!(keys(0xDFFE) & 8) && M[0xFF0D]) {
      if (!M[0xB028]) { M[0xB028] = 1; M[0xFF25] ^= 1; P.draw_undercarriage({}); }
    } else M[0xB028] = 0;
    if (!(keys(0x7FFE) & 2)) {
      if (!M[0xB029]) { M[0xB029] = 1; M[0xFF34] ^= 1; }
    } else M[0xB029] = 0;
    if (!(keys(0xBFFE) & 2) && M[0xFF0D]) {
      if (!M[0xB02A]) {
        M[0xB02A] = 1;
        M[0xBBB5] = 0;
        if (M[0xBBB1] & 1) {
          M[0xBBB3] ^= 1;
          M[0xFF81] = M[0xFF89] = M[0xFF91] = M[0xFF99] = 1;
        }
      }
    } else M[0xB02A] = 0;
    return {};
  });
  // draw_undercarriage ($AFEF): the UC lamp, and four bytes patched into each of the ATF's five
  // pictures at $D6F7, from the lists at $B02C (up) and $B054 (down); each patch's offset is
  // written into the instruction that stores it
  P.def(0xAFEF, 'draw_undercarriage', function (r) {
    let hl;
    if (!M[0xFF25]) { P.print_text({ hl: 0xB08C }); hl = 0xB02C; } else { P.print_text({ hl: 0xB093 }); hl = 0xB054; }
    for (let c = 0, ix = 0xD6F7; c < 5; c++, ix += 0x40) {
      for (let b = 0; b < 4; b++) {
        const d = M[hl++]; M[0xB01D] = d;
        M[(ix + (d < 128 ? d : d - 256)) & 0xFFFF] = M[hl++];
      }
    }
    return {};
  });

  // --- the SAMs

  // sams ($B09A): with none coming, outside the landing zone and no enemy aircraft about, now and
  // then (less often the higher the ATF over the ground) a SAM is launched, from the left or the
  // right as the refresh register says, due in 32-63 passes. Coming, its lamp flashes (with a
  // warning sound); counted down to its arrival, a 1 in 4 chance it misses, otherwise it flies
  // across the view in five steps and hits: the crash's figures kept and the four figures at 0.
  // J jams it while it is due
  P.def(0xB09A, 'sams', function (r) {
    if (!M[0xFF76]) {
      if (M[0xBBB1]) return {};
      if (M[0x9764] | M[0x976D] | M[0x9776] | M[0x977F]) return {};
      if (P.random_byte({}).a) return {};
      const b = (M[0xFF0D] - M[0x917B]) & 255;
      if (((P.random_byte({}).a & 0x1F) - b) >= 0) return {};
      const a = P.readR();
      if (!(a & 2)) { M[0xB1FA] = 0x38; setw(0xB1FC, 0xB1E2); } else { M[0xB1FA] = 0xC8; setw(0xB1FC, 0xB1EC); }
      M[0xB1FB] = 0x50;
      M[0xFF76] = 1;
      M[0xB1F6] = 0;
      M[0xB1F7] = ((P.random_byte({}).a & 0x1F) + 0x20) & 255;
      return {};
    }
    const f = (M[0xB1F8] + 1) & 3;
    M[0xB1F8] = f;
    if (f === 0) P.print_text({ hl: 0xB1AF });
    else if (f === 2) { M[0xFF58] |= 2; P.print_text({ hl: 0xB1A7 }); }
    if (!M[0xB1F6]) {
      M[0xB1F7] = (M[0xB1F7] - 1) & 255;
      let jam = false;
      if (!M[0xB1F7]) {
        if (P.random_byte({}).a < 0x40) jam = true;
        else { M[0xB1F6]++; M[0xB1F9] = 0; }
      }
      if (!jam && (keys(0xBFFE) & 8)) return {};
      M[0xFF76] = 0;
      P.print_text({ hl: 0xB1A7 });
      P.queue_message({ hl: 0xB1B7 });
      return {};
    }
    const s = (M[0xB1F9] + 1) & 255;
    M[0xB1F9] = s;
    if (s !== 5) {
      let x = M[0xB1FA];
      x = x & 0x80 ? x - 0x12 : x + 0x12;
      M[0xB1FA] = x & 255;
      M[0xB1FB] = (M[0xB1FB] - 4 - (M[0xFF0D] >> 2)) & 255;
      P.draw_sprite({ l: M[0xB1FA], h: M[0xB1FB], de: w(0xB1FC) });
      return {};
    }
    M[0xFF76] = 0;
    M[0xFF5D] = 1;
    P.print_text({ hl: 0xB1A7 });
    P.keep_crash_figures({});
    M[0xFF28] = M[0xFF29] = M[0xFF2A] = M[0xFF2B] = 0;
    return {};
  });
  // $9360 (in damage_and_crash): the four figures kept for the crash report, once
  P.keep_crash_figures = function (r) {
    M[0xFF27] = 1;
    for (let j = 0; j < 4; j++) M[0xFF2C + j] = M[0xFF28 + j];
    return {};
  };
  P.CODE[0x9360] = 'keep_crash_figures';

  // --- the flight computer

  // computer ($B1FE): the database moved on if its object has gone; ENTER locks on to the object
  // the message line last named ($FF62, $FF63); the landing aids and the automatic landing; a new
  // screen drawn when asked for (map, database, weapons, status) and its routine kept at $B273,
  // which runs every pass
  P.def(0xB1FE, 'computer', function* (r) {
    const t = M[w(0xFF3C)];
    if (t === 0xFF || t === 0xFE) { P.database_next({}); P.show_database_target({}); }
    if (!(keys(0xBFFE) & 1) && M[0xFF62] !== 0xFF) {
      M[0xFF3E] = M[0xFF62];
      M[0xFF3B] = M[0xFF63];
      P.show_database_target({});
    }
    P.landing_aids({});
    P.automatic_landing({});
    const s = M[0xFF26];
    if (s & 0x80) {
      const a = s & 0x7F;
      M[0xFF26] = a;
      if (a === 0) { P.draw_small_map({}); setw(0xB273, 0xB276); }
      else if (a === 1) { P.database_screen({}); setw(0xB273, 0xB319); }
      else if (a === 2) { P.stores_screen({}); setw(0xB273, 0xB60B); }
      else { P.status_screen({}); setw(0xB273, 0xB651); }
    }
    const at = w(0xB273);
    yield* P.jumpGen(at, {});
    return {};
  });

  // map_screen_point ($B2D2): the map panel's pixel for X = HL, Y = DE: its address in HL, its
  // bit in A
  P.def(0xB2D2, 'map_screen_point', function (r) {
    let X = HL(r);
    const Y = DE(r);
    let hl = 0x4CB8;
    const e = (Y >> 2 & 255) >> 3;
    for (let a = (0x1F - e) & 255; a; a = (a - 1) & 255) hl = npl(hl);
    let a = 0, t;
    for (a = 0xFF; ; ) { a = (a + 1) & 255; t = X - 0x25; X = t & 0xFFFF; if (t < 0) break; }
    hl = (hl + (a >> 3)) & 0xFFFF;
    return { hl, a: 0x80 >> (a & 7), b: 0 };
  });
  const blinkPoint = (X, Y) => {
    const p = P.map_screen_point({ hl: X, de: Y });
    M[p.hl] ^= p.a;
    const h2 = npl(p.hl);
    M[h2] ^= p.a;
  };
  // map_screen_pass ($B276): every eighth pass the map redrawn; the ATF's point blinked at the
  // fourth, and the locked target's at every other
  P.def(0xB276, 'map_screen_pass', function (r) {
    const a = (M[0xB318] + 1) & 7;
    M[0xB318] = a;
    if (!a) return P.small_map_copy({});
    if (a === 4) blinkPoint(w(0xFF0E), w(0xFF10));
    else if (a & 1) return {};
    const iy = w(0xFF3C);
    if (M[0xFF3B] === 0xFF) return {};
    setw(0xFF32, w(iy + 1));
    setw(0xFF30, w(iy + 3));
    blinkPoint(w(0xFF30), w(0xFF32));
    return {};
  });

  // database_pass ($B319): the database's routine each pass
  P.def(0xB319, 'database_pass', function* (r) {
    let b = M[0xFF3E], a = 0;
    if (b & 0x80) { a = 5; b &= 0x7F; }
    M[(0xFF3F + ((a + b) & 255)) & 0xFFFF] = M[0xFF3B];
    if (M[0xB6C4]) { M[0xB6C4]--; return P.show_database_target({}); }
    if (M[0xFF3B] === 0xFF) P.database_next({});
    if (!(keys(0xFBFE) & 8)) { P.database_previous({}); yield* P.database_beep({}); return P.database_again({}); }
    const k = keys(0xFDFE);
    if (!(k & 8)) { P.database_next({}); yield* P.database_beep({}); return P.database_again({}); }
    let changed = false;
    if (!(k & 4)) { P.database_switch_side({}); changed = true; }
    else if (!(keys(0xFBFE) & 4)) { P.database_next_kind({}); changed = true; }
    if (changed) {
      yield* P.database_beep({});
      if (P.recall_database_choice({}).a === 0xFF) P.database_next({});
      return P.database_again({});
    }
    if (keys(0xFDFE) & 0x10) return P.database_print({});
    M[0xFF3B] = P.database_nearest({}).a;
    yield* P.database_beep({});
    return P.database_again({});
  });
  // $B399: the keys left alone two passes, and the target shown
  P.database_again = function (r) { M[0xB6C4] = 2; return P.show_database_target({}); };
  P.CODE[0xB399] = 'database_again';

  // show_database_target ($B39E): the database's object made the target (moved on when it is not
  // known, not of the kind chosen or destroyed); on the database screen its kind's symbol in its
  // side's colour, and ($B420) its bearing and range or dashes
  P.def(0xB39E, 'show_database_target', function (r) {
    const n = M[0xFF3B];
    if (n !== 0xFF) {
      let hl = (0x6500 + 6 * n) & 0xFFFF;
      const t = M[hl];
      let next = (t & 0x87) !== M[0xFF3E] || t >= 0xFE || !(t & 0x40);
      if (next) hl = P.database_next({}).hl;
      else setw(0xFF3C, hl);
      M[0xFF32] = M[hl + 1]; M[0xFF33] = M[hl + 2]; M[0xFF30] = M[hl + 3]; M[0xFF31] = M[hl + 4];
    }
    if (((M[0xFF26] & 3) - 1) & 255) return {};
    let hl = 0xB47C + ((M[0xFF3E] & 7) << 4), de = 0x48DA;
    for (let c = 0; c < 8; c++) { M[de] = M[hl++]; M[de + 1] = M[hl++]; de += 0x100; }
    const col = M[0xFF3E] & 0x80 ? 0x42 : 0x44;
    M[0x59DA] = col; M[0x59DB] = col;
    return P.database_print({});
  });
  P.database_print = function (r) {
    P.print_text({ hl: 0xB4CC });
    const n = M[0xFF3B];
    if (n === 0xFF || n === 0xFE) return P.print_text({ hl: 0xB4D2 });
    const br = P.bearing_and_range({ args: [w(0xFF32), w(0xFF10), w(0xFF30), w(0xFF0E)] });
    P.print_number_3({ hl: P.heading_to_degrees({ hl: br.a << 1 }).hl });
    P.set_print_position({ hl: 0x1024 });
    return P.print_number_word({ hl: br.hl, cf: false });
  };
  P.CODE[0xB420] = 'database_print';
  // recall_database_choice ($B462)
  P.def(0xB462, 'recall_database_choice', function (r) {
    let b = M[0xFF3E], a = 0;
    if (b & 0x80) { a = 5; b &= 0x7F; }
    const v = M[(0xFF3F + ((a + b) & 255)) & 0xFFFF];
    M[0xFF3B] = v;
    return { a: v };
  });
  // database_next ($B4F3) and database_previous ($B52F): the next (or last) known object of the
  // kind and side chosen, wrapping round the 64; $FF3B = $FF when there is none
  const dbStep = (fwd) => {
    let hl = w(0xFF3C);
    const c = M[0xFF3E];
    let a = M[0xFF3B];
    if (a === 0xFF) hl = 0x64FA;
    for (let b = 0x40; b > 0; b--) {
      if (fwd) {
        hl = (hl + 6) & 0xFFFF; a = (a + 1) & 255;
        if (a === 0x40) { a = 0; hl = 0x6500; }
      } else {
        hl = (hl - 6) & 0xFFFF; a = (a - 1) & 255;
        if (a & 0x80) { a = 0x3F; hl = 0x667A; }
      }
      if ((M[hl] & 0x40) && (M[hl] & ~0x40 & 255) === c) {
        M[0xFF3B] = a; setw(0xFF3C, hl);
        return { a, hl };
      }
    }
    M[0xFF3B] = 0xFF;
    return { a: 0xFF, hl };
  };
  P.def(0xB4F3, 'database_next', function (r) { return dbStep(true); });
  P.def(0xB52F, 'database_previous', function (r) { return dbStep(false); });
  P.def(0xB56B, 'database_switch_side', function (r) { M[0xFF3E] ^= 0x80; return {}; });
  P.def(0xB574, 'database_next_kind', function (r) {
    let a = (M[0xFF3E] + 1) & 7;
    if (a === 5) a = 0;
    if (M[0xFF3E] & 0x80) a |= 0x80;
    M[0xFF3E] = a;
    return {};
  });
  // database_nearest ($B588): the nearest known object of the kind and side chosen (a tie goes
  // to the later), or $FF
  P.def(0xB588, 'database_nearest', function (r) {
    setw(0xB609, 0xFFFF);
    M[0xB608] = 0; M[0xB607] = 0xFF;
    for (let ix = 0x6500; ; ix += 6) {
      const t = M[ix];
      if (t !== 0xFF && (t & 0x40) && (t & ~0x40 & 255) === M[0xFF3E]) {
        const d = P.distance({ args: [w(ix + 1), w(0xFF10), w(ix + 3), w(0xFF0E)] }).hl;
        if (w(0xB609) >= d) { setw(0xB609, d); M[0xB607] = M[0xB608]; }
      }
      M[0xB608] = (M[0xB608] + 1) & 255;
      if (M[0xB608] & 0x40) break;
    }
    return { a: M[0xB607] };
  });
  // database_beep ($B5F2): ten clicks of the speaker, with the sound on, 673 T-states apart. Each
  // click is a checkpoint ($B5FB), so that an interrupt that falls between two clicks (it may
  // sound the speaker too) comes between them in the port as well
  P.def(0xB5F2, 'database_beep', function* (r) {
    if (!M[0xFF57]) return {};
    let a = 0x10;
    for (let b = 0; b < 10; b++) {
      yield b ? { cp: 0xB5FB, tstates: 673 } : { cp: 0xB5FB };
      P.io.out(0xFE, a); a ^= 0x10;
    }
    yield { tstates: 668 };
    return {};
  });

  // stores_pass ($B60B) and draw_store_bar ($B623): the bars of the stores, a pixel and a half to
  // each, three lines high
  P.def(0xB623, 'draw_store_bar', function (r) {
    let hl0 = HL(r);
    const n = r.a & 255;
    let a0 = ((n >> 1) + n) & 255;
    for (let line = 0; line < 3; line++, hl0 = (hl0 + 0x100) & 0xFFFF) {
      let hl = hl0, a = a0;
      while (a >= 8) { M[hl] = 0xFF; hl = (hl + 1) & 0xFFFF; a -= 8; }
      let v = 0;
      if (a) { v = 0x80; for (let b = 0; b < a; b++) v = (v >> 1) | 0x80; v = (v << 1) & 255; }
      M[hl] = v;
      hl = (hl + 1) & 0xFFFF;
      M[hl] &= 0x7F;
    }
    return {};
  });
  P.def(0xB60B, 'stores_pass', function (r) {
    P.draw_store_bar({ hl: 0x48DB, a: M[0xFF36] });
    P.draw_store_bar({ hl: 0x49FB, a: M[0xFF37] });
    return P.draw_store_bar({ hl: 0x521B, a: M[0xFF38] });
  });
  // damage_pass ($B651): the four damage figures, each when it changes
  P.def(0xB651, 'damage_pass', function (r) {
    M[0xB688] = 0x0D;
    for (let k = 0; k < 4; k++) {
      const a = M[0xFF28 + k];
      if (a !== M[0xB68D + k]) {
        M[0xB68D + k] = a;
        P.print_text({ hl: 0xB687 });
        P.print_number_byte({ a, cf: true });
      }
      M[0xB688] = (M[0xB688] + 1) & 255;
    }
    return {};
  });
  // the computer's four screens
  P.def(0xB7C9, 'clear_computer_panel', function (r) {
    let hl = 0x4898;
    for (let b = 0; b < 0x30; b++) { M.fill(0, hl, hl + 7); hl = npl(hl); }
    hl = 0x5998;
    for (let b = 0; b < 6; b++) { M.fill(r.a & 255, hl, hl + 7); hl += 0x20; }
    return {};
  });
  P.def(0xB691, 'database_screen', function (r) {
    P.clear_computer_panel({ a: 0x45 });
    P.print_text({ hl: 0xB6A3 });
    M[0xB6C4] = 0;
    return P.database_again({});
  });
  P.def(0xB6C5, 'stores_screen', function (r) {
    P.clear_computer_panel({ a: 0x45 });
    P.print_text({ hl: 0xB727 });
    let hl = 0xB734;
    for (let s = 0; s < 3; s++) {
      let de = w(hl); hl += 2;
      const a = M[hl++];
      for (let b = 0; b < 3; b++) M[de++] = a;
      de = w(hl); hl += 2;
      for (let c = 0; c < 7; c++) { for (let b = 0; b < 3; b++) M[de + b] = M[hl++]; de += 0x100; }
    }
    for (const a of [0x4CDB, 0x4DFB, 0x561B]) P.draw_store_frame({ hl: a });
    return {};
  });
  P.def(0xB70E, 'draw_store_frame', function (r) {
    let hl = HL(r);
    M[hl] = M[hl + 1] = M[hl + 2] = 0xFF; M[hl + 3] = 0xFE;
    hl = (hl + 3 + 0xFD) & 0xFFFF;
    M[hl] = 0x82; M[hl + 1] = 0x08; M[hl + 2] = 0x20; M[hl + 3] = 0x82;
    return {};
  });
  P.def(0xB782, 'status_screen', function (r) {
    P.clear_computer_panel({ a: 0x45 });
    P.print_text({ hl: 0xB79C });
    M[0xB68D] = M[0xB68E] = M[0xB68F] = M[0xB690] = 0xFF;
    return {};
  });
  // draw_small_map ($CB98): the map panel cleared, WORLD MAP, white on blue, and ($CBC6) the
  // small map at $CBF6 copied in, 7 bytes of its 8 a line, with a blank line below
  P.def(0xCB98, 'draw_small_map', function (r) {
    let hl = 0x48B8;
    for (let c = 0; c < 0x28; c++) { M.fill(0, hl, hl + 7); hl = npl(hl); }
    P.print_text({ hl: 0xCBE7 });
    hl = 0x59B8;
    for (let c = 0; c < 5; c++) { M.fill(0x0F, hl, hl + 7); hl += 0x20; }
    return P.small_map_copy({});
  });
  P.small_map_copy = function (r) {
    let hl = 0x4CB8, de = 0xCBF6;
    for (let c = 0; c < 0x20; c++) { for (let b = 0; b < 7; b++) M[hl + b] = M[de++]; de++; hl = npl(hl); }
    M.fill(0, hl, hl + 7);
    return {};
  };
  P.CODE[0xCBC6] = 'small_map_copy';

  // --- detectors, landing aids and messages

  // queue_message ($B868): the message at HL (its length, then its bytes) into the ring at $5C00
  // when it has room (carry set when not)
  P.def(0xB868, 'queue_message', function (r) {
    let hl = HL(r), de = w(0xFF06);
    const b = M[hl++];
    const a = (M[0xFF08] - M[0xFF06]) & 255;
    if (a && a < b) return { cf: true };
    for (let k = 0; k < (b || 256); k++) { M[de] = M[hl++]; de = (de & 0xFF00) | ((de + 1) & 255); }
    setw(0xFF06, de);
    return { cf: false };
  });
  // object_detected ($B7FA): the object at HL known from now (bit 6); in the air an enemy one's
  // warning queued, after the code that names it ($16, its type and number, for ENTER to lock on)
  P.def(0xB7FA, 'object_detected', function (r) {
    const hl = HL(r);
    if (M[hl] & 0x40) return {};
    const c = M[hl];
    M[0xB968] = c;
    M[hl] |= 0x40;
    let a = 0xFF, t = (hl - 0x6500) & 0xFFFF;
    for (;;) { a = (a + 1) & 255; const s = t + 0xFFFA; t = s & 0xFFFF; if (s <= 0xFFFF) break; }
    M[0xB969] = a;
    if (!M[0xFF0D]) return { cf: false };
    const msg = { 0x80: 0xB887, 0x81: 0xB8B4, 0x82: 0xB8E1, 0x83: 0xB90E, 0x84: 0xB93B }[c];
    if (msg === undefined) return { cf: false };
    let de = w(0xFF06);
    const room = (M[0xFF08] - (de & 255)) & 255;
    if (room && room < 3) return { cf: true };
    for (const v of [0x16, M[0xB968], M[0xB969]]) { M[de] = v; de = (de & 0xFF00) | ((de + 1) & 255); }
    setw(0xFF06, de);
    return P.queue_message({ hl: msg });
  });
  // detectors ($BE09): on pass A of four, the group of 16 objects A detected when within 80 units
  P.def(0xBE09, 'detectors', function (r) {
    let hl = (0x6500 + 0x60 * ((r.a & 255) || 256)) & 0xFFFF;
    for (let b = 0; b < 0x10; b++, hl = (hl + 6) & 0xFFFF) {
      const d = P.distance({ args: [w(hl + 1), w(0xFF10), w(hl + 3), w(0xFF0E)] }).hl;
      if (d < 0x50) P.object_detected({ hl });
    }
    return {};
  });
  // landing_aids ($BADF): every fourth pass (the others the detectors'). An automatic landing
  // goes on while its base is still among the 16 bases and friendly; otherwise the bases within 80
  // units are detected, and the last friendly one is the base in reach ($FF49, $FF4B). The AL lamp
  // lit during a landing, flashing with a base in reach
  P.def(0xBADF, 'landing_aids', function (r) {
    const a = (M[0xBBB4] + 1) & 3;
    M[0xBBB4] = a;
    if (a) return P.detectors({ a });
    let found = false;
    if (M[0xBBB3]) {
      for (let k = 0, ix = 0x6500; k < 0x10; k++, ix += 6) {
        if (w(ix + 1) !== w(0xFF4B) || w(ix + 3) !== w(0xFF49)) continue;
        if (M[ix] !== 0x40) M[0xBBB3] = 0;
        found = true;
        break;
      }
    }
    if (!found) {
      M[0xBBB1] = 0;
      for (let k = 0, hl = 0x6500; k < 0x10; k++, hl += 6) {
        const d = P.distance({ args: [w(hl + 1), w(0xFF10), w(hl + 3), w(0xFF0E)] }).hl;
        if (d >= 0x50) continue;
        P.object_detected({ hl });
        if (M[hl] & 0xBF) continue;
        M[0xBBB1] = 1;
        setw(0xFF4B, w(hl + 1));
        setw(0xFF49, w(hl + 3));
      }
      if (!M[0xBBB1]) M[0xBBB3] = 0;
    }
    if (!M[0xBBB3]) {
      if (!M[0xBBB2] && !M[0xBBB1]) return P.print_text({ hl: 0xBBB6 });
      M[0xBBB2] ^= 1;
      return P.print_text({ hl: M[0xBBB2] ? 0xBBBE : 0xBBB6 });
    }
    return P.print_text({ hl: 0xBBBE });
  });
  // approach_point ($BD7B): 35 units south, west, north or east of the base by the quarter of
  // the bearing, and the runway's heading
  P.def(0xBD7B, 'approach_point', function (r) {
    setw(0xBE02, w(0xFF49)); setw(0xBE04, w(0xFF4B));
    let a = (M[0xFF4E] + 0x20) & 255;
    if (a < 0x40) { setw(0xBE04, (w(0xBE04) - 0x23) & 0x3FF); M[0xBE08] = 0; return {}; }
    a -= 0x40;
    if (a < 0x40) { setw(0xBE02, (w(0xBE02) - 0x23) & 0x7FF); M[0xBE08] = 0x40; return {}; }
    a -= 0x40;
    if (a < 0x40) { setw(0xBE04, (w(0xBE04) + 0x23) & 0x3FF); M[0xBE08] = 0x80; return {}; }
    setw(0xBE02, (w(0xBE02) + 0x23) & 0x7FF); M[0xBE08] = 0xC0;
    return {};
  });
  P.def(0xBDE7, 'approach_bearing', function (r) {
    const br = P.bearing_and_range({ args: [w(0xBE04), w(0xFF10), w(0xBE02), w(0xFF0E)] });
    M[0xBE06] = br.a; M[0xBE07] = br.hl & 255;
    return {};
  });
  // automatic_landing ($BBC6): while it is on, the controls set each pass (the pilot keeps fire)
  // through six stages: to the approach point, turning to it; along to the runway's line; the
  // undercarriage asked for within 25 units; lined up within 8, the runway's zone ($FF4F); the
  // thrust to the distance and then off when stopped; then 80 or 100 passes rolling
  const turnTo = (hl, target) => {
    const d = (target - M[0xFF18]) & 255;
    if (!d) return true;
    M[hl] |= d & 0x80 ? 0x10 : 0x08;
    return false;
  };
  P.def(0xBBC6, 'automatic_landing', function (r) {
    if (!M[0xBBB3]) return {};
    P.read_controls({});
    M[0xFF1B] &= 1;
    const br = P.bearing_and_range({ args: [w(0xFF4B), w(0xFF10), w(0xFF49), w(0xFF0E)] });
    M[0xFF4E] = br.a;
    const l = br.hl & 255;
    M[0xFF4D] = l;
    const st = M[0xBBB5];
    if (st === 0) {
      if (l < 0x32) return {};
      M[0xBBB5] = 1;
      P.approach_point({});
      P.approach_bearing({});
      M[0xBD7A] = 0;
    } else if (st === 1) {
      P.approach_bearing({});
      if (M[0xBE07] < 6) M[0xBBB5] = 2;
    } else if (st === 2) {
      if (l < 0x19) {
        M[0xBBB5] = 3;
        if (!M[0xFF25]) P.queue_message({ hl: 0xBD4D });
      }
    } else if (st === 3) {
      if (l < 8) { M[0xBBB5] = 4; M[0xFF4F] = 0x0A; }
    } else if (st === 4) {
      if (!M[0xFF19] || !M[0xFF4D]) {
        M[0xBD79] = M[0xFF25] & 1 ? 0x50 : 0x64;
        M[0xFF20] = 0;
        M[0xBBB5] = 5;
      }
    } else if (st === 5) {
      M[0xBD79] = (M[0xBD79] - 1) & 255;
      if (!M[0xBD79]) M[0xBBB5] = 6;
    }
    const hl = 0xFF1B;
    switch (M[0xBBB5]) {
      case 1: {
        M[hl] = 0;
        const t = M[0xFF20];
        if (t < 0x10) M[hl] |= 0x40; else if (t > 0x10) M[hl] |= 0x20;
        if (M[0xBD7A]) return {};
        if (turnTo(hl, M[0xBE06])) M[0xBD7A] = 1;
        return {};
      }
      case 2:
        M[hl] = 0;
        turnTo(hl, M[0xFF4E]);
        return {};
      case 3: {
        M[hl] = 0;
        const d = (M[0xBE08] - M[0xFF4E]) & 255;
        if (!d) { turnTo(hl, M[0xBE08]); return {}; }
        if (d & 0x80) { if (((M[0xFF18] - M[0xBE08]) & 255) < 7) M[hl] |= 8; }
        else if (((M[0xBE08] - M[0xFF18]) & 255) < 7) M[hl] |= 0x10;
        return {};
      }
      case 4:
        M[hl] = 0;
        if (M[0xFF4D] < 8) M[0xFF20] = (M[0xFF4D] * 2 + 2) & 255;
        return {};
      case 5:
        M[hl] = 0;
        M[0xBD79] = (M[0xBD79] - 1) & 255;
        return {};
    }
    return {};
  });

  // message_line ($BE48): once a pass, the next byte of the queue. A character scrolls the line six
  // pixels left and is printed at its right end. Codes: 1 clears the line; 2 n waits n passes; $10
  // c the colour; $16 t n names the object ($FF62, $FF63, for ENTER). An empty queue for 80
  // passes clears the line
  P.def(0xBE48, 'message_line', function (r) {
    if (M[0xBF30]) { M[0xBF30]--; return {}; }
    for (;;) {
      if (M[0xFF06] === M[0xFF08]) {
        M[0xBF35] = (M[0xBF35] + 1) & 255;
        if (M[0xBF35] !== 0x50) return {};
        M[0xBF35] = 0;
        return P.clear_message_line({});
      }
      const a = P.next_message_byte({}).a;
      M[0xBF35] = 0;
      if (a === 1) { P.clear_message_line({}); continue; }
      if (a === 2) { M[0xBF30] = P.next_message_byte({}).a; return {}; }
      if (a === 0x10) { M[0xBF34] = P.next_message_byte({}).a; continue; }
      if (a === 0x16) { M[0xFF62] = P.next_message_byte({}).a; M[0xFF63] = P.next_message_byte({}).a; continue; }
      P.scroll_message_line({ cf: a < 0x16 });
      setw(0xF2DF, w(0xBF32));
      setw(0xF2E1, 0x5A9D);
      M[0xF2E3] = M[0xBF34];
      M[0xF2E4] = 0;
      return P.print_character({ a });
    }
  });
  P.def(0xBEC7, 'next_message_byte', function (r) {
    const hl = w(0xFF08);
    const a = M[hl];
    M[0xFF08] = (M[0xFF08] + 1) & 255;
    return { a, hl: (hl & 0xFF00) | ((hl + 1) & 255) };
  });
  P.def(0xBED0, 'clear_message_line', function (r) {
    let hl = 0x5082;
    for (let b = 0; b < 7; b++) { M.fill(0, hl, hl + 0x1D); hl = npl(hl); }
    setw(0xBF32, 0x509D);
    return {};
  });
  // scroll_message_line ($BEEF): six pixels left, a byte at a time through C and the carry (which
  // comes in from the caller and runs on from line to line); three times in four the colours move
  // a cell left
  P.def(0xBEEF, 'scroll_message_line', function (r) {
    let cf = r.cf !== undefined ? (r.cf ? 1 : 0) : (r.f & 1);
    let hl0 = 0x5083;
    for (let line = 0; line < 7; line++) {
      let hl = hl0, de = hl0 - 1, c = 0;
      for (let b = 0; b < 0x1C; b++) {
        let a = M[hl], t;
        t = c & 1; c = (c >> 1) | (cf << 7); cf = t;
        t = a & 1; a = (a >> 1) | (cf << 7); cf = t;
        t = c & 1; c = (c >> 1) | (cf << 7); cf = t;
        t = a & 1; a = (a >> 1) | (cf << 7); cf = t;
        t = c & 1; c = (c >> 1) | (cf << 7); cf = t;
        cf = c >> 7; c = ((c << 1) | cf) & 255;
        cf = c >> 7; c = ((c << 1) | cf) & 255;
        M[de] = a; hl++; de++;
      }
      M[hl - 1] = 0;
      hl0 = npl(hl0);
    }
    M[0xBF31] = (M[0xBF31] + 1) & 3;
    if (!M[0xBF31]) return {};
    M.copyWithin(0x5A82, 0x5A83, 0x5A83 + 0x1B);
    return {};
  });

  // --- the counts of the war

  const inc = (ix, off) => { const d = off < 128 ? off : off - 256; const a = (ix + d) & 0xFFFF; M[a] = (M[a] + 1) & 255; };
  P.def(0xC937, 'count_in_pairs', function (r) {
    const a0 = r.a & 255, b = a0 & 0x7F;
    const off = ((a0 & 0x80 ? 10 : 0) + b + b) & 255;
    M[0xC949] = off;
    inc(r.ix, off);
    return { a: a0 };
  });
  P.def(0xC933, 'count_gain', function (r) { return P.count_in_pairs({ a: r.a, ix: 0x668A }); });
  P.def(0xC94C, 'count_loss', function (r) { return P.count_in_pairs({ a: r.a, ix: 0x668B }); });
  P.def(0xC952, 'count_destroyed', function (r) {
    const a0 = r.a & 255;
    const off = ((a0 & 0x80 ? 0 : 5) + (a0 & 0x7F)) & 255;
    M[0xC967] = off;
    inc(0x6680, off);
    return { a: a0 };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
