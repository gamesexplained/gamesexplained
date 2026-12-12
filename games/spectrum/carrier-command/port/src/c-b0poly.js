// Bank 0's polygons: the corners of a face projected onto the view (192 x 96 pixels, the middle
// at 96, 48), cut to the view's edges, and filled with a dither pattern a row at a time into the
// view's buffer at $6000 (24 bytes a row).
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank0poly = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 0);
  const sra = v => ((v & 0x8000) | (v >> 1)) & 0xFFFF;

  // project ($E8E0, the count at $79BC; $E8E6 with B points at $7800; $E8EA at IX; $E8EE at IX
  // into IY): each point of three words (x, y, z) made two (x, y on the view) in place: x / z
  // ($F733) + $60 and y / z ($F77D, z's logarithm kept) + $30. With bit 7 of $B98C set, a point
  // nearer than $B735 gets $8000 as its x. Looking through the Manta's sight ($B755 $0A) with a
  // zoom ($B8FF), z is halved that many times first.
  const project = (ix, iy, b) => {
    do {
      const de0 = w(ix + 4);
      let skip = false;
      if (M[0xB98C] & 0x80) skip = !((w(0xB735) - de0 - 1) & 0x8000);
      if (skip) { M[iy] = 0; M[iy + 1] = 0x80; }
      else {
        let de = de0;
        if (M[0xB755] === 0x0A && M[0xB8FF]) for (let n = M[0xB8FF]; n; n--) de >>= 1;
        const q = P.divide({ hl: w(ix), de });
        setw(iy, q.hl + 0x60);
        setw(iy + 2, P.div_log({ hl: w(ix + 2), de: q.de }).hl + 0x30);
      }
      ix = (ix + 6) & 0xFFFF; iy = (iy + 4) & 0xFFFF;
      b = (b - 1) & 255;
    } while (b);
    return { ix, iy, b: 0 };
  };
  def(0xE8E0, 'project', () => {
    const n = M[0x79BC];
    if (!n) return { a: 0, zf: true };
    return project(0x7800, 0x7800, n);
  });
  def(0xE8E6, 'project_7800', r => project(0x7800, 0x7800, r.b));
  def(0xE8EA, 'project_ix', r => project(r.ix, r.ix, r.b));
  def(0xE8EE, 'project_to', r => project(r.ix, r.iy, r.b));

  // The cuts, by halving: the edge between a point on the far side of the line (its distance
  // from it D above 0) and one on the near side (B below 0), the other coordinate of each
  // carried along and halved with them, until the middle lies on the line (or one short of it on
  // the near side). cut_y ($DE7F, the line y = $5F; $DE95, y = 0 with the distances given) gives
  // x, a word; cut_x ($DED7, x = $BF; $DEED, x = 0) gives y, a byte. A point already on the line
  // gives its own.
  const bisect16 = (d, b, xd, xb) => {
    for (;;) {
      const s = (d + b) & 0xFFFF, m = sra(s);
      const avg = sra((xd + xb) & 0xFFFF);
      if (!(s & 0x8000)) { if (!m) return avg; d = m; xd = avg; }
      else { if (!((m + 1) & 0xFFFF)) return avg; b = m; xb = avg; }
    }
  };
  const bisect8 = (d, b, yd, yb) => {
    for (;;) {
      const s = (d + b) & 0xFFFF, m = sra(s);
      const avg = (yd + yb) >> 1;
      if (!(s & 0x8000)) { if (!m) return avg; d = m; yd = avg; }
      else { if (!((m + 1) & 0xFFFF)) return avg; b = m; yb = avg; }
    }
  };
  // pos is the point past the line: [its coordinate across the line, the other]
  const cutY = (t, pos, neg) => {
    if (t && pos[0] === t) return pos[1];
    if (t && neg[0] === t) return neg[1];
    return bisect16((pos[0] - t) & 0xFFFF, (neg[0] - t) & 0xFFFF, pos[1], neg[1]);
  };
  const cutX = (t, pos, neg) => {
    if (t && pos[0] === t) return pos[1];
    if (t && neg[0] === t) return neg[1];
    return bisect8((pos[0] - t) & 0xFFFF, (neg[0] - t) & 0xFFFF, pos[1], neg[1]);
  };
  def(0xDE7F, 'cut_bottom', r => ({ hl: cutY(0x5F, [r.de, r.de_], [r.bc, r.bc_]), a: 0, swapped: true }));
  def(0xDE95, 'cut_top', r => ({ hl: cutY(0, [r.de, r.de_], [r.bc, r.bc_]), a: 0, swapped: true }));
  def(0xDED7, 'cut_right', r => ({ a: cutX(0xBF, [r.de, r.de_ & 255], [r.bc, r.bc_ & 255]), swapped: true }));
  def(0xDEED, 'cut_left', r => ({ a: cutX(0, [r.de, r.de_ & 255], [r.bc, r.bc_ & 255]), swapped: true }));

  // clip ($DA76): The projected polygon at $7800 (its $79BC points, x and y words) cut to the view's
  // rows 0 to $5F into $79DF (x a word, y a byte), then to its columns 0 to $BF into $8200 (x and y
  // bytes); A and $79BC the corners left (when none is left after the rows, A is 0 and $79BC keeps
  // the count it came with). Each edge from the point before (the last first) is taken by where that
  // point lies: above, inside or below (then left, inside, right), an inside point written when it is
  // the one before, each crossing as it is passed.
  def(0xDA76, 'clip', () => {
    const n = M[0x79BC];
    if (!n) return { a: 0, zf: true };
    // rows
    const out1 = [];
    const at = k => [w(0x7800 + 4 * k), w(0x7802 + 4 * k)];
    let [px, py] = at(n - 1);
    const zone = y => (y & 0x8000 ? -1 : y > 0x5F ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const [x, y] = at(k), zp = zone(py), zc = zone(y);
      if (zp === 0) out1.push([px, py & 255]);
      if (zp === 1 && zc === -1) { out1.push([cutY(0x5F, [py, px], [y, x]), 0x5F]); out1.push([cutY(0, [py, px], [y, x]), 0]); }
      else if (zp === 1 && zc === 0) out1.push([cutY(0x5F, [py, px], [y, x]), 0x5F]);
      else if (zp === -1 && zc === 0) out1.push([cutY(0, [y, x], [py, px]), 0]);
      else if (zp === -1 && zc === 1) { out1.push([cutY(0, [y, x], [py, px]), 0]); out1.push([cutY(0x5F, [y, x], [py, px]), 0x5F]); }
      else if (zp === 0 && zc === -1) out1.push([cutY(0, [py, px], [y, x]), 0]);
      else if (zp === 0 && zc === 1) out1.push([cutY(0x5F, [y, x], [py, px]), 0x5F]);
      px = x; py = y;
    }
    out1.forEach(([x, y], k) => { setw(0x79DF + 3 * k, x); M[0x79E1 + 3 * k] = y; });
    const n1 = out1.length & 255;
    if (!n1) return { a: 0, zf: true };
    // columns
    const out2 = [];
    let qx = out1[n1 - 1][0], qy = out1[n1 - 1][1];
    const zoneX = x => (x & 0x8000 ? -1 : x > 0xBF ? 1 : 0);
    for (let k = 0; k < n1; k++) {
      const [x, y] = out1[k], zp = zoneX(qx), zc = zoneX(x);
      if (zp === 0) out2.push([qx & 255, qy]);
      if (zp === 1 && zc === -1) { out2.push([0xBF, cutX(0xBF, [qx, qy], [x, y])]); out2.push([0, cutX(0, [qx, qy], [x, y])]); }
      else if (zp === 1 && zc === 0) out2.push([0xBF, cutX(0xBF, [qx, qy], [x, y])]);
      else if (zp === -1 && zc === 0) out2.push([0, cutX(0, [x, y], [qx, qy])]);
      else if (zp === -1 && zc === 1) { out2.push([0, cutX(0, [x, y], [qx, qy])]); out2.push([0xBF, cutX(0xBF, [x, y], [qx, qy])]); }
      else if (zp === 0 && zc === -1) out2.push([0, cutX(0, [qx, qy], [x, y])]);
      else if (zp === 0 && zc === 1) out2.push([0xBF, cutX(0xBF, [x, y], [qx, qy])]);
      qx = x; qy = y;
    }
    out2.forEach(([x, y], k) => { M[0x8200 + 2 * k] = x; M[0x8201 + 2 * k] = y; });
    const a = out2.length & 255;
    M[0x79BC] = a;
    return { a, zf: !a };
  });

  // fill_span ($E1B6): row HL of the buffer from x E to x D with the pattern B, the end bytes
  // through the masks at $6E00 (left) and $6E10 (right), the whole bytes between by a JR into a
  // run of 31 LD (HL),B (its offset written at $E1FC).
  def(0xE1B6, 'fill_span', r => {
    const hl = r.hl, d = r.d, e = r.e, b = r.b;
    const dR = M[0x6E10 + 2 * (d & 7)], eR = M[0x6E11 + 2 * (d & 7)];
    const dL = M[0x6E00 + 2 * (e & 7)], eL = M[0x6E01 + 2 * (e & 7)];
    const lb = e >> 3;
    let p = (hl + lb) & 0xFFFF;
    const n = ((d >> 3) - lb) & 255;
    if (!n) { M[p] = (M[p] & (eL | eR)) | (dL & dR & b); return { hl }; }
    M[p] = (M[p] & eL) | (b & dL); p = (p + 1) & 0xFFFF;
    const c = (n - 1) & 255;
    P.N.span = (P.N.span || 0) + c;
    if (c) { M[0xE1FC] = ((c ^ 0x1F) * 2) & 255; for (let k = 0; k < c; k++, p = (p + 1) & 0xFFFF) M[p] = b; }
    M[p] = (M[p] & eR) | (b & dR);
    return { hl };
  });

  // fill ($D2F8): the polygon at $8200 ($79BB corners, x and y bytes) filled in the pattern
  // $79BA (a pair of bytes at $8440, the second given the first EORed on alternate rows). The
  // corners with the lowest y (bit 7 of y marks them) end it. The list is copied after itself so
  // that one edge runs forwards from the top corner (IX) and the other backwards (IY); each edge's
  // x is a fixed point number (x.$7F), its step |dx| / dy ($C7FD, bank 3), taken half a step at
  // its first row. Each row's span is pushed, then all are filled from the bottom row up; a row
  // whose left end is past its right one drops the whole polygon. The x a row takes depends on
  // the way each edge leans, as the code for the four cases has it.
  const edgeFrom = (p, back, fix, at) => {
    // from the corner at p, past corners on the same row, to the next corner below; the x it
    // starts from is written into the code at at (the operand of its LD HL,x.$7F)
    let x0 = M[p], y = M[p + 1] & (fix ? 0x7F : 0xFF);
    M[at] = x0;
    for (;;) {
      p = (p + (back ? -2 : 2)) & 0xFFFF;
      const l = M[p], h = M[p + 1] & 0x7F;
      if (y < h) {
        const dy = h - y;
        let dx = (x0 - l) & 255, right = false;
        if (x0 < l) { dx = (-dx) & 255; right = true; }
        const step = P.far(3, 0xC7FD, { h: dx, l: dy }).hl;
        return { p, x: (x0 << 8) | 0x7F, step, rows: dy + 1, right, top: x0 };
      }
      if (y === h) { x0 = l; y = h; M[at] = x0; }
    }
  };
  def(0xD2F8, 'fill', () => {
    const n = M[0x79BB];
    if (n < 3) return {};
    let mn = 0xFF, mx = 0, at = 0;
    for (let k = 0; k < n; k++) {
      const y = M[0x8201 + 2 * k];
      if (mn >= y) { mn = y; at = 0x8200 + 2 * k; }
      if (mx < y) mx = y;
    }
    M[0xD345] = mn;
    M[0xD379] = mx;
    for (let k = 0; k < n; k++) if (M[0x8201 + 2 * k] === mx) M[0x8201 + 2 * k] |= 0x80;
    M.copyWithin(0x8200 + 2 * n, 0x8200, 0x8200 + 2 * n);
    const rows = (mx - mn + 1) & 255;
    M[0xD38F] = rows;
    const spans = [];
    if (mx === mn) {
      let lo = 0xFF, hi = 0;
      for (let k = 0; k < n; k++) { const x = M[0x8200 + 2 * k]; if (lo >= x) lo = x; if (hi < x) hi = x; }
      spans.push([hi, lo]);
    } else if (!walk(at, at + 2 * n, spans)) return {};
    // the rows, from the bottom up
    const q = 0x8400 | ((M[0x79BA] * 2 + 0x40) & 255);
    const c = M[q];
    let b = M[(q & 0xFF00) | ((q + 1) & 255)];
    if (mx & 1) b ^= c;
    let hl = (0x6000 + mx * 24) & 0xFFFF;
    for (let k = rows; k; k--) {
      const [d, e] = spans.pop();
      P.fill_span({ hl, d, e, b });
      b ^= c;
      hl = (hl - 24) & 0xFFFF;
    }
    return {};
  });
  // the edges walked, a span pushed for each row: false when a row's ends cross. Edge 1 runs
  // forwards from the top corner and gives the right end, edge 2 backwards and gives the left.
  // An edge leaning left (x falling) takes its x before its step for edge 1 and after it for
  // edge 2; leaning right, the other way about. At the bottom corner edge 1 takes, leaning left,
  // the corner's x.$7F plus half a step, and leaning right the corner's x; edge 2, leaning
  // left, the corner's x, and leaning right its x.$7F (x.$80 when edge 1 leans right too) less
  // half a step.
  const walk = (ix, iy, spans) => {
    let e1 = edgeFrom(ix, false, true, 0xD3E4), e2 = edgeFrom(iy, true, false, 0xD422);
    ix = e1.p; iy = e2.p;
    let x1 = e1.x, x2 = e2.x, r1 = e1.rows, r2 = e2.rows, a, bs = 0, cs = 0;
    const hi = v => (v >> 8) & 255, half = v => v >> 1;
    const e1Half = () => {
      if (!e1.right) { a = hi(x1); x1 = (x1 - half(e1.step)) & 0xFFFF; }
      else { x1 = (x1 + half(e1.step)) & 0xFFFF; a = hi(x1); }
      r1 = (r1 - 1) & 255;
    };
    const e2Move = step => {
      bs = a;
      if (!e2.right) { x2 = (x2 - step) & 0xFFFF; cs = hi(x2); }
      else { cs = hi(x2); x2 = (x2 + step) & 0xFFFF; }
    };
    e1Half();
    e2Move(half(e2.step));
    for (;;) {
      r2 = (r2 - 1) & 255;
      if (!r2) {
        if (M[iy + 1] & 0x80) {
          if (!e2.right) cs = M[iy];
          else cs = hi((((M[iy] << 8) | (e1.right ? 0x80 : 0x7F)) - half(e2.step)) & 0xFFFF);
          if (bs < cs) return false;
          spans.push([bs, cs]);
          return true;
        }
        e2 = edgeFrom(iy, true, true, 0xD693); iy = e2.p; x2 = e2.x; r2 = e2.rows;
        a = bs;
        e2Move(half(e2.step));
        continue;
      }
      spans.push([bs, cs]);
      if (bs < cs) return false;
      if (!e1.right) { a = hi(x1); x1 = (x1 - e1.step) & 0xFFFF; }
      else { x1 = (x1 + e1.step) & 0xFFFF; a = hi(x1); }
      r1 = (r1 - 1) & 255;
      if (!r1) {
        if (M[ix + 1] & 0x80) {
          if (!e1.right) { x1 = (((M[ix] << 8) | 0x7F) + half(e1.step)) & 0xFFFF; a = hi(x1); }
          else a = M[ix];
        } else {
          e1 = edgeFrom(ix, false, true, 0xD6D5); ix = e1.p; x1 = e1.x; r1 = e1.rows;
          e1Half();
        }
      }
      e2Move(e2.step);
    }
  };
  // draw_poly ($D2EB): clip, then fill; Z when nothing is left.
  def(0xD2EB, 'draw_poly', () => {
    const q = P.clip();
    if (q.zf) return { zf: true, a: 0 };
    M[0x79BB] = q.a;
    P.fill();
    return { zf: false, a: 1 };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
