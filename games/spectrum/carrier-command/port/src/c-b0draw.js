// Bank 0's drawers: the island under the view, the things on it (guns, command centres and
// buildings, placed along its axes), the carriers, and every other thing by its shape; the
// sorted things drawn farthest first.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank0draw = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 0);
  const at = (p, d) => (p + d) & 0xFFFF;
  const sra = v => ((v & 0x8000) | ((v & 0xFFFF) >> 1)) & 0xFFFF;
  const add = (a, b) => (a + b) & 0xFFFF;
  const sub = (a, b) => (a - b) & 0xFFFF;
  const copy = (from, to, n) => { for (let k = 0; k < n; k++) M[(to + k) & 0xFFFF] = M[(from + k) & 0xFFFF]; };
  // a depth to sort by: below 0 sorted as 1
  const depth = z => (z & 0x8000 ? 1 : z);
  // the minus the Z80 makes after an ADD of the same word (box_upright's)
  const minus = (m, v) => (m - v - (m + v > 0xFFFF ? 1 : 0)) & 0xFFFF;

  // island_frame ($EBC9): the island's square, its four corners at $78E4 (the count, 4, at $79BC)
  // round the middle $79BF: its two axes are 62 times the sine and cosine of the view's heading
  // (less an eighth of a turn), turned by the view's pitch and roll when it is tilted. The axes
  // and their opposites are kept at $799C-$79B3, and their cross product, the way up, at $7996
  // (flat: 0, -$3C0, 0). $EC71 and $EC75 keep the sine and cosine.
  def(0xEBC9, 'island_frame', () => {
    M[0x79BC] = 4;
    const t = P.sincos16({ hl: add(w(0xB72D), 0x2000) });
    const C = P.mul_a16({ hl: sra(t.de), a: 0x3E }).hl;
    setw(0xEC75, C);
    const S = P.mul_a16({ hl: sra(t.hl), a: 0x3E }).hl;
    setw(0xEC71, S);
    const X = w(0x79BF), Y = w(0x79C1), Z = w(0x79C3);
    if (!(M[0xB723] & 8)) {
      setw(0x79A0, S); setw(0x79A2, S);
      setw(0x78E8, add(Z, S)); setw(0x78F4, sub(Z, S));
      setw(0x79AC, (-S) & 0xFFFF); setw(0x79AE, (-S) & 0xFFFF);
      setw(0x78EA, add(X, S)); setw(0x78F6, sub(X, S));
      setw(0x799C, C); setw(0x79B2, C);
      setw(0x78E4, add(X, C)); setw(0x78F0, sub(X, C));
      setw(0x79A8, (-C) & 0xFFFF); setw(0x79A6, (-C) & 0xFFFF);
      setw(0x78FA, add(Z, C)); setw(0x78EE, sub(Z, C));
      for (const a of [0x799E, 0x79A4, 0x79AA, 0x79B0, 0x7996, 0x799A]) setw(a, 0);
      for (const a of [0x78E6, 0x78EC, 0x78F2, 0x78F8]) setw(a, Y);
      setw(0x7998, 0xFC40);
      return {};
    }
    const turn = (s, c, hl, de) => { setw(0xB94A, w(s)); setw(0xB94C, w(c)); return P.turn_b94a({ hl, de }); };
    const e1 = turn(0x79D3, 0x79D5, 0, S);
    setw(0x79A0, e1.de); setw(0x78E8, add(Z, e1.de)); setw(0x78F4, minus(Z, e1.de));
    const e2 = turn(0x79DB, 0x79DD, C, e1.hl);
    setw(0x799C, e2.hl); setw(0x799E, e2.de);
    setw(0x78E4, add(X, e2.hl)); setw(0x78F0, minus(X, e2.hl));
    setw(0x78E6, add(Y, e2.de)); setw(0x78F2, minus(Y, e2.de));
    const e3 = turn(0x79D3, 0x79D5, 0, (-w(0xEC75)) & 0xFFFF);
    setw(0x79A6, e3.de); setw(0x78EE, add(Z, e3.de)); setw(0x78FA, minus(Z, e3.de));
    const e4 = turn(0x79DB, 0x79DD, w(0xEC71), e3.hl);
    setw(0x79A2, e4.hl); setw(0x79A4, e4.de);
    setw(0x78EA, add(X, e4.hl)); setw(0x78F6, minus(X, e4.hl));
    setw(0x78EC, add(Y, e4.de)); setw(0x78F8, minus(Y, e4.de));
    for (let k = 0; k < 12; k += 2) setw(0x79A8 + k, (-w(0x799C + k)) & 0xFFFF);
    const m = (a, b) => P.mul16({ hl: w(a), de: w(b) }).hl;
    setw(0x7996, sub(m(0x79A0, 0x79A4), m(0x799E, 0x79A6)));
    setw(0x7998, sub(m(0x79A6, 0x799C), m(0x79A0, 0x79A2)));
    setw(0x799A, sub(m(0x799E, 0x79A2), m(0x799C, 0x79A4)));
    return {};
  });

  // radar_island ($E638): on the radar's page (5), the island's square drawn small (the high
  // bytes of its corners' x and z, halved unless the range is short, about the radar's middle,
  // 20, 20) into the view's buffer cut to a 40 by 40 window, then copied to the radar at $FF38
  // and cleared from the buffer. Copied, not merged: each island drawn replaces the one before.
  def(0xE638, 'radar_island', () => {
    if (M[0xB755] !== 5) return {};
    M[0xB966] = 5;
    P.view_limits_hl({ hl: 0x2727 });
    const hb = a => { let v = M[a]; if (!(M[0xB900] & 1)) v = (v & 0x80) | (v >> 1); return v & 0x80 ? v - 256 : v; };
    let px = (0x14 + hb(0x78F7)) & 0xFFFF, py = (0x14 - hb(0x78FB)) & 0xFFFF;
    for (let k = 0; k < 4; k++) {
      const x = (0x14 + hb(0x78E5 + 6 * k)) & 0xFFFF, y = (0x14 - hb(0x78E9 + 6 * k)) & 0xFFFF;
      P.clipped_line({ bc: px, de: x, bc_: py, de_: y });
      px = x; py = y;
    }
    for (let row = 0, e = 0x38; row < 40; row++) {
      for (let k = 0; k < 5; k++, e++) { const a = 0x6000 + 24 * row + k; M[0xFF00 | (e & 255)] = M[a]; M[a] = 0; }
    }
    return P.view_limits({});
  });

  // carrier_frame ($F334, $F3E8): the carrier's hull, eight corners at $78CC, 13 times half the
  // sine and cosine of its heading (in BC, kept at $F3F1) each way from its middle, $30 up and
  // down, turned by the view's pitch and roll when it is tilted ($F477 and $F4A2 keep the first
  // products). The second half's angle takes the carry the last turn left.
  def(0xF334, 'carrier_frame', r => {
    const bc = r.bc & 0xFFFF;
    setw(0xF3F1, bc);
    const t = P.sincos16({ hl: sub(add(w(0xB72D), 0x3000), bc) });
    const C13 = P.mul_a16({ hl: sra(t.de), a: 0x0D }).hl;
    setw(0xF4A2, C13);
    const S13 = P.mul_a16({ hl: sra(t.hl), a: 0x0D }).hl;
    setw(0xF477, S13);
    const turn = (s, c, hl, de) => { setw(0xB94A, w(s)); setw(0xB94C, w(c)); return P.turn_b94a({ hl, de }); };
    let cf = false;
    if (!(M[0xB723] & 8)) {
      setw(0x78D0, S13); setw(0x78E8, S13); setw(0x78DC, -S13); setw(0x78F4, -S13);
      setw(0x78CC, C13); setw(0x78E4, C13); setw(0x78D8, -C13); setw(0x78F0, -C13);
      for (const a of [0x78E6, 0x78EC, 0x78F2, 0x78F8]) setw(a, 0xFFD0);
      for (const a of [0x78CE, 0x78D4, 0x78DA, 0x78E0]) setw(a, 0x0030);
    } else {
      const a1 = turn(0x79D3, 0x79D5, 0x30, S13);
      setw(0x78D0, a1.de); setw(0x78F4, -a1.de);
      const a2 = turn(0x79DB, 0x79DD, C13, a1.hl);
      setw(0x78CC, a2.hl); setw(0x78F0, -a2.hl); setw(0x78CE, a2.de); setw(0x78F2, -a2.de);
      cf = a2.cf;
    }
    return P.carrier_frame_b({ cf });
  });
  def(0xF3E8, 'carrier_frame_b', r => {
    const t = P.sincos16({ hl: sub(sub(w(0xB72D), 0x3000 + (r.cf ? 1 : 0)), w(0xF3F1)) });
    const C13 = P.mul_a16({ hl: sra(t.de), a: 0x0D }).hl;
    const S13 = P.mul_a16({ hl: sra(t.hl), a: 0x0D }).hl;
    if (!(M[0xB723] & 8)) {
      setw(0x78D6, S13); setw(0x78EE, S13); setw(0x78E2, -S13); setw(0x78FA, -S13);
      setw(0x78D2, C13); setw(0x78EA, C13); setw(0x78DE, -C13); setw(0x78F6, -C13);
      return {};
    }
    const turn = (s, c, hl, de) => { setw(0xB94A, w(s)); setw(0xB94C, w(c)); return P.turn_b94a({ hl, de }); };
    const b1 = turn(0x79D3, 0x79D5, 0x30, S13);
    setw(0x78D6, b1.de); setw(0x78FA, -b1.de);
    const b2 = turn(0x79DB, 0x79DD, C13, b1.hl);
    setw(0x78D2, b2.hl); setw(0x78F6, -b2.hl); setw(0x78D4, b2.de); setw(0x78F8, -b2.de);
    const b3 = turn(0x79D3, 0x79D5, 0xFFD0, w(0xF477));
    setw(0x78E8, b3.de); setw(0x78DC, -b3.de);
    const b4 = turn(0x79DB, 0x79DD, w(0xF4A2), b3.hl);
    setw(0x78E4, b4.hl); setw(0x78D8, -b4.hl); setw(0x78E6, b4.de); setw(0x78DA, -b4.de);
    for (let k = 0; k < 6; k += 2) {
      const d = sub(w(0x78E4 + k), w(0x78CC + k));
      setw(0x78EA + k, add(w(0x78D2 + k), d));
      setw(0x78DE + k, sub(w(0x78F6 + k), d));
    }
    return {};
  });

  // view_static ($EB8A): looking through a Manta's ($0F) or a Walrus's ($14) camera, a picture
  // broken by damage: when the bit for this craft in $B97E (Mantas) or $B97F (Walruses) is set,
  // noise from the bytes at $C0xx (each ANDed with itself shifted) is ORed over the whole view,
  // and both bytes cleared.
  def(0xEB8A, 'view_static', () => {
    const s = M[0xB755];
    let hl;
    if (s === 0x0F) hl = 0xB97E; else if (s === 0x14) hl = 0xB97F; else return {};
    let b = M[at(w(0xB8F9), 0x19)] & 3, a = M[hl], cf = 0;
    do { const out = a & 1; a = (a >> 1) | (cf << 7); cf = out; b = (b - 1) & 255; } while (b);
    if (!cf) return {};
    const q = P.random({});
    let l = q.a, c = q.cf ? 1 : 0;
    for (let d = 0x6000; d < 0x6900; d++) {
      const v = M[0xC000 | l];
      M[d] |= ((v >> 1) | (c << 7)) & v;
      c = 0;
      l = (l + 1) & 255;
    }
    M[0xB97E] = 0; M[0xB97F] = 0;
    return {};
  });

  // island_draw ($C12E, kind 0): an island near enough (hysteresis $BE/$C1 on its scale, kept at
  // $C20B) turned into the view ($79B4 and $79BF its middle), on the radar's page drawn there
  // even when out of view; in view ($B902 set), its square filled (cut at the near limit when it
  // is nearer than $1004), its outline drawn along the edges that are not the view's border,
  // and a base on it ($B95A, bit 5 of its byte 3) drawn as two faces, its walls raised by
  // eighths while it is being built (bits 0-3 of byte 5, bit 7 when finished, bit 6 hidden).
  def(0xC12E, 'island_draw', r => {
    const ix = r.ix;
    M[0xC20B] = r.c & 255;
    if (!P.near({ ix, c: r.c, d: 0xC1, e: 0xBE }).cf) return P.radar_clear({});
    const t = P.view_turn16_obj({ ix, hl: r.hl_, de: r.de_, bc: r.bc_ });
    setw(0x79B4, t.hl); setw(0x79BF, t.hl); setw(0x79B8, t.bc); setw(0x79C3, t.bc); setw(0x79B6, t.de); setw(0x79C1, t.de);
    if (!P.thing_in_view({ hl: 0x1388, de: t.hl, bc: t.bc }).cf) {
      if (M[0xB755] !== 5) return {};
      P.island_frame({});
      return P.radar_island({});
    }
    M[0xB902] = 1;
    const z = w(0x79B8), near = z & 0x8000 ? true : z < 0x1004;
    P.island_frame({});
    P.radar_island({});
    if (near) { P.cut_near({ ix: 0x78E4, iy: 0x7800 }); if (!M[0x79BC]) return {}; } else copy(0x78E4, 0x7800, 24);
    P.project({});
    M[0x79BA] = 5;
    if (P.draw_poly({}).zf) return {};
    const n = M[0x79BC];
    let de = w(0x8200 | ((2 * (n - 1)) & 255)) & 0x7FFF;
    let p = 0x8200, b = n;
    do {
      const hl = w(p) & 0x7FFF;
      p += 2;
      const h = hl >> 8, l = hl & 255, d = de >> 8, e = de & 255;
      const edge = !(l | e) || !(d | h) || (d === h && d === 0x5F) || (e === l && e === 0xBF);
      if (!edge) P.line_swapped({ hl, de });
      de = hl;
      b = (b - 1) & 255;
    } while (b);
    const iy = w(0xB95A);
    if (!(M[at(iy, 3)] & 0x20)) return {};
    const m = M[at(iy, 5)];
    if (m & 0x40) return {};
    if (M[0xC20B] >= 0x5E) return {};
    M.fill(0, 0x78DE, 0x78E4);
    M[0x78E4] = 0;
    copy(0x799C, 0x78E4, 24);
    P.vertices({ ix: 0xC2D0 });
    if (!(m & 0x80)) {
      const c = m >> 1;
      for (let k = 0; k < 6; k += 2) {
        const p0 = 0x783C + k;
        let d = sra(sra(sra(sub(w(p0 + 6), w(p0)))));
        let sum = 0;
        if (c & 1) sum = add(sum, d);
        d = (d << 1) & 0xFFFF;
        if (c & 2) sum = add(sum, d);
        d = (d << 1) & 0xFFFF;
        if (c & 4) sum = add(sum, d);
        setw(p0 + 6, add(w(p0), sum));
        setw(p0 + 0x0C, add(w(p0 + 0x12), sum));
      }
    }
    M[0x79BC] = 7;
    P.translate({ ix: 0x783C, iy: 0x783C, a: 7 });
    for (const q of [0x783C, 0x784E]) {
      M[0x79BC] = 4;
      if (near) { P.cut_near({ ix: q, iy: 0x7800 }); if (!M[0x79BC]) continue; } else copy(q, 0x7800, 24);
      P.project({});
      M[0x79BA] = 4;
      P.draw_poly({});
    }
    return {};
  });

  // The things on an island, placed along its axes from the island's middle ($79B4, $79B8), each
  // put on the radar and, when the island is in view and it is too, sorted by its depth (kept at
  // $BB3E on, by kind, for the drawers' choice of detail):
  // gun_sort ($C2FA, kind 2): half the first axis back.
  def(0xC2FA, 'gun_sort', r => {
    const ix = r.ix;
    const z = add(sra(w(0x79AC)), w(0x79B8));
    setw(0xBB40, z);
    const x = add(sra(w(0x79A8)), w(0x79B4));
    M[at(ix, 0x10)] = x >> 8; M[at(ix, 0x14)] = z >> 8;
    P.radar_dot({ ix });
    if (!M[0xB902]) return {};
    if (!P.thing_in_view({ hl: 0x07D0, de: x, bc: z }).cf) return {};
    return P.sort_insert({ hl: depth(z), ix });
  });
  // centre_sort ($C42C, kind 3): half the second axis back, $50 below the view.
  def(0xC42C, 'centre_sort', r => {
    const ix = r.ix;
    setw(at(ix, 0x11), sub(w(0xB727), 0x50));
    const z = add(sra(w(0x79B2)), w(0x79B8));
    setw(0xBB42, z);
    const x = add(sra(w(0x79AE)), w(0x79B4));
    setw(at(ix, 0x0F), x); setw(at(ix, 0x13), z);
    P.radar_dot({ ix });
    if (!M[0xB902]) return {};
    if (!P.thing_in_view({ hl: 0x0258, de: x, bc: z }).cf) return {};
    return P.sort_insert({ hl: depth(z), ix });
  });
  // building_sort ($C484, kinds 4-6): a quarter of both axes on, at its height from $B9C2.
  def(0xC484, 'building_sort', r => {
    const ix = r.ix;
    if (!M[0xB902]) return {};
    const kind = M[at(ix, 0x0D)];
    setw(at(ix, 0x11), sub(w(0xB727), P.table_get({ hl: 0xB9C2, a: (kind - 3) & 255 }).hl));
    const z = add(sra(sra(add(w(0x79A0), w(0x79A6)))), w(0x79B8));
    const p = P.table_add({ hl: 0xBB3C, a: kind }).hl;
    M[p] = z & 255; M[(p + 1) & 0xFFFF] = z >> 8;
    const x = add(sra(sra(add(w(0x799C), w(0x79A2)))), w(0x79B4));
    setw(at(ix, 0x0F), x); setw(at(ix, 0x13), z);
    if (!P.thing_in_view({ hl: 0x012C, de: x, bc: z }).cf) return {};
    return P.sort_insert({ hl: depth(z), ix });
  });
  // carrier_sort ($C33D, kind 1): a carrier near enough ($93/$96) turned into the view, put on
  // the radar, its depth kept ($BB3E ours, $BB4A the enemy's; $C3EA and $C3E2 its z and x) and
  // sorted $320 behind its middle, or in front when the view is below its deck ($B96F, bit 0 of
  // its byte $18). Its hull is built; seen from its own deck (bit 3) or with its superstructure
  // out of view, the hull's corners are kept at $6A3E (bit 1); otherwise the superstructure's
  // too, at $6A20, and it is sorted again by the superstructure's depth.
  def(0xC33D, 'carrier_sort', r => {
    const ix = r.ix;
    if (!P.near({ ix, c: r.c, d: 0x96, e: 0x93 }).cf) return {};
    const t = P.view_turn16_obj({ ix, hl: r.hl_, de: r.de_, bc: r.bc_ });
    setw(at(ix, 0x0F), t.hl); setw(at(ix, 0x11), t.de); setw(at(ix, 0x13), t.bc);
    P.radar_dot({ ix });
    setw(0xC3EA, t.bc);
    setw(M[at(ix, 0x19)] & 1 ? 0xBB4A : 0xBB3E, t.bc);
    setw(0xC3E2, t.hl);
    if (!P.thing_in_view({ hl: 0x03E8, de: t.hl, bc: t.bc }).cf) return {};
    const low = w(0xB727) < 0x60 ? 1 : 0;
    M[0xB96F] = low;
    let hl = add(low ? 0xFCE0 : 0x0320, t.bc);
    if (hl & 0x8000) hl = 2;
    M[at(ix, 0x18)] = low;
    P.sort_insert({ hl, ix });
    P.carrier_frame({ bc: w(at(ix, 0x0A)) });
    const hullOnly = () => { copy(0x78CC, P.points_b({ ix }).de, 48); M[at(ix, 0x18)] |= 2; return {}; };
    if (!(M[at(ix, 0x19)] & 1) && w(0xB8F9) === ix) { M[at(ix, 0x18)] |= 8; return hullOnly(); }
    P.vertices({ ix: 0xC412 });
    const de = add(w(0x78A8), w(0xC3E2)), bc = add(w(0x78AC), w(0xC3EA));
    setw(0xC40D, bc);
    if (!P.thing_in_view({ hl: 0x808C, de, bc }).cf) return hullOnly();
    copy(0x78AE, P.points_a({ ix }).de, 78);
    return P.sort_insert({ hl: w(0xC40D), ix });
  });

  // bank0_section ($C000): bank 0's first bytes, a call of section_icon ($90F4), for the main
  // program's far call at $89D7, as a game ends and the front end starts again.
  def(0xC000, 'bank0_section', r => P.jump(0x90F4, r));

  // draw_sorted ($C65F): the tree of sorted things drawn farthest first.
  def(0xC65F, 'draw_sorted', () => {
    if (!M[0xB722]) return {};
    const visit = node => {
      if (M[node + 3]) visit(0x7900 | M[node + 3]);
      P.draw_one({ hl: node + 4 });
      if (M[node + 2]) visit(0x7900 | M[node + 2]);
    };
    visit(0x7900);
    return {};
  });
  // draw_one ($C68F): the thing whose address is at HL: its place in the view copied to $79BF
  // (from $79B4 for things always drawn); a thing of kind 8 up drawn by its shape ($C6F2);
  // carriers, guns, centres and buildings by their own drawers ($C6DA), told (carry) whether it is
  // nearer than its kind's distance for detail ($C6E6) or behind.
  def(0xC68F, 'draw_one', r => {
    const ix = w(r.hl);
    copy(M[ix] & 0x10 ? 0x79B4 : at(ix, 0x0F), 0x79BF, 6);
    const kind = M[at(ix, 0x0D)];
    if (kind >= 8) return P.draw_thing({ ix, a: kind });
    const c = (kind - 1) & 255;
    const v = P.table_get({ hl: 0xBB3E, a: c === 0 && (M[at(ix, 0x19)] & 1) ? 6 : c }).hl;
    const cf = v & 0x8000 ? true : P.table_get({ hl: 0xC6E6, a: c }).hl >= v;
    return P.jump(P.table_get({ hl: 0xC6DA, a: c }).hl, { ix, a: c, cf });
  });
  // draw_thing ($C6F2): the shape for the kind ($D6D8), turned by the thing's heading, and its
  // pitch and roll when it flies (bit 3).
  def(0xC6F2, 'draw_thing', r => {
    const ix = r.ix;
    const shape = P.table_get({ hl: 0xD6D8, a: (r.a - 8) & 255 }).hl;
    setw(0xB74D, w(at(ix, 0x0A)));
    const flies = M[ix] & 8;
    M[0xB74C] = flies ? M[at(ix, 9)] : 0;
    M[0xB74F] = flies ? M[at(ix, 0x0C)] : 0;
    return P.shape({ ix: shape });
  });

  // gun_draw ($C721): the gun built from the island's axes, filled.
  def(0xC721, 'gun_draw', r => {
    P.island_basis({});
    P.vertices({ ix: 0xC77D });
    P.translate({ ix: 0x783C, iy: 0x783C, a: 8 });
    if (r.cf) return P.faces_near({ b: 5, hl: 0xC7A3 });
    P.project_ix({ ix: 0x783C, b: 8 });
    return P.faces({ ix: 0xC755, b: 5 });
  });
  // carrier_draw ($C7BC): the faces' patterns set for our carrier or the enemy's ($C9CD,
  // $C9DA), then by its byte $18 (set when it was sorted): its deck alone from its own deck; the
  // hull ($C94C, six faces; $C96C, seven, from below its deck) and the superstructure ($C84C) on
  // the two passes when it was sorted twice, bit 2 telling the second.
  def(0xC7BC, 'carrier_draw', r => {
    const ix = r.ix;
    const src = M[at(ix, 0x19)] & 1 ? 0xC9DA : 0xC9CD;
    for (let k = 0; k < 13; k++) { M[0xC98C + 5 * k + 4] = M[src + k]; M[0xC8E4 + 8 * k + 3] = M[src + k]; }
    const f = M[at(ix, 0x18)];
    const hullPoints = () => {
      copy(P.points_b_hl({ ix }).hl, 0x78CC, 48);
      P.vertices({ ix: 0xC8BE });
      P.translate({ ix: 0x783C, iy: 0x783C, a: 0x0C });
    };
    const lowHull = () => {
      hullPoints();
      if (r.cf) return P.faces_near({ b: 7, hl: 0xC98C });
      P.project_ix({ ix: 0x783C, b: 0x0C });
      return P.faces({ ix: 0xC8E4, b: 7 });
    };
    const top = () => {
      copy(P.points_a_hl({ ix }).hl, 0x78CC, 30);
      P.vertices({ ix: 0xC889 });
      P.translate({ ix: 0x78CC, iy: 0x78CC, a: 8 });
      if (r.cf) return P.faces_near({ b: 5, hl: 0xC9B4 });
      P.project_ix({ ix: 0x78CC, b: 8 });
      return P.faces({ ix: 0xC924, b: 5 });
    };
    const body = () => {
      if (!(M[at(ix, 0x18)] & 8)) {
        hullPoints();
        if (r.cf) return P.faces_near({ b: 6, hl: 0xC996 });
        P.project_ix({ ix: 0x783C, b: 0x0C });
        return P.faces({ ix: 0xC8F4, b: 6 });
      }
      M[0x79BA] = M[0xC9D4];
      copy((P.points_b_hl({ ix }).hl + 0x18) & 0xFFFF, 0x78E4, 24);
      P.translate({ ix: 0x78E4, iy: 0x78E4, a: 4 });
      P.cut_near({ ix: 0x78E4, iy: 0x7800 });
      if (!M[0x79BC]) return {};
      P.project({});
      return P.draw_poly({});
    };
    if (f & 1) {
      if (f & 6) return lowHull();
      M[at(ix, 0x18)] |= 4;
      return top();
    }
    if (f & 2) return body();
    if (f & 4) return top();
    M[at(ix, 0x18)] |= 4;
    return body();
  });

  // centre_draw ($C9E7): the command centre built from the island's axes, hidden (bit 6 of its
  // base's byte 3), filled when finished (bit 7), or while it is being built drawn in lines, more
  // of them the further it has got (bits 0-3).
  def(0xC9E7, 'centre_draw', r => {
    P.island_basis({});
    P.centre_offset_b({});
    P.scale_basis({ hl: 0xCEDD, de: 0xCED9 });
    P.vertices({ ix: 0xCAD6 });
    P.translate({ ix: 0x7854, iy: 0x7854, a: 0x0D });
    const st = M[at(w(0xB95A), 3)];
    if (st & 0x40) return {};
    if (!(st & 0x80)) {
      M[0xB98C] = 0x80;
      P.project_to({ ix: 0x7854, iy: 0x7800, b: 9 });
      const n = (M[at(w(0xB95A), 3)] & 0x0F) + 1;
      return P.lines({ ix: 0xCAFA, b: (n + (n >> 1)) & 255 });
    }
    if (r.cf) return P.faces_near({ b: 9, hl: 0xCAA9 });
    P.project_ix({ ix: 0x7854, b: 0x0D });
    return P.faces({ ix: 0xCA61, b: 9 });
  });

  // building_draw ($CD5D, called from $CB2A, $CBA3 and $CC5F with their data after the call):
  // a building built from the island's axes (each scaled, the two shifts first), its corner
  // program; by its base's byte 4: hidden (bit 6); being built (bit 7 clear) drawn in lines, as
  // many as its routine counts from bits 0-3; finished, by the state in bits 5-6 of byte 2: none,
  // lines again, or filled.
  def(0xCD5D, 'building_draw', r => {
    let ix = r.ix;
    const base = () => w(0xB95A);
    if (M[at(base(), 4)] & 0x40) return {};
    P.island_basis({});
    P.centre_offset({});
    P.scale_basis({ hl: w(ix), de: w(at(ix, 2)) });
    ix = P.vertices({ ix: at(ix, 4) }).ix;
    const p = ix, n = M[p];
    P.translate({ ix: 0x7854, iy: 0x7854, a: n });
    const wire = () => {
      M[0xB98C] = 0x80;
      P.project_to({ ix: 0x7854, iy: 0x7800, b: n });
      const b = P.jump(w(at(p, 1)), { a: M[at(base(), 4)] & 0x0F, iy: base() }).b;
      return P.lines({ ix: at(p, 7), b });
    };
    if (!(M[at(base(), 4)] & 0x80)) return wire();
    const s = (M[at(base(), 2)] >> 5) & 3;
    if (s === 2) return wire();
    M[0xB98C] = 0;
    if (s === 0) return {};
    if (r.cf) { const hl = w(at(p, 3)); return P.faces_near({ b: M[hl], hl: (hl + 1) & 0xFFFF }); }
    const hl = w(at(p, 5));
    P.project_ix({ ix: 0x7854, b: M[p] });
    return P.faces({ ix: (hl + 1) & 0xFFFF, b: M[hl] });
  });
  for (const [a, name] of [[0xCC5F, 'building_draw_4'], [0xCB2A, 'building_draw_5'], [0xCBA3, 'building_draw_6']]) {
    def(a, name, r => P.building_draw(Object.assign({}, r, { ix: a + 3 })));
  }
  // how many of a building's lines show while it is built, from A (bits 0-3 of its base's byte
  // 4), A + 1 being n: $CCDC 2n - n/4, $CB95 n + n/2 (all 26 when finished, IY's bit 7), $CC06
  // n + n/4
  def(0xCCDC, 'lines_count_4', r => { const n = (r.a + 1) & 255; return { b: (2 * n - (n >> 2)) & 255 }; });
  def(0xCB95, 'lines_count_5', r => {
    if (M[at(r.iy, 4)] & 0x80) return { b: 0x1A };
    const n = (r.a + 1) & 255; return { b: (n + (n >> 1)) & 255 };
  });
  def(0xCC06, 'lines_count_6', r => { const n = (r.a + 1) & 255; return { b: (n + (n >> 2)) & 255 }; });
};
})(typeof window !== 'undefined' ? window : globalThis);
