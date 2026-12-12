// Bank 0's shapes: the corners of a thing built in the scratch page at $7800 (six bytes a corner,
// x, y and z words) from a box round its middle and a little program of corner commands; the
// corners cut at the near limit, projected, and its faces drawn filled when they face the viewer
// or its edges drawn as lines.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank0shape = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 0);
  const sra = v => ((v & 0x8000) | ((v & 0xFFFF) >> 1)) & 0xFFFF;
  const add = (a, b) => (a + b) & 0xFFFF;
  const sub = (a, b) => (a - b) & 0xFFFF;
  // a word of the page at $7800 by its low byte, the low byte counted on round the page
  const w78 = o => M[0x7800 | (o & 255)] | M[0x7800 | ((o + 1) & 255)] << 8;
  // a projected corner (x and y words) by its byte offset in the page
  const xy = o => [w78(o), w78(o + 2)];

  // vertices ($F50D): the corner program at IX: a count, then commands, each with a corner number
  // in its low six bits (the corner at $7800 + 6 n, the low byte counted modulo 256): 00 load the
  // corner, 10 the middle of it and the one held, 11 add it to the one held, 01 store the one held.
  // The Z80 does it with the stack pointer, interrupts off, X in DE, Y in DE', Z in BC'.
  def(0xF50D, 'vertices', r => {
    let ix = r.ix;
    const n = M[ix]; ix = (ix + 1) & 0xFFFF;
    let X = r.de & 0xFFFF, Y = r.de_ & 0xFFFF, Z = r.bc_ & 0xFFFF;
    if (!n) return { ix, a: 0, zf: true };
    for (let b = n; b; b--) {
      const cmd = M[ix]; ix = (ix + 1) & 0xFFFF;
      const off = ((cmd & 0x3F) * 6) & 255;
      const at = 0x7800 | off;
      const rd = k => w((at + k) & 0xFFFF);
      switch (cmd >> 6) {
        case 0: X = rd(0); Y = rd(2); Z = rd(4); break;
        case 2: X = sra(add(rd(0), X)); Y = sra(add(rd(2), Y)); Z = sra(add(rd(4), Z)); break;
        case 3: X = add(rd(0), X); Y = add(rd(2), Y); Z = add(rd(4), Z); break;
        default: {
          const sp = ((0x7800 | ((off + 6) & 255)) - 6) & 0xFFFF;
          setw(sp, X); setw((sp + 2) & 0xFFFF, Y); setw((sp + 4) & 0xFFFF, Z);
        }
      }
    }
    return { ix, de: X, de_: Y, bc_: Z, b: 0 };
  });

  // facing ($E98C): whether the triangle (BC, HL, DE) across and (BC', HL', DE') up turns its
  // front to the viewer: the cross product of its two edges, each pair of differences halved
  // together until it fits a byte (fit8), multiplied by the squares (mul_sq); the bit the second
  // product's halving dropped is taken off as a borrow. Carry when it faces.
  def(0xE98C, 'facing', r => {
    const y32 = sub(r.de_, r.hl_), y21 = sub(r.hl_, r.bc_), x32 = sub(r.de, r.hl), x21 = sub(r.hl, r.bc);
    const f1 = P.fit8({ hl: y21, de: x21, c: 0 }), f2 = P.fit8({ hl: y32, de: x32, c: 0 });
    const p1 = P.mul_sq({ a: f1.hl & 255, e: f2.de & 255 });
    const p2 = P.mul_sq({ a: f2.hl & 255, e: f1.de & 255 });
    const d = (p2.hl - p1.hl - (p2.cf ? 1 : 0)) & 0xFFFF;
    return { hl: d, cf: !(d & 0x8000) };
  });

  // cut_near ($D020): the four corners at IX cut at the near limit $B735, the corners in front
  // and the points where edges cross it written at IY, their count at $79BC. An edge's crossing
  // ($F58C, $F60D) is found by halving it until the middle is on the limit or one short of it in
  // front; the end in front is kept at $F66E (x) and $F670 (y) as it moves.
  const cross = (p, v) => {
    setw(0xF66E, p.x); setw(0xF670, p.y);
    const near = w(0xB735);
    const dp = sub(p.z, near), dv = sub(v.z, near);
    let da, db, bx, by, kind;
    if (!(dp & 0x8000)) {
      if (!(dv & 0x8000)) return { kind: 'in' };
      kind = 'leaves'; da = dp; db = dv; bx = v.x; by = v.y;
    } else {
      if (dv & 0x8000) return { kind: 'out' };
      setw(0xF66E, v.x); setw(0xF670, v.y);
      kind = 'enters'; da = dv; db = dp; bx = p.x; by = p.y;
    }
    for (;;) {
      const m = sra(add(da, db));
      if (m & 0x8000) {
        if (m === 0xFFFF) break;
        db = m; bx = sra(add(w(0xF66E), bx)); by = sra(add(w(0xF670), by));
      } else {
        if (m === 0) break;
        da = m; setw(0xF66E, sra(add(w(0xF66E), bx))); setw(0xF670, sra(add(w(0xF670), by)));
      }
    }
    return { kind, mid: { x: sra(add(w(0xF66E), bx)), y: sra(add(w(0xF670), by)), z: near } };
  };
  def(0xD020, 'cut_near', r => {
    let ix = r.ix, iy = r.iy;
    M[0x79BC] = 0;
    const pt = a => ({ x: w(a), y: w(a + 2), z: w(a + 4) });
    const put = (a, p) => { setw(a, p.x); setw(a + 2, p.y); setw(a + 4, p.z); };
    let prev = pt(ix + 0x12);
    for (let n = 4; n; n--) {
      const v = pt(ix);
      const q = cross(prev, v);
      if (q.kind === 'in') { put(iy, v); iy += 6; M[0x79BC]++; }
      else if (q.kind === 'leaves') { put(iy, q.mid); iy += 6; M[0x79BC]++; }
      else if (q.kind === 'enters') { put(iy, q.mid); put(iy + 6, v); iy += 12; M[0x79BC] += 2; }
      prev = v; ix += 6;
    }
    return { ix, iy };
  });

  // The thing's box: eight corners round its middle in the view ($79BF x, $79C1 y, $79C3 z), its
  // half sizes $B94E (across), $B94F (up) and the angle $B747 that sets the box's shape, turned by
  // its heading ($B74D, less the view's $B72D) and, for a thing that flies, its pitch $B74C and
  // roll $B74F. size_angle ($F31F; $F322 with the sine and cosine given; $F9E8 from a word's
  // angle, trig_fine): $B94E times the sine in HL and the cosine in DE, over 128.
  def(0xF322, 'size_pair', r => {
    const hl = r.hl & 0xFFFF;
    const c = P.mul_round({ a: M[0xB94E], e: hl >> 8 }).hl;
    const s = P.mul_round({ a: M[0xB94E], e: hl & 255 }).hl;
    return { hl: s, de: c };
  });
  def(0xF31F, 'size_angle', r => P.size_pair({ hl: P.trig({ a: r.a }).hl }));
  def(0xF9E8, 'size_angle_fine', r => P.size_pair({ hl: P.trig_fine({ hl: r.hl }).hl }));
  // turn_corner ($F2F9): the corner given by the low bytes of HL and DE (with $B94F) turned by
  // the thing's pitch ($79CF) and heading ($79D1), then by the view's tilt ($79C5, $79C9) when
  // the view is not level ($B723 bit 3): HL x, DE y, BC z.
  def(0xF2F9, 'turn_corner', r => {
    const t1 = P.turn_79cf({ e: M[0xB94F], a: r.hl & 255 });
    const t2 = P.turn_79d1({ e: t1.de & 255, a: r.de & 255 });
    if (!(M[0xB723] & 8)) return { bc: t2.de, de: t1.hl, hl: t2.hl };
    const t3 = P.turn_79c5({ e: t2.de & 255, a: t1.hl & 255 });
    const t4 = P.turn_79c9({ e: t3.hl & 255, a: t2.hl & 255 });
    return { bc: t3.de, de: t4.de, hl: t4.hl };
  });
  // a corner and the one opposite, the middle plus and minus the turned offset
  const pair = (a, b, t) => {
    setw(b, sub(w(0x79BF), t.hl)); setw(a, add(w(0x79BF), t.hl));
    setw(b + 2, sub(w(0x79C1), t.de)); setw(a + 2, add(w(0x79C1), t.de));
    setw(b + 4, sub(w(0x79C3), t.bc)); setw(a + 4, add(w(0x79C3), t.bc));
  };
  // the fourth corner of a face, from the other three: b - c + a, each word
  const fourth = (to, b, c, a) => { for (let k = 0; k < 6; k += 2) setw(to + k, add(sub(w(b + k), w(c + k)), w(a + k))); };
  // box_turned ($F1C4): for things that fly: three corners turned in all three angles, their
  // opposites, and the last two from them.
  def(0xF1C4, 'box_turned', () => {
    setw(0x79CF, P.trig({ a: M[0xB74C] }).hl);
    setw(0x79D1, P.trig_fine({ hl: sub(w(0xB74D), w(0xB72D)) }).hl);
    const q = P.size_angle({ a: (M[0xB747] - M[0xB74F]) & 255 });
    pair(0x7800, 0x7824, P.turn_corner({ hl: q.hl, de: q.de }));
    pair(0x780C, 0x7818, P.turn_corner({ hl: (-q.hl) & 0xFFFF, de: (-q.de) & 0xFFFF }));
    const q3 = P.size_angle({ a: (0x80 - M[0xB74F] - M[0xB747]) & 255 });
    pair(0x7806, 0x782A, P.turn_corner({ hl: q3.hl, de: q3.de }));
    fourth(0x7812, 0x780C, 0x7806, 0x7800);
    fourth(0x781E, 0x7818, 0x782A, 0x7824);
    return {};
  });
  // the middle less a word, as the Z80 does it after adding it: ADD, SBC (taking the ADD's carry)
  // and SBC again, so a sum that overflowed leaves the difference one short
  const minus = (m, v) => (m - v - (m + v > 0xFFFF ? 1 : 0)) & 0xFFFF;
  // box_upright ($F81C): for things on the sea: the box turned by heading only, $B747 its
  // corners' angle each side of it ($F952 and $F970 keep the first sine and cosine). When the
  // view is tilted, each corner is turned by the tilt too and the last two found from the rest.
  def(0xF81C, 'box_upright', () => {
    const q = P.size_angle_fine({ hl: sub(add(w(0xB72D), M[0xB747] << 8), w(0xB74D)) });
    const S = q.hl, C = q.de;
    setw(0xF952, S); setw(0xF970, C);
    const tilt = M[0xB723] & 8, X = w(0x79BF), Y = w(0x79C1), Z = w(0x79C3);
    if (!tilt) {
      for (const a of [0x7810, 0x7828]) setw(a, sub(Z, S));
      for (const a of [0x7804, 0x781C]) setw(a, add(Z, S));
      for (const a of [0x780C, 0x7824]) setw(a, sub(X, C));
      for (const a of [0x7800, 0x7818]) setw(a, add(X, C));
      const e = M[0xB94F];
      for (const a of [0x781A, 0x7820, 0x7826, 0x782C]) setw(a, sub(Y, e));
      for (const a of [0x7802, 0x7808, 0x780E, 0x7814]) setw(a, add(Y, e));
    } else {
      const t = P.turn_79c5({ e: S & 255, a: M[0xB94F] });
      setw(0x7804, add(Z, t.de)); setw(0x7828, minus(Z, t.de));
      const t2 = P.turn_79c9({ e: t.hl & 255, a: C & 255 });
      setw(0x7800, add(X, t2.hl)); setw(0x7824, minus(X, t2.hl));
      setw(0x7802, add(Y, t2.de)); setw(0x7826, minus(Y, t2.de));
    }
    const q2 = P.size_angle_fine({ hl: sub(sub(w(0xB72D), M[0xB747] << 8), w(0xB74D)) });
    const S2 = q2.hl, C2 = q2.de;
    if (!tilt) {
      for (const a of [0x7816, 0x782E]) setw(a, sub(Z, S2));
      for (const a of [0x780A, 0x7822]) setw(a, add(Z, S2));
      for (const a of [0x7812, 0x782A]) setw(a, sub(X, C2));
      for (const a of [0x7806, 0x781E]) setw(a, add(X, C2));
      return {};
    }
    const t3 = P.turn_79c5({ e: S2 & 255, a: M[0xB94F] });
    setw(0x780A, add(Z, t3.de)); setw(0x782E, minus(Z, t3.de));
    const t4 = P.turn_79c9({ e: t3.hl & 255, a: C2 & 255 });
    setw(0x7806, add(X, t4.hl)); setw(0x782A, minus(X, t4.hl));
    setw(0x7808, add(Y, t4.de)); setw(0x782C, minus(Y, t4.de));
    const t5 = P.turn_79c5({ e: w(0xF952) & 255, a: (-M[0xB94F]) & 255 });
    setw(0x781C, add(Z, t5.de)); setw(0x7810, minus(Z, t5.de));
    const t6 = P.turn_79c9({ e: t5.hl & 255, a: w(0xF970) & 255 });
    setw(0x7818, add(X, t6.hl)); setw(0x780C, minus(X, t6.hl));
    setw(0x781A, add(Y, t6.de)); setw(0x780E, minus(Y, t6.de));
    for (let k = 0; k < 6; k += 2) {
      const d = sub(w(0x7818 + k), w(0x7800 + k));
      setw(0x781E + k, add(w(0x7806 + k), d));
      setw(0x7812 + k, sub(w(0x782A + k), d));
    }
    return {};
  });

  // shape ($D106): a thing drawn from its shape at IX: the routine that builds its box (its
  // first word), the sizes $B94E, $B747 and $B94F, the corner program, the count of corners to
  // project, then its edges (two corner numbers each, bit 7 of the first set when it shows; the
  // first so many cleared each time, the rest always drawn) and its faces (three corners that
  // tell which way it faces, then the edges round it). Each edge of a face turned to the viewer
  // is marked, and the marked edges drawn ($D1C0, the count of edges, is written into the code).
  def(0xD106, 'shape', r => {
    let ix = r.ix;
    const routine = w(ix);
    M[0xB94E] = M[(ix + 2) & 0xFFFF]; M[0xB747] = M[(ix + 3) & 0xFFFF]; M[0xB94F] = M[(ix + 4) & 0xFFFF];
    ix = (ix + 5) & 0xFFFF;
    P.jump(routine, { ix, hl: routine, de: 0xD12A, a: M[0xB94F] });
    ix = P.vertices({ ix }).ix;
    M[0x79BC] = M[ix];
    P.project({});
    let hl = (ix + 1) & 0xFFFF;
    M[0xD1C0] = M[hl];
    const c = (M[hl] * 2) & 255;
    hl = (hl + 1) & 0xFFFF;
    const reset = M[hl];
    hl = (hl + 1) & 0xFFFF;
    setw(0xB75D, hl);
    for (let k = 0, p = hl; k < reset; k++, p = (p + 2) & 0xFFFF) M[p] &= 0x7F;
    let at = (hl + c) & 0xFFFF;
    let faces = M[at];
    if (faces) {
      do {
        ix = (at + 4) & 0xFFFF;
        const [xa, ya] = xy(M[(ix - 3) & 0xFFFF]), [xb, yb] = xy(M[(ix - 2) & 0xFFFF]), [xc, yc] = xy(M[(ix - 1) & 0xFFFF]);
        const n = M[ix];
        if (!P.facing({ hl: xb, de: xc, bc: xa, hl_: yb, de_: yc, bc_: ya }).cf) ix = (ix + n) & 0xFFFF;
        else {
          let b = n;
          do { ix = (ix + 1) & 0xFFFF; M[(w(0xB75D) + M[ix]) & 0xFFFF] |= 0x80; b = (b - 1) & 255; } while (b);
        }
        at = ix;
        faces = (faces - 1) & 255;
      } while (faces);
    }
    return P.shape_edges({});
  });
  def(0xD1BB, 'shape_edges', () => {
    let ix = w(0xB75D), b = M[0xD1C0];
    do {
      const a = M[ix];
      if (a & 0x80) {
        const [x1, y1] = xy(a << 2), [x2, y2] = xy(M[(ix + 1) & 0xFFFF] << 2);
        P.clipped_line({ bc: x1, de: x2, bc_: y1, de_: y2 });
      }
      ix = (ix + 2) & 0xFFFF;
      b = (b - 1) & 255;
    } while (b);
    return { ix };
  });

  // The buildings' parts, drawn from lists:
  // translate ($CFDF): A corners at IX moved by the middle ($79BF, $79C1, $79C3) to IY.
  def(0xCFDF, 'translate', r => {
    let ix = r.ix, iy = r.iy, n = r.a & 255;
    const X = w(0x79BF), Y = w(0x79C1), Z = w(0x79C3);
    do {
      setw(iy, add(w(ix), X)); setw(iy + 2, add(w(ix + 2), Y)); setw(iy + 4, add(w(ix + 4), Z));
      ix += 6; iy += 6; n = (n - 1) & 255;
    } while (n);
    return { ix, iy, a: 0 };
  });
  // faces_near ($CF24): B faces from the list at HL, each four corners' offsets and a pattern,
  // the corners copied to $7824, cut at the near limit, projected and filled.
  def(0xCF24, 'faces_near', r => {
    let hl = r.hl, b = r.b & 255;
    do {
      let de = 0x7824;
      for (let k = 0; k < 4; k++) {
        const o = M[hl]; hl = (hl + 1) & 0xFFFF;
        for (let j = 0; j < 6; j++) M[de++] = M[(0x7800 + o + j) & 0xFFFF];
      }
      M[0x79BA] = M[hl]; hl = (hl + 1) & 0xFFFF;
      M[0x79BC] = 4;
      P.cut_near({ ix: 0x7824, iy: 0x7800 });
      if (M[0x79BC]) { P.project({}); P.draw_poly({}); }
      b = (b - 1) & 255;
    } while (b);
    return { hl };
  });
  // faces ($CF61): B faces from the list at IX, eight bytes each: three projected corners that
  // tell which way it faces, its pattern, its four corners; the faces turned to the viewer filled.
  def(0xCF61, 'faces', r => {
    let ix = r.ix, b = r.b & 255;
    do {
      const [xa, ya] = xy(M[ix]), [xb, yb] = xy(M[(ix + 1) & 0xFFFF]), [xc, yc] = xy(M[(ix + 2) & 0xFFFF]);
      if (P.facing({ hl: xb, de: xc, bc: xa, hl_: yb, de_: yc, bc_: ya }).cf) {
        M[0x79BA] = M[(ix + 3) & 0xFFFF];
        let de = 0x7800;
        for (let k = 4; k < 8; k++) {
          const o = M[(ix + k) & 0xFFFF];
          for (let j = 0; j < 4; j++) M[de++] = M[(0x7800 + o + j) & 0xFFFF];
        }
        M[0x79BC] = 4;
        P.draw_poly({});
      }
      ix = (ix + 8) & 0xFFFF;
      b = (b - 1) & 255;
    } while (b);
    return { ix };
  });
  // lines ($CE10): B lines from the list at IX, two corner numbers each, between projected
  // corners; a corner nearer than the limit ($8000 across) leaves its line out. The test of the
  // first corner looks at the low byte of its address (L, always odd) instead of its own low
  // byte (C), so it never finds one. $B98C cleared after.
  def(0xCE10, 'lines', r => {
    let ix = r.ix, b = r.b & 255;
    do {
      const o1 = (M[ix] << 2) & 255;
      const x1 = w78(o1);
      if ((((x1 >> 8) ^ 0x80) | ((o1 + 1) & 255)) & 255) {
        const y1 = w78(o1 + 2), o2 = (M[(ix + 1) & 0xFFFF] << 2) & 255, x2 = w78(o2);
        if (x2 !== 0x8000) P.clipped_line({ bc: x1, de: x2, bc_: y1, de_: w78(o2 + 2) });
      }
      ix = (ix + 2) & 0xFFFF;
      b = (b - 1) & 255;
    } while (b);
    M[0xB98C] = 0;
    return { ix, a: 0 };
  });
  // island_basis ($CE55): the island's axes ($7996, 30 bytes) copied to $78DE, the corners the
  // building programs start from, and the thing's place to the middle.
  const copy = (from, to, n) => { for (let k = 0; k < n; k++) M[(to + k) & 0xFFFF] = M[(from + k) & 0xFFFF]; };
  def(0xCE55, 'island_basis', () => { copy(0x7996, 0x78DE, 30); copy(0x79B4, 0x79BF, 6); return {}; });
  // centre_offset ($CE65, $CEF0): the middle moved along the axes, to the building's own place on
  // its island, and kept as the view place of the thing at $BD60 ($BD6F) or $BD40 ($BD4F).
  def(0xCE65, 'centre_offset', () => {
    for (let k = 0; k < 6; k += 2) setw(0x79BF + k, add(sra(sra(add(w(0x78E4 + k), w(0x78EA + k)))), w(0x79BF + k)));
    copy(0x79BF, 0xBD6F, 6);
    return {};
  });
  def(0xCEF0, 'centre_offset_b', () => {
    for (let k = 0; k < 6; k += 2) setw(0x79BF + k, add(sra(w(0x78F6 + k)), w(0x79BF + k)));
    copy(0x79BF, 0xBD4F, 6);
    return {};
  });
  // scale_basis ($CEBB): the axes at $78DE halved, the first three words by the shift entered at
  // HL and the next twelve by DE: the entry is written into the loop's JP ($CED3), and each
  // entry four bytes on is a halving fewer ($CED5 five, $CEE9 none).
  def(0xCEBB, 'scale_basis', r => {
    const run = (entry, from, n) => {
      setw(0xCED3, entry);
      const k = (0xCEE9 - entry) / 4;
      if (!Number.isInteger(k) || k < 0 || k > 5) throw new Error('scale_basis: entry $' + entry.toString(16));
      for (let i = 0, l = from; i < n; i++, l = (l + 2) & 255) {
        let v = M[0x7800 | l] | M[0x7800 | ((l + 1) & 255)] << 8;
        for (let j = 0; j < k; j++) v = sra(v);
        M[0x7800 | l] = v & 255; M[0x7800 | ((l + 1) & 255)] = v >> 8;
      }
    };
    run(r.hl, 0xDE, 3);
    run(r.de, 0xE4, 12);
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
