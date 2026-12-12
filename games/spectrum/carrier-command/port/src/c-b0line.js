// Bank 0's lines: a line's two ends cut to the view (192 x 96 pixels; the limits are written into
// the code by $FD6D) by halving the line again and again, then drawn (line_swapped, $A37E).
// The Z80 keeps each point's x in BC or DE and its y in the other register set, so the same code
// cuts either coordinate: called after an EXX it works on y. Here a point is [x, y] and a routine
// that cuts "first" and "second" coordinates is given them in that order.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank0line = function (P) {
  const M = P.M, w = P.w;
  const def = (a, name, f) => P.def(a, name, f, 0);
  const sra = v => ((v & 0x8000) | ((v & 0xFFFF) >> 1)) & 0xFFFF;
  const add = (a, b) => (a + b) & 0xFFFF;
  // half a sum, as $FB69 takes it: -1 becomes 0 (INC HL, test, DEC HL)
  const halfRound = s => { const m = sra(s); return (s & 0x8000) && m === 0xFFFF ? 0 : m; };

  // outcode ($FAC6 for two points): bit 0 x past the right limit ($FAD5), bit 1 x negative, bit 2
  // y past the bottom limit ($FAED), bit 3 y negative.
  const code = (x, y) => {
    let c = 0;
    if (x & 0x8000) c |= 2; else if (x > w(0xFAD5)) c |= 1;
    if (y & 0x8000) c |= 8; else if (y > w(0xFAED)) c |= 4;
    return c;
  };
  const codeB = (x, y) => {
    // the second point is tested against $FB07 and $FB1F, which $FD6D writes the same
    let c = 0;
    if (y & 0x8000) c |= 8; else if (y > w(0xFB07)) c |= 4;
    if (x & 0x8000) c |= 2; else if (x > w(0xFB1F)) c |= 1;
    return c;
  };
  def(0xFAC6, 'outcodes', r => {
    r = P.pairs(Object.assign({}, r));
    const h = code(r.bc, r.bc_), l = codeB(r.de, r.de_);
    return { h, l, a: h & l, zf: !(h & l) };
  });

  // The cuts. o is the point outside, i the one inside; each step takes the point halfway between
  // and makes it the new outside or inside point, until the first coordinate is on its limit.
  // cut_low ($FC01): the first coordinate negative, cut to 0.
  const cutLow = (o1, o2, i1, i2) => {
    for (;;) {
      const m2 = sra(add(o2, i2)), s1 = add(o1, i1);
      if (s1 & 0x8000) {
        if (s1 === 0xFFFF) return [0, m2];
        o1 = sra(s1); o2 = m2;
        continue;
      }
      const m1 = sra(s1);
      if (!m1) return [0, m2];
      i1 = m1; i2 = m2;
    }
  };
  // cut_high ($FC37): the first coordinate past the limit L (written at $FC4E), cut to it.
  const cutHigh = (L, o1, o2, i1, i2) => {
    M[0xFC4E] = L;
    for (;;) {
      const m2 = sra(add(o2, i2)), m1 = sra(add(o1, i1));
      if (m1 >> 8) { o1 = m1; o2 = m2; continue; }
      if (m1 === M[0xFC4E]) return [m1, m2];
      if (m1 > M[0xFC4E]) { o1 = m1; o2 = m2; } else { i1 = m1; i2 = m2; }
    }
  };
  // cut_low_high ($FC68): the first coordinate negative and the second past L (written at $FC8A
  // and $FC9C): the point where the line meets either edge.
  const cutLowHigh = (L, o1, o2, i1, i2) => {
    M[0xFC8A] = L; M[0xFC9C] = L;
    for (;;) {
      const s1 = add(o1, i1);
      let m1;
      if (s1 & 0x8000) {
        if (s1 !== 0xFFFF) { o1 = sra(s1); o2 = sra(add(o2, i2)); continue; }
        m1 = 0;
      } else m1 = sra(s1);
      const m2 = sra(add(o2, i2));
      if (m2 >> 8) { o1 = m1; o2 = m2; continue; }
      if (!m1) {
        if (m2 <= M[0xFC8A]) return [m1, m2];
        o1 = m1; o2 = m2; continue;
      }
      if (m2 === M[0xFC9C]) return [m1, m2];
      if (m2 > M[0xFC9C]) { o1 = m1; o2 = m2; } else { i1 = m1; i2 = m2; }
    }
  };
  // cut_high_high ($FCC3): both coordinates past their limits ($FCCE for the first, $FCDF and $FCF1
  // for the second).
  const cutHighHigh = (o1, o2, i1, i2) => {
    for (;;) {
      const m1 = sra(add(o1, i1)), m2 = sra(add(o2, i2));
      if (m1 >> 8 || m1 > M[0xFCCE]) { o1 = m1; o2 = m2; continue; }
      if (m2 >> 8) { o1 = m1; o2 = m2; continue; }
      if (m1 === M[0xFCCE]) {
        if (m2 <= M[0xFCDF]) return [m1, m2];
        o1 = m1; o2 = m2; continue;
      }
      if (m2 === M[0xFCF1]) return [m1, m2];
      if (m2 > M[0xFCF1]) { o1 = m1; o2 = m2; } else { i1 = m1; i2 = m2; }
    }
  };
  // cut_low_low ($FD10): both coordinates negative. Where the first's sum is negative, the test of
  // the second's sum (JP P after ADD HL,DE, which leaves the sign flag alone) reads the sign of the
  // first's low byte instead: it matters only when the second's sum is -1.
  const cutLowLow = (o1, o2, i1, i2) => {
    for (;;) {
      const s1 = add(o1, i1);
      let m1;
      if (s1 & 0x8000) {
        if (s1 !== 0xFFFF) {
          m1 = sra(s1);
          const s2 = add(o2, i2);
          const m2 = (m1 & 0x80) && s2 === 0xFFFF ? 0 : sra(s2);
          o1 = m1; o2 = m2; continue;
        }
        m1 = 0;
      } else {
        m1 = sra(s1);
        if (m1) {
          const s2 = add(o2, i2);
          if (s2 & 0x8000) {
            if (s2 === 0xFFFF) return [m1, 0];
            o1 = m1; o2 = sra(s2); continue;
          }
          if (!s2) return [m1, 0];
          i1 = m1; i2 = sra(s2); continue;
        }
      }
      const s2 = add(o2, i2);
      if (s2 & 0x8000) {
        if (s2 === 0xFFFF) return [0, 0];
        o1 = 0; o2 = sra(s2); continue;
      }
      return [0, sra(s2)];
    }
  };
  // cut_point ($FBB2): the outside point o cut toward the inside point i, by which edges it is
  // past. Gives [x, y].
  const cutPoint = (o, i) => {
    const [x, y] = o, X = 0, Y = 1;
    const yx = r => [r[1], r[0]];
    if (x & 0x8000) {
      if (y & 0x8000) return yx(cutLowLow(y, x, i[Y], i[X]));
      if (y >> 8 || y > M[0xFBDD]) return cutLowHigh(M[0xFBE3], x, y, i[X], i[Y]);
      return cutLow(x, y, i[X], i[Y]);
    }
    if (x >> 8 || x > M[0xFBBB]) {
      if (y & 0x8000) return yx(cutLowHigh(M[0xFC67], y, x, i[Y], i[X]));
      if (y >> 8 || y > M[0xFBCB]) return yx(cutHighHigh(y, x, i[Y], i[X]));
      return cutHigh(M[0xFBF4], x, y, i[X], i[Y]);
    }
    if (y & 0x8000) return yx(cutLow(y, x, i[Y], i[X]));
    return yx(cutHigh(M[0xFC36], y, x, i[Y], i[X]));
  };
  // inside_point ($FB69): for a line with both ends outside, a point on it inside the view, by
  // halving: the half that is not wholly past one edge is kept. Null when it all is.
  const insidePoint = (p1, p2) => {
    for (;;) {
      const m = [halfRound(add(p2[0], p1[0])), halfRound(add(p2[1], p1[1]))];
      const cm = codeB(m[0], m[1]);
      if (code(p1[0], p1[1]) & cm) {
        p1 = p2;
        if (code(p1[0], p1[1]) & cm) return null;
      }
      p2 = m;
      if (!cm) return m;
    }
  };
  const pack = p => (p[1] & 255) << 8 | (p[0] & 255);

  // clip_line ($FA96): the line from (BC, BC') to (DE, DE') cut to the view. Zero flag when some
  // of it shows, with its ends in HL and DE (H and D the y, L and E the x).
  def(0xFA96, 'clip_line', r => {
    r = P.pairs(Object.assign({}, r));
    let p1 = [r.bc, r.bc_], p2 = [r.de, r.de_];
    const h = code(p1[0], p1[1]), l = codeB(p2[0], p2[1]);
    if (h & l) return { zf: false, h, l, a: h & l };
    if (!(h | l)) return { zf: true, a: 0, hl: pack(p1), de: pack(p2) };
    if (h && l) {
      const m = insidePoint(p1, p2);
      if (!m) return { zf: false };
      const A = cutPoint(p2, m), B = cutPoint(p1, A);
      return { zf: true, a: 0, hl: pack(B), de: pack(A) };
    }
    if (!h) [p1, p2] = [p2, p1];
    return { zf: true, a: 0, hl: pack(cutPoint(p1, p2)), de: pack(p2) };
  });
  // clipped_line ($FA8F): the same, and drawn.
  def(0xFA8F, 'clipped_line', r => {
    const q = P.clip_line(r);
    if (q.zf) P.line_swapped({ hl: q.hl, de: q.de });
    return q;
  });
  // view_limits ($FD6D, $FD70 with HL): the limits the cutting tests, x L and y H, written into its
  // code; $FD6D the whole view, $BF and $5F.
  const limits = hl => {
    const l = hl & 255, h = hl >> 8;
    for (const a of [0xFBBB, 0xFBF4, 0xFC67, 0xFCDF, 0xFCF1, 0xFAD5, 0xFB1F]) M[a] = l;
    for (const a of [0xFBCB, 0xFBDD, 0xFBE3, 0xFC36, 0xFCCE, 0xFAED, 0xFB07]) M[a] = h;
    return { a: h, hl };
  };
  def(0xFD6D, 'view_limits', () => limits(0x5FBF));
  def(0xFD70, 'view_limits_hl', r => limits(P.pairs(Object.assign({}, r)).hl));
};
})(typeof window !== 'undefined' ? window : globalThis);
