// Bank 0's arithmetic for the 3D view: multiplying by the table of squares at $5B00 (low bytes)
// and $5C00 (high bytes), each the square of a byte taken as signed; dividing by the logarithms at
// $5D00 and $5E00 and their inverse at $5F00; the bearing of a vector; the turns of a vector by
// the view's angles.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank0math = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 0);
  const at = (p, d) => (p + d) & 0xFFFF;
  const sq = v => M[0x5B00 + (v & 255)] | M[0x5C00 + (v & 255)] << 8;
  const sbyte = v => (v & 0x80 ? v - 256 : v);
  // A + E with the overflow the Z80 sets (its P/V flag)
  const over = (a, e) => { const s = sbyte(a) + sbyte(e); return s > 127 || s < -128; };

  // mul_sq ($E959): A times E, both signed, by the squares: (sq(A+E) - sq(A) - sq(E)) / 2, or,
  // when A + E overflows a byte, (sq(A) + sq(E) - sq(A-E)) / 2. HL the product, the carry the
  // bit the halving dropped.
  def(0xE959, 'mul_sq', r => {
    const a = r.a & 255, e = r.e & 255, bc = sq(a);
    let hl;
    if (!over(a, e)) hl = (sq((a + e) & 255) - bc - sq(e)) & 0xFFFF;
    else hl = (sq(e) + bc - sq((a - e) & 255)) & 0xFFFF;
    const cf = !!(hl & 1);
    hl = ((hl & 0x8000) | (hl >> 1)) & 0xFFFF;
    return { hl, cf, bc, a: (a + (over(a, e) ? -e : e)) & 255 };
  });
  // mul_round ($F6F9): A times E over 128, rounded: the same sum's high byte, signed, one more when
  // the low byte's top bit is set. When A + E overflows, the sign is the borrow of the subtraction
  // (the SBC taking the carry of the ADD before it).
  def(0xF6F9, 'mul_round', r => {
    const a = r.a & 255, e = r.e & 255, bc = sq(a);
    let hl, neg;
    if (!over(a, e)) {
      hl = (sq((a + e) & 255) - bc - sq(e)) & 0xFFFF;
      neg = !!(hl & 0x8000);
    } else {
      const s = sq(e) + bc, cf = s > 0xFFFF ? 1 : 0;
      const t = (s & 0xFFFF) - sq((a - e) & 255) - cf;
      neg = t < 0; hl = t & 0xFFFF;
    }
    let out = (neg ? 0xFF00 : 0) | (hl >> 8);
    if (hl & 0x80) out = (out + 1) & 0xFFFF;
    return { hl: out, bc, a: neg ? 0xFF : 0 };
  });

  // mul16 ($E9E2): HL times DE, signed: their sizes multiplied (HL doubled first, in 16 bits) as a
  // 32-bit sum, doubled again, and the top 16 bits given the sign. Only 14 of DE's bits are
  // looked at: the unrolled loop has 8 steps for the low byte and 6 for the high. The Z80 does it in both
  // register sets and returns with them swapped: HL the result, and HL' the low 16 bits.
  def(0xE9E2, 'mul16', r => {
    const neg = !!((r.hl ^ r.de) & 0x8000);
    const abs = v => (v & 0x8000 ? (-v) & 0xFFFF : v);
    const x = (abs(r.hl) * 2) & 0xFFFF, y = abs(r.de) & 0x3FFF;
    const p = ((x * y) % 4294967296) * 2 % 4294967296;
    let hl = Math.floor(p / 65536);
    if (neg) hl = (-hl) & 0xFFFF;
    return { hl, hl_: p & 0xFFFF, a: neg ? 0x80 : 0, swapped: true };
  });
  // turn_b94a ($EAFF): HL, DE turned by the sine at $B94A and the cosine at $B94C (mul16, the
  // angle's word first): HL = cos.HL + sin.DE, DE = cos.DE - sin.HL.
  def(0xEAFF, 'turn_b94a', r => {
    const s = w(0xB94A), c = w(0xB94C);
    const m = (a, b) => P.mul16({ hl: a, de: b }).hl;
    const sh = m(s, r.hl), cd = m(c, r.de), sd = m(s, r.de), ch = m(c, r.hl);
    // the carry the last ADD leaves, which a caller's SBC takes ($F3EE)
    return { hl: (ch + sd) & 0xFFFF, de: (cd - sh) & 0xFFFF, cf: ch + sd > 0xFFFF };
  });

  // turn ($EB52, entered at $EB2A-$EB4E with the pair of angle bytes at $79C5, $79C9, $79CF,
  // $79D1, $B930, $B932 or $79CD): the vector E (x), A (y) turned by H (cosine) and L (sine), each
  // product over 128 rounded (mul_round): DE = H.E - L.A, HL = L.E + H.A. $EB88 keeps E and A.
  const turn = (pair, x, y) => {
    M[0xEB88] = x & 255; M[0xEB89] = y & 255;
    const c = pair >> 8, s = pair & 255;
    const mr = (a, e) => P.mul_round({ a, e }).hl;
    const de = (mr(c, x) - mr(s, y)) & 0xFFFF;
    const hl = (mr(s, x) + mr(c, y)) & 0xFFFF;
    return { de, hl, hl_: pair };
  };
  for (const [a, name, at] of [[0xEB2A, 'turn_79c5', 0x79C5], [0xEB30, 'turn_79c9', 0x79C9], [0xEB36, 'turn_79cf', 0x79CF],
    [0xEB3C, 'turn_79d1', 0x79D1], [0xEB42, 'turn_b930', 0xB930], [0xEB48, 'turn_b932', 0xB932], [0xEB4E, 'turn_79cd', 0x79CD]]) {
    def(a, name, r => turn(w(at), r.e, r.a));
  }

  // fit8 ($E9CC): HL and DE halved together (signed) until each fits a signed byte less C.
  def(0xE9CC, 'fit8', r => {
    let hl = r.hl, de = r.de;
    const c = r.c & 255;
    const fits = v => ((v >> 8) + (v & 0x80 ? 1 : 0) + c) % 256 === 0;
    const half = v => (v & 0x8000) | (v >> 1);
    while (!fits(hl)) { hl = half(hl); de = half(de); }
    while (!fits(de)) { hl = half(hl); de = half(de); }
    return { hl, de, a: 0, zf: true };
  });

  // The logarithm of a 16-bit size: the top eight bits of it looked up, low byte at $5D00 and
  // high at $5E00, the high byte raised by the place of that top bit.
  const logAt = (l, b) => (M[0x5D00 + l] | ((M[0x5E00 + l] + b) & 255) << 8);
  // the place: from b0 for a high byte of 1 to 15, shifting it down (SRA) while it is not 0 and
  // L down (RR) with what it drops, at most four times; from b16 for 16 and up, doubling until a
  // bit falls out (the first doubling's is lost); for 0, L as it is with b8 (or the bare lookup).
  const logPlace = (hl, b0, b16, b8) => {
    let h = hl >> 8, l = hl & 255;
    if (h === 0) return b8 < 0 ? M[0x5D00 + l] | M[0x5E00 + l] << 8 : logAt(l, b8);
    let b;
    if (h < 0x10) {
      b = b0;
      let cf = h & 1; h >>= 1;
      if (h) {
        l = (l >> 1) | (cf << 7); b++;
        cf = h & 1; h >>= 1;
        if (h) {
          l = (l >> 1) | (cf << 7); b++;
          cf = h & 1; h >>= 1;
          if (h) { l = (l >> 1) | (cf << 7); cf = h & 1; h >>= 1; b++; }
        }
      }
      l = (l >> 1) | (cf << 7);
    } else {
      let v = (hl << 1) & 0xFFFF, cf;
      b = b16;
      v <<= 1; cf = v > 0xFFFF; v &= 0xFFFF;
      if (!cf) {
        b--; v <<= 1; cf = v > 0xFFFF; v &= 0xFFFF;
        if (!cf) { b--; cf = !!(v & 0x8000); v = ((v << 1) & 0xFE00) | (v & 255); }
      }
      l = ((v >> 9) | (cf ? 0x80 : 0)) & 255;
    }
    return logAt(l, b);
  };
  // div_log ($F77D): HL (signed) divided by the number whose logarithm is DE: the difference of
  // the logarithms, its fraction turned back by $5F00 into 1.f and shifted by its whole part
  // (through a JR into a run of doublings, its offset written at $F7E5 or $F806). Below 1, 0;
  // past $7FFF, $3EE4 and carry. The sign put back.
  def(0xF77D, 'div_log', r => {
    let hl = r.hl;
    const neg = !!(hl & 0x8000);
    if (neg) hl = (-hl) & 0xFFFF;
    const d = (logPlace(hl, 9, 0x0F, 8) - r.de) & 0xFFFF;
    if (d & 0x8000) return { hl: 0, a: 0, cf: false, de: r.de };
    const b = d >> 8, f = 0x100 | M[0x5F00 + (d & 255)];
    const sign = v => (neg ? { hl: (-v) & 0xFFFF, cf: false, de: r.de } : { hl: v, cf: false, de: r.de });
    if (b < 8) { M[0xF7E5] = 7 - b; return sign(((f << b) >> 8) & 0xFFFF); }
    if (b >= 0x0F) {
      const q = sign(0x3EE4);
      return { hl: q.hl, cf: true, de: r.de };
    }
    M[0xF806] = 0x0F - b;
    return sign((f << (b - 8)) & 0xFFFF);
  });
  // atan ($E800): the bearing of the vector HL (across), DE (along), a byte to the circle, 0
  // along DE: the smaller over the larger (atan_part) set in its eighth.
  // atan_part ($E844): for HL at least DE, the angle from DE's direction... by the ratio's high
  // byte (divide): 0 gives $20; 1 to 4 count the thresholds of the tables at $E8D3, $E8CD, $E8CA
  // and $E8C8 the low byte is under; 5 and 6 a single threshold; then fixed steps to 0 at $51.
  // Overflow, 0.
  def(0xE844, 'atan_part', r => {
    const q = P.divide({ hl: r.hl, de: r.de });
    if (q.cf) return { a: 0 };
    const d = q.hl >> 8, e = q.hl & 255;
    if (!d) return { a: 0x20 };
    const steps = (b, c, hl) => { for (; b; b--, c++, hl++) if (e >= M[hl]) break; return c; };
    if (d === 1) return { a: steps(0x0D, 0x13, 0xE8D3) };
    if (d === 2) return { a: steps(0x06, 0x0D, 0xE8CD) };
    if (d === 3) return { a: steps(0x03, 0x0A, 0xE8CA) };
    if (d === 4) return { a: steps(0x02, 0x08, 0xE8C8) };
    if (d === 5) return { a: e >= 0x5E ? 7 : 8 };
    if (d === 6) return { a: e >= 0x37 ? 6 : 7 };
    if (d < 9) return { a: 5 };
    if (d < 0x0C) return { a: 4 };
    if (d < 0x10) return { a: 3 };
    if (d < 0x1B) return { a: 2 };
    return { a: d >= 0x51 ? 0 : 1 };
  });
  // atan_eighth ($E834): atan_part of the larger over the smaller, from $40 when HL is the smaller.
  def(0xE834, 'atan_eighth', r => {
    if (r.hl >= r.de) return P.atan_part({ hl: r.hl, de: r.de });
    return { a: (0x40 - P.atan_part({ hl: r.de, de: r.hl }).a) & 255 };
  });
  def(0xE800, 'atan', r => {
    let hl = r.hl, de = r.de;
    const nh = !!(hl & 0x8000), nd = !!(de & 0x8000);
    if (nh) hl = (-hl) & 0xFFFF;
    if (nd) de = (-de) & 0xFFFF;
    const a = P.atan_eighth({ hl, de }).a;
    if (!nh) return { a: nd ? (a + 0x40) & 255 : (0x40 - a) & 255 };
    return { a: nd ? (-a - 0x40) & 255 : (a - 0x40) & 255 };
  });
  // divide ($F733): HL / DE: DE's logarithm (places from 1, 7 and the bare lookup), then div_log.
  def(0xF733, 'divide', r => P.div_log({ hl: r.hl, de: logPlace(r.de, 1, 7, -1) }));

  // mul_a16 ($D219): HL times A over 128, both signed: HL split into a high part (HL x 2's high
  // byte, one more when HL is negative) and a low part (its low seven bits under its sign), each
  // multiplied by the squares (unhalved: twice the product), the high part's halved and the low
  // part's high byte added.
  const twice = (a, e) => (over(a, e) ? sq(e) + sq(a) - sq((a - e) & 255) : sq((a + e) & 255) - sq(a) - sq(e)) & 0xFFFF;
  def(0xD219, 'mul_a16', r => {
    const x = r.hl & 0xFFFF, a = r.a & 255, cf = x >> 15;
    const x2 = (x << 1) & 0xFFFF;
    const hi = ((x2 >> 8) + cf) & 255, lo = ((x2 & 255) >> 1) | (cf << 7);
    const h1 = twice(a, hi), h2 = twice(a, lo);
    const de = ((h1 & 0x8000) | (h1 >> 1)) & 0xFFFF;
    const hl = (((h2 & 0x8000) ? 0xFF00 : 0) | (h2 >> 8)) + de & 0xFFFF;
    return { hl, de, a: (h2 & 0x8000) ? 0xFF : 0, bc: sq(a) };
  });

  // turn_xy ($F190, entered at $F17A, $F180, $F186 with the angle bytes at $79C5, $79C7, $79C9):
  // HL (x) and DE (y) turned by H' (cosine) and L' (sine), the products mul_a16: HL = c.x + s.y,
  // DE = c.y - s.x. $F1AE and $F1B8 keep DE and HL.
  const turn_xy = (pair, x, y) => {
    setw(0xF1AE, y); setw(0xF1B8, x);
    const c = pair >> 8, s = pair & 255, m = (a, v) => P.mul_a16({ a, hl: v }).hl;
    const de = (m(c, y) - m(s, x)) & 0xFFFF;
    const hl = (m(c, x) + m(s, y)) & 0xFFFF;
    return { hl, de };
  };
  for (const [a, name, at] of [[0xF17A, 'turn_xy_79c5', 0x79C5], [0xF180, 'turn_xy_79c7', 0x79C7], [0xF186, 'turn_xy_79c9', 0x79C9]]) {
    def(a, name, r => turn_xy(w(at), r.hl, r.de));
  }
  // view_turn ($F6DD): a point (HL, BC, DE) turned into the view: HL and BC by the heading
  // ($F180); when the view is tilted ($B723 bit 3), DE and the new BC by the pitch ($F17A), then
  // HL and that by the roll ($F186). HL, BC, DE the point turned.
  def(0xF6DD, 'view_turn', r => {
    const q = P.turn_xy_79c7({ hl: r.hl, de: r.bc });
    if (!(M[0xB723] & 8)) return { hl: q.hl, bc: q.de, de: r.de };
    const q2 = P.turn_xy_79c5({ hl: r.de, de: q.de });
    const q3 = P.turn_xy_79c9({ hl: q.hl, de: q2.hl });
    return { hl: q3.hl, de: q3.de, bc: q2.de };
  });
  // view_turn_obj ($F6BB): view_turn, the point halved first and doubled after unless the thing
  // at IX is a big one (bit 5 of its flags), so that it cannot overflow.
  const half = v => (v & 0x8000) | (v >> 1);
  const dbl = v => (v << 1) & 0xFFFF;
  def(0xF6BB, 'view_turn_obj', r => {
    if (M[r.ix] & 0x20) return P.view_turn(r);
    const q = P.view_turn({ hl: half(r.hl), bc: half(r.bc), de: half(r.de) });
    return { hl: dbl(q.hl), bc: dbl(q.bc), de: dbl(q.de) };
  });
  // view_turn16 ($D2A8) and view_turn16_obj ($D286): the same with the 16-bit sines and cosines
  // ($79D7 and $79D9 for the heading, $79D3/$79D5 the pitch, $79DB/$79DD the roll) through
  // turn_b94a.
  const turn16 = (s, c, hl, de) => { setw(0xB94A, w(s)); setw(0xB94C, w(c)); return P.turn_b94a({ hl, de }); };
  def(0xD2A8, 'view_turn16', r => {
    const q = turn16(0x79D7, 0x79D9, r.hl, r.bc);
    if (!(M[0xB723] & 8)) return { hl: q.hl, bc: q.de, de: r.de };
    const q2 = turn16(0x79D3, 0x79D5, r.de, q.de);
    const q3 = turn16(0x79DB, 0x79DD, q.hl, q2.hl);
    return { hl: q3.hl, de: q3.de, bc: q2.de };
  });
  def(0xD286, 'view_turn16_obj', r => {
    if (M[r.ix] & 0x20) return P.view_turn16(r);
    const q = P.view_turn16({ hl: half(r.hl), bc: half(r.bc), de: half(r.de) });
    return { hl: dbl(q.hl), bc: dbl(q.bc), de: dbl(q.de) };
  });
  // view_angles ($F672): the view's angles as byte pairs (trig) and 16-bit sines and cosines:
  // the pitch ($B72C) at $79C5 and $79D3/$79D5, the heading ($B72D, a word) at $79C7 and
  // $79D7/$79D9, the roll ($B72F) at $79C9 and $79DB/$79DD, each turned back (negated).
  def(0xF672, 'view_angles', () => {
    let c = (-M[0xB72C]) & 255;
    setw(0x79C5, P.trig({ a: c }).hl);
    let q = P.sincos_a({ a: c });
    setw(0x79D3, q.hl); setw(0x79D5, q.de);
    const hd = (-w(0xB72D)) & 0xFFFF;
    setw(0x79C7, P.trig_fine({ hl: hd }).hl);
    q = P.sincos16({ hl: hd });
    setw(0x79D7, q.hl); setw(0x79D9, q.de);
    c = (-M[0xB72F]) & 255;
    setw(0x79C9, P.trig({ a: c }).hl);
    q = P.sincos_a({ a: c });
    setw(0x79DB, q.hl); setw(0x79DD, q.de);
    return {};
  });
  // vertex_buffer ($D1F7, $D208): DE the buffer of the thing's turned points, $6A20 or $6A3E,
  // $6A6E or $6A8C by bit 0 of its byte $19; $D203 and $D214 the same in HL.
  def(0xD1F7, 'points_a', r => ({ de: M[at(r.ix, 0x19)] & 1 ? 0x6A6E : 0x6A20 }));
  def(0xD208, 'points_b', r => ({ de: M[at(r.ix, 0x19)] & 1 ? 0x6A8C : 0x6A3E }));
  def(0xD203, 'points_a_hl', r => ({ hl: P.points_a(r).de }));
  def(0xD214, 'points_b_hl', r => ({ hl: P.points_b(r).de }));
};
})(typeof window !== 'undefined' ? window : globalThis);
