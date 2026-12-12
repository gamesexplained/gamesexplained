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
  // turn_b94a ($EAFF): HL, DE turned by the pair of words at $B94A and $B94C: HL = HL x [$B94C] -
  // DE x [$B94A], DE = HL x [$B94A] + DE x [$B94C] (mul16).
  def(0xEAFF, 'turn_b94a', r => {
    const m = (a, b) => P.mul16({ hl: a, de: b }).hl;
    const a1 = m(r.de, w(0xB94A)), b1 = m(r.hl, w(0xB94C));
    const a2 = m(r.hl, w(0xB94A)), b2 = m(r.de, w(0xB94C));
    return { hl: (b1 - a1) & 0xFFFF, de: (a2 + b2) & 0xFFFF };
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
    if (d & 0x8000) return { hl: 0, a: 0, cf: false };
    const b = d >> 8, f = 0x100 | M[0x5F00 + (d & 255)];
    const sign = v => (neg ? { hl: (-v) & 0xFFFF, cf: false } : { hl: v, cf: false });
    if (b < 8) { M[0xF7E5] = 7 - b; return sign(((f << b) >> 8) & 0xFFFF); }
    if (b >= 0x0F) {
      const q = sign(0x3EE4);
      return { hl: q.hl, cf: true };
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
};
})(typeof window !== 'undefined' ? window : globalThis);
