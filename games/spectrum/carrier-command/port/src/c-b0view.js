// Bank 0's things in the view: each of the 24 things tested against the view (in range, near
// enough, in front, inside the sides), turned into the view's space, put on the radar, and sorted
// by depth into a tree ($7900); then drawn from the tree, farthest first.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank0view = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 0);
  const at = (ix, k) => (ix + k) & 0xFFFF;
  const sra = v => ((v & 0x8000) | ((v & 0xFFFF) >> 1)) & 0xFFFF;
  const sra8 = a => ((a & 0x80) | (a >> 1)) & 255;
  const sq = n => M[0x5B00 | n] | M[0x5C00 | n] << 8;
  // a 24-bit difference that fits in 16 bits (signed): the high byte copies the sign
  const fits = (hl, a) => (hl & 0x8000 ? a === 0xFF : a === 0);
  const diff24 = (lo, hi, lo2, hi2) => {
    const d = lo - lo2, hl = d & 0xFFFF, a = (hi - hi2 - (d < 0 ? 1 : 0)) & 255;
    return { hl, a };
  };

  // in_range ($C55C): the thing at IX against the view's place ($B724 x, $B729 z, $B727 height):
  // carry when it is too far. Within 16 bits each way, bit 7 of its flags is set; its distance's
  // square (from the squares at $5B00, by the high bytes) times 4, when below $C200, gives its
  // scale ($0E) and sets bit 6, and bit 5 when the scale is below $2F. Gives the distances in the
  // other register set: x in HL', height in DE', z in BC'.
  def(0xC55C, 'in_range', r => {
    const ix = r.ix;
    const X = diff24(w(at(ix, 1)), M[at(ix, 3)], w(0xB724), M[0xB726]);
    if (!fits(X.hl, X.a)) return { cf: true };
    const Z = diff24(w(at(ix, 6)), M[at(ix, 8)], w(0xB729), M[0xB72B]);
    if (!fits(Z.hl, Z.a)) return { cf: true };
    M[ix] |= 0x80;
    let s = sq(Z.hl >> 8) + sq(X.hl >> 8);
    if (s > 0xFFFF) return { cf: true };
    s *= 2; if (s > 0xFFFF) return { cf: true };
    s *= 2; if (s > 0xFFFF) return { cf: true };
    const a = s >> 8;
    if (a >= 0xC2) return { cf: true };
    M[ix] |= 0x40;
    if (a < 0x2F) M[ix] |= 0x20;
    M[at(ix, 0x0E)] = a;
    const dy = (w(0xB727) - w(at(ix, 4))) & 0xFFFF;
    return { cf: false, a, hl_: X.hl, de_: dy, bc_: Z.hl };
  });
  // near ($C4FA): whether the thing is near enough to draw, by its scale C against E (to come
  // near) and D (to stay near): bit 2 of its flags remembers which. Carry when near.
  def(0xC4FA, 'near', r => {
    const ix = r.ix, c = r.c, d = r.d, e = r.e;
    if (!(M[ix] & 4)) {
      if (c >= e) return { cf: false };
      M[ix] |= 4; return { cf: true };
    }
    if (d >= c) return { cf: true };
    M[ix] &= ~4; return { cf: false };
  });
  // thing_in_view ($C511): a point (DE across, BC ahead) inside the view's sides, which widen ahead of
  // it by 3/8 of the depth plus HL's low 15 bits ($C54D) and halve. With HL's bit 7 set, a point
  // must also be beyond the near limit $B735; without, behind is allowed back to -HL. Carry when
  // it is inside.
  def(0xC511, 'thing_in_view', r => {
    const big = r.hl & 0x8000, h = r.hl & 0x7FFF, bc = r.bc & 0xFFFF;
    setw(0xC54D, h);
    if (big) {
      if (bc & 0x8000) return { cf: false };
      if (w(0xB735) >= bc) return { cf: false };
    } else if (bc & 0x8000 && h + bc <= 0xFFFF) return { cf: false };
    let de = r.de & 0x8000 ? (-r.de) & 0xFFFF : r.de & 0xFFFF;
    if (de & 0x4000) return { cf: false };
    de >>= 1;
    const q = sra(sra(bc));
    const hl = sra((sra(q) + q + w(0xC54D)) & 0xFFFF);
    return { cf: !((hl - de) & 0x8000) };
  });

  // radar_dot ($E79A): the thing on the radar (40 x 40 dots at $FF38, 5 bytes a row), by its x
  // and depth in the view's space ($10, $14: the high bytes, halved unless the radar's range at
  // $B900 is short); debris is left off, and our own carrier is the bit at $FF9E.
  def(0xE79A, 'radar_dot', r => {
    const ix = r.ix, kind = M[at(ix, 0x0D)];
    if (kind === 8) return {};
    if (kind === 1 && !(M[at(ix, 0x19)] & 1)) { M[0xFF9E] |= 8; return {}; }
    M[0xB966] = 1;
    const shortRange = M[0xB900] & 1;
    let a = M[at(ix, 0x10)];
    if (!shortRange) a = sra8(a);
    a = (a + 0x14) & 255;
    if (a >= 0x28) return {};
    const c = a, d = (a >> 3) & 7;
    a = M[at(ix, 0x14)];
    if (!shortRange) a = sra8(a);
    a = (-((a - 0x14) & 255)) & 255;
    if (a >= 0x28) return {};
    const e = (a * 5 + d + 0x38) & 255;
    M[0xFF00 | e] |= M[0x6E20 + (c & 7)];
    return {};
  });
  // radar_clear ($E6F8; $E6F2 first leaves it alone on the radar's page, 5): the radar's dots
  // cleared when some were drawn ($B966).
  def(0xE6F8, 'radar_clear', () => {
    if (!M[0xB966]) return {};
    M[0xB966] = 0;
    M.fill(0, 0xFF38, 0x10000);
    return {};
  });
  def(0xE6F2, 'radar_clear_off_page', () => (M[0xB755] === 5 ? {} : P.radar_clear()));
  // radar_static ($B069): a damaged radar ($BB01 below 50) gets 200 bytes from a random place in
  // $C000-$C3FF, the program of the bank paged in, as its picture.
  P.def(0xB069, 'radar_static', () => {
    const a = P.random({}).a & 255;
    const hl = (0xC0 | (a & 3)) << 8 | a;
    for (let k = 0; k < 0xC8; k++) M[0xFF38 + k] = M[hl + k];
    return { a };
  });
  // radar_draw ($E70F): on the radar's page (5): static when damaged, the land map at $FEFC
  // ORed on, the frame's sides and the carrier's mark ($FF33 up, upside down) added, its
  // corners rounded, and the 40 rows copied to the screen at $5023.
  def(0xE70F, 'radar_draw', () => {
    if (M[0xB755] !== 5) return {};
    if (M[0xBB01] < 0x32) P.radar_static({});
    let hl = 0xFEFC, de = 0xFF38;
    for (let b = 0x3C; b; b--) { M[de] |= M[hl]; de = (de & 0xFF00) | ((de + 1) & 255); hl = (hl + 1) & 0xFFFF; }
    hl = 0xFF00 | ((de + 4) & 255);
    for (let a = 0x10; a; a--) {
      M[hl] |= 1;
      [hl, de] = [de, hl];
      M[hl] |= 0x80;
      hl = (hl + 9) & 0xFFFF; de = (de + 1) & 0xFFFF;
    }
    hl = 0xFF33;
    for (let c = 0x0C; c; c--) {
      for (let b = 5; b; b--) { M[de] |= M[hl]; de = (de & 0xFF00) | ((de + 1) & 255); hl = (hl + 1) & 0xFFFF; }
      hl = (hl - 10) & 0xFFFF;
    }
    for (const a of [0xFF3D, 0xFF42, 0xFFF1, 0xFFF6]) M[a] = 0x9F;
    for (const a of [0xFF41, 0xFF46, 0xFFF5, 0xFFFA]) M[a] = 0xF9;
    hl = 0xFF38; de = 0x5023;
    for (let k = 5; k; k--) {
      for (let b = 8; b; b--) {
        // through store: the interrupt draws the pointer on the screen, and a byte here may get
        // the value the pointer left
        for (let n = 0; n < 5; n++) P.store((de + n) & 0xFFFF, M[(hl + n) & 0xFFFF]);
        hl = (hl + 5) & 0xFFFF;
        de = (de + 0x100) & 0xFFFF;
      }
      de = (de + 0xF820) & 0xFFFF;
    }
    return {};
  });

  // sort_start ($C5D8): the tree emptied: the next entry at $7900, none counted ($B722).
  def(0xC5D8, 'sort_start', () => { setw(0xC62A, 0x7900); M[0xB722] = 0; return {}; });
  // sort_insert ($C5E3): the thing at IX put in the tree by the depth in HL: an entry of six
  // bytes (depth, the link to nearer things, the link to farther ones, IX), hung below the first
  // empty link on the way down from the root. 24 at most.
  def(0xC5E3, 'sort_insert', r => {
    if (M[0xB722] === 0x18) return {};
    const key = r.hl & 0xFFFF, p = w(0xC62A);
    setw(0xC628, p);
    const put = (k, v) => { M[(p & 0xFF00) | ((p + k) & 255)] = v & 255; };
    put(0, key); put(1, key >> 8); put(2, 0); put(3, 0); put(4, r.ix); put(5, r.ix >> 8);
    setw(0xC62A, (p & 0xFF00) | ((p + 6) & 255));
    const n = M[0xB722];
    M[0xB722] = (n + 1) & 255;
    if (!n) return {};
    let node = 0x7900;
    for (;;) {
      const link = w(node) >= key ? node + 2 : node + 3;
      if (!M[link]) { M[link] = M[0xC628]; return {}; }
      node = 0x7900 | M[link];
    }
  });

  // objects ($C004): the 24 things at $BD00 (32 bytes each), their per-frame flags (bits 5-7)
  // cleared, each one in use and not hidden: islands, the carriers, guns, the command centres and
  // buildings (kinds 0-6) drawn by their own routines ($C04E) when in range or always (flag bit
  // 4); the rest near enough, turned into the view's space ($0F-$14), put on the radar, and when
  // in view sorted by depth. A low thing (below $60) near our carrier is meant to be sorted as
  // behind it ($334 farther) or, when the view is from the carrier's deck ($B96F), in front; the
  // test of near (within $320, the larger distance plus half the smaller) takes the thing's own
  // z word ($06) for the x distance, because the register that held it was reused.
  // Then the tree is drawn ($C65F).
  def(0xC004, 'objects', () => {
    P.sort_start({});
    M[0xB902] = 0;
    for (let b = 0x18, ix = 0xBD00; b; b--, ix += 0x20) {
      const f = M[ix] & 0x1F;
      M[ix] = f;
      if (!(f & 1) || (f & 2)) continue;
      const kind = M[at(ix, 0x0D)];
      if (f & 0x10) { P.dispatch({ hl: 0xC04E, a: kind, ix, b }); continue; }
      const q = P.in_range({ ix });
      if (q.cf) { if (!M[at(ix, 0x0D)]) P.radar_clear({}); continue; }
      const regs = { ix, b, c: q.a, hl_: q.hl_, de_: q.de_, bc_: q.bc_ };
      if (kind < 8) { P.dispatch(Object.assign({ hl: 0xC04E, a: kind }, regs)); continue; }
      if (!P.near({ ix, c: q.a, d: 0x2F, e: 0x2D }).cf) continue;
      const t = P.view_turn_obj({ ix, hl: q.hl_, de: q.de_, bc: q.bc_ });
      setw(at(ix, 0x0F), t.hl); setw(at(ix, 0x11), t.de); setw(at(ix, 0x13), t.bc);
      P.radar_dot({ ix });
      const z = t.bc & 0xFFFF;
      if (!P.thing_in_view({ hl: 0x8096, de: t.hl, bc: z }).cf) continue;
      let key = z;
      if (w(at(ix, 4)) < 0x60) {
        const X = diff24(w(0xBD21), M[0xBD23], w(at(ix, 1)), M[at(ix, 3)]);
        const Z = diff24(w(0xBD26), M[0xBD28], w(at(ix, 6)), M[at(ix, 8)]);
        const small = v => (v.hl & 0xFC00) === 0 || (v.hl & 0xFC00) === 0xFC00;
        if (fits(X.hl, X.a) && small(X) && fits(Z.hl, Z.a) && small(Z)) {
          const abs = v => (v & 0x8000 ? (-v) & 0xFFFF : v);
          // the x distance was in DE, but DE was loaded with the thing's z (its low word) for
          // the z distance: that is what the game measures
          const ax = abs(w(at(ix, 6))), az = abs(Z.hl);
          const [mn, mx] = az < ax ? [az, ax] : [ax, az];
          if ((mn >> 1) + mx < 0x320) {
            if (!M[0xB96F]) key = (0x334 + z) & 0xFFFF;
            else if (w(0xBB3E) >= z) {
              const v = (0xFCCC + z) & 0xFFFF;
              key = v & 0x8000 ? 1 : v;
            }
          }
        }
      }
      P.sort_insert({ hl: key, ix });
    }
    return P.jump(0xC65F, {});
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
