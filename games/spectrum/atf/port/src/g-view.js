// The view: its buffer at $E000 (32 bytes to a line, 80 lines from $E005) cleared and copied to
// the screen, the landscape's grid of points and its dots or lines, pictures ORed into the buffer,
// and the screen cleared.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};

G.view = function (P) {
  const M = P.M, w = P.w, setw = P.setw;

  // the stack pointer the game's routine saves at $C04E while it uses the stack for the buffer:
  // the flight loop's call leaves it at $FFEE
  const saveSP = r => setw(0xC04E, r && r.sp !== undefined ? r.sp : 0xFFEE);

  // clear_view_buffer ($C029): 22 bytes of each of the 80 lines from $E005 cleared
  P.def(0xC029, 'clear_view_buffer', function (r) {
    saveSP(r);
    for (let y = 0; y < 80; y++) M.fill(0, 0xE005 + 32 * y, 0xE01B + 32 * y);
    P.count('clearView');
    return { b: 0, de: 0 };
  });

  // copy_view ($BF36): the buffer's 20 bytes of each of the 80 lines, from $E006 (or $E005 or $E007
  // while the warning shakes the view: the operand at $BF3C, which the interrupt changes), to the
  // screen lines the table at $BF89 lists, through the stack
  P.def(0xBF36, 'copy_view', function (r) {
    saveSP(r);
    let src = 0xE000 | P.irqByte(0xBF3C);
    for (let k = 0; k < 80; k++) {
      // the table holds each line's address 10 bytes in: the first ten bytes go below it, the next
      // ten from it, its low byte moved on by 10 with no carry
      const dst = w(0xBF89 + 2 * k);
      const dst2 = (dst & 0xFF00) | ((dst + 10) & 255);
      for (let x = 0; x < 10; x++) M[(dst - 10 + x) & 0xFFFF] = M[(src + x) & 0xFFFF];
      for (let x = 0; x < 10; x++) M[(dst2 - 10 + x) & 0xFFFF] = M[(src + 10 + x) & 0xFFFF];
      src = (src + 32) & 0xFFFF;
    }
    P.count('copyView');
    return {};
  });

  // clear_screen ($C050): border black, the pixels cleared, every attribute white on black
  P.def(0xC050, 'clear_screen', function (r) {
    P.io.out(0xFE, 0);
    M[0xFF5A] = 0;
    M.fill(0, 0x4000, 0x5800);
    M.fill(0x47, 0x5800, 0x5B00);
    return { a: 0, b: 0, c: 0, hl: 0x5AFF, de: 0x5B00 };
  });

  // draw_line ($C06C): a line in the view buffer from (H line, L pixel) to (D, E), when either end
  // is inside; a level one only when 16 pixels or more long. The routine writes its own operands:
  // the pixel's mask ($C09A), the direction of the mask's turn ($C0E2, $C11A: RLC C or RRC C) and
  // of the byte's step ($C0F9, $C122: DEC L or INC L), and the run's lengths ($C0EC, $C115, $C11E).
  P.def(0xC06C, 'draw_line', function (r) {
    let h = r.h, l = r.l, d = r.d, e = r.e;
    const inHL = h < 0x58 && l >= 0x29 && l < 0xD8;
    if (!inHL && (d >= 0x58 || e < 0x31 || e >= 0xD0)) return {};
    P.count('lines');
    if (h === d) {
      // level
      if (l === e) return {};
      if (l < e) { const t = l; l = e; e = t; }
      if (!((l - e) & 0xF0)) return {};
      let a = (0xE000 + ((h & 0x7F) << 5)) & 0xFFFF;
      a = (a & 0xFF00) | (((a & 0xFF) + (e >> 3)) & 0xFF);
      let n = l - e;
      const s = e & 7;
      if (s) {
        n = (n + s - 8) & 255;
        M[a] |= 0xFF >> s;
        a = (a + 1) & 0xFFFF;
      }
      for (;;) {
        M[a] = 0xFF; a = (a + 1) & 0xFFFF;
        n = (n - 8) & 255;
        if (!n) return {};
        if (n < 8) break;
      }
      let b = 0x80;
      for (let k = n - 1; k; k--) b = (b >> 1) | 0x80;
      M[a] |= b;
      P.count('linePixels', l - e);
      return {};
    }
    // from the lower end (the larger line) up
    let dy = (h - d) & 255;
    if (h < d) { let t = h; h = d; d = t; t = l; l = e; e = t; dy = (h - d) & 255; }
    const x = l & 7;
    M[0xC09A] = x;
    let c = 0x80 >> x;
    // HL as the game builds it: $E0 OR H >> 3 in H, and H's low bits above L's top five
    let hh = (h >> 3) | 0xE0, ll = ((h << 5) | (l >> 3)) & 255;
    let dx = (l - e) & 255;
    let left;
    if (l >= e) left = true; else { dx = (e - l) & 255; left = false; }
    // left: x falls from the lower end (RLC C, DEC L); right: it rises (RRC C, INC L)
    M[0xC0E2] = left ? 0x01 : 0x09; M[0xC11A] = M[0xC0E2];
    M[0xC0F9] = left ? 0x2D : 0x2C; M[0xC122] = M[0xC0F9];
    const turn = () => {
      if (left) { const o = c >> 7; c = ((c << 1) | o) & 255; return o; }
      const o = c & 1; c = (c >> 1) | (o << 7); return o;
    };
    const stepX = () => { ll = left ? (ll - 1) & 255 : (ll + 1) & 255; };
    const plot = () => { const p = (hh << 8) | ll; M[p] |= c; };
    if (dy < dx) {
      // shallow: a pixel for each step across, a line up when the sum runs out
      let b = dx;
      let err = dx >> 1;
      M[0xC0EC] = dx;
      b = (b + 1) & 255;
      P.count('linePixels', dx + 1);
      for (;;) {
        plot();
        b = (b - 1) & 255;
        if (!b) return {};
        if (turn()) stepX();
        const t = err - dy;
        err = t & 255;
        if (t >= 0) continue;
        err = (err + dx) & 255;
        const u = ll - 0x20;
        ll = u & 255;
        if (u < 0) hh = (hh - 1) & 255;
      }
    }
    // steep: a line up each step, a pixel across when the sum runs out
    M[0xC11E] = dy;
    M[0xC115] = dx;
    let err = dy >> 1;
    let b = (dy + 1) & 255;
    P.count('linePixels', dy + 1);
    for (;;) {
      plot();
      b = (b - 1) & 255;
      if (!b) return {};
      let p = ((hh << 8) | ll) - 32;
      p &= 0xFFFF; hh = p >> 8; ll = p & 255;
      const t = err - dx;
      err = t & 255;
      if (t >= 0) continue;
      if (turn()) stepX();
      err = (err + dy) & 255;
    }
  });

  // draw_sprite ($8105): the picture at DE (its width in bytes, its height in lines, its bytes)
  // ORed into the buffer with its foot on line H and its centre at pixel L, each line shifted into
  // place through $81AA (the width in $81A9, the shift in $81A7, the lines left in $81A8)
  P.def(0x8105, 'draw_sprite', function (r) {
    let h = r.h, l = r.l, de = r.de !== undefined ? r.de : (r.d << 8 | r.e);
    if (h >= 0x7F) return {};
    const wd = M[de];
    M[0x81A9] = wd;
    const b4 = (wd * 4) & 255;
    if (l < b4) return {};
    l = (l - b4) & 255;
    M[0x81A7] = l & 7;
    de = (de + 1) & 0xFFFF;
    M[0x81A8] = M[de];
    h = (h - M[de] + 1) & 255;
    de = (de + 1) & 0xFFFF;
    if (h & 0x80) {
      let a = M[0x81A8];
      do { a = (a - 1) & 255; h = (h + 1) & 255; } while (h);
      M[0x81A8] = a;
      if (!a || (a & 0x80)) throw new Error('draw_sprite: a picture cut off whole returns into its data ($8134)');
    }
    let at = (0xE000 + (h << 5) + (l >> 3)) & 0xFFFF;
    const sh = M[0x81A7];
    P.count('sprites');
    for (;;) {
      for (let k = 0; k < wd; k++) M[0x81AA + k] = M[(de + k) & 0xFFFF];
      de = (de + wd) & 0xFFFF;
      M[0x81AA + wd] = 0;
      for (let s = 0; s < sh; s++) {
        let cy = 0;
        for (let k = 0; k <= wd; k++) { const v = M[0x81AA + k]; M[0x81AA + k] = (v >> 1) | (cy << 7); cy = v & 1; }
      }
      for (let k = 0; k <= wd; k++) { const p = (at + k) & 0xFFFF; M[p] |= M[0x81AA + k]; }
      P.count('spriteBytes', wd + 1);
      at = (at + 32) & 0xFFFF;
      M[0x81A8] = (M[0x81A8] - 1) & 255;
      if (!M[0x81A8]) return {};
    }
  });

  // draw_ground_objects ($C434): over a runway ($FF4F the row it starts at, $FF50 rows yet to come
  // into view) its lights row by row, from the five sizes at $C607 (two at a row, six across the
  // ends), and at the seventh row the base's building; otherwise the installation in the ATF's map
  // square that lies 3 units ahead within 45 degrees of the heading enters the view at the far
  // row ($FF5F set, its column in $FF70, its kind in $FF71) and is drawn each pass at its grid
  // point ($FF6F the row's offset), from the picture for its kind and distance at $D989, with the
  // flash at $D9C5 over it when it has just been hit ($FF78), until it passes the view's foot
  P.def(0xC434, 'draw_ground_objects', function (r) {
    M[0xC603] = M[0xFF50];
    let a = M[0xFF4F];
    if (M[0xFF50] || a) {
      let ix = 0xC336;
      setw(0xC605, 0xC607);
      for (let b = 5; b > 0; b--) {
        a = (a + 1) & 255;
        if (a === 0x0B) return {};
        if (a === 7) {
          const pic = w(0xD989 + (5 - b) * 2);
          const y = M[(ix - 1) & 0xFFFF];
          if (y < 0x64) {
            let x = ((M[(ix - 2) & 0xFFFF] >> 1) + (M[ix] >> 1)) & 255;
            x = ((x >> 1) + (M[ix] >> 1)) & 255;
            P.draw_sprite({ h: y, l: x, de: pic });
          }
        }
        if (M[0xC603]) {
          M[0xC603] = (M[0xC603] - 1) & 255;
          ix = (ix + 4) & 0xFFFF;
        } else {
          const wide = a === 5 || a === 6;
          if (wide) ix = (ix - 4) & 0xFFFF;
          for (let n = wide ? 6 : 2; n > 0; n--) {
            const l = M[ix], h = M[(ix + 1) & 0xFFFF];
            if (h < 0x5A) P.draw_sprite({ h, l, de: w(0xC605) });
            ix = (ix + 2) & 0xFFFF;
          }
          if (wide) ix = (ix - 4) & 0xFFFF;
        }
        setw(0xC605, w(0xC605) + 10);
        ix = (ix + 12) & 0xFFFF;
      }
      return {};
    }
    if (!M[0xFF5F]) {
      const e = P.world_to_square({ hl: w(0xFF0E) }).a;
      const d = P.world_to_square({ hl: w(0xFF10) }).a;
      let ix = 0x6500, found = -1;
      for (let b = 0x40; b > 0; b--, ix += 6) {
        if (M[ix] === 0xFF) continue;
        if (P.world_to_square({ hl: w(ix + 1) }).a !== d) continue;
        if (P.world_to_square({ hl: w(ix + 3) }).a === e) { found = ix; break; }
      }
      if (found < 0) return {};
      ix = found;
      const br = P.bearing_and_range({ args: [w(ix + 1), w(0xFF10), w(ix + 3), w(0xFF0E)] });
      if (br.hl !== 3) return {};
      let t = (M[0xFF18] - br.a + 0x20) & 255;
      if (t >= 0x40) return {};
      let col = 0x0C;
      for (;;) { col -= 2; const u = t - 0x0A; t = u & 255; if (u < 0) break; }
      M[0xFF70] = col & 255;
      M[0xFF6F] = 0;
      M[0xFF5F] = 1;
      let k = M[ix] & 7;
      if (k === 6) k = 5;
      M[0xFF71] = k;
    }
    const at = 0xC332 + ((M[0xFF6F] + M[0xFF70]) & 255);
    M[0xFF60] = M[at]; M[0xA703] = M[at];
    M[0xFF61] = M[at + 1]; M[0xA704] = M[at + 1];
    const far = M[0xFF6F] >> 3;
    M[0xC604] = far;
    const idx = (far + ((M[0xFF71] * 12) & 255)) & 255;
    P.draw_sprite({ h: M[0xFF61], l: M[0xFF60], de: w(0xD989 + idx) });
    if (M[0xFF78]) {
      P.draw_sprite({ h: M[0xFF61], l: M[0xFF60], de: w(0xD9C5 + M[0xC604]) });
      M[0xFF78] = 0;
    }
    if (M[0xFF61] >= 0x51) M[0xFF5F] = 0;
    return {};
  });

  // map_cell_address ($C66A): the byte of the map at $5D00 (64 rows of 32 bytes, north at the top,
  // four squares of 16 units to a byte) for Y in HL and X in DE, both kept at $C69A and $C698
  P.def(0xC66A, 'map_cell_address', function (r) {
    const y = r.hl !== undefined ? r.hl : (r.h << 8 | r.l);
    const x = r.de !== undefined ? r.de : (r.d << 8 | r.e);
    setw(0xC69A, y); setw(0xC698, x);
    let hl = (0x3FF - (y & 0xFFF0)) & 0xFFFF;
    hl = (hl << 1) & 0xFFE0;
    const de = x >> 6;
    hl = (hl + de + 0x5D00) & 0xFFFF;
    return { hl, de: 0x5D00, b: 0, a: (hl - de - 0x5D00) & 0xE0 };
  });
  // read_map_cell ($C650): the terrain (0 sea, 1-3 land) of the square in the byte at HL that X
  // ($C698) picks
  P.def(0xC650, 'read_map_cell', function (r) {
    const hl = r.hl !== undefined ? r.hl : (r.h << 8 | r.l);
    let c = M[hl];
    const n = (M[0xC698] >> 4) & 3;
    for (let k = 0; k < n; k++) c = (c << 2) & 255;
    return { a: (c >> 6) & 3, c, b: 0 };
  });
  // terrain_at ($C639): the terrain at Y (HL), X (DE)
  P.def(0xC639, 'terrain_at', function (r) {
    const m = P.map_cell_address(r);
    return P.read_map_cell({ hl: m.hl });
  });
  // terrain_under_atf ($C63F): the terrain under the ATF, kept at $FF1F
  P.def(0xC63F, 'terrain_under_atf', function (r) {
    const m = P.map_cell_address({ hl: w(0xFF10), de: w(0xFF0E) });
    const t = P.read_map_cell({ hl: m.hl });
    M[0xFF1F] = t.a;
    return t;
  });

  // fill_landscape ($C69C): the landscape ring at $5B00 (a byte for each point, $80 for a hill)
  // filled from the pattern of 32 bytes for the terrain shown ($FF1C) at $C756; over a runway
  // ($FF4F) the points by it cleared
  P.def(0xC69C, 'fill_landscape', function (r) {
    let hl = 0xC756 + 32 * M[0xFF1C];
    let ix = 0x5B00;
    for (let b = 0; b < 32; b++) {
      const v = M[(hl + b) & 0xFFFF];
      for (let k = 7; k >= 0; k--) M[ix++] = (v >> k) & 1 ? 0x80 : 0;
    }
    if (!M[0xFF4F]) return {};
    const buf = w(0xFF1D), h = buf & 0xFF00;
    let l = buf & 255;
    for (let b = 0; b < 6; b++) {
      l = (l + 2) & 255; M[h | l] = 0;
      l = (l + 1) & 255; M[h | l] = 0;
      l = (l + 1) & 255; M[h | l] = 0;
      l = (l + 4) & 255;
    }
    const a = (buf + 8) & 255;
    l = a;
    for (let b = 0; b < 4; b++) {
      for (let k = 0; k < 6; k++) { l = (l + 1) & 255; M[h | l] = a; }
      l = (l + 2) & 255;
    }
    return {};
  });

  // add_landscape_rows ($C6FC): C rows of the pattern for the terrain shown written into the ring
  // backwards from the row the ATF is on ($FF1D; a row further back over a runway)
  P.def(0xC6FC, 'add_landscape_rows', function (r) {
    const pat = 0xC756 + 32 * M[0xFF1C];
    const buf = w(0xFF1D);
    let a = buf & 0xF8;
    if (M[0xFF4F]) a = (a - 8) & 255;
    let hl = (buf & 0xFF00) | a;
    let ix = (pat + (a >> 3)) & 0xFFFF;
    for (let b = r.c & 255 || 256; b > 0; b--) {
      const v = M[ix];
      for (let k = 0; k < 8; k++) M[(hl + k) & 0xFFFF] = (v << k) & 0x80 ? 0x80 : 0;
      hl = (hl - 8) & 0xFFFF;
      if ((hl & 255) === 0xF8) { hl = (hl + 0x100) & 0xFFFF; ix = (ix + 32) & 0xFFFF; }
      ix = (ix - 1) & 0xFFFF;
    }
    return {};
  });

  // change_terrain ($C7D6): when the terrain under the ATF ($FF1F) differs from the one shown
  // ($FF1C), the new one taken, its paper colour from $C8B7 put in $C8B6, seven rows of its pattern
  // added, and the JP at $C7D6 sent to $C804; from then on each pass moves on by the speed
  // ($C8BB) and colours the view's attribute rows from the top down, as many as the table at $C85E
  // gives, until it reaches $0B: then the ring is filled with $1B rows ($1C for the sea) and the
  // JP goes back
  P.def(0xC7D6, 'change_terrain', function (r) {
    if (w(0xC7D7) === 0xC804) return P.change_terrain_sweep(r);
    const b = M[0xFF1C], a = M[0xFF1F];
    if (a === b) return {};
    M[0xFF1C] = a;
    M[0xC7EE] = a;
    M[0xC8B6] = M[(0xC8B7 + ((a << 24) >> 24)) & 0xFFFF];
    setw(0xC8BB, 0);
    setw(0xC7D7, 0xC804);
    P.add_landscape_rows({ c: 7 });
    return {};
  });
  P.change_terrain_sweep = function (r) {
    if (w(0xC7D7) !== 0xC804) return P.jump(w(0xC7D7), r);
    let hl = (w(0xC8BB) + M[0xFF19]) & 0xFFFF;
    setw(0xC8BB, hl);
    const d = ((hl >> 1) & 255) >> 1;
    M[0xC821] = d;
    const rows = M[(0xC85E + ((d << 24) >> 24)) & 0xFFFF];
    if (rows === 0x0B) {
      setw(0xC7D7, 0xC7D9);
      P.add_landscape_rows({ c: M[0xFF1C] ? 0x1B : 0x1C });
      return {};
    }
    if (!rows) return {};
    const col = M[0xC8B6];
    M[0xC83F] = col;
    let at = 0x5902;
    for (let b = rows; b > 0; b--) {
      for (let k = 0; k < 20; k++) { const p = (at & 0xFF00) | ((at + k) & 255); M[p] = (M[p] & 0x40) | col; }
      at = ((at & 0xFF00) | ((at + 20) & 255)) + 12;
    }
    return {};
  };

  // draw_horizon ($C8BD): the hills on the horizon, two lines of 20 bytes from $C8D1, at $46E2 and
  // $47E2
  P.def(0xC8BD, 'draw_horizon', function (r) {
    for (let k = 0; k < 20; k++) { M[0x46E2 + k] = M[0xC8D1 + k]; M[0x47E2 + k] = M[0xC8E5 + k]; }
    return { hl: 0xC8F9, de: 0x47F6, bc: 0 };
  });
  // scroll_horizon_left ($C8F9) and scroll_horizon_right ($C916): both lines turned a pixel round
  const rotLeft = a => { let cy = M[a] >> 7; for (let k = 19; k >= 0; k--) { const v = M[a + k]; M[a + k] = ((v << 1) | cy) & 255; cy = v >> 7; } };
  const rotRight = a => { let cy = M[a + 19] & 1; for (let k = 0; k < 20; k++) { const v = M[a + k]; M[a + k] = (v >> 1) | (cy << 7); cy = v & 1; } };
  P.def(0xC8F9, 'scroll_horizon_left', function (r) { rotLeft(0x46E2); rotLeft(0x47E2); return {}; });
  P.def(0xC916, 'scroll_horizon_right', function (r) { rotRight(0x46E2); rotRight(0x47E2); return {}; });

  // landscape_grid ($C190): the grid of five rows of eight points at $C330 (x, line), for the
  // ATF's step through a landscape row ($FF0B): the columns from $F685, the lines from $F5E5 less a
  // hill's height ($F635) where the landscape buffer ($FF1D) marks one; the row above the grid and
  // the one below it set afresh; the inner points moved sideways by the ATF's place across its cell
  // ($FF0A); the two ends of the last rows stretched out
  P.def(0xC190, 'landscape_grid', function (r) {
    const step = M[0xFF0B];
    const s5 = (step * 5) & 255;
    let e = s5, d = 0;
    let iy = (0xF5E5 + s5) & 0xFFFF;
    // DE = 40 x step, as the game shifts it
    e = (e << 1) & 255;
    let c2 = e & 0x80; e = (e << 1) & 255;
    if (c2) { e = (e << 1) & 255; d += 2; }
    else { const c3 = e & 0x80; e = (e << 1) & 255; if (c3) d += 1; }
    let ix = (0xF685 + (d << 8 | e)) & 0xFFFF;
    M[0xC322] = 0x58; M[0xC324] = 0x68; M[0xC326] = 0x78; M[0xC328] = 0x88; M[0xC32A] = 0x98; M[0xC32C] = 0xA8;
    M[0xC382] = 0; M[0xC384] = 0; M[0xC386] = 0x2C; M[0xC387] = 0x7F; M[0xC389] = 0x7F; M[0xC388] = 0xD4;
    M[0xC38A] = 0xFF; M[0xC38C] = 0xFF;
    const buf = w(0xFF1D);
    let bh = buf & 0xFF00, bl = buf & 0xFF;
    const bufByte = () => M[bh | bl];
    let hl = 0xC330;
    for (let row = 0; row < 5; row++) {
      for (let k = 0; k < 8; k++) {
        M[hl++] = M[ix]; ix = (ix + 1) & 0xFFFF;
        let a = M[iy];
        const hill = bufByte() & 0x80;
        bl = (bl + 1) & 255;
        if (hill) a = (a - M[(iy + 0x50) & 0xFFFF]) & 255;
        M[hl++] = a;
      }
      iy = (iy + 1) & 0xFFFF;
    }
    bl = (bl + 3) & 255;
    if (bufByte() & 0x80) M[0xC387] = (M[0xC387] - 0x2C) & 255;
    bl = (bl + 1) & 255;
    if (bufByte() & 0x80) M[0xC389] = (M[0xC389] - 0x2C) & 255;
    // the inner points moved across
    const off = (M[0xFF0A] - 4) << 24 >> 24;
    let p = 0xC322;
    for (let c = 7; c > 0; c--) {
      let sh = 0;
      if (off) {
        const sp = (M[p + 6] - M[p + 4]) & 255;
        const n = Math.abs(off);
        let prod = (sp * n) & 0xFFFF;
        sh = (((prod >> 2) & 255) >> 1);
        M[0xC2A4] = off > 0 ? 0x93 : 0x83;
      }
      const sub = M[0xC2A4] === 0x93;
      for (let k = 0; k < 6; k++) {
        const v = M[p];
        let t = sub ? v - sh : v + sh;
        let a = t & 255;
        if (t < 0 || t > 255) a = (a & 0x80) ? 0 : 0xFF;
        M[p] = a;
        p += 2;
      }
      p += 4;
    }
    const spread = (lo, mid, hi, out1, out2) => {
      const b = M[lo], c = (M[mid] - b) & 255;
      let a = b - c; M[out1] = a < 0 ? 0 : a;
      a = M[mid] + c; M[out2] = a > 255 ? 0xFF : a;
    };
    spread(0xC366, 0xC368, 0, 0xC364, 0xC36A);
    spread(0xC376, 0xC378, 0, 0xC374, 0xC37A);
    M[0xC372] = 0; M[0xC37C] = 0xFF;
    spread(0xC376, 0xC378, 0, 0xC374, 0xC37A);
    return {};
  });

  // draw_landscape ($C390): with terrain lines off ($FF34 = 0) a dot at the inner six points of
  // each row, from the shape for the row ($C412); with them on, lines along the rows and down the
  // columns
  P.def(0xC390, 'draw_landscape', function (r) {
    const lines = M[0xFF34] !== 0;
    let ix = 0xC330;
    for (let row = 0; row < 5; row++) {
      const dot = w(0xC412 + 2 * row);
      setw(0xC410, dot);
      let hl = M[ix] | M[ix + 1] << 8; ix += 2;
      for (let b = 7; b > 0; b--) {
        const de = M[ix] | M[ix + 1] << 8; ix += 2;
        if (lines) P.draw_line({ h: hl >> 8, l: hl & 255, d: de >> 8, e: de & 255 });
        else if (b !== 7) P.draw_sprite({ h: hl >> 8, l: hl & 255, de: dot });
        hl = de;
      }
    }
    if (!lines) return {};
    ix = 0xC332;
    for (let col = 0; col < 6; col++) {
      let hl = M[ix - 16] | M[ix - 15] << 8;
      for (let k = 0; k < 6; k++) {
        const de = M[ix] | M[ix + 1] << 8;
        P.draw_line({ h: hl >> 8, l: hl & 255, d: de >> 8, e: de & 255 });
        hl = de;
        ix += 16;
      }
      ix -= 94;
    }
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
