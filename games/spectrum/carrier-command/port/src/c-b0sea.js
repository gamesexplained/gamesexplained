// Bank 0's sea: the horizon as a line across the view, solid, and below it the sea as a row of
// dots every fourth row (the rows whose number ends in the phase at $E3C7, which the code keeps in
// four places), in the pattern at $E4E9. The phase steps with the speed of what the view looks
// from, so the dots seem to come toward it or go away; the pattern turns as it turns or rolls.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank0sea = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 0);
  const sra = v => ((v & 0x8000) | ((v & 0xFFFF) >> 1)) & 0xFFFF;
  const rlc = a => { M[a] = ((M[a] << 1) | (M[a] >> 7)) & 255; };
  const rrc = a => { M[a] = ((M[a] >> 1) | (M[a] << 7)) & 255; };
  const PHASES = [0xE3C7, 0xE425, 0xE450, 0xE4AA];
  // row_at ($E493): the buffer's row A
  const rowAt = y => (0x6000 + y * 24) & 0xFFFF;
  // dots ($E4E6): the sea's pattern on row A: the operand of its LD B,n ($E4E9, turned as the
  // view turns), turned two places more on rows with bit 2 set
  const dots = y => { const b = M[0xE4E9]; return y & 4 ? ((b >> 2) | (b << 6)) & 255 : b; };
  const span = (hl, e, d, b) => P.fill_span({ hl, d, e, b });

  // sea_below ($E447): the rows of dots from row y down, the first of them found row by row
  const below = (y, row) => {
    for (;;) {
      if (y >= 0x5F) return;
      if ((y & 3) === M[0xE450]) break;
      row = (row + 24) & 0xFFFF; y++;
    }
    do { span(row, 0, 0xBF, dots(y)); row = (row + 0x60) & 0xFFFF; y += 4; } while (y < 0x60);
  };

  // horizon ($E364): from the line's ends, H and D their rows and L and E their columns
  const horizon = (hl, de) => {
    let h = hl >> 8, l = hl & 255, d = de >> 8, e = de & 255;
    let dx = (l - e) & 255;
    if (l < e) { [h, l, d, e] = [d, e, h, l]; dx = (-dx) & 255; }
    let dy = (d - h) & 255;
    if (!dy) {
      // flat: the sea below, and the row itself solid when the line crosses the whole view
      const whole = l === 0xBF && e === 0;
      const row = rowAt(d);
      below(d, row);
      if (whole) span(row, 0, 0xBF, 0xFF);
      return;
    }
    const up = d < h;
    if (up) { dy = (-dy) & 255; [h, l, d, e] = [d, e, h, l]; }
    // the top end in H, L; the step in x for a row down ($C7FD, bank 3)
    const step = P.far(3, 0xC7FD, { h: dx, l: dy }).hl;
    const half = step >> 1;
    let y = h, row = rowAt(y), x = l << 8, n = (dy + 1) & 255;
    if (!up) {
      // leaning down to the left: the sea to the right of each row's piece of line
      let prev = x;
      x = (x - half) & 0xFFFF;
      if (l << 8 < half) x &= 0xFF;
      let left = prev >> 8;
      for (;;) {
        const c = x >> 8;
        span(row, c, left, 0xFF);
        if ((y & 3) === M[0xE3C7] && left + 1 !== 0xC0) span(row, left + 1, 0xBF, dots(y));
        row = (row + 24) & 0xFFFF;
        y = (y + 1) & 255;
        n = (n - 1) & 255;
        if (!n) break;
        left = x >> 8 ? (x >> 8) - 1 : 0;
        const nx = x - step;
        x = nx < 0 ? nx & 0xFF : nx;
      }
    } else {
      // leaning down to the right: the sea to the left
      const x0 = l;
      let s = x + half, right = s > 0xFFFF ? (s >> 8) & 255 : s >> 8;
      x = s & 0xFFFF;
      if (right >= 0xC0) { right = 0xBF; x = (x & 0xFF) | 0xBF00; }
      let from = x0;
      for (;;) {
        span(row, from, right, 0xFF);
        if ((y & 3) === M[0xE425] && from > 1) span(row, 0, from - 1, dots(y));
        row = (row + 24) & 0xFFFF;
        y = (y + 1) & 255;
        n = (n - 1) & 255;
        if (!n) break;
        from = right === 0xBF ? 0xBF : right + 1;
        s = x + step;
        x = s & 0xFFFF;
        if (s > 0xFFFF || (x >> 8) >= 0xC0) x = (x & 0xFF) | 0xBF00;
        right = x >> 8;
      }
    }
    below(y, row);
  };

  // sea_full ($E4A4): the horizon out of sight: when looking down, every fourth row of dots in the
  // pattern at $E4E9, turned two places a row, from the bottom up; looking up, nothing.
  const full = () => {
    if (M[0xB72C] & 0x80) return;
    const k = (~M[0xE4AA]) & 3;
    let end = 0x6900 - k * 24, e = M[0xE4E9];
    for (let n = 0; n < 0x18; n++) {
      e = ((e >> 2) | (e << 6)) & 255;
      M.fill(e, end - 24, end);
      end -= 0x60;
    }
  };

  // sea ($E253): the view's sea, from what the view looks from: the vehicle in control ($B8F9),
  // or the carrier when that vehicle is not out; its speed moves the dots backward when the view
  // looks behind it (the carrier's rear view, page $12, or a Walrus seen from the carrier).
  def(0xE253, 'sea', () => {
    let iy = w(0xB8F9);
    const kind = M[iy + 0x0D];
    let back;
    if (kind === 1) back = M[0xB755] === 0x12;
    else if (M[(kind === 0x0C ? 0xBB76 : 0xBB79) + (M[iy + 0x19] & 3)]) back = false;
    else { back = kind >= 0x0C; iy = 0xBD20; }
    // plug-in point (once): the pattern moved once a step, as once a view on the 128
    if (P.plug.once('sea')) {
      // the pattern turned with the roll, or with the heading as it changes
      const roll = M[iy + 0x0C];
      if (roll) { if (roll & 0x80) rlc(0xE4E9); else rrc(0xE4E9); }
      else {
        const de = w(iy + 0x0A), old = w(0xB9FE);
        setw(0xB9FE, de);
        if (old !== de) { if (old < de) rlc(0xE4E9); else rrc(0xE4E9); }
      }
      // every few frames (fewer the faster), the phase one row on
      M[0xE2E8] = (M[0xE2E8] - 1) & 255;
      if (!M[0xE2E8]) {
        M[0xE2E8] = 5;
        let s = M[iy + 0x15];
        if (back) s = (-s) & 255;
        let v = s & 0x80 ? (-s) & 255 : s;
        if (v) {
          if (v >= 0x20) v = 0x1F;
          M[0xE2E8] = ((~(v >> 3)) & 3) + 1;
          let ph = M[0xE3C7];
          const b = s & 0x80 ? 3 : 0;
          ph = (s & 0x80 ? ph - 1 : ph + 1) & 3;
          if (ph === b) { rrc(0xE4E9); rrc(0xE4E9); }
          for (const a of PHASES) M[a] = ph;
        }
      }
    }
    if (!(M[0xB723] & 8)) { horizon(0x2F00, 0x2FBF); return {}; }
    // the horizon: two points 15,000 ahead at half the height below, 7,000 to each side,
    // turned by the pitch and the roll, projected and cut to the view
    const q = P.turn_xy_79c5({ hl: sra(w(0xB727)), de: 0x3A98 });
    setw(0x7804, q.de); setw(0x780A, q.de);
    const a = P.turn_xy_79c9({ hl: 0xE4A8, de: q.hl });
    setw(0x7800, a.hl); setw(0x7802, a.de);
    const b = P.turn_xy_79c9({ hl: 0x1B58, de: q.hl });
    setw(0x7806, b.hl); setw(0x7808, b.de);
    M[0x79BC] = 2;
    P.project();
    const c = P.clip_line({ bc: w(0x7800), de: w(0x7804), bc_: w(0x7802), de_: w(0x7806) });
    if (!c.zf) full(); else horizon(c.hl, c.de);
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
