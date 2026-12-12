// Bank 6, the world ($C79C on): each pass every one of the 24 things at $BD00 (32 bytes each) is
// moved by the routine its kind names, checked for hitting the others, and then the islands and
// bank 7's turn are run. $BD00 is the island the carrier is nearest, $BD20 the carrier, $BD40
// and $BD60 the island's defences, $BDA0 on the vehicles, drones and missiles.
//
// A thing's 32 bytes, as far as this file reads them: +0 flags (bit 0 in use), +1 to +3 its x and
// +6 to +8 its z (24 bits, low byte first), +4 and +5 its height, +$0B its heading, +$0C its
// turning, +$0D its kind, +$15 and +$17 its speed now and wanted, +$19 its fittings and orders,
// +$1A its state, +$1B a count, +$1D its side.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank6sim = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 6);
  const at = (p, d) => (p + d) & 0xFFFF;
  const get24 = a => M[a] | M[at(a, 1)] << 8 | M[at(a, 2)] << 16;
  const set24 = (a, v) => { M[a] = v & 255; M[at(a, 1)] = (v >> 8) & 255; M[at(a, 2)] = (v >> 16) & 255; };
  const abs8 = v => (v & 0x80 ? (-v) & 255 : v);

  // objects_turn ($C79C): The pass over the things ($C7AD), run once more for each pass of a time
  // lapse ($B98E: 25 for each click of icon $41), which is then cleared.
  def(0xC79C, 'objects_turn', r => {
    // plug-in point (once): under Fast CPU the world's turn on a step's first loop, its moves
    // given in shares on the step's loops (glide)
    const before = P.plug.parts() > 1 ? (P.plug.once('world') ? poses() : null) : undefined;
    if (before === null) return glide();
    let n = M[0xB98E];
    if (n) {
      for (; n; n--) P.objects_pass({ iy: r.iy });
      M[0xB98E] = 0;
    }
    const q = P.objects_pass({ iy: r.iy });
    if (before) share_out(before);
    return q;
  });
  // Fast CPU's glide. Each thing's pose: x and z (24 bits), height (16), pitch (8) and heading
  // (16), as offset, width and key letter. The world's turn sees the poses whole, as on the 128;
  // then each thing still in use that was in use before, of the same kind and not made anew,
  // whose place moved less than GLIDE, is put back to 1/K of the way from where it was (the
  // plug-in point step, carries kept by thing and part of the pose), and given its next share on
  // each of the step's other loops, so that it stands where the turn put it on the step's last.
  const POSE = [[1, 24, 'x'], [6, 24, 'z'], [4, 16, 'y'], [9, 8, 'p'], [0x0A, 16, 'h']], GLIDE = 0x1000;
  const field = (ix, o, bits) => bits === 24 ? get24(at(ix, o)) : bits === 16 ? w(at(ix, o)) : M[at(ix, o)];
  const put = (ix, o, bits, v) => {
    if (bits === 24) set24(at(ix, o), v & 0xFFFFFF);
    else if (bits === 16) setw(at(ix, o), v & 0xFFFF);
    else M[at(ix, o)] = v & 255;
  };
  const signed = (v, bits) => { const m = 2 ** bits; v = ((v % m) + m) % m; return v >= m / 2 ? v - m : v; };
  const poses = () => {
    P.shares.fresh.clear();
    const m = new Map();
    for (let ix = 0xBD00; ix < 0xC000; ix += 0x20) {
      if (M[ix] & 1) m.set(ix, { kind: M[at(ix, 0x0D)], v: POSE.map(([o, bits]) => field(ix, o, bits)) });
    }
    return m;
  };
  const share_out = before => {
    const moves = P.shares.moves;
    moves.length = 0;
    for (const [ix, b] of before) {
      if (!(M[ix] & 1) || M[at(ix, 0x0D)] !== b.kind || P.shares.fresh.has(ix)) continue;
      const d = POSE.map(([o, bits], i) => signed(field(ix, o, bits) - b.v[i], bits));
      if (Math.abs(d[0]) >= GLIDE || Math.abs(d[1]) >= GLIDE || Math.abs(d[2]) >= GLIDE) continue;
      POSE.forEach(([o, bits, l], i) => {
        if (!d[i]) return;
        const key = l + ((ix - 0xBD00) >> 5), s = P.plug.step(key, d[i]);
        put(ix, o, bits, field(ix, o, bits) - d[i] + s);
        moves.push([ix, o, bits, key, d[i], s]);
      });
    }
    return {};
  };
  const glide = () => {
    for (const m of P.shares.moves) {
      const [ix, o, bits, key, d] = m;
      if (!(M[ix] & 1) || P.shares.fresh.has(ix)) continue;
      const s = P.plug.step(key, d);
      put(ix, o, bits, field(ix, o, bits) + s);
      m[5] += s;
    }
    return {};
  };
  // Fast CPU switched off in the middle of a step: each move's shares still to come, given at once
  P.shares.settle = () => {
    for (const [ix, o, bits, , d, given] of P.shares.moves) {
      if ((M[ix] & 1) && !P.shares.fresh.has(ix)) put(ix, o, bits, field(ix, o, bits) + d - given);
    }
    P.shares.moves.length = 0;
  };
  // objects_pass ($C7AD): each thing in use moved by its kind's routine (the table at $C7FC), and
  // if still in use checked against the others ($F4CF), its number kept at $C834 as it goes; then
  // the count at $B901 moved on, the islands' turn (bank 3) and bank 7's ($CB05), and the byte at
  // $B7C5, when set, stepped round 1, 2, 3, 0.
  def(0xC7AD, 'objects_pass', r => {
    M[0xC834] = 0;
    // IY carries from one thing to the next as the game leaves it: a drone coming down
    // ($F29B) clears the turning of the thing it points at
    let iy = r.iy;
    const keep = q => { if (q && q.iy !== undefined) iy = q.iy; };
    for (let ix = 0xBD00, b = 0x18; b; b--, ix = at(ix, 0x20)) {
      if (M[ix] & 1) {
        keep(P.dispatch({ hl: 0xC7FC, a: M[at(ix, 0x0D)], ix, iy }));
        if (M[ix] & 1) keep(P.collide({ ix, iy }));
      }
      M[0xC834] = (M[0xC834] + 1) & 255;
    }
    P.count_B901({});
    P.far(3, 0xC3F6, {});
    P.far(7, 0xCB05, {});
    const v = M[0xB7C5];
    if (!v) return { a: 0, zf: true };
    M[0xB7C5] = (v + 1) & 3;
    return { a: (v + 1) & 3 };
  });
  // kind 2 ($C826) and kind 11 ($C82D) are bank 7's ($CBAF, $C786); kinds 3, 5, 6 and 7 do nothing
  // ($C833).
  def(0xC826, 'kind_bank7_a', r => { P.far(7, 0xCBAF, r); return {}; });
  def(0xC82D, 'kind_bank7_b', r => { P.far(7, 0xC786, r); return {}; });
  def(0xC833, 'kind_none', () => ({}));

  // x_near ($CA66) and z_near ($CA79): the 24-bit A:HL less the x (or z) of the thing at IY;
  // zero when the difference fits in 16 bits, A then 0. HL is the difference.
  const near = (iy, v) => {
    const d = (v - get24(iy)) & 0xFFFFFF;
    let a = d >> 16;
    if (d & 0x8000) a = (a + 1) & 255;
    return { a, hl: d & 0xFFFF, zf: !a, h: (d >> 8) & 255 };
  };
  def(0xCA66, 'x_near', r => near(at(r.iy, 1), (r.a << 16 | r.hl) & 0xFFFFFF));
  def(0xCA79, 'z_near', r => near(at(r.iy, 6), (r.a << 16 | r.hl) & 0xFFFFFF));

  // island_watch ($C835), kind 0, the thing at $BD00: the island nearest the carrier. While it is
  // close (byte $1A clear), the carrier's distance from it, the larger of the two in x and z, is
  // put at $B971 for the range gauge (no more than $1F) less $14; at exactly $14 the carrier runs
  // aground ($C871); closer, it bounces back unless it has just done so. Once the carrier is more
  // than a 16-bit step away, byte $1A is set and the next island is looked for ($C8F1).
  def(0xC835, 'island_watch', r => {
    const ix = r.ix;
    if (M[at(ix, 0x1A)]) return P.island_arrive(r);
    const iy = 0xBD20;
    let q = P.x_near({ iy, a: M[0xBD03], hl: w(0xBD01) });
    if (!q.zf) { M[at(ix, 0x1A)] = 1; return {}; }
    const c = abs8(q.hl >> 8);
    q = P.z_near({ iy, a: M[0xBD08], hl: w(0xBD06) });
    if (!q.zf) { M[at(ix, 0x1A)] = 1; return {}; }
    let a = abs8(q.hl >> 8);
    if (a < c) a = c;
    if (a < 0x14) {
      if (M[at(iy, 0x1B)] >= 0x28) return {};
      const s = (-M[at(iy, 0x15)]) & 255;
      M[at(iy, 0x15)] = s; M[at(iy, 0x17)] = s;
      M[at(iy, 0x1B)] = 0x46;
      return {};
    }
    if (a > 0x14) { M[0xB971] = Math.min(a - 0x14, 0x1F); return {}; }
    M[0xB971] = 0;
    if (M[at(iy, 0x1A)] === 1) return {};
    P.jump(0x9007, {});
    P.message({ hl: 0xE1C6 });
    M[at(iy, 0x1A)] = 1; M[at(iy, 0x1B)] = 0x28; M[at(iy, 0x0C)] = 0;
    P.vehicle_halt({ ix: iy });
    const v = M[at(iy, 0x19)];
    if (M[0xB755] === 5) P.weapon_lights({ a: v >> 2 });
    M[at(iy, 0x17)] = (-((P.sign({ a: M[at(iy, 0x15)] }).a) * 8)) & 255;
    M[at(iy, 0x15)] = 0;
    let fuel = M[0xBB00] - 0x23;
    if (fuel < 0) { P.message_hold({ hl: 0xE1D1 }); fuel = 0; }
    M[0xBB00] = fuel;
    return {};
  });
  // island_arrive ($C8F1): the island nearest the carrier found (nearest_island, from the top
  // bytes of six times its x and z) and its place in the world worked out ($B95E, $B963, by the
  // map-to-world scale at $A802). When the carrier is within a 16-bit step of it, it becomes the
  // island at $BD00: its number at $B908, its name copied to $B6F2 (the last letter's top bit
  // cleared, any bytes after it spaces) and shown on the carrier's screens, the drones and
  // missiles round the last island cleared away, and its defences set up as its byte 2 says: a
  // gun or a drone at $BD40 and $BD60, ten units to either side, and at bit 5 of byte 5 the
  // drones at its corners (bank 3).
  def(0xC8F1, 'island_arrive', r => {
    const ix0 = r.ix;
    const x6 = P.times6_hi({ hl: 0xBD21 }).de;
    const z6 = P.times6_hi({ hl: 0xBD26 }).de;
    P.nearest_island({ e: x6 >> 8, d: z6 >> 8 });
    let hl = w(0xB95C);
    setw(0xB95A, hl);
    let q = P.recip({ h: M[hl] });
    setw(0xB95E, q.de); M[0xB960] = q.c;
    const iy0 = 0xBD20;
    if (!P.x_near({ iy: iy0, a: q.c, hl: q.de }).zf) return {};
    hl = w(0xB95A);
    q = P.recip({ h: M[(hl & 0xFF00) | ((hl + 1) & 255)] });
    setw(0xB963, q.de); M[0xB965] = q.c;
    if (!P.z_near({ iy: iy0, a: q.c, hl: q.de }).zf) return {};
    const n = (M[0xB95A] >> 3) & 0x1F;
    M[0xB908] = n;
    P.copy11({ hl: 0x7A00 | M[0x7A00 | n], de: 0xB6F2 });
    let e = 0xB6FD;
    M[e] = 0;
    for (;;) {
      e--;
      const was = M[e] & 0x80;
      M[e] &= 0x7F;
      if (was) break;
      M[e] = 0x20;
    }
    if (M[0xB755] === 5 || M[0xB755] === 0x0A) P.call_no_pointer(0xACA6, { hl: 0xB6F2, de: 0xAA62 });
    P.copy8({ hl: 0xB95E, de: 0xBD01 });
    M[at(ix0, 0x1A)] = 0;
    for (let ix = 0xBDA0, b = 0x13; b; b--, ix = at(ix, 0x20)) {
      if ((M[ix] & 0x10) || M[at(ix, 0x0D)] === 0x0F) M[ix] = 0;
    }
    M[0xBD40] |= 2; M[0xBD60] |= 2;
    const ix = P.free_slot({}).hl;
    const iy = w(0xB95A);
    const gun = !!(M[at(iy, 2)] & 8);
    const x = get24(0xBD01), z = get24(0xBD06);
    const xl = (x - 0x578) & 0xFFFFFF, zl = (z - 0x578) & 0xFFFFFF;
    if (gun) { M[ix] = 0x11; M[at(ix, 0x0D)] = 2; set24(at(ix, 1), xl); }
    set24(0xBD41, xl);
    set24(0xBD66, z);
    if (gun) set24(at(ix, 6), zl);
    set24(0xBD61, (x + 0x578) & 0xFFFFFF);
    set24(0xBD46, (z + 0x578) & 0xFFFFFF);
    const b2 = M[at(iy, 2)];
    if (!(b2 & 0x80)) return {};
    const k = (b2 >> 5) & 3;
    if (k) {
      M[0xBD60] &= ~2;
      M[0xBD6D] = k + 3;
      if (M[at(iy, 4)] & 0x80) {
        M[0xBD7E] = 0xC8;
        if (k + 3 === 4) M[0xBD75] = 6;
      }
    }
    M[0xBD40] &= ~2;
    if (M[at(iy, 3)] & 0x80) M[0xBD5E] = 0xC8;
    if (M[at(iy, 5)] & 0x20) P.far(3, 0xC794, { iy, ix: ix0 });
    return {};
  });

  // carrier_turn ($CA8C), kind 1: the carriers. The enemy's (bit 0 of byte $19) is steered by its
  // own orders ($CC3C). Ours burns fuel every five passes ($CAF5 counts them), one unit plus one
  // for each eight of the larger of its speed and twice its turning, twice that during a time
  // lapse ($B98E): the fuel ($BB36 high, $BB39 low) runs out with the message at $E1DE, and below
  // $0A the low fuel message ($E1B6) is given once, until it is over $14 again ($B98F bit 0).
  // Under 5 the timer at $BB26 is shown. A vehicle that asked to be taken in ($B974) is set
  // docking ($DA9A, as a Walrus at $B96B or a Manta at $B96D by $BB53). Then it moves: on its
  // way to the island set by the autopilot ($CB3C) or docking ($CC1E).
  def(0xCA8C, 'carrier_turn', r => {
    const ix = r.ix;
    if (M[at(ix, 0x19)] & 1) return P.jump(0xCC3C, { ix });
    if (!(M[0xCAF5] = (M[0xCAF5] - 1) & 255)) {
      M[0xCAF5] = 5;
      const c = M[0xBD35], b = M[at(ix, 0x0C)];
      if (c | b) {
        const b2 = (P.abs_a({ a: b }).a * 2) & 255;
        let a = P.abs_a({ a: c }).a;
        if (a < b2) a = b2;
        let e = ((a >> 3) & 7) + 1;
        if (M[0xB98E]) e <<= 1;
        let fuel = M[0xBB36] << 8 | M[0xBB39];
        let ok = true;
        if (fuel < e) {
          if (!fuel) ok = false;
          else { P.message({ hl: 0xE1DE }); fuel = 0; }
        } else fuel -= e;
        if (ok) {
          M[0xBB39] = fuel & 255; M[0xBB36] = fuel >> 8;
          const h = fuel >> 8;
          if (M[0xB98F] & 1) { if (h >= 0x14) M[0xB98F] &= ~1; }
          else if (h < 0x0A) { M[0xB98F] |= 1; P.message({ hl: 0xE1B6 }); }
        }
      }
    }
    if (M[0xBB36] < 5) P.timer_at({ hl: 0xBB26 });
    if (M[0xB974]) {
      M[0xB974] = 0;
      const hl = P.vehicle_docking({}).hl;
      const c = M[0xBB53];
      let a;
      if (c === 1) { a = 9; setw(0xB96B, hl); } else { a = 0x0E; setw(0xB96D, hl); }
      P.jump(0xDA9A, { a, c, iy: hl, ix, hl });
    }
    if (M[at(ix, 0x1A)]) {
      P.carrier_move({ ix });
      if ((M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) return {};
      M[at(ix, 0x1A)] = 0; M[at(ix, 0x17)] = 0;
      M[at(ix, 0x19)] &= ~0x40;
      M[0xB86C] = 1;
      return P.message({ hl: 0xDCF9 });
    }
    if (M[at(ix, 0x19)] & 0x20) {
      if (M[0xB86C] !== 2) M[at(ix, 0x17)] = 0;
      else {
        if (P.within({ ix, hl: 0xB86C, de: 0x012C }).cf) {
          M[0xB86C] = 1;
          M[at(ix, 0x19)] &= ~0x40;
          P.message({ hl: 0xE1BC });
        }
        const b = P.bearing_to({ ix, hl: 0xB86C }).a;
        const c = (b - M[at(ix, 0x0B)]) & 255;
        const a = P.abs_a({ a: c }).a;
        if (a < 0x0A) M[at(ix, 0x17)] = M[0xB8EF];
        let turn = true;
        if (!(M[at(ix, 0x19)] & 0x80)) {
          if (a < 5) turn = false;
          else M[at(ix, 0x19)] |= 0x80;
        }
        if (turn) {
          const sg = P.sign({ a: c }).a;
          if (!sg) M[at(ix, 0x19)] &= ~0x80;
          M[at(ix, 0x0B)] = (sg + M[at(ix, 0x0B)]) & 255;
        }
      }
    }
    return P.carrier_move({ ix });
  });
  // carrier_move ($CB9D): The carrier's repairs (bank 3), the carrier's top speed (half the engine's
  // state at $BB06, no more than $2F, $19 when $B97D is set) and no speed without fuel; speed and
  // place moved on ($F3B7, $F3CC, $F3F5), twice during a time lapse ($B98E) when it is clear
  // of the island; the view's sway ($BB4F) moved by the turning. On the screens with the carrier's rudder
  // ($12) and the throttle ($17), the needle at $B905 moves a step towards its mark.
  def(0xCB9D, 'carrier_move', r => {
    const ix = r.ix;
    P.far(3, 0xD8C6, { ix });
    let c = M[0xBB06] >> 1;
    if (c >= 0x30) c = 0x2F;
    if (M[0xB97D] && c >= 0x1A) c = 0x19;
    P.speed_cap({ ix, c });
    if (!(M[0xBB39] | M[0xBB36])) M[at(ix, 0x17)] = 0;
    P.speed_toward({ ix });
    P.move({ ix });
    if (M[0xB98E] && !P.near_island({ ix, hl: 0x1770 }).cf) P.move({ ix });
    const sway = (((M[0xB8FB] << 24 >> 24) * 32) & 0xFFFF);
    setw(0xBB4F, (w(0xBB4F) - sway) & 0xFFFF);
    if (M[0xB904]) return {};
    const scr = M[0xB755];
    let c2;
    if (scr === 0x12) c2 = 0x80;
    else if (scr === 0x17) c2 = 0;
    else return {};
    const d = (M[0xB905] - c2) & 255;
    if (!d) { M[0xB904] = 0; return {}; }
    M[0xB905] = (P.sign({ a: (-d) & 255 }).a + M[0xB905]) & 255;
    return {};
  });

  // vehicle_docking ($EA44): the thing coming in to dock, $BFE0 when it is in use, else $BFC0.
  def(0xEA44, 'vehicle_docking', () => ({ hl: (M[0xBFE0] & 1) ? 0xBFC0 : 0xBFE0 }));
  // within ($EC02): carry when the thing at IX is less than DE away in both x and z from the place
  // at HL (x at +1, z at +4, 24 bits each); near_island ($EC3D) the same for the island at $BD00,
  // HL the distance. The distance is kept at $B739.
  const diff24 = (v, w2) => {
    const d = (v - w2) & 0xFFFFFF;
    let a = d >> 16;
    if (d & 0x8000) a = (a + 1) & 255;
    return { a, hl: d & 0xFFFF };
  };
  const within = (ix, x, z, range) => {
    setw(0xB739, range);
    let q = diff24(get24(at(ix, 1)), x);
    if (q.a) return { a: 0, cf: false, zf: true };
    if (((P.abs_hl({ hl: q.hl }).hl) - range) >= 0) return { a: 0, cf: false, zf: true };
    q = diff24(get24(at(ix, 6)), z);
    if (q.a) return { a: 0, cf: false, zf: true };
    const d = P.abs_hl({ hl: q.hl }).hl - range;
    return { cf: d < 0, hl: d & 0xFFFF, de: range };
  };
  def(0xEC02, 'within', r => within(r.ix, get24(at(r.hl, 1)), get24(at(r.hl, 4)), r.de));
  def(0xEC3D, 'near_island', r => within(r.ix, get24(0xBD01), get24(0xBD06), r.hl));
  // bearing ($ED67, a thing at HL) and bearing_to ($ED71, a place at HL, z at +4): the heading
  // from the thing at IX to it, by bank 0's arctangent ($E800) of the differences in x and z,
  // both halved together until they fit in 16 bits.
  const bearing = (ix, x, z) => {
    let dx = (x - get24(at(ix, 1))) & 0xFFFFFF, dz = (z - get24(at(ix, 6))) & 0xFFFFFF;
    const s24 = v => (v & 0x800000 ? v - 0x1000000 : v);
    dx = s24(dx); dz = s24(dz);
    const fits = v => v >= -0x8000 && v < 0x8000;
    while (!fits(dz)) { dx >>= 1; dz >>= 1; }
    while (!fits(dx)) { dx >>= 1; dz >>= 1; }
    return P.far(0, 0xE800, { hl: dx & 0xFFFF, de: dz & 0xFFFF, bc: (dx >> 16 & 255) << 8 | (dz >> 16 & 255) });
  };
  def(0xED67, 'bearing', r => bearing(r.ix, get24(at(r.hl, 1)), get24(at(r.hl, 6))));
  def(0xED71, 'bearing_to', r => bearing(r.ix, get24(at(r.hl, 1)), get24(at(r.hl, 4))));
  // slot_entry ($EDD3): HL + 7 (A - 1), A's low two bits, the entry of a vehicle in a list of
  // seven-byte entries.
  def(0xEDD3, 'slot_entry', r => P.add_a({ hl: r.hl, a: (((r.a & 3) - 1) * 7) & 255 }));

  // speed_cap ($F3B7): a speed now or wanted over C, going forward, brought down two.
  def(0xF3B7, 'speed_cap', r => {
    const ix = r.ix, s = M[at(ix, 0x15)];
    if (s & 0x80 || s < r.c) return {};
    const t = M[at(ix, 0x17)];
    if (t & 0x80 || t < r.c) return {};
    M[at(ix, 0x15)] = (s - 2) & 255;
    return {};
  });
  // speed_toward ($F3CC): the speed a step towards the speed wanted.
  def(0xF3CC, 'speed_toward', r => {
    const ix = r.ix, d = (M[at(ix, 0x17)] - M[at(ix, 0x15)]) & 255;
    if (!d) return {};
    M[at(ix, 0x15)] = (M[at(ix, 0x15)] + (d & 0x80 ? 0xFF : 1)) & 255;
    return {};
  });
  // move ($F3F5): the thing at IX turned ($E9E2), moved by its speed along its heading ($F48F,
  // $E9AF), and its height changed by its climb: no higher than $7D0; a Walrus or Manta coming
  // down to $3C lands there ($F423), or crashes ($FB66) when too fast or too steep.
  def(0xF3F5, 'move', r => {
    P.turn({ ix: r.ix });
    return P.move_on({ ix: r.ix });
  });
  // move_on ($F3F8): the same without the turn.
  def(0xF3F8, 'move_on', r => {
    const ix = r.ix;
    const v = P.velocity({ ix });
    P.step_by({ ix, hl: v.hl, de: v.de });
    const bc = v.bc & 0xFFFF;
    const de = (w(at(ix, 4)) - bc) & 0xFFFF;
    const put = d => { setw(at(ix, 4), d); return {}; };
    if (bc & 0x8000) return de <= 0x7D0 ? put(de) : {};
    if (!bc) return {};
    if (de > 0x3C) return put(de);
    const k = M[at(ix, 0x0D)];
    if (k !== 0x0A && k !== 0x0B) return put(0x3C);
    if (M[at(ix, 0x1A)] === 6) return P.explode({ ix });
    if ((M[at(ix, 0x19)] & 0x20) && (M[at(ix, 0x1D)] & 0x80)) return put(de);
    if (((0x90 - M[at(ix, 0x15)]) & 255) >> 2 < M[at(ix, 9)]) return P.explode({ ix });
    const e = (M[at(ix, 9)] >> 2) + 1;
    M[at(ix, 9)] = 0xFF;
    const q = P.far(0, 0xE959, { a: ((M[at(ix, 0x15)] >> 4) & 7) + 1, e });
    const left = M[at(ix, 0x1E)] - (q.hl & 255);
    M[at(ix, 0x1E)] = left & 255;
    if (left < 0) return P.explode({ ix });
    if (w(0xB8F9) === ix) P.jump(0x9002, {});
    return put(0x3C);
  });
  // velocity ($F48F): the heading's sine and cosine ($A98B, kept at $B932) times the speed by
  // bank 0 ($EB48), and for a thing that flies (bit 3) the climb's ($A97E, at $B930) too ($EB42):
  // HL and DE the steps in x and z, BC the climb.
  def(0xF48F, 'velocity', r => {
    const ix = r.ix;
    const t = P.trig_fine({ hl: w(at(ix, 0x0A)) });
    setw(0xB932, t.hl);
    const e = M[at(ix, 0x15)];
    if (!(M[ix] & 8)) {
      const q = P.far(0, 0xEB48, { a: 0, e });
      return { hl: q.hl, de: q.de, bc: 0 };
    }
    setw(0xB930, P.trig({ a: M[at(ix, 9)] }).hl);
    const q1 = P.far(0, 0xEB42, { a: 0, e });
    const q2 = P.far(0, 0xEB48, { a: 0, e: q1.de & 255 });
    return { hl: q2.hl, de: q2.de, bc: q1.hl };
  });
  // step_by ($E9AF): HL added to the x of the thing at IX and DE to its z, each signed.
  def(0xE9AF, 'step_by', r => {
    const ix = r.ix, sx16 = v => (v & 0x8000 ? v - 0x10000 : v);
    set24(at(ix, 6), (get24(at(ix, 6)) + sx16(r.de)) & 0xFFFFFF);
    set24(at(ix, 1), (get24(at(ix, 1)) + sx16(r.hl)) & 0xFFFFFF);
    return {};
  });
  // turn ($E9E2): the heading (bytes $0A, $0B) less 32 times the turning (byte $0C).
  def(0xE9E2, 'turn', r => {
    const ix = r.ix;
    const t = (((-M[at(ix, 0x0C)]) & 255) << 24 >> 24) * 32;
    setw(at(ix, 0x0A), (w(at(ix, 0x0A)) + t) & 0xFFFF);
    return {};
  });

  // enemy_carrier ($CC3C), the enemy's carrier: bank 7 ($CA93) when the count at $BB97 is 1; its
  // shields ($1E) up one every ten passes ($BB9D), to $FF; then what it is doing ($1A, the
  // table at $CD6C); and once its pause between launches ($BB9B) has run out, when it is ready to
  // fight (bit 1 of $1D), a missile ($CC7A) or else a drone ($CD18).
  def(0xCC3C, 'enemy_carrier', r => {
    const ix = r.ix;
    if (w(0xBB97) === 1) P.far(7, 0xCA93, { ix, a: 0, hl: 0 });
    if (!(M[0xBB9D] = (M[0xBB9D] - 1) & 255)) {
      M[0xBB9D] = 0x0A;
      const a = (M[at(ix, 0x1E)] + 1) & 255;
      if (a) M[at(ix, 0x1E)] = a;
    }
    P.dispatch({ hl: 0xCD6C, a: M[at(ix, 0x1A)], ix });
    if (!(M[at(ix, 0x1D)] & 2)) return {};
    const a = (M[0xBB9B] - 1) & 255;
    if (!(a & 0x80)) { M[0xBB9B] = a; return {}; }
    if (P.enemy_missile({ ix }).launched) return {};
    return P.enemy_drone({ ix });
  });
  // enemy_missile ($CC7A): while it has missiles ($BB99), one may be fired: at the vehicle in
  // control when it is out ($BB4C) and within $DAC (two chances in three), at our carrier (one
  // in ten, or one in five, by bits 3 and 2 of $1D), at the vehicle within $1388 (one in 64), or
  // at a target bank 7 finds within $14 ($C5E1). A missile is a new thing copied from the
  // carrier ($FD12), aimed at the target and pointed at it; then the pause is 5. The game skips
  // the drone that would follow by taking its own return address off the stack ($CCE9).
  def(0xCC7A, 'enemy_missile', r => {
    const ix = r.ix;
    if (!M[0xBB99]) return {};
    let target = null;
    if (M[0xBB4C] && P.within_thing({ ix, hl: w(0xB8F9), de: 0x0DAC }).cf && P.random({}).a >= 0xAA) target = w(0xB8F9);
    if (target === null) {
      const a = P.random({}).a;
      if (M[at(ix, 0x1D)] & 8) { if (a < 0x19) target = 0xBD20; }
      else if (M[at(ix, 0x1D)] & 4) { if ((((a >> 2) | (a << 6)) & 255) < 5) target = 0xBD20; }
    }
    if (target === null) {
      const a = P.random({}).a;
      if (a >= 8) return {};
      if (!(a & 1) && !M[0xBB4C] && P.within_thing({ ix, hl: w(0xB8F9), de: 0x1388 }).cf) target = w(0xB8F9);
      else {
        if (P.random({}).a >= 8) return {};
        const q = P.far(7, 0xC5E1, { ix, hl: 0x0014 });
        if (!q.cf) return {};
        target = q.hl;
      }
    }
    M[0xBB9B] = 5;
    const iy = P.launch({ ix }).hl;
    M[at(iy, 0x1D)] |= 1;
    P.place_ahead({ ix, iy });
    M[at(iy, 0x16)] = target & 255; M[at(iy, 0x17)] = target >> 8;
    M[at(iy, 0x1F)] = M[at(target, 0x0D)];
    M[at(iy, 4)] = 0xC8;
    M[at(iy, 0x0B)] = P.bearing({ ix, hl: target }).a;
    M[0xBB99] = (M[0xBB99] - 1) & 255;
    return { launched: true };
  });
  // enemy_drone ($CD18): while it has drones ($BB9A) and fewer than three are out ($BB9C), one
  // sent after our carrier, or (one in 25) after a target bank 7 finds within $28: a new thing
  // copied from the carrier and made a drone (kind $0B); then the pause is $0F.
  def(0xCD18, 'enemy_drone', r => {
    const ix = r.ix;
    if (!M[0xBB9A] || M[0xBB9C] >= 3) return {};
    let target = 0xBD20;
    if (!(M[at(ix, 0x1D)] & 2)) {
      if (P.random({}).a >= 0x0A) return {};
      const q = P.far(7, 0xC5E1, { ix, hl: 0x0028 });
      if (!q.cf) return {};
      target = q.hl;
    }
    const iy = P.free_slot({}).hl;
    P.copy24({ hl: ix, de: iy });
    P.thing_new({ a: 0x0B, iy, ix });
    M[at(iy, 0x16)] = target & 255; M[at(iy, 0x17)] = target >> 8;
    M[at(iy, 0x1F)] = M[at(target, 0x0D)];
    M[0xBB9C] = (M[0xBB9C] + 1) & 255;
    M[0xBB9B] = 0x0F;
    M[0xBB9A] = (M[0xBB9A] - 1) & 255;
    return {};
  });
  // launch ($FD12): a missile: a new thing copied from the one at IX, made kind $10 and moved
  // three steps clear of it; HL and IY the missile.
  def(0xFD12, 'launch', r => {
    const ix = r.ix;
    const iy = P.free_slot({}).hl;
    P.copy24({ hl: ix, de: iy });
    P.thing_new({ a: 0x10, iy, ix });
    for (let k = 0; k < 3; k++) P.move({ ix: iy });
    return { hl: iy, iy };
  });

  // The enemy carrier's orders ($1A), by the table at $CD6C.
  // enemy_wait ($CD7A), 0: until bit 4 of $1D is set or its two counts ($0C, $1B) run out.
  def(0xCD7A, 'enemy_wait', r => {
    const ix = r.ix;
    if (!(M[at(ix, 0x1D)] & 0x10)) {
      if ((M[at(ix, 0x0C)] = (M[at(ix, 0x0C)] - 1) & 255)) return {};
      if ((M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) return {};
    }
    M[at(ix, 0x1A)] = 1;
    return {};
  });
  // enemy_plan ($CD8D), 1: bank 7 chooses the next island ($CC65).
  def(0xCD8D, 'enemy_plan', r => { P.far(7, 0xCC65, { ix: r.ix }); return {}; });
  // enemy_sail ($CD94), 2: across the archipelago from island to island. The quarter of the
  // compass the next island ($B9A7) lies in from the one it is at ($B999) is compared with the
  // quarter the waypoint at $B99F lies in from the carrier; while they differ it steers round to
  // pass the island ($CE11, $CE4C); once they agree it heads for the island's waypoint ($D067),
  // slowing to $55, and once within 3 of its heading starts the approach (3); at the island it
  // was going to, it stays (3, $CE77).
  def(0xCD94, 'enemy_sail', r => {
    const ix = r.ix;
    const quarter = v => ((v >> 6) | (v << 2)) & 3;
    const b = quarter((P.bearing_to({ ix, hl: 0xB99F }).a + 0xA0) & 255);
    const i1 = P.island_byte({ a: M[0xB9A7], c: 0 }).hl, i0 = P.island_byte({ a: M[0xB999], c: 0 }).hl;
    const dx = (M[i1] - M[i0]) & 255, dz = (M[i1 + 1] - M[i0 + 1]) & 255;
    const c = quarter((P.far(0, 0xE800, { hl: dx << 8, de: dz << 8, bc: M[i1] << 8 }).a + 0x20) & 255);
    const k = (c - b) & 255;
    const head = a => { M[at(ix, 0x0B)] = a & 255; P.speed_toward({ ix }); return P.enemy_move({ ix }); };
    if (!k) {
      if (M[0xB9A7] === M[0xB999]) {
        M[at(ix, 0x1A)] = 3; M[at(ix, 0x1D)] &= ~0x40; M[at(ix, 0x1B)] = 0xFF;
        return {};
      }
      P.waypoint({ a: M[0xB9A7] });
      const t = P.bearing_to({ ix, hl: 0xB999 }).a;
      const d = (t - M[at(ix, 0x0B)]) & 255, a = P.abs_a({ a: d }).a;
      if (a < 0x14) {
        M[at(ix, 0x17)] = 0x55; M[at(ix, 0x1D)] &= ~0x20; M[at(ix, 0x1B)] = 0;
        if (a < 3) { M[at(ix, 0x1A)] = 3; return head(t); }
      }
      return head(P.sign({ a: d }).a * 2 + M[at(ix, 0x0B)]);
    }
    if ((k & 3) !== 2) {
      M[0xBBA6] = 1;
      let a = (k & 3) < 2 ? b : (b - 2) & 255;
      const e = (((a + 1) & 3) << 6) & 255;
      const d = (e - M[at(ix, 0x0B)]) & 255;
      a = P.abs_a({ a: d }).a;
      if (a < 5) {
        M[at(ix, 0x17)] = 0x32;
        if (a < 3) return head(e);
      }
      return head(P.sign({ a: d }).a * 2 + M[at(ix, 0x0B)]);
    }
    let e = ((((b + 1) & 3) << 6) - M[at(ix, 0x0B)]) & 255;
    if (P.abs_a({ a: e }).a >= 0x41) e = (e + 0x80) & 255;
    if (P.abs_a({ a: e }).a < 7) M[at(ix, 0x17)] = 0x1E;
    return head(P.sign({ a: e }).a * 2 + M[at(ix, 0x0B)]);
  });
  // enemy_approach ($CE84), 3: in to the island's waypoint: within $40 at speed $32, steering for
  // it, and within $24 stopped and then, once still, capturing (4). Byte $1B counts the passes,
  // to $FF.
  def(0xCE84, 'enemy_approach', r => {
    const ix = r.ix;
    M[0xBBA6] = 1;
    const n = (M[at(ix, 0x1B)] + 1) & 255;
    if (n) M[at(ix, 0x1B)] = n;
    if (P.near_waypoint({ ix, hl: 0x40 }).cf) {
      M[at(ix, 0x17)] = 0x32;
      if (P.near_waypoint({ ix, hl: 0x24 }).cf) {
        M[at(ix, 0x17)] = 0; M[0xBBA6] = 0;
        if (!M[at(ix, 0x15)]) M[at(ix, 0x1A)] = 4;
      } else {
        P.waypoint({ a: M[0xB9A7] });
        const t = P.bearing_to({ ix, hl: 0xB999 }).a;
        M[at(ix, 0x0B)] = (P.sign({ a: (t - M[at(ix, 0x0B)]) & 255 }).a + M[at(ix, 0x0B)]) & 255;
      }
    }
    P.speed_toward({ ix });
    if (M[0xB98E]) {
      const v = (M[at(ix, 0x1B)] + 1) & 255;
      M[at(ix, 0x1B)] = v || 0xFF;
    }
    return P.enemy_move({ ix });
  });
  // enemy_move ($CEE0): moved without turning (byte $0C is a count here), twice during a
  // time lapse ($B98E).
  def(0xCEE0, 'enemy_move', r => {
    const ix = r.ix, t = M[at(ix, 0x0C)];
    M[at(ix, 0x0C)] = 0;
    P.move({ ix });
    if (M[0xB98E]) P.move({ ix });
    M[at(ix, 0x0C)] = t;
    return {};
  });
  // enemy_dock ($CEF7), 4: bank 7 ($CC0A).
  def(0xCEF7, 'enemy_dock', r => { P.far(7, 0xCC0A, { ix: r.ix }); return {}; });
  // enemy_capture ($CEFE), 5: when its two counts run out the island at $B999 is the enemy's:
  // the timer for it started ($BB2B, or $BB2E for the first island), the target set for our
  // carrier's autopilot dropped if it was this island ($BB3D, message $E351); then the island's
  // entry: one already the enemy's (byte 2 bit 0) gets more defences now and then ($CFC7), and
  // the island becomes a factory, a defence or a supply island by the counts at $B9AF-$B9B1
  // ($CF4C), with its record at $BA00 reset ($CF9D).
  def(0xCEFE, 'enemy_capture', r => {
    const ix = r.ix;
    if ((M[at(ix, 0x0C)] = (M[at(ix, 0x0C)] - 1) & 255)) return {};
    if ((M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) return {};
    M[at(ix, 0x1A)] = 0; M[at(ix, 0x1B)] = 1;
    if (!M[0xB999]) P.timer_at({ hl: 0xBB2E });
    else P.timer_start({ a: M[0xB999], de: 0xAE67, hl: 0xBB2B });
    if (M[0xB999] === M[0xBB3D] && M[0xBB3D]) {
      M[0xBB3D] = 0; M[0xBB3B] = 0;
      P.message({ hl: 0xE351 });
    }
    const hl = P.island_byte({ a: M[0xB999], c: 2 }).hl;
    if (M[hl] & 1) return P.capture_owned({ hl });
    return P.capture_kind({ hl });
  });
  // capture_kind ($CF4C): the island at HL (its byte 2) given a use: a supply island ($C2) when
  // there are fewer than half as many as factories ($E2, counts at $B9B0 and $B9B1), a factory
  // when more; when even, a defence island ($A2, count $B9AF) while there are fewer than half as
  // many of those, else one of the two at random. Its stock and defences are reset ($40), and
  // when it is the island at $BD00 its gun or drones there are made again.
  def(0xCF4C, 'capture_kind', r => {
    const hl = r.hl;
    let cnt, c;
    const a = (M[0xB9B0] * 2) & 255;
    if (a === M[0xB9B1]) {
      if ((a >> 2) < M[0xB9AF]) { cnt = 0xB9AF; c = 0xA2; }
      else if (P.random({}).a & 0x80) { cnt = 0xB9B1; c = 0xE2; }
      else { cnt = 0xB9B0; c = 0xC2; }
    } else if (a < M[0xB9B1]) { cnt = 0xB9B0; c = 0xC2; }
    else { cnt = 0xB9B1; c = 0xE2; }
    M[cnt] = (M[cnt] + 1) & 255;
    const hi = hl & 0xFF00, p = k => hi | ((hl + k) & 255);
    M[hl] = (M[hl] & 0x18) | c;
    M[p(1)] = (M[p(1)] & 0x20) | 0x50;
    M[p(2)] = 0x40; M[p(3)] = 0x40;
    let a2 = M[0xB999];
    if (M[0xB999] === M[0xB908]) {
      M[0xBD60] = 0; M[0xBD40] = 1;
      a2 = ((c << 3) | (c >> 5)) & 3;
      if (a2) { M[0xBD6D] = a2 + 3; M[0xBD60] = 1; }
    }
    const t = 0xBA00 | ((a2 * 4) & 255);
    M[t] &= 0x7F; M[t + 1] = 0x28; M[t + 2] &= 0x7F; M[t + 3] = 0;
    return {};
  });
  // capture_owned ($CFC7): an island the enemy took back: now and then (one in three) its
  // defences counter ($B9A6) up; unless it is the first or the last island, one time in five its
  // buildings are made again ($CF4C); else it is marked as the enemy's (2) again with bit 4 of
  // byte 3, and the count of its kind ($B9AE on) goes up.
  def(0xCFC7, 'capture_owned', r => {
    if (P.random({}).a < 0x50) M[0xB9A6] = (M[0xB9A6] + 1) & 255;
    const b = M[0xB999];
    const hl = P.island_byte({ a: b, c: 2 }).hl;
    if (b !== 0 && b !== 0x1F && P.random({}).a >= 0xC8) {
      for (let k = 1; k <= 3; k++) { const q = (hl & 0xFF00) | ((hl + k) & 255); M[q] = (M[q] | 0x40) & 0x7F; }
      return P.capture_kind({ hl });
    }
    const v = (M[hl] & 0xF8) | 2;
    M[hl] = v;
    const q = (hl & 0xFF00) | ((hl + 1) & 255);
    M[q] |= 0x10;
    const k = (v >> 5) & 3;
    if (!k) return {};
    const c = P.add_a({ hl: 0xB9AE, a: k }).hl;
    M[c] = (M[c] + 1) & 255;
    return {};
  });
  // enemy_leave ($D014), 6: bank 7 ($CD09), then moved.
  def(0xD014, 'enemy_leave', r => { P.far(7, 0xCD09, { ix: r.ix }); return P.enemy_move(r); });
  // nibble_signed ($D01D): A's low four bits as a signed number.
  def(0xD01D, 'nibble_signed', r => ({ a: (((r.a & 15) ^ 8) - 8) & 255 }));
  // near_waypoint ($D02A): carry when the thing at IX is within HL of the waypoint ($B99A, $B99D)
  // in x and in z, by the top 16 bits of each; near_carrier ($D034) the same for our carrier.
  const nearTop = (ix, bc, de, range) => {
    let hl = (w(at(ix, 2)) - bc) & 0xFFFF;
    if (hl & 0x8000) hl = (-hl) & 0xFFFF;
    if (hl >= range) return { cf: false };
    hl = (w(at(ix, 7)) - de) & 0xFFFF;
    if (hl & 0x8000) hl = (-hl) & 0xFFFF;
    return { cf: hl < range, hl: (hl - range) & 0xFFFF };
  };
  def(0xD02A, 'near_waypoint', r => nearTop(r.ix, w(0xB99B), w(0xB99E), r.hl));
  def(0xD034, 'near_carrier', r => nearTop(r.ix, w(0xBD22), w(0xBD27), r.hl));
  // waypoint_keep ($D05E): the waypoint copied to $B9A0.
  def(0xD05E, 'waypoint_keep', () => P.copy6({ hl: 0xB99A, de: 0xB9A0 }));
  // waypoint ($D067): the place of island A in the world, x at $B99A and z at $B99D.
  def(0xD067, 'waypoint', r => {
    const hl = 0xBC00 | ((r.a * 8) & 255);
    let q = P.recip({ h: M[hl] });
    M[0xB99C] = q.c; setw(0xB99A, q.de);
    q = P.recip({ h: M[hl + 1] });
    M[0xB99F] = q.c; setw(0xB99D, q.de);
    return { a: q.c };
  });
  // island_byte ($E360): byte C of island A's entry at $BC00.
  def(0xE360, 'island_byte', r => ({ hl: 0xBC00 | ((r.a * 8 + r.c) & 255) }));

  // defence_turn ($D08F), kind 4, the island's drone launcher at $BD60: while it has drones
  // ($BD75) and the island ($B908) has its defences up (byte 4 bit 7): with byte 2 bit 1, when
  // our carrier is within $4E20 (or by byte 2 bit 0 the thing at $BD80 is), every $32 passes
  // ($B9B5) a drone of kind $14, up to three ($B9B6), copied from the launcher.
  def(0xD08F, 'defence_turn', r => {
    const ix = r.ix;
    if (!M[0xBD75]) return {};
    const hl = P.island_byte({ a: M[0xB908], c: 2 }).hl;
    const v = M[hl];
    if (!(M[(hl & 0xFF00) | ((hl + 2) & 255)] & 0x80)) return {};
    M[0xD0DB] = v;
    let near;
    if (v & 1) near = P.within_thing({ ix, hl: 0xBD80, de: 0x4E20 }).cf;
    else {
      if (!(v & 2)) return {};
      near = P.near_carrier_x({ ix, hl: 0x4E20 }).cf;
    }
    if (!near) { M[0xB9B5] = 0x14; return {}; }
    if ((M[0xB9B5] = (M[0xB9B5] - 1) & 255)) return {};
    M[0xB9B5] = 0x32;
    if (M[0xB9B6] >= 3) return {};
    M[0xB9B6]++;
    M[0xBD75] = (M[0xBD75] - 1) & 255;
    const iy = P.free_slot({}).hl;
    P.copy13({ hl: 0xBD60, de: iy });
    P.thing_new({ a: 0x14, iy, ix, b: M[0xB908], c: M[0xD0DB] });
    M[at(iy, 4)] = 0xB4; M[at(iy, 5)] = 0; M[at(iy, 9)] = 0xC0; M[at(iy, 0x0C)] = 0x80;
    return {};
  });
  // within_thing ($EBF4): within for a thing at HL (z at +6); near_carrier_x ($EC17) for our
  // carrier, HL the distance.
  def(0xEBF4, 'within_thing', r => within(r.ix, get24(at(r.hl, 1)), get24(at(r.hl, 6)), r.de));
  def(0xEC17, 'near_carrier_x', r => within(r.ix, get24(0xBD21), get24(0xBD26), r.hl));

  // thing_new ($DA9A): the thing at IY made kind A, in use, its orders and side cleared, and the
  // kinds from 8 set up by the table at $DAB2.
  // The set-ups by kind (bytes of the thing at IY; byte $15 is its speed):
  // new_debris ($DACC): kind 8, debris: flying (bit 3), byte $1B 1, a height below 0 made 0.
  // new_on_deck ($DAE2): kinds 9 and 14, a vehicle on the carrier's deck: its number (C) in
  // byte $19, height $23, byte $1A 0 and $1E $FA.
  // new_manta ($DAF6): kind 10, a Manta: flying, its number in byte $19 with bits 5 and 6,
  // bytes $1A, $15 and $17 0, $1E 1, and its route's slot cleared ($B888).
  // new_plane ($DB1F): kind 11, the enemy's aircraft: flying, speed the byte at $BD94 (0 when
  // negative) + 8, height $96, byte $18 $64, $1E $32, $1C $14, and in byte $19 2 or 3 at random.
  // new_walrus ($DB5B): kind 12, a Walrus: as the Manta, not flying, $1E $64, its slot at $B873.
  // new_shot ($DB80): kind 13, a shell: flying, speed $59, byte $1A from $B737, $1D $40.
  // new_turret ($DB9B): kind 15: its number in byte $19, height $14, byte $1B $0A, $1D $80, $1E
  // $64, its heading a quarter turn by its number, and byte $18 of the thing at IX 5.
  // new_missile ($DBC5): kind 16, a missile: flying, speed $4B, bytes $1B, $16 and $17 0, bit 0
  // of byte $19 set, $1E 3.
  // new_bomb ($DBE2): kind 17: byte $1A $F6, speed that of the thing at $B8F9 + $32 (at most
  // $7F), and a sound ($900F).
  // new_flare ($DC02): kind 18: speed $32, byte $1B 0, $1E 1.
  // new_pod ($DC0F): kind 19: byte $19 from $B738, speed $1E, turned a quarter, byte $1C $32, the
  // firer's byte $1B cleared, and a sound ($900F).
  // new_drone ($DC30): kind 20, a drone: flying, byte $19 from C and B, speed $14, $1E $1E, $1C
  // 7, $18 $FA.
  def(0xDA9A, 'thing_new', r => {
    const iy = r.iy;
    if (P.plug.parts() > 1) P.shares.fresh.add(iy);   // Fast CPU: a thing made anew does not glide
    M[at(iy, 0x0D)] = r.a; M[iy] = 1; M[at(iy, 0x19)] = 0; M[at(iy, 0x1D)] = 0;
    if (r.a < 8) return {};
    return P.dispatch(Object.assign({}, r, { hl: 0xDAB2, a: r.a - 8 }));
  });
  const flies = iy => { M[iy] |= 8; };
  def(0xDACC, 'new_debris', r => {
    const iy = r.iy;
    flies(iy);
    M[at(iy, 0x1B)] = 1;
    if (M[at(iy, 5)] & 0x80) { M[at(iy, 5)] = 0; M[at(iy, 4)] = 0; }
    return {};
  });
  def(0xDAE2, 'new_on_deck', r => {
    const iy = r.iy;
    M[at(iy, 0x1A)] = 0; M[at(iy, 0x19)] = r.c; M[at(iy, 4)] = 0x23; M[at(iy, 5)] = 0; M[at(iy, 0x1E)] = 0xFA;
    return {};
  });
  def(0xDAF6, 'new_manta', r => {
    const iy = r.iy;
    flies(iy);
    M[at(iy, 0x19)] = r.c | 0x60; M[at(iy, 0x1A)] = 0; M[at(iy, 0x15)] = 0; M[at(iy, 0x17)] = 0; M[at(iy, 0x1E)] = 1;
    M[P.slot_entry({ hl: 0xB888, a: r.c }).hl] = 0;
    return { a: (r.c - 1) & 255, hl: 0xB80C };
  });
  def(0xDB1F, 'new_plane', r => {
    const iy = r.iy;
    flies(iy);
    M[at(iy, 0x1A)] = 0; M[at(iy, 0x1B)] = 0;
    let a = M[0xBD94];
    if (a & 0x80) a = 0;
    M[at(iy, 0x15)] = (a + 8) & 255;
    M[at(iy, 9)] = 0; M[at(iy, 0x0C)] = 0; M[at(iy, 4)] = 0x96; M[at(iy, 0x18)] = 0x64; M[at(iy, 0x1E)] = 0x32;
    M[at(iy, 0x19)] = (P.random({}).a & 1) + 2;
    M[at(iy, 0x1C)] = 0x14;
    return {};
  });
  def(0xDB5B, 'new_walrus', r => {
    const iy = r.iy;
    M[at(iy, 0x19)] = r.c | 0x60; M[at(iy, 0x1A)] = 0; M[at(iy, 0x15)] = 0; M[at(iy, 0x17)] = 0; M[at(iy, 0x1E)] = 0x64;
    M[P.slot_entry({ hl: 0xB873, a: r.c }).hl] = 0;
    return { a: (r.c - 1) & 255, hl: 0xB800 };
  });
  def(0xDB80, 'new_shot', r => {
    const iy = r.iy;
    flies(iy);
    M[at(iy, 0x15)] = 0x59; M[at(iy, 0x1B)] = 0; M[at(iy, 0x1A)] = M[0xB737]; M[at(iy, 0x1D)] = 0x40; M[at(iy, 0x1E)] = 1;
    return {};
  });
  def(0xDB9B, 'new_turret', r => {
    const iy = r.iy;
    M[at(iy, 0x19)] = r.c; M[at(iy, 4)] = 0x14; M[at(iy, 5)] = 0; M[at(iy, 0x1A)] = 0; M[at(iy, 0x1B)] = 0x0A;
    M[at(r.ix, 0x18)] = 5;
    M[at(iy, 0x1D)] = 0x80;
    M[at(iy, 0x0B)] = (((r.c & 3) << 6) + 0x20) & 255;
    M[at(iy, 0x1E)] = 0x64;
    return {};
  });
  def(0xDBC5, 'new_missile', r => {
    const iy = r.iy;
    flies(iy);
    M[at(iy, 0x15)] = 0x4B; M[at(iy, 0x1B)] = 0; M[at(iy, 0x16)] = 0; M[at(iy, 0x17)] = 0;
    M[at(iy, 0x19)] |= 1; M[at(iy, 0x1E)] = 3;
    return {};
  });
  def(0xDBE2, 'new_bomb', r => {
    const iy = r.iy;
    M[at(iy, 0x1A)] = 0xF6; M[at(iy, 0x1B)] = 0; M[at(iy, 0x1E)] = 1;
    const ix = w(0xB8F9);
    let a = (M[at(ix, 0x15)] + 0x32) & 255;
    if (a & 0x80) a = 0x7F;
    M[at(iy, 0x15)] = a;
    return Object.assign(P.jump(0x900F, {}), { ix });
  });
  def(0xDC02, 'new_flare', r => {
    const iy = r.iy;
    M[at(iy, 0x15)] = 0x32; M[at(iy, 0x1B)] = 0; M[at(iy, 0x1E)] = 1;
    return {};
  });
  def(0xDC0F, 'new_pod', r => {
    const iy = r.iy;
    M[at(iy, 0x19)] = M[0xB738]; M[at(iy, 0x15)] = 0x1E;
    M[at(iy, 0x0B)] = (M[at(iy, 0x0B)] + 0x40) & 255;
    M[at(iy, 0x1C)] = 0x32;
    M[at(r.ix, 0x1B)] = 0;
    M[at(iy, 0x1E)] = 1;
    return P.jump(0x900F, {});
  });
  def(0xDC30, 'new_drone', r => {
    const iy = r.iy;
    flies(iy);
    M[at(iy, 0x19)] = ((r.c & 1) ^ 7) | ((r.b << 3) & 255);
    M[at(iy, 0x1A)] = 0; M[at(iy, 0x15)] = 0x14; M[at(iy, 0x1E)] = 0x1E; M[at(iy, 0x1C)] = 7; M[at(iy, 0x18)] = 0xFA;
    return {};
  });

  // deck_turn ($D101), kinds 9 and 14: a vehicle on the carrier's deck, on the lift and moving
  // to and from its bay. Its place on the deck is kept as two signed bytes (across in L, along
  // in H) at $B975 or $B977 (by bit 0 or bit 1 of byte $19, the vehicle's number), turned with
  // the carrier's heading ($EB4E) and added to the carrier's place ($D126). New (byte $1A 0) it
  // starts at $E000, coming up (1). $B972 and $B973 say which way it goes: 1 out to its bay,
  // else in to the lift. Coming up the lift ($D28E) it rises a step each pass for six times
  // (3 - its number) passes, then (2) moves round the deck one step a pass, along its edges by
  // the eight parts of the deck ($D258), to the place at $B979 or $B97B; going in, back to the
  // lift and down ($D2C7) until it is stowed (bit 0 of byte 0 cleared, one fewer out at $B97D).
  // Should the carrier come within $B04 of the island, a vehicle on the deck is lost ($FB66).
  def(0xD101, 'deck_turn', r => {
    const ix = r.ix;
    const sel = () => (M[at(ix, 0x19)] & 2) ? 0xB977 : 0xB975;
    if (!M[at(ix, 0x1A)]) {
      setw((M[at(ix, 0x19)] & 1) ? 0xB975 : 0xB977, 0xE000);
      M[at(ix, 0x1A)] = 1; M[at(ix, 0x1B)] = 0;
      return P.deck_place({ ix, hl: 0xE000 });
    }
    const c = M[at(ix, 0x1A)];
    const out = (M[at(ix, 0x19)] & 2) ? M[0xB973] : M[0xB972];
    M[at(ix, 0x0A)] = M[0xBD2A]; M[at(ix, 0x0B)] = M[0xBD2B];
    const bay = (((M[at(ix, 0x19)] & 3) ^ 3) * 6) & 255;
    if (out === 1) {
      if (c === 1) {
        if (M[at(ix, 0x1B)] >= bay) M[at(ix, 0x1A)] = 2;
        else M[at(ix, 0x1B)]++;
        return P.deck_lift({ ix });
      }
      const hl = w(sel()), de = w((M[at(ix, 0x19)] & 2) ? 0xB97B : 0xB979);
      if (hl === de) return P.deck_place({ ix, hl });
      return P.deck_step({ ix, hl, de });
    }
    if (c !== 1) {
      const de = (((-(bay + 0x20)) & 255) << 8);
      const hl = w(sel());
      if (hl !== de) return P.deck_step({ ix, hl, de });
      M[at(ix, 0x1A)] = 1;
      M[at(ix, 0x1B)] = bay;
    }
    if ((M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) return P.deck_lift({ ix });
    M[ix] &= ~1;
    if (!(M[0xB97D] = (M[0xB97D] - 1) & 255)) M[0xBB28] = 0;
    M[(M[at(ix, 0x19)] & 1) ? 0xB972 : 0xB973] = 0;
    return {};
  });
  // deck_lift ($D2AA): on the lift: across 0, along -($20 + the count in byte $1B).
  def(0xD2AA, 'deck_lift', r => {
    const ix = r.ix, de = (M[at(ix, 0x19)] & 2) ? 0xB977 : 0xB975;
    const h = (-((M[at(ix, 0x1B)] + 0x20) & 255)) & 255;
    M[de] = 0; M[de + 1] = h;
    return P.deck_place({ ix, hl: h << 8 });
  });
  // deck_step ($D1C4): a step from HL towards DE: straight there when both are in the same part
  // of the deck, else along the edge of the part it is in, the way round that is shorter.
  def(0xD1C4, 'deck_step', r => {
    const ix = r.ix;
    let l = r.hl & 255, h = r.hl >> 8;
    const e = r.de & 255, d = r.de >> 8;
    const c = P.deck_part({ hl: r.hl }).a, b = P.deck_part({ hl: r.de }).a;
    const abs = v => P.abs_a({ a: v }).a, sg = v => P.sign({ a: v }).a;
    const along = dl => { if (abs(l) < 0x18) l = (l + sg(l)) & 255; h = (h + dl) & 255; };
    const across = dl => { if (abs(h) < 0x28) h = (h + sg(h)) & 255; l = (l + dl) & 255; };
    const k = (b - c) & 7;
    if (!k) { l = (l + sg((e - l) & 255)) & 255; h = (h + sg((d - h) & 255)) & 255; }
    else if (k >= 4) {
      if (c === 0 || c === 7) along(-1);
      else if (c < 3) across(1);
      else if (c < 5) along(1);
      else across(-1);
    } else {
      if (c < 2) across(-1);
      else if (c < 4) along(-1);
      else if (c < 6) across(1);
      else along(1);
    }
    const hl = h << 8 | l;
    setw((M[at(ix, 0x19)] & 2) ? 0xB977 : 0xB975, hl);
    return P.deck_place({ ix, hl });
  });
  // deck_part ($D258): which of eight parts of the deck the place in HL is in: 1 and 5 the middle
  // of either end, 7 and 3 the middle of either side, 0, 6, 2, 4 the corners.
  def(0xD258, 'deck_part', r => {
    const l = r.hl & 255, h = r.hl >> 8, abs = v => P.abs_a({ a: v }).a;
    if (abs(l) < 0x14) return { a: h & 0x80 ? 5 : 1 };
    if (!(l & 0x80)) return { a: abs(h) < 0x24 ? 7 : h & 0x80 ? 6 : 0 };
    return { a: abs(h) < 0x24 ? 3 : h & 0x80 ? 4 : 2 };
  });
  // deck_place ($D126): the place on the deck in HL turned by the carrier's heading (bank 0,
  // $EB4E, by the sine and cosine kept at $79CD) and added, times 32, to the carrier's place.
  def(0xD126, 'deck_place', r => {
    const ix = r.ix, iy = 0xBD20;
    const t = P.trig_fine({ hl: (-w(at(iy, 0x0A))) & 0xFFFF });
    setw(0x79CD, t.hl);
    const q = P.far(0, 0xEB4E, { a: r.hl & 255, e: r.hl >> 8 });
    const big = v => ((v >> 8) << 16) + ((v << 5) & 0xFFFF);
    set24(at(ix, 1), (get24(at(iy, 1)) + big((-q.hl) & 0xFFFF)) & 0xFFFFFF);
    set24(at(ix, 6), (get24(at(iy, 6)) + big(q.de & 0xFFFF)) & 0xFFFFFF);
    if (P.near_island_b04({ ix }).cf) return P.explode({ ix });
    return {};
  });
  def(0xEC3A, 'near_island_b04', r => P.near_island({ ix: r.ix, hl: 0x0B04 }));

  // manta_turn ($D356): Kind $0A: a Manta. By its state (byte $1A, low four bits): 0 in its bay,
  // repaired five a pass to $AA ($1B) and kept on the carrier ($DC86); 1 lifting off for a count; 2
  // climbing away, pitching up three a pass; 3 flying, by the order in its slot at $B888 (the table
  // at $D3F8) or, with no order (bit 5 of byte $19 clear), at least at $14 and landing on the
  // island's runway when lined up ($D53F, then the landing at $D5C1); 4 coming home ($D402); 5
  // setting down on the deck ($D498); 6 and on, ditching ($D508). Each pass out of its bay it may
  // lose the carrier's radio ($E976), and from state 2 on its fuel is used ($DA13).
  def(0xD356, 'manta_turn', r => {
    const ix = r.ix;
    const st = M[at(ix, 0x1A)] & 0x0F;
    if (!st) {
      if (M[at(ix, 0x1B)] < 0xAA) M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] + 5) & 255;
      return P.park({ ix });
    }
    P.radio_range({ ix, hl: 0x32C8, de: 0x4268 });
    P.radar_needle({ ix });
    if (st === 1) {
      P.fly({ ix });
      if ((M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) return {};
      M[at(ix, 0x1A)] = 2; M[at(ix, 0x1B)] = 4;
      M[P.add_a({ hl: 0xBB79, a: M[at(ix, 0x19)] & 3 }).hl] = 2;
      return {};
    }
    P.fuel_use({ ix });
    if (st === 2) {
      P.fly({ ix });
      if (!(M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) {
        M[at(ix, 0x1A)] = 3; M[at(ix, 0x19)] &= ~0x40;
        return {};
      }
      M[at(ix, 9)] = (M[at(ix, 9)] - 3) & 255;
      return {};
    }
    if (st === 3) {
      const v = M[at(ix, 0x19)];
      if (!(v & 0x20)) {
        if (M[at(ix, 0x17)] < 0x14) M[at(ix, 0x17)] = 0x14;
        P.manta_line_up({ ix });
        return P.fly({ ix });
      }
      if (M[at(ix, 0x1D)] & 0x80) return P.dispatch({ hl: 0xD5CC, a: M[at(ix, 0x1D)] & 0x0F, ix });
      const de = P.slot_entry({ hl: 0xB888, a: v }).hl;
      const q = P.dispatch({ hl: 0xD3F8, a: M[de], ix, de });
      if (!q.cf) return P.move({ ix });
      return P.fly({ ix });
    }
    if (st === 4) return P.manta_home({ ix });
    if (st === 5) return P.manta_set_down({ ix });
    M[at(ix, 0x17)] = 0x7F;
    const sg = P.sign({ a: (0x40 - M[at(ix, 9)]) & 255 }).a;
    M[at(ix, 9)] = (sg * 6 + M[at(ix, 9)]) & 255;
    M[at(ix, 0x0C)] = (M[at(ix, 0x0C)] - 2 * (P.sign({ a: M[at(ix, 0x0C)] }).a << 24 >> 24)) & 255;
    return P.fly({ ix });
  });
  // fly ($D3F2): the speed towards the speed wanted, then moved.
  def(0xD3F2, 'fly', r => { P.speed_toward(r); return P.move(r); });
  // manta_home ($D402), state 4: back to the carrier: the bearing of a point behind it ($DC63),
  // at speed $14 within $1388 and $5A further out, turned and brought down to $FA; within $14,
  // flying with the carrier's speed and 5, and landing once a bay is free ($BB7A) and the carrier
  // is steady ($EB85); else it is told to wait (3, message $DE7E).
  def(0xD402, 'manta_home', r => {
    const ix = r.ix;
    const head = P.behind_carrier({ ix }).a;
    M[0xD426] = head;
    let speed;
    setw(0xB739, 0xFA);
    if (!P.near_copy({ ix }).cf) {
      setw(0xB739, 0x1388);
      speed = P.near_copy({ ix }).cf ? 0x14 : 0x5A;
    } else {
      setw(0xB739, 0x14);
      if (!P.near_copy({ ix }).cf) speed = (P.abs_a({ a: M[0xBD35] }).a + 5) & 255;
      else {
        if (P.any_zero({ hl: 0xBB7A }).zf || !P.carrier_steady({}).cf) return P.manta_wait({ ix });
        M[at(ix, 0x1A)] = 5;
        M[P.add_a({ hl: 0xBB79, a: M[at(ix, 0x19)] & 3 }).hl] = 0;
        M[at(ix, 0x15)] = 0;
        return {};
      }
    }
    M[at(ix, 0x17)] = speed;
    P.turn_toward({ ix, a: M[0xD426] });
    P.climb_toward({ ix, de: 0xFA });
    return P.fly({ ix });
  });
  // manta_wait ($D46F): told to wait: flying (3), its order cleared, at $14, message $DE7E.
  def(0xD46F, 'manta_wait', r => {
    const ix = r.ix;
    M[at(ix, 0x1A)] = 3;
    M[at(ix, 0x19)] &= ~0x40;
    const c = M[at(ix, 0x19)];
    M[P.add_a({ hl: 0xBB79, a: c & 3 }).hl] = 2;
    M[at(ix, 0x17)] = 0x14;
    M[P.slot_entry({ hl: 0xB888, a: c }).hl] = 0;
    return P.message({ hl: 0xDE7E });
  });
  // manta_set_down ($D498), state 5: held over the deck ($DC86) while its pitch, roll and heading
  // come round to the carrier's a step a pass and it comes down $0A a pass; under $9E it is in
  // its bay (0) with $5A of repair to come.
  def(0xD498, 'manta_set_down', r => {
    const ix = r.ix;
    if (!P.carrier_steady({}).cf) return P.manta_wait({ ix });
    M[at(ix, 0x15)] = 0; M[at(ix, 0x17)] = 0;
    let hl = w(at(ix, 4));
    const a0 = M[at(ix, 0x0B)], c = M[at(ix, 0x0C)], b = M[at(ix, 9)];
    P.park({ ix });
    const back = v => (v - P.sign({ a: v }).a) & 255;
    if (P.sign({ a: b }).a) M[at(ix, 9)] = back(b);
    if (P.sign({ a: c }).a) M[at(ix, 0x0C)] = back(c);
    const d = (a0 - M[0xBD2B]) & 255;
    if (d) M[at(ix, 0x0B)] = (a0 - P.sign({ a: d }).a) & 255;
    else {
      if (hl < 0x9E) { M[at(ix, 0x1A)] = 0; M[at(ix, 0x1B)] = 0x5A; return {}; }
      hl = (hl - 0x0A) & 0xFFFF;
    }
    setw(at(ix, 4), hl);
    return {};
  });
  // runway ($D530): zero unless the island at $BD00 has a runway (byte 3 bit 5) in use (byte 5
  // bit 7); A then byte 5, else as it was.
  def(0xD530, 'runway', r => {
    const hl = w(0xB95A), b = k => (hl & 0xFF00) | ((hl + k) & 255);
    if (!(M[b(3)] & 0x20)) return { a: r.a, zf: true };
    const v = M[b(5)];
    return { a: v, zf: !(v & 0x80) };
  });
  // manta_line_up ($D53F): a Manta slow ($29), level, not turning, heading west ($C0) and between
  // $46 and $1F3 up, within $FA of the runway's end ($CE4 east and $8F2 south of the island's
  // middle) starts landing (bit 7 of byte $1D, message $E335), the runway's middle kept at $D5BA.
  def(0xD53F, 'manta_line_up', r => {
    const ix = r.ix;
    if (P.runway({ a: 0 }).zf) return {};
    if (M[at(ix, 0x15)] >= 0x29 || M[at(ix, 9)] >= 5) return {};
    if (P.abs_a({ a: M[at(ix, 0x0C)] }).a >= 6) return {};
    if (P.abs_a({ a: (M[at(ix, 0x0B)] + 0x40) & 255 }).a >= 5) return {};
    const h = w(at(ix, 4));
    if (h < 0x46 || h >= 0x1F4) return {};
    setw(0xB739, 0xFA);
    const x = get24(0xBD01), z = (get24(0xBD06) + 0x8F2) & 0xFFFFFF;
    set24(0xD5BB, x); set24(0xD5BE, z);
    if (!within(ix, (x + 0xCE4) & 0xFFFFFF, z, 0xFA).cf) return {};
    P.message({ hl: 0xE335 });
    M[at(ix, 0x1D)] = 0x80;
    P.vehicle_halt({ ix });
    return P.weapon_lights({ a: M[at(ix, 0x19)] >> 2 });
  });
  // The landing on a runway (byte $1D, low four bits, by the table at $D5CC): each step checks
  // the runway is still there (runway) and gives up ($D5E7) or crashes ($FB66) if not.
  const rw = a => P.runway({ a });
  const fly = ix => P.fly({ ix });
  const next = ix => { M[at(ix, 0x1D)] = (M[at(ix, 0x1D)] + 1) & 255; };
  const count = ix => (M[at(ix, 0x1F)] = (M[at(ix, 0x1F)] - 1) & 255);
  const lostB6 = s => s.zf && ((s.a << 1) & 0x80);
  const lostLow = s => s.zf && !(s.a & 0x0F);
  def(0xD5E2, 'land_start', r => (rw(0xE2).zf ? P.land_abort(r) : P.land_descend(r)));
  def(0xD5E7, 'land_abort', r => {
    const ix = r.ix;
    M[at(ix, 0x19)] &= ~0x40; M[at(ix, 0x1D)] = 0; M[at(ix, 9)] = 0xFE;
    return fly(ix);
  });
  // land_descend ($D5F9): at $1E, steered for the runway, levelled, coming down to $32.
  def(0xD5F9, 'land_descend', r => {
    const ix = r.ix;
    M[at(ix, 0x17)] = 0x1E;
    P.steer_runway({ ix });
    M[at(ix, 0x0C)] = (P.sign({ a: (-M[at(ix, 0x0C)]) & 255 }).a + M[at(ix, 0x0C)]) & 255;
    const de = w(at(ix, 4));
    if (de <= 0x32) { next(ix); return fly(ix); }
    const h = ((de << 2) >> 8) & 255;
    M[at(ix, 9)] = (P.sign({ a: (h + 2 - M[at(ix, 9)]) & 255 }).a + M[at(ix, 9)]) & 255;
    return fly(ix);
  });
  // land_touch ($D636): over the runway within $3C its sideways drift kept in byte $16 (half
  // the difference in x, sign and size) and the rollout count set.
  def(0xD636, 'land_touch', r => {
    const ix = r.ix;
    if (rw(0x36).zf) return P.land_abort(r);
    P.steer_runway({ ix });
    M[at(ix, 9)] = (P.sign({ a: (-M[at(ix, 9)]) & 255 }).a + M[at(ix, 9)]) & 255;
    if (!P.within({ ix, hl: 0xD5BA, de: 0x3C }).cf) return fly(ix);
    let a = (((M[0xD5BB] - M[at(ix, 1)]) & 255) << 24 >> 25) & 255;
    if (a & 0x80) a = ((-a) & 255) | 0x80;
    M[at(ix, 0x16)] = a;
    next(ix);
    M[at(ix, 0x0A)] = 0;
    M[at(ix, 0x1F)] = (((M[at(ix, 0x19)] & 3) * 6) + 0x2B) & 255;
    return fly(ix);
  });
  def(0xD684, 'land_roll', r => {
    const ix = r.ix;
    if (rw(0x84).zf) return P.land_abort(r);
    let c = M[at(ix, 0x16)], a = 0x1E;
    if (c & 0x7F) { c = (c - 1) & 255; M[at(ix, 0x16)] = c; a = c & 0x80 ? 0x20 : 0x1C; }
    M[at(ix, 0x17)] = a;
    M[at(ix, 0x0B)] = (P.sign({ a: (0xC0 - M[at(ix, 0x0B)]) & 255 }).a + M[at(ix, 0x0B)]) & 255;
    if (count(ix)) return fly(ix);
    next(ix); M[at(ix, 0x17)] = 8;
    return fly(ix);
  });
  def(0xD6C2, 'land_turn_off', r => {
    const ix = r.ix;
    if (lostLow(rw(0xC2))) return P.explode({ ix });
    if (M[at(ix, 0x15)] !== 8) return fly(ix);
    const a = (M[at(ix, 0x0B)] - 4) & 255;
    M[at(ix, 0x0B)] = a;
    if (a !== 0x80) return fly(ix);
    next(ix); M[at(ix, 0x1F)] = 0x23;
    return fly(ix);
  });
  def(0xD6EB, 'land_taxi', r => {
    const ix = r.ix;
    if (lostB6(rw(0xEB))) return P.explode({ ix });
    if (count(ix)) return fly(ix);
    M[at(ix, 0x17)] = 0; next(ix);
    return fly(ix);
  });
  def(0xD704, 'land_park', r => {
    const ix = r.ix;
    if (lostB6(rw(0x04))) return P.explode({ ix });
    if (M[at(ix, 0x15)]) return fly(ix);
    const a = (M[at(ix, 0x0B)] - 4) & 255;
    M[at(ix, 0x0B)] = a;
    if (a) return fly(ix);
    next(ix); M[at(ix, 0x1B)] = 0x5A;
    return fly(ix);
  });
  // land_refuel ($D729): parked: repaired five a pass to $AA and refuelled a unit a pass.
  def(0xD729, 'land_refuel', r => {
    const ix = r.ix;
    if (lostB6(rw(0x29))) return P.explode({ ix });
    if (M[at(ix, 0x1B)] < 0xAA) M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] + 5) & 255;
    const a = (M[at(ix, 0x18)] + 1) & 255;
    if (a) M[at(ix, 0x18)] = a;
    return fly(ix);
  });
  def(0xD74B, 'land_out', r => {
    const ix = r.ix;
    if (lostB6(rw(0x4B))) return P.explode({ ix });
    if (M[at(ix, 0x1B)]) M[at(ix, 0x1B)]--;
    M[at(ix, 0x17)] = 8;
    if (count(ix)) return fly(ix);
    next(ix);
    return fly(ix);
  });
  def(0xD76D, 'land_turn_on', r => {
    const ix = r.ix;
    if (lostLow(rw(0x6D))) return P.explode({ ix });
    const a = (M[at(ix, 0x0B)] + 4) & 255;
    M[at(ix, 0x0B)] = a;
    if (a !== 0x40) return fly(ix);
    next(ix); M[at(ix, 0x17)] = 0x28; M[at(ix, 0x1F)] = 0x46;
    return fly(ix);
  });
  // land_take_off ($D792): down the runway; with the runway gone it is damaged every fourth pass
  // ($D7D6) by the island's state, and crashes when it has no more to lose.
  def(0xD792, 'land_take_off', r => {
    const ix = r.ix;
    const s = rw(0x92);
    if (s.zf && !(M[0xD7D6] = (M[0xD7D6] - 1) & 255)) {
      M[0xD7D6] = 4;
      const c = (((~s.a) & 0x0F) >> 2) + 1;
      const left = M[at(ix, 0x1E)] - c;
      if (left < 0) return P.explode({ ix });
      M[at(ix, 0x1E)] = left;
    }
    if (count(ix)) return fly(ix);
    next(ix); M[at(ix, 0x1F)] = 5;
    return fly(ix);
  });
  def(0xD7C2, 'land_climb', r => {
    const ix = r.ix;
    M[at(ix, 9)] = (M[at(ix, 9)] - 1) & 255;
    if (count(ix)) return fly(ix);
    M[at(ix, 0x1D)] = 0; M[at(ix, 0x19)] &= ~0x40;
    return fly(ix);
  });
  // steer_runway ($D7D7): the heading turned an eighth of the way to the runway's middle.
  def(0xD7D7, 'steer_runway', r => {
    const ix = r.ix;
    const d = (P.bearing_to({ ix, hl: 0xD5BA }).a - M[at(ix, 0x0B)]) & 255;
    setw(at(ix, 0x0A), (w(at(ix, 0x0A)) + ((d << 24 >> 24) * 32)) & 0xFFFF);
    return {};
  });

  // fuel_use ($DA13): fuel (byte $18) used every $1E passes, every $0A once damaged below $1E
  // (with the damage warning, $E31E, on its timer): one plus an eighth of the speed. A Walrus
  // standing still uses none unless damaged. Out of fuel it stops, and is lost (6; a Walrus
  // first gives its warning, $E332, and its bay is marked).
  def(0xDA13, 'fuel_use', r => {
    const ix = r.ix;
    let hl = 0xBB15;
    if (M[at(ix, 0x0D)] === 0x0C) {
      hl = 0xBB1E;
      if (!M[at(ix, 0x15)] && M[at(ix, 0x1E)] >= 0x1E) return {};
    }
    const t = (M[at(ix, 0x1C)] - 1) & 255;
    M[at(ix, 0x1C)] = t;
    if (!(t & 0x80)) return {};
    let c = 0x1E;
    if (M[at(ix, 0x1E)] < 0x1E) {
      if (P.timer_vehicle({ ix, hl }).cf) P.message({ hl: 0xE31E });
      c = 0x0A;
    }
    M[at(ix, 0x1C)] = c;
    c = ((P.abs_a({ a: M[at(ix, 0x15)] }).a >> 3) & 0x1F) + 1;
    const left = M[at(ix, 0x18)] - c;
    M[at(ix, 0x18)] = left & 255;
    if (left >= 0) return {};
    M[at(ix, 0x18)] = 0; M[at(ix, 0x17)] = 0;
    if (M[at(ix, 0x0D)] === 0x0C) {
      if (P.timer_vehicle({ ix, hl: 0xBB21 }).cf) P.message({ hl: 0xE332 });
      M[at(ix, 0x16)] |= 1;
      if (M[at(ix, 0x1A)] >= 4) return {};
      M[P.add_a({ hl: 0xBB76, a: M[at(ix, 0x19)] & 3 }).hl] = 2;
    }
    M[at(ix, 0x1A)] = 6; M[at(ix, 0x1B)] = 0x0A;
    return {};
  });
  // behind_carrier ($DC58, $DC63, $DC68): a copy of the carrier at $B980 ($DC78), moved by the
  // carrier's heading ($DCF3 or $DCCB) for the first and last, and the bearing to it.
  def(0xDC78, 'carrier_copy', () => { P.copy12({ hl: 0xBD20, de: 0xB980 }); return { iy: 0xB980 }; });
  def(0xDC58, 'carrier_stern', r => { P.carrier_copy({}); P.offset_32({ iy: 0xB980, hl: w(0xB98A) }); return P.bearing({ ix: r.ix, hl: 0xB980 }); });
  def(0xDC63, 'behind_carrier', r => { P.carrier_copy({}); return P.bearing({ ix: r.ix, hl: 0xB980 }); });
  def(0xDC68, 'carrier_bow', r => { P.carrier_copy({}); P.offset_7({ iy: 0xB980, hl: w(0xB98A) }); return P.bearing({ ix: r.ix, hl: 0xB980 }); });
  // park ($DC86): kept on the carrier: its place, height and heading copied ($DCA2), $69 higher,
  // level.
  def(0xDC86, 'park', r => {
    const ix = r.ix;
    P.on_carrier({ ix });
    setw(at(ix, 4), (w(at(ix, 4)) + 0x69) & 0xFFFF);
    M[at(ix, 9)] = 0; M[at(ix, 0x0C)] = 0;
    return {};
  });
  def(0xDCA2, 'on_carrier', r => P.copy11({ hl: 0xBD21, de: at(r.ix, 1) }));
  // off_stern ($DCAC): a Walrus put down at the carrier's stern: on the carrier at height $1E,
  // facing the other way, moved back by its heading.
  def(0xDCAC, 'off_stern', r => {
    const ix = r.ix;
    P.on_carrier({ ix });
    M[at(ix, 4)] = 0x1E;
    const hl = w(at(ix, 0x0A));
    M[at(ix, 0x0B)] = ((hl >> 8) + 0x80) & 255;
    M[at(ix, 9)] = 0; M[at(ix, 0x0C)] = 0;
    return P.offset_7({ iy: ix, hl });
  });
  // offset_7 ($DCCB) and offset_32 ($DCF3): the thing at IY moved by the sine and cosine of the
  // heading in HL (negated), 7.5 or 32 times.
  const offset = (iy, hl, f) => {
    const t = P.trig_fine({ hl: (-hl) & 0xFFFF }).hl;
    const add = (p, a) => set24(p, (get24(p) + f(a << 24 >> 24)) & 0xFFFFFF);
    add(at(iy, 1), t & 255);
    add(at(iy, 6), (-(t >> 8)) & 255);
    return {};
  };
  def(0xDCCB, 'offset_7', r => offset(r.iy, r.hl, v => v * 8 - (v >> 1)));
  def(0xDCF3, 'offset_32', r => offset(r.iy, r.hl, v => v * 32));
  // radar_needle ($DD2F): on the carrier's two screens with the radar ($12, $17), the needle at
  // $B905 pointed at the vehicle being tracked ($B9B7: its number, and bit 7 for a Manta) for
  // $B9B8 passes, by bank 0's arctangent from the carrier's place ($B724, $B729).
  def(0xDD2F, 'radar_needle', r => {
    const ix = r.ix;
    if (!M[0xB9B8]) return {};
    if (M[0xB755] !== 0x12 && M[0xB755] !== 0x17) return {};
    const t = M[0xB9B7];
    let cf = !!(t & 0x80);
    if (M[ix] & 8) cf = !cf;
    if (cf) return {};
    if ((M[at(ix, 0x19)] & 3) !== (t & 0x7F)) return {};
    if (!(M[0xB9B8] = (M[0xB9B8] - 1) & 255)) { M[0xB904] = 0; return {}; }
    const dx = (w(at(ix, 1)) - w(0xB724)) & 0xFFFF, dz = (w(at(ix, 6)) - w(0xB729)) & 0xFFFF;
    const a = P.far(0, 0xE800, { hl: dx, de: dz }).a;
    M[0xB905] = (a - M[0xBD2B]) & 255;
    M[0xB904] = 1;
    return {};
  });
  // radio_range ($E976): a vehicle further than DE from the carrier is out of its radio's range
  // (6), and while further than HL its bit at $B97E (Walrus) or $B97F (Manta) is set and the
  // warning ($E308) given on its timer ($BB18 or $BB0F).
  def(0xE976, 'radio_range', r => {
    const ix = r.ix;
    if (P.near_carrier_x({ ix, hl: r.hl }).cf) return { cf: true };
    if (!P.near_carrier_x({ ix, hl: r.de }).cf) M[at(ix, 0x1A)] = 6;
    const c = M[at(ix, 0x19)] & 3;
    let a = 0x80;
    for (let b = c || 256; b; b--) a = ((a << 1) | (a >> 7)) & 255;
    let hl = 0xB97E, de = 0xBB18;
    if (M[ix] & 8) { de = 0xBB0F; hl = 0xB97F; }
    M[hl] |= a;
    if (!P.timer_of({ hl: de, a: c }).cf) return {};
    return P.message({ hl: 0xE308 });
  });
  // near_copy ($EC2A): within, for the carrier's copy at $B980, the distance kept at $B739.
  def(0xEC2A, 'near_copy', r => within(r.ix, get24(0xB981), get24(0xB986), w(0xB739)));
  // turn_toward ($EB33): the turning (byte $0C) changed to bring the heading round to A: hard
  // over (two a pass, to 16) when more than $14 off or turning away, else eased so that it
  // turns as much as it is off.
  def(0xEB33, 'turn_toward', r => {
    const ix = r.ix, sg = v => P.sign({ a: v }).a, abs = v => P.abs_a({ a: v }).a;
    const diff = (r.a - M[at(ix, 0x0B)]) & 255;
    let c = sg(diff);
    const d = abs(diff);
    const apply = c2 => {
      const b = (c2 + M[at(ix, 0x0C)]) & 255;
      if (abs(b) < 0x11 || ((c2 ^ b) & 0x80)) M[at(ix, 0x0C)] = b;
      return {};
    };
    if (d < 0x14 && ((sg(M[at(ix, 0x0C)]) ^ c) & 0x80)) {
      const b = M[at(ix, 0x0C)];
      c = sg(b);
      const a = abs(b);
      if (a === d) return {};
      if (a < d) return apply(c);
      return apply((-c) & 255);
    }
    return apply((-(c * 2)) & 255);
  });
  // any_zero ($EB7C): zero when one of the three bytes at HL is.
  def(0xEB7C, 'any_zero', r => {
    for (let k = 0; k < 3; k++) if (!M[(r.hl & 0xFF00) | ((r.hl + k) & 255)]) return { zf: true, a: 0 };
    return { zf: false, a: 0 };
  });
  // carrier_steady ($EB85): carry when the carrier is going forward under $0D and turning under
  // 3; else why not: $DE8D (going astern), $DE99 (too fast), $DE9D (turning).
  def(0xEB85, 'carrier_steady', () => {
    const s = M[0xBD35];
    const no = hl => { const q = P.message({ hl }); return { a: q.a, cf: false, iy: 0xBD20 }; };
    if (s & 0x80) return no(0xDE8D);
    if (s >= 0x0D) return no(0xDE99);
    if (P.abs_a({ a: M[0xBD2C] }).a >= 3) return no(0xDE9D);
    return { cf: true, iy: 0xBD20 };
  });
  // climb_toward ($EBB2): the pitch (byte 9) changed a step to bring the height to DE, to no
  // more than 4 either way, and levelled within $0A.
  def(0xEBB2, 'climb_toward', r => {
    const ix = r.ix, h = w(at(ix, 4)), sg = v => P.sign({ a: v }).a;
    const below = h < r.de;
    let d = (h - r.de) & 0xFFFF;
    if (d & 0x8000) d = (-d) & 0xFFFF;
    if (d < 0x0A) {
      const s = sg(M[at(ix, 9)]);
      if (s) M[at(ix, 9)] = (M[at(ix, 9)] - (s << 24 >> 24)) & 255;
      return {};
    }
    const b = below ? 0xFF : 1;
    const c = (b + M[at(ix, 9)]) & 255;
    const s = sg(c);
    if (s && !((s ^ b) & 0x80) && P.abs_a({ a: c }).a >= 5) return {};
    M[at(ix, 9)] = c;
    return {};
  });
  // The orders a vehicle is given in its slot (the table at $D3F8): 0 follow the carrier
  // ($EC95), 1 hold ($EC9B), 2 go to the place in the slot ($ECE8). Carry when the move is to
  // change speed as well.
  def(0xEC95, 'order_follow', r => {
    const a = P.carrier_stern({ ix: r.ix }).a;
    return P.order_steer({ ix: r.ix, a });
  });
  def(0xEC9B, 'order_hold', r => {
    const ix = r.ix;
    M[at(ix, 0x19)] &= ~0x40;
    if (M[ix] & 8) {
      P.climb_toward({ ix, de: P.table_get({ hl: 0xB8DB, a: M[at(ix, 0x19)] & 3 }).hl });
      const c = M[at(ix, 0x0C)], a = P.abs_a({ a: c }).a;
      if (a === 0x18) return { cf: false };
      let s = P.sign({ a: a < 0x18 ? c : (-c) & 255 }).a;
      if (!s) s = 1;
      M[at(ix, 0x0C)] = (s + c) & 255;
      return { cf: false };
    }
    M[at(ix, 0x17)] = 0;
    const s = P.sign({ a: (-M[at(ix, 0x0C)]) & 255 }).a;
    if (s) M[at(ix, 0x0C)] = (s + M[at(ix, 0x0C)]) & 255;
    return { cf: true };
  });
  def(0xECE8, 'order_go', r => {
    const ix = r.ix, slot = r.de, air = !!(M[ix] & 8);
    let a;
    if (!P.within({ ix, hl: slot, de: air ? 0x0BB8 : 0x03E8 }).cf) {
      a = M[P.add_a({ hl: air ? 0xB8E2 : 0xB8E5, a: M[at(ix, 0x19)] & 3 }).hl];
    } else if (air) {
      a = 0x14;
      if (P.within({ ix, hl: slot, de: 0x64 }).cf && M[at(ix, 0x15)] < 0x15) { M[slot] = 1; return P.order_hold({ ix }); }
    } else {
      a = 0x0A;
      if (P.within({ ix, hl: slot, de: 0x32 }).cf && M[at(ix, 0x15)] < 0x0B) { M[slot] = 1; return P.order_hold({ ix }); }
    }
    M[at(ix, 0x17)] = a;
    return P.order_steer({ ix, a: P.bearing_to({ ix, hl: slot }).a });
  });
  // order_steer ($ED4D): turned towards heading A, and a flying vehicle brought to its height
  // ($B8DB).
  def(0xED4D, 'order_steer', r => {
    const ix = r.ix;
    P.turn_toward({ ix, a: r.a });
    if (M[ix] & 8) P.climb_toward({ ix, de: P.table_get({ hl: 0xB8DB, a: M[at(ix, 0x19)] & 3 }).hl });
    return { cf: true };
  });

  // walrus_turn ($D7FC), kind $0C: a Walrus. Byte $19 bit 7 (set while it lines up to come
  // aboard) cleared each pass; by its state: 0 in its bay, kept at the stern ($DCAC); 1 going down
  // the ramp for a count, then out in the water (2, message $DE77); 2 driving clear; 3 driving
  // under orders (the table at $D894) or by hand ($D879); 4 coming home ($D89E); 5 up the ramp
  // ($D93B); 6 and on, stranded: lost ($FB66) unless still afloat (byte $16 bit 0), when it slows
  // to a stop. Out of its bay it may lose the radio ($E976) and uses fuel ($DA13).
  def(0xD7FC, 'walrus_turn', r => {
    const ix = r.ix;
    M[at(ix, 0x19)] &= 0x7F;
    const st = M[at(ix, 0x1A)] & 0x0F;
    if (!st) return P.off_stern({ ix });
    P.radio_range({ ix, hl: 0x2328, de: 0x2EE0 });
    P.radar_needle({ ix });
    if (st === 1) {
      if ((M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) return P.off_stern({ ix });
      M[at(ix, 0x1A)] = 2; M[at(ix, 0x1B)] = 0x0A;
      M[ix] &= ~2;
      M[P.add_a({ hl: 0xBB76, a: M[at(ix, 0x19)] & 3 }).hl] = 2;
      M[0xB901] = 0x0F;
      return P.message({ hl: 0xDE77 });
    }
    P.fuel_use({ ix });
    if (st === 2) {
      P.walrus_drive({ ix });
      if ((M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) return {};
      M[at(ix, 0x1A)] = 3; M[at(ix, 0x19)] &= ~0x40;
      return {};
    }
    if (st === 3) {
      const v = M[at(ix, 0x19)];
      if (!(v & 0x20)) return P.walrus_drive({ ix });
      const de = P.slot_entry({ hl: 0xB873, a: v }).hl;
      const q = P.dispatch({ hl: 0xD894, a: M[de], ix, de });
      if (!q.cf) return P.move({ ix });
      return P.walrus_drive({ ix });
    }
    if (st === 4) return P.walrus_home({ ix });
    if (st === 5) return P.walrus_board({ ix });
    if (!(M[at(ix, 0x16)] & 1)) return P.explode({ ix });
    if (!M[at(ix, 0x15)]) return {};
    M[at(ix, 0x17)] = 0;
    return P.fly({ ix });
  });
  // walrus_drive ($D879): driving: held to $10 going forward in open water (further than $B04
  // from the island), then the speed and place moved on.
  def(0xD879, 'walrus_drive', r => {
    const ix = r.ix, s = M[at(ix, 0x15)];
    if (!(s & 0x80) && s >= 0x10 && !P.near_island_b04({ ix }).cf) P.speed_cap({ ix, c: 0x10 });
    return P.fly({ ix });
  });
  // walrus_home ($D89E), state 4: to the carrier's stern ($DC68): $18 further than $3E8, $0C
  // nearer; within $96 lined up (bit 7 of byte $19) at the carrier's speed and 3, to $17; within
  // $0F it comes aboard once a bay is free ($BB77) and the carrier is steady, else it waits.
  def(0xD89E, 'walrus_home', r => {
    const ix = r.ix;
    M[0xD8C2] = P.carrier_bow({ ix }).a;
    let speed;
    setw(0xB739, 0x96);
    if (!P.near_copy({ ix }).cf) {
      setw(0xB739, 0x3E8);
      speed = P.near_copy({ ix }).cf ? 0x0C : 0x18;
    } else {
      M[at(ix, 0x19)] |= 0x80;
      setw(0xB739, 0x0F);
      if (!P.near_copy({ ix }).cf) {
        speed = (P.abs_a({ a: M[0xBD35] }).a + 3) & 255;
        if (speed >= 0x18) speed = 0x17;
      } else {
        if (P.any_zero({ hl: 0xBB77 }).zf || !P.carrier_steady({}).cf) return P.walrus_wait({ ix });
        M[at(ix, 0x1A)] = 5;
        M[P.add_a({ hl: 0xBB76, a: M[at(ix, 0x19)] & 3 }).hl] = 0;
        M[at(ix, 0x15)] = 0;
        return {};
      }
    }
    M[at(ix, 0x17)] = speed;
    P.turn_toward({ ix, a: M[0xD8C2] });
    return P.walrus_drive({ ix });
  });
  // walrus_wait ($D90F): told to wait (3), at $0A, its order cleared, message $DE7E.
  def(0xD90F, 'walrus_wait', r => {
    const ix = r.ix;
    M[at(ix, 0x1A)] = 3;
    M[at(ix, 0x19)] &= ~0x40;
    const c = M[at(ix, 0x19)];
    M[P.add_a({ hl: 0xBB76, a: c & 3 }).hl] = 2;
    M[at(ix, 0x17)] = 0x0A;
    M[P.slot_entry({ hl: 0xB873, a: c }).hl] = 0;
    return P.message({ hl: 0xDE7E });
  });
  // walrus_board ($D93B), state 5: held at the stern while it turns a step a pass to face the
  // carrier's way round; then in its bay (0, bit 1 of byte 0 set).
  def(0xD93B, 'walrus_board', r => {
    const ix = r.ix;
    if (!P.carrier_steady({}).cf) return P.walrus_wait({ ix });
    const c = M[at(ix, 0x0B)];
    M[at(ix, 0x15)] = 0; M[at(ix, 0x17)] = 0;
    P.off_stern({ ix });
    const d = (c - M[0xBD2B] + 0x80) & 255;
    if (d) { M[at(ix, 0x0B)] = (c - P.sign({ a: d }).a) & 255; return {}; }
    M[at(ix, 0x1A)] = 0;
    M[ix] |= 2;
    M[0xB901] = 0;
    return {};
  });

  // shot_turn ($D989), kind $0D: a shot, gone after $28 passes, flown on ($D9F1).
  def(0xD989, 'shot_turn', r => {
    const ix = r.ix, n = (M[at(ix, 0x1B)] + 1) & 255;
    M[at(ix, 0x1B)] = n;
    if (n === 0x28) { M[ix] &= ~1; return {}; }
    return P.shot_fly({ ix });
  });
  // missile_turn ($D999), kind $10: a missile, spinning ($EC a pass), exploding after $32
  // passes. While its target (bytes $16, $17) is still there and the kind it was ($1F), it
  // turns towards it, four a pass or straight on when within three, and pitches a step towards
  // it ($F35E); otherwise it forgets it. Then flown on ($D9F1).
  def(0xD999, 'missile_turn', r => {
    const ix = r.ix;
    M[at(ix, 0x0C)] = (M[at(ix, 0x0C)] + 0xEC) & 255;
    const n = (M[at(ix, 0x1B)] + 1) & 255;
    M[at(ix, 0x1B)] = n;
    if (n === 0x32) return P.explode({ ix });
    const t = M[at(ix, 0x17)];
    if (t !== 0xFF && t !== 0) {
      const q = P.target_alive({ ix });
      if (!q.zf) { M[at(ix, 0x16)] = 0; M[at(ix, 0x17)] = 0; }
      else {
        const b = P.bearing({ ix, hl: q.hl }).a;
        const c = (b - M[at(ix, 0x0B)]) & 255;
        let a, cf;
        if (P.abs_a({ a: c }).a < 3) { a = b; cf = true; }
        else { const v = ((P.sign({ a: c }).a * 4) & 255) + M[at(ix, 0x0B)]; a = v & 255; cf = v > 255; }
        M[at(ix, 0x0B)] = a;
        const p = P.aim_pitch({ ix, iy: q.iy, cf }).a;
        M[at(ix, 9)] = (P.sign({ a: (p - M[at(ix, 9)]) & 255 }).a + M[at(ix, 9)]) & 255;
      }
    }
    return P.shot_fly({ ix });
  });
  // shot_fly ($D9F1): moved twice, checked against the other things between; at the sea or the
  // ground it is gone ($DA07).
  def(0xD9F1, 'shot_fly', r => {
    const ix = r.ix;
    if (P.travel({ ix }).sf) return P.shot_down({ ix });
    P.collide({ ix });
    if (!(M[ix] & 1)) return {};
    if (!P.travel({ ix }).sf) return {};
    return P.shot_down({ ix });
  });
  // shot_down ($DA07): a shot or missile that came down: over the island it may hit the runway
  // ($E45F); then it explodes.
  def(0xDA07, 'shot_down', r => {
    if (P.near_island_b04({ ix: r.ix }).cf) P.jump(0xE45F, { ix: r.ix });
    return P.explode({ ix: r.ix });
  });
  // target_alive ($F347): zero when the thing at bytes $16, $17 is in use and still of the kind
  // in byte $1F; IY and HL it.
  def(0xF347, 'target_alive', r => {
    const ix = r.ix, hl = w(at(ix, 0x16));
    if (!(M[hl] & 1)) return { zf: false, a: 1, hl };
    if (M[at(hl, 0x0D)] === M[at(ix, 0x1F)]) return { zf: true, a: M[at(hl, 0x0D)], hl, iy: hl };
    return { zf: false, a: 1, hl, iy: hl };
  });
  // aim_pitch ($F35E): the angle up to the thing at IY (aimed at the height of its middle for
  // kinds 3 to 7, by the table at $B9C2): its distance taken as the longer of x and z and half
  // the shorter, and bank 0's arctangent. The subtractions take in the carry they are given.
  def(0xF35E, 'aim_pitch', r => {
    const ix = r.ix, iy = r.iy;
    let c = r.cf ? 1 : 0;
    const sub = (x, y) => { const d = x - y - c; c = d < 0 ? 1 : 0; return d & 0xFFFF; };
    let dx = sub(w(at(ix, 1)), w(at(iy, 1)));
    if (dx & 0x8000) dx = (-dx) & 0xFFFF;
    let dz = sub(w(at(ix, 6)), w(at(iy, 6)));
    if (dz & 0x8000) dz = (-dz) & 0xFFFF;
    const lo = Math.min(dx, dz), hi = dz < dx ? dx : dz;
    const de = ((lo >> 1) + hi) & 0xFFFF;
    let bc = w(at(iy, 4));
    const k = M[at(iy, 0x0D)];
    if (k >= 8) c = 0;
    else if (k < 3) c = 1;
    else { const t = P.table_get({ hl: 0xB9C2, a: k - 3 }).hl + bc; c = t > 0xFFFF ? 1 : 0; bc = t & 0xFFFF; }
    const hl = sub(w(at(ix, 4)), bc);
    return P.far(0, 0xE800, { hl, de, bc });
  });
  // travel ($F3DE): moved along its heading and climb, the height lowered by the climb; the sign
  // flag set when the height goes below 0.
  def(0xF3DE, 'travel', r => {
    const ix = r.ix;
    const v = P.velocity({ ix });
    P.step_by({ ix, hl: v.hl, de: v.de });
    const h = (w(at(ix, 4)) - (v.bc & 0xFFFF)) & 0xFFFF;
    setw(at(ix, 4), h);
    return { sf: !!(h & 0x8000), a: h >> 8 };
  });

  // fall ($E3F1 and like it): the falling speed A kept in byte k and added, signed, to the height;
  // gives the new height and whether it went below 0 (the thing is not moved then).
  const fallBy = (ix, a) => {
    const h = (w(at(ix, 4)) + ((a & 0x80) ? a - 0x100 : a)) & 0xFFFF;
    if (h & 0x8000) return { h, under: true };
    return { h, under: false };
  };
  // gravity ($E3E0 and its copies): byte k less $0A, unless that would take it past $75 either way.
  const gravity = (ix, k) => {
    const v = M[at(ix, k)], c = (v - 0x0A) & 255;
    const a = P.abs_a({ a: c }).a < 0x76 ? c : v;
    M[at(ix, k)] = a;
    return a;
  };
  // drift: the signed byte at k added to the 24-bit place at p.
  const drift = (ix, k, p) => {
    const c = M[at(ix, k)];
    set24(at(ix, p), (get24(at(ix, p)) + ((c & 0x80) ? c - 0x100 : c)) & 0xFFFFFF);
  };
  // debris_turn ($E3CE), kind 8: a piece thrown out by an explosion, tumbling (pitch by byte $18,
  // turning by $19), falling ever faster (byte $16), drifting by bytes $15 and $17; gone below
  // the sea.
  def(0xE3CE, 'debris_turn', r => {
    const ix = r.ix;
    M[at(ix, 9)] = (M[at(ix, 9)] + M[at(ix, 0x18)]) & 255;
    M[at(ix, 0x0C)] = (M[at(ix, 0x0C)] + M[at(ix, 0x19)]) & 255;
    const f = fallBy(ix, gravity(ix, 0x16));
    if (f.under) { M[ix] &= ~1; return {}; }
    setw(at(ix, 4), f.h);
    drift(ix, 0x15, 1);
    drift(ix, 0x17, 6);
    return {};
  });

  // turret_turn ($FBFC), kind $0F: a gun the enemy built on an island. While the island is the
  // enemy's (bit 7 of its entry's fourth byte) it runs by its state (the table at $FC19); once the
  // island is not, it blows up at random, 5 times in 256 a pass.
  def(0xFBFC, 'turret_turn', r => {
    const ix = r.ix, b = w(0xB95A), de = (b & 0xFF00) | ((b + 3) & 255);
    if (M[de] & 0x80) return P.dispatch({ hl: 0xFC19, a: M[at(ix, 0x1A)], ix, de });
    if (P.random({}).a < 5) return P.explode({ ix });
    return {};
  });
  // turret_reload ($FC1F), 0: every 10 passes; each tenth time one shell more (bits 2 to 4 of
  // byte $19, up to 7), then to state 1 and on into it.
  def(0xFC1F, 'turret_reload', r => {
    const ix = r.ix;
    if ((M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) return {};
    M[at(ix, 0x1B)] = 0x0A;
    if (!(M[at(ix, 0x18)] = (M[at(ix, 0x18)] - 1) & 255)) {
      M[at(ix, 0x18)] = 0x0A;
      const c = M[at(ix, 0x19)];
      if ((c & 0x1C) !== 0x1C) M[at(ix, 0x19)] = (c + 4) & 255;
    }
    M[at(ix, 0x1A)] = (M[at(ix, 0x1A)] + 1) & 255;
    return P.turret_look({ ix, de: r.de });
  });
  // the way a turret faces when it rests: a quarter of the compass by the low bits of byte $19,
  // and $20 on
  const restWay = ix => ((M[at(ix, 0x19)] & 3) << 6) + 0x20 & 255;
  // turn a turret 8 a pass towards b, or onto it when within 8; true when on it
  const swing = (ix, b) => {
    const c = (b - M[at(ix, 0x0B)]) & 255;
    if (P.abs_a({ a: c }).a < 8) { M[at(ix, 0x0B)] = b; return true; }
    M[at(ix, 0x0B)] = ((P.sign({ a: c }).a * 8) + M[at(ix, 0x0B)]) & 255;
    return false;
  };
  // turret_look ($FC43), 1: with shells, it looks for a target within $2710 ($FC78); without, or
  // with none in reach, it turns back to rest ($FC4A), then reloads (state 0).
  def(0xFC43, 'turret_look', r => {
    const ix = r.ix;
    if (M[at(ix, 0x19)] & 0x1C) {
      // the island's second byte: its use; a turret on a stockpile (4) holds its fire
      const isl = (r.de & 0xFF00) | ((r.de - 1) & 255), u = M[isl] & 7;
      if (u === 4) return {};
      let hl = 0xBD80;
      if (!(u & 1)) {
        const q = P.vehicle_pick({});
        hl = q.cf ? q.hl : 0xBD20;
      }
      if (P.within_thing({ ix, hl, de: 0x2710 }).cf) {
        setw(at(ix, 0x16), hl);
        M[at(ix, 0x1A)] = 2; M[at(ix, 0x1B)] = 0x32;
        M[at(ix, 0x1F)] = M[at(hl, 0x0D)];
        return P.turret_aim({ ix });
      }
    }
    if (swing(ix, restWay(ix))) {
      M[at(ix, 0x1A)] = (M[at(ix, 0x1A)] - 1) & 255;
      M[at(ix, 0x1B)] = 0x0A;
    }
    return {};
  });
  // turret_aim ($FCAE), 2: for up to $32 passes, while the target is there and within $5F of the
  // way it rests, turned 8 a pass towards it; once on it with fewer than 5 passes left, a shell
  // fired (a missile, $FD12) and back to state 0, with a warning ($BB25) when the target is a
  // carrier.
  def(0xFCAE, 'turret_aim', r => {
    const ix = r.ix;
    const q = P.target_alive({ ix });
    const stop = () => { M[at(ix, 0x1A)] = 0; M[at(ix, 0x1B)] = 0x0A; return {}; };
    if (!q.zf) return stop();
    if (!(M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) return stop();
    const b = P.bearing({ ix, hl: q.hl }).a;
    if (P.abs_a({ a: (restWay(ix) - b) & 255 }).a >= 0x5F) return stop();
    if (!swing(ix, b)) return {};
    if (M[at(ix, 0x1B)] >= 5) return {};
    M[at(ix, 0x19)] = (M[at(ix, 0x19)] - 4) & 255;
    M[at(ix, 0x1A)] = 0; M[at(ix, 0x1B)] = 0x0A;
    if (M[at(ix, 0x1F)] === 1) P.timer_BB25({});
    return P.launch({ ix });
  });
  // vehicle_pick ($EF25): one of our Mantas (kind $0A) 3 times in 8 when there are any, else one
  // of our Walruses ($0C) half the time: the first found when one, the second when two; carry
  // with it in HL, none without.
  def(0xEF25, 'vehicle_pick', () => {
    for (const [kind, odds] of [[0x0A, 0x50], [0x0C, 0x80]]) {
      const q = P.far(3, 0xC758, { a: kind });
      if (q.zf) { if (kind === 0x0C) return { cf: false, a: 0 }; continue; }
      if (kind === 0x0A ? P.random({}).a < odds : P.random({}).a >= odds) { if (kind === 0x0C) return { cf: false }; continue; }
      return { cf: true, hl: q.c & 1 ? q.hl : q.de };
    }
  });

  // bomb_turn ($EDDE), kind $11: a bomb, gone after $32 passes; moved on its heading, falling ever
  // faster (byte $1A). At the sea it explodes; on the island it bounces (the sound $900F), back up
  // at three quarters of the speed it came down.
  def(0xEDDE, 'bomb_turn', r => {
    const ix = r.ix, n = (M[at(ix, 0x1B)] + 1) & 255;
    M[at(ix, 0x1B)] = n;
    if (n === 0x32) return P.explode({ ix });
    const v = P.velocity({ ix });
    P.step_by({ ix, hl: v.hl, de: v.de });
    let f = fallBy(ix, gravity(ix, 0x1A)).h;
    if (f & 0x8000) {
      if (!P.near_island_b04({ ix }).cf) return P.explode({ ix });
      P.sfx_900F({});
      f = (-f) & 0xFFFF;
      const a = (-M[at(ix, 0x1A)]) & 255;
      M[at(ix, 0x1A)] = a - (a >> 2);
    }
    setw(at(ix, 4), f);
    return {};
  });
  // flare_turn ($EE3A), kind $12: gone after $46 passes; each pass the sound $9017 and moved on its
  // heading and climb.
  def(0xEE3A, 'flare_turn', r => {
    const ix = r.ix, n = (M[at(ix, 0x1B)] + 1) & 255;
    M[at(ix, 0x1B)] = n;
    if (n === 0x46) return P.explode({ ix });
    P.sfx_9017({});
    const v = P.velocity({ ix });
    P.step_by({ ix, hl: v.hl, de: v.de });
    return {};
  });
  // pod_turn ($EE52), kind $13: the pod that builds a command centre, moved as a vehicle ($F3F5)
  // and falling ever faster (byte $1C, $0A a pass), until it lands ($EE77).
  def(0xEE52, 'pod_turn', r => {
    const ix = r.ix;
    M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] + 1) & 255;
    P.move({ ix });
    const a = (M[at(ix, 0x1C)] - 0x0A) & 255;
    M[at(ix, 0x1C)] = a;
    const f = fallBy(ix, a);
    if (!f.under) { setw(at(ix, 4), f.h); return {}; }
    return P.pod_land({ ix });
  });
  // pod_land ($EE77): gone; on an island that is someone's already, or in the sea, a message
  // ($E148, $E13A). Otherwise the island is ours, given the use the pod was set for (byte $19, low
  // bits: 1 a defence island, 2 a factory, 3 a stockpile): its entry marked, its countdown ($BA01
  // on) $28, its two defences ($BD40, $BD60) cleared to be built, the launcher's kind 3 on from
  // the use; the island's message countdown started, bank 7 told ($CAF3), and the score: 500, or
  // 10,000 with a held message when that was the last island ($20 from bank 7).
  def(0xEE77, 'pod_land', r => {
    const ix = r.ix;
    M[ix] &= ~1;
    const iy = w(0xB95A);
    if (M[at(iy, 2)] & 0x80) return P.message({ hl: 0xE148 });
    if (!P.near_island_b04({ ix }).cf) return P.message({ hl: 0xE13A });
    let a = (M[at(ix, 0x19)] & 3) - 1 & 255;
    if (!a) a = 3;
    const c = (((a >> 3) | (a << 5)) & 255) | 0x81;
    M[at(iy, 2)] = (M[at(iy, 2)] & 0x18) | c;
    M[at(iy, 3)] |= 0x10;
    M[0xBA00 | ((M[0xB908] * 4 + 1) & 255)] = 0x28;
    M[0xBD40] &= ~2; M[0xBD60] &= ~2;
    M[0xBD6D] = (a + 3) & 255;
    P.timer_start({ a: M[0xB908], de: 0xAE9D, hl: 0xBB2F });
    if (P.far(7, 0xCAF3, {}).a === 0x20) {
      P.score_count({ hl: 0x2710 });
      return P.message_hold({ hl: 0xE127 });
    }
    P.score_count({ hl: 0x01F4 });
    return P.message({ hl: 0xE11C });
  });

  // drone_turn ($EF92), kind $14: one of the drones an island launches. Every 5 passes it burns
  // a unit of fuel (byte $18); with none it spins and dives (the turning and pitch pushed to their
  // ends) and is lost at the sea. Otherwise it runs by its state (the table at $EFDC).
  def(0xEF92, 'drone_turn', r => {
    const ix = r.ix;
    let dry = !M[at(ix, 0x18)];
    if (!dry && !(M[at(ix, 0x1C)] = (M[at(ix, 0x1C)] - 1) & 255)) {
      M[at(ix, 0x1C)] = 5;
      dry = !(M[at(ix, 0x18)] = (M[at(ix, 0x18)] - 1) & 255);
    }
    if (!dry) return P.dispatch({ hl: 0xEFDC, a: M[at(ix, 0x1A)], ix, iy: r.iy });
    const t = M[at(ix, 0x0C)];
    M[at(ix, 0x0C)] = (P.sign({ a: (-t) & 255 }).a * 4 + t) & 255;
    const p = M[at(ix, 9)];
    M[at(ix, 9)] = (P.sign({ a: (0x40 - p) & 255 }).a * 2 + p) & 255;
    P.travel({ ix });
    P.move_on({ ix });
    if (M[at(ix, 5)] & 0x80) return P.explode({ ix });
    return {};
  });
  // turn the turning (byte $0C) towards half of d the other way, a step a pass
  const steerBy = (ix, d) => {
    const t = M[at(ix, 0x0C)];
    const v = (P.sign({ a: ((((-d) & 255) << 24 >> 25) - t) & 255 }).a + t);
    M[at(ix, 0x0C)] = v & 255;
    return v > 255;
  };
  // drone_launch ($EFF0), 0: 8 passes of climbing out ($EFF8).
  def(0xEFF0, 'drone_launch', r => {
    M[at(r.ix, 0x1B)] = 8; M[at(r.ix, 0x1A)] = 1;
    return P.drone_climb(r);
  });
  // drone_climb ($EFF8), 1: turning, pitching up and speeding up by $10, 8 and 8 a pass; then a
  // target ($F016).
  def(0xEFF8, 'drone_climb', r => {
    const ix = r.ix;
    M[at(ix, 0x0C)] = (M[at(ix, 0x0C)] + 0x10) & 255;
    M[at(ix, 9)] = (M[at(ix, 9)] + 8) & 255;
    M[at(ix, 0x15)] = (M[at(ix, 0x15)] + 8) & 255;
    if ((M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) return P.move_on({ ix });
    return P.drone_pick(r);
  });
  // drone_pick ($F016): state 2 and a target: the carrier at $BD80 for a drone of ours (bit 0 of
  // byte $19 clear), else one of our vehicles ($EF25) or our carrier.
  def(0xF016, 'drone_pick', r => {
    const ix = r.ix;
    M[at(ix, 0x1A)] = 2;
    let hl = 0xBD80;
    if (M[at(ix, 0x19)] & 1) { const q = P.vehicle_pick({}); hl = q.cf ? q.hl : 0xBD20; }
    setw(at(ix, 0x16), hl);
    M[at(ix, 0x1F)] = M[at(hl, 0x0D)];
    return P.drone_close(r);
  });
  // drone_check ($F33B): zero while the target is there; otherwise state 5, moved, and its
  // caller left (the return address dropped).
  def(0xF33B, 'drone_check', r => {
    const q = P.target_alive({ ix: r.ix });
    if (q.zf) return q;
    M[at(r.ix, 0x1A)] = 5;
    return Object.assign({}, P.move({ ix: r.ix }), { drop: 1, gone: true });
  });
  // drone_close ($F03B), 2: steering for the target, climbing or diving 4 a pass to be $3E8 above
  // it (while the pitch stays within $28), speeding up by 3 to $64; within $BB8, state 3.
  def(0xF03B, 'drone_close', r => {
    const ix = r.ix;
    const q = P.drone_check({ ix });
    if (q.gone) return {};
    const iy = q.iy, d = (P.bearing({ ix, hl: q.hl }).a - M[at(ix, 0x0B)]) & 255;
    if (d) steerBy(ix, d);
    const t = w(at(iy, 4)) + 0x3E8, under = (t & 0xFFFF) - w(at(ix, 4)) - (t > 0xFFFF ? 1 : 0) < 0;
    const c = ((under ? 4 : 0xFC) + M[at(ix, 9)]) & 255;
    if (P.abs_a({ a: c }).a < 0x28) M[at(ix, 9)] = c;
    if (P.within_thing({ ix, hl: iy, de: 0x0BB8 }).cf) M[at(ix, 0x1A)] = 3;
    const s = M[at(ix, 0x15)];
    if (s < 0x64) M[at(ix, 0x15)] = (s + 3) & 255;
    return P.move({ ix });
  });
  // slow by 5 to $32, then moved
  const slow = ix => {
    const s = M[at(ix, 0x15)];
    if (s >= 0x32) M[at(ix, 0x15)] = (s - 5) & 255;
    return P.move({ ix });
  };
  // drone_attack ($F09B), 3: steering and pitching for the target; when both are within 5 of
  // it, 50 times in 256 a missile fired at it ($FD12), with a warning when it is a carrier, one
  // of its two shots used (byte $19), then away (4), or home (6) with none left. Within $4B0 of
  // the target it turns away (4) too. It slows by 5 to $32.
  def(0xF09B, 'drone_attack', r => {
    const ix = r.ix;
    const q = P.drone_check({ ix });
    if (q.gone) return {};
    const d = (P.bearing({ ix, hl: q.hl }).a - M[at(ix, 0x0B)]) & 255;
    const cf = steerBy(ix, d);
    const p = (P.aim_pitch({ ix, iy: q.iy, cf }).a - M[at(ix, 9)]) & 255;
    M[at(ix, 9)] = (P.sign({ a: p }).a * 4 + M[at(ix, 9)]) & 255;
    if (P.abs_a({ a: p }).a < 5 && P.abs_a({ a: d }).a < 5 && P.random({}).a < 0x32) {
      const iy = P.launch({ ix }).iy;
      M[at(iy, 0x16)] = M[at(ix, 0x16)]; M[at(iy, 0x17)] = M[at(ix, 0x17)];
      if (M[at(ix, 0x1F)] === 1) P.timer_BB25({});
      M[at(ix, 0x1A)] = 4;
      M[at(ix, 0x19)] = (M[at(ix, 0x19)] - 2) & 255;
      if (!(M[at(ix, 0x19)] & 6)) M[at(ix, 0x1A)] = 6;
      return slow(ix);
    }
    if (P.within_thing({ ix, hl: w(at(ix, 0x16)), de: 0x04B0 }).cf) M[at(ix, 0x1A)] = 4;
    return slow(ix);
  });
  // the turning (byte $0C) a step of 8 towards $80, or 0 when within 8
  const turnTo80 = ix => {
    const t = M[at(ix, 0x0C)], c = (0x80 - t) & 255;
    M[at(ix, 0x0C)] = P.abs_a({ a: c }).a < 8 ? 0 : (P.sign({ a: c }).a * 8 + t) & 255;
    return P.move({ ix });
  };
  // drone_break ($F12E), 4: pitched up 5 a pass to $80 (or straight to it past $7B), the turning
  // brought to $80; once both are there, both cleared and state 5 for 5 passes.
  def(0xF12E, 'drone_break', r => {
    const ix = r.ix;
    const q = P.drone_check({ ix });
    if (q.gone) return {};
    const p = M[at(ix, 9)];
    if (p !== 0x80) {
      M[at(ix, 9)] = P.abs_a({ a: p }).a >= 0x7B ? 0x80 : (p - 5) & 255;
      return turnTo80(ix);
    }
    const c = (0x80 - M[at(ix, 0x0C)]) & 255;
    if (!c) {
      M[at(ix, 9)] = 0; M[at(ix, 0x0C)] = 0; M[at(ix, 0x1A)] = 5; M[at(ix, 0x1B)] = 5;
      return P.move({ ix });
    }
    if (P.abs_a({ a: c }).a >= 0x78) { M[at(ix, 0x0C)] = 0x80; return P.move({ ix }); }
    return turnTo80(ix);
  });
  // drone_away ($F196), 5: past $1388 from the target, a new one ($F016); otherwise every 5
  // passes steered away from it, speeding up by 5 to $78.
  def(0xF196, 'drone_away', r => {
    const ix = r.ix;
    const q = P.drone_check({ ix });
    if (q.gone) return {};
    if (!P.within_thing({ ix, hl: q.hl, de: 0x1388 }).cf) return P.drone_pick({ ix, iy: q.iy });
    if ((M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) return P.move({ ix });
    M[at(ix, 0x1B)] = 5;
    const d = (P.bearing({ ix, hl: q.iy }).a + 0x80 - M[at(ix, 0x0B)]) & 255;
    if (d) steerBy(ix, d);
    const s = M[at(ix, 0x15)];
    if (s < 0x78) M[at(ix, 0x15)] = (s + 5) & 255;
    return P.move({ ix });
  });
  // drone_home ($F1D9), 6: back to the launcher at $BD60, pitching 2 a pass towards $190 high;
  // within $3E8 of it, state 7.
  def(0xF1D9, 'drone_home', r => {
    const ix = r.ix;
    P.drone_lost({ ix });
    const c = w(at(ix, 4)) < 0x190 ? 0xFF : 1;
    if ((c ^ M[at(ix, 9)]) & 0x80) M[at(ix, 9)] = (P.sign({ a: c }).a * 2 + M[at(ix, 9)]) & 255;
    const d = (P.bearing({ ix, hl: 0xBD60 }).a - M[at(ix, 0x0B)]) & 255;
    if (d) steerBy(ix, d);
    if (!P.within_thing({ ix, hl: 0xBD60, de: 0x03E8 }).cf) return P.move({ ix });
    M[at(ix, 0x1A)] = 7;
    return P.drone_approach(r);
  });
  // drone_approach ($F228), 7: the turning brought to 0 by 4 a pass, the heading turned a step a
  // pass to the launcher, slowing by 5 to $1E; within $12C, state 8.
  def(0xF228, 'drone_approach', r => {
    const ix = r.ix;
    P.drone_lost({ ix });
    const t = M[at(ix, 0x0C)];
    if (t) M[at(ix, 0x0C)] = P.abs_a({ a: t }).a < 4 ? 0 : ((-(P.sign({ a: t }).a * 4)) + t) & 255;
    const d = (P.bearing({ ix, hl: 0xBD60 }).a - M[at(ix, 0x0B)]) & 255;
    if (d) M[at(ix, 0x0B)] = (P.sign({ a: d }).a + M[at(ix, 0x0B)]) & 255;
    const s = M[at(ix, 0x15)];
    if (s >= 0x23) { M[at(ix, 0x15)] = (s - 5) & 255; return P.move({ ix }); }
    M[at(ix, 0x15)] = 0x1E;
    if (!P.within_thing({ ix, hl: 0xBD60, de: 0x012C }).cf) return P.move({ ix });
    M[at(ix, 0x1A)] = 8;
    return P.drone_land(r);
  });
  // drone_land ($F280), 8: below $C8 high and within $23 of the launcher it is home: one drone
  // fewer out ($B9B6), one more in the launcher ($BD75), and gone. Otherwise the heading and
  // pitch turned towards the launcher, 2 and 4 a pass. Before that it clears byte $0C of the
  // thing IY points at, which is whatever the code before left there: meant for its own turning,
  // most likely.
  def(0xF280, 'drone_land', r => {
    const ix = r.ix;
    P.drone_lost({ ix });
    if (!M[at(ix, 5)] && M[at(ix, 4)] < 0xC8 && P.within_thing({ ix, hl: 0xBD60, de: 0x0023 }).cf) {
      M[0xB9B6] = (M[0xB9B6] - 1) & 255;
      M[0xBD75] = (M[0xBD75] + 1) & 255;
      M[ix] &= ~1;
      return {};
    }
    if (r.iy !== undefined) M[at(r.iy, 0x0C)] = 0;
    const h = M[at(ix, 0x0B)], v = P.sign({ a: (P.bearing({ ix, hl: 0xBD60 }).a - h) & 255 }).a * 2 + h;
    M[at(ix, 0x0B)] = v & 255;
    const p = (P.aim_pitch({ ix, iy: 0xBD60, cf: v > 255 }).a - M[at(ix, 9)]) & 255;
    M[at(ix, 9)] = (P.sign({ a: p }).a * 4 + M[at(ix, 9)]) & 255;
    const out = P.move({ ix });
    return Object.assign({}, out, { iy: 0xBD60 });
  });
  // drone_wander ($F2D7), 9: with no home to go to: the turning drifting a step a pass towards a
  // random aim, climbing or diving 2 a pass about $258 high, at the speed wanted ($64).
  def(0xF2D7, 'drone_wander', r => {
    const ix = r.ix;
    let a = M[at(ix, 0x16)];
    if (a === M[at(ix, 0x0C)]) { a = (P.random({}).a << 24 >> 27) & 255; M[at(ix, 0x16)] = a; }
    const t = M[at(ix, 0x0C)], v = P.sign({ a: (a - t) & 255 }).a + t;
    M[at(ix, 0x0C)] = v & 255;
    const low = w(at(ix, 4)) - 0x258 - (v > 255 ? 1 : 0) < 0;
    M[at(ix, 9)] = ((low ? 0xFE : 2) + M[at(ix, 9)]) & 255;
    P.speed_toward({ ix });
    return P.move({ ix });
  });
  // drone_lost ($F312): a drone whose island (byte $19, bits 3 on) is not the one at hand ($B908),
  // or whose island has lost its defences (bit 7 of its byte 4), or is not seen there (bit 1),
  // wanders (state 9) at $64.
  def(0xF312, 'drone_lost', r => {
    const ix = r.ix, a = (M[at(ix, 0x19)] >> 3) & 0x1F;
    if (a === M[0xB908] && (M[P.island_byte({ a, c: 4 }).hl] & 0x80) && !(M[ix] & 2)) return {};
    M[at(ix, 0x1A)] = 9; M[at(ix, 0x16)] = 0; M[at(ix, 0x17)] = 0x64;
    return {};
  });
  // place_ahead ($EF55): the thing at IY put at the place of the one at IX less 1.75 times its
  // heading's sine and cosine (in x and z).
  def(0xEF55, 'place_ahead', r => {
    const t = P.trig_fine({ hl: w(at(r.ix, 0x0A)) }).hl;
    for (const [k, a] of [[1, t & 255], [6, t >> 8]]) {
      const q = P.scale175({ a });
      set24(at(r.iy, k), (get24(at(r.ix, k)) - (q.de | q.c << 16)) & 0xFFFFFF);
    }
    return {};
  });

  // explode ($FB66): debris thrown out ($FB70), then bank 7 takes the thing off ($C99D).
  def(0xFB66, 'explode', r => {
    P.debris_throw({ ix: r.ix });
    return P.far(7, 0xC99D, { ix: r.ix });
  });
  // wreck ($FB60): its score counted (bank 3, $C3AF), then exploded.
  def(0xFB60, 'wreck', r => {
    P.far(3, 0xC3AF, { ix: r.ix });
    return P.explode(r);
  });
  // debris_throw ($FB70): as many pieces as the kind's entry at $FBE7 says, each a thing of kind
  // 8 copied from this one: thrown up at $28 to $67 (less $32 when higher than $64), out at a
  // random speed in x and z, and tumbling at random. With the sound $902C, and $9034 for all but
  // shots and missiles.
  def(0xFB70, 'debris_throw', r => {
    const ix = r.ix, k = M[at(ix, 0x0D)];
    let n = M[P.add_a({ hl: 0xFBE7, a: k }).hl];
    if (!n) return { a: 0, zf: true };
    P.sfx_902C({});
    if (k !== 0x0D && k !== 0x10) P.sfx_9034({});
    for (; n; n--) {
      const iy = P.free_slot({}).hl;
      P.copy24({ hl: ix, de: iy });
      P.thing_new({ a: 8, iy, ix });
      let a = (P.random({}).a & 0x3F) + 0x28;
      if (w(at(iy, 4)) > 0x64) a = (a - 0x32) & 255;
      M[at(iy, 0x16)] = a;
      const c = P.random({}).a, b = ((c << 3) | (c >> 5)) & 255;
      M[at(iy, 0x15)] = (c << 24 >> 26) & 0xF8;
      M[at(iy, 0x17)] = (b << 24 >> 26) & 0xF8;
      M[at(iy, 0x18)] = ((c & 0x1F) - 0x0F) & 255;
      M[at(iy, 0x19)] = ((b & 0x1F) - 0x0F) & 255;
    }
    return {};
  });

  // collide ($F4CF): the thing at IX (number $C834, from 2) against every thing before it from
  // $BD20, but debris, and those on its side (bits 6 and 7 of byte $1D in common): a thing from
  // kind 9 is hit by things from kind 9 ($F52F) and runs into the islands' buildings and the
  // carriers ($F566). A carrier (kind 1) is looked at by $FA4F instead. Its x, height and z go
  // into the instructions that compare them ($EF06, $F558, $EF19). When IX is destroyed the
  // game leaves the loop by the stack pointer it saved ($F52C).
  def(0xF4CF, 'collide', r => {
    const ix = r.ix, n = M[0xC834];
    if (n < 2) return { a: n, cf: true };
    const k = M[at(ix, 0x0D)];
    if (k < 8) return P.carrier_watch({ ix, a: k });
    if (k === 8) return { a: 8, zf: true };
    setw(0xEF06, w(at(ix, 1))); setw(0xF558, w(at(ix, 4))); setw(0xEF19, w(at(ix, 6)));
    let iy = 0xBD20;
    for (let b = (n - 1) & 255; b; b--, iy = at(iy, 0x20)) {
      if (!(M[iy] & 1) || (M[at(ix, 0x1D)] & M[at(iy, 0x1D)] & 0xC0)) continue;
      const kk = M[at(iy, 0x0D)];
      if (kk === 8) continue;
      const q = kk > 8 ? P.hit_thing({ ix, iy }) : P.hit_fixed({ ix, iy, a: kk });
      if (q.escape) return { iy: q.iy };
    }
    return { iy };
  });
  // the gap in height: |own - other - carry in| less the limit, with the carry the first
  // subtraction left; true when within
  const vgap = (own, other, cin, limit) => {
    let t = own - other - cin;
    const c1 = t < 0 ? 1 : 0;
    t &= 0xFFFF;
    if (t & 0x8000) t = (-t) & 0xFFFF;
    return t - limit - c1 < 0;
  };
  // near_xz ($EEFF): carry when the thing at IY is within BC of IX's x ($EF06) and z ($EF19).
  def(0xEEFF, 'near_xz', r => {
    const iy = r.iy, bc = r.bc, d = v => (v & 0x8000 ? (-v) & 0xFFFF : v);
    if (d((w(0xEF06) - w(at(iy, 1))) & 0xFFFF) >= bc) return { cf: false };
    return { cf: d((w(0xEF19) - w(at(iy, 6))) & 0xFFFF) < bc };
  });
  // hit_thing ($F52F): two things meet within $5A (a boat or a ship, kinds 9 and $0E, with
  // damage of $14 or more, within four times its damage) across and in height. A boat or ship
  // hit by an enemy missile loses $19, and the missile goes, for 20 points; otherwise only
  // close to the sea ($32). Unless one was fired by the other's kind too recently ($F961), or a
  // Walrus in either is in its bay, each is hurt by the other ($F920); IX's loss ends the loop.
  def(0xF52F, 'hit_thing', r => {
    const ix = r.ix, iy = r.iy, k = M[at(ix, 0x0D)], boat = k === 9 || k === 0x0E;
    let bc = 0x5A;
    if (boat && M[at(ix, 0x1E)] >= 0x14) bc = M[at(ix, 0x1E)] * 4;
    if (!P.near_xz({ iy, bc }).cf) return {};
    if (!vgap(w(0xF558), w(at(iy, 4)), 1, bc)) return {};
    if (boat) {
      if (M[at(iy, 0x0D)] === 0x10 && (M[at(iy, 0x19)] & 1)) {
        const v = M[at(ix, 0x1E)] - 0x19;
        M[at(ix, 0x1E)] = v & 255;
        if (v < 0) P.explode({ ix });
        P.explode({ ix: iy });
        P.score_count({ hl: 0x14 });
        return {};
      }
      if (!P.near_xz({ iy, bc: 0x5A }).cf) return {};
      if (w(0xF558) - 0x33 >= 0) return {};
    }
    if (!P.can_hit({ ix, c: M[at(iy, 0x0D)] }).cf) return {};
    if (!P.can_hit({ ix: iy, c: M[at(ix, 0x0D)] }).cf) return {};
    let c = null;
    if (k === 0x0C) c = M[at(ix, 0x1A)];
    else if (M[at(iy, 0x0D)] === 0x0C) c = M[at(iy, 0x1A)];
    if (c !== null && ((c - 1) & 0x80)) return {};
    const first = P.hurt({ ix, iy });
    P.hurt({ ix: iy, iy: ix });
    if (first.cf) return { escape: true, iy: ix };
    return {};
  });
  // can_hit ($F961): carry unless IX is a shot, missile, bomb, flare or pod (kinds $0D, $10 to
  // $13) fired by a Walrus or a Manta (byte $1D, 2 or 3) and the other is that kind (C), and it
  // is younger than 4, 6 or 7 passes.
  def(0xF961, 'can_hit', r => {
    const ix = r.ix, k = M[at(ix, 0x0D)];
    let b;
    if (k === 0x10 || k === 0x0D) b = 4;
    else if (k === 0x11 || k === 0x12) b = 6;
    else if (k === 0x13) b = 7;
    else return { cf: true };
    const s = M[at(ix, 0x1D)] & 3;
    if (s < 2) return { cf: true };
    if ((s === 2 ? 0x0C : 0x0A) !== r.c) return { cf: true };
    return { cf: M[at(ix, 0x1B)] >= b };
  });
  // hurt ($F920): IX hurt by IY: by what IY is worth ($FAB5); a flare $14, and a thing that is
  // not hurt by its kind (a carrier, a boat) by the carrier's speed or turning, the larger
  // quarter, and $0A. A Walrus that meets a boat, a ship, a turret or a Walrus bounces off
  // ($F9EB). Its shields (byte $1E) lose that; when they run out it is wrecked ($FB60), else the
  // sound $902C. Carry when wrecked.
  def(0xF920, 'hurt', r => {
    const ix = r.ix, iy = r.iy, q = P.damage_of({ iy });
    if (M[at(ix, 0x0D)] === 0x0C) P.bump({ ix, iy });
    let a = q.a;
    if (q.cf) {
      if (q.a === 0x12) a = 0x14;
      else {
        const c = P.abs_a({ a: M[0xBD35] }).a >> 2, d = P.abs_a({ a: M[0xBD2C] }).a >> 2;
        a = (d < c ? c : d) + 0x0A;
      }
    }
    const v = M[at(ix, 0x1E)] - a;
    if (v < 0) P.wreck({ ix });
    M[at(ix, 0x1E)] = v & 255;
    if (v >= 0) P.sfx_902C({});
    return { cf: v < 0, a: v & 255 };
  });
  // damage_of ($FAB5): what the thing at IY does to what it hits, in A: carry for those that
  // do it by their kind (below 8, a boat or ship: 9; a flare: $12); a turret $0A; a missile
  // $23; a shot its byte $1A; a bomb or flare from $13 $14; a missile or bomb on the ground $FA;
  // a Walrus its speed and $0A; anything else flying half its speed and $14.
  def(0xFAB5, 'damage_of', r => {
    const iy = r.iy, k = M[at(iy, 0x0D)];
    if (k < 8) return { a: k, cf: true };
    if (M[iy] & 8) {
      if (k === 0x0D) return { a: M[at(iy, 0x1A)], cf: false };
      if (k === 0x10) return { a: 0x23, cf: false, zf: true };
      return { a: (P.abs_a({ a: M[at(iy, 0x15)] }).a >> 1) + 0x14, cf: false };
    }
    if (k < 0x0F) {
      if (k === 0x0C) { const v = P.abs_a({ a: M[at(iy, 0x15)] }).a + 0x0A; return { a: v & 255, cf: v > 255 }; }
      return { a: 9, cf: true };
    }
    if (k === 0x0F) return { a: 0x0A, cf: false, zf: true };
    if (k === 0x12) return { a: 0x12, cf: true, zf: true };
    if (k > 0x12) return { a: 0x14, cf: false };
    return { a: 0xFA, cf: false };
  });
  // damage_by ($FAA9): The same for IX.
  def(0xFAA9, 'damage_by', r => Object.assign(P.damage_of({ iy: r.ix }), { iy: r.iy }));
  // bump ($F9EB): a Walrus at IX meeting a boat, ship, turret or Walrus bounces ($F9FD).
  def(0xF9EB, 'bump', r => {
    const k = M[at(r.iy, 0x0D)];
    if (k === 9 || k === 0x0E || k === 0x0F || k === 0x0C) return P.bounce({ ix: r.ix });
    return {};
  });
  // bounce ($F9FD): the Walrus at IX backs off a step: its speed turned round for one move, then
  // 8 the other way, wanting 0, not turning, its orders dropped; in direct control the sound
  // $900F and its weapon lights redrawn.
  def(0xF9FD, 'bounce', r => {
    const ix = r.ix, a = (-M[at(ix, 0x15)]) & 255;
    M[at(ix, 0x15)] = a;
    P.move({ ix });
    M[at(ix, 0x15)] = (P.sign({ a }).a * 8) & 255;
    M[at(ix, 0x17)] = 0; M[at(ix, 0x0C)] = 0;
    M[at(ix, 0x19)] &= ~0x60;
    if (M[0xB755] !== 0x0F || w(0xB8F9) !== ix) return {};
    P.sfx_900F({});
    const v = M[at(ix, 0x19)];
    return P.weapon_lights({ a: ((v >> 2) | ((v & 1) << 7)) & 255 });
  });
  // hit_fixed ($F566): a thing from kind 9 at IX against one below kind 8 at IY (kind A): a
  // carrier ($F5C1); the island's gun ($F6FB); a building of the island not yet hidden (bit 1)
  // and standing (bit 6 of the island's byte 3 or 4 clear), within the size and height its kind
  // has in the tables at $F5B1 and $F5B9 (an island's drone does not hit them).
  def(0xF566, 'hit_fixed', r => {
    const ix = r.ix, iy = r.iy, k = r.a;
    if (k === 1) return P.hit_carrier({ ix, iy });
    if (k === 2) return P.hit_gun({ ix, iy });
    if (M[iy] & 2) return {};
    const c = (k - 3) & 255, hl = (w(0xB95A) + 3 + (c >= 1 ? 1 : 0)) & 0xFFFF;
    if (M[hl] & 0x40) return {};
    M[0xF597] = c;
    if (!P.near_xz({ iy, bc: P.table_get({ hl: 0xF5B1, a: c }).hl }).cf) return {};
    const de = P.table_get({ hl: 0xF5B9, a: M[0xF597] }).hl;
    if (!vgap(w(0xF558), de, 0, de)) return {};
    if (M[at(ix, 0x0D)] === 0x14) return {};
    return P.hit_building({ ix, iy });
  });
  // hit_gun ($F6FB): the island's gun, below $2F8 and within a reach that grows the lower IX is.
  def(0xF6FB, 'hit_gun', r => {
    const h = w(0xF558);
    let hl = 0x2F8 - h - 1;
    if (hl < 0) return {};
    hl = (hl + 0xFA) >> 1;
    hl = hl + (hl >> 1) + 0x82;
    if (!P.near_xz({ iy: r.iy, bc: hl & 0xFFFF }).cf) return {};
    return P.hit_building(r);
  });
  // hit_carrier ($F5C1): A thing meeting a carrier. A missile of the carrier's own side, a shot, or a
  // vehicle just launched passes for its first 4 passes (a vehicle in its first $14); a Manta or
  // Walrus coming aboard (its bay clear, its deck place lining up) passes too. Within $3B6 across and
  // below $DE, its place is turned into the carrier's own frame (bank 0, $EB4E): at the hull (up to
  // $7E) within $16 and $39, or over the deck within $0E and $10 of the middle, it hits: the enemy's
  // carrier is hurt ($F997); ours loses from one of its systems, by where it was hit (the lift $BB05
  // near the middle, the superstructure $BB00 or the engine $BB06 along the hull; over the deck the
  // repair systems $BB07 one time in five, else the radar, turret, laser or missiles, $BB01-$BB04, at
  // random), with the message $E1D1 when the superstructure or the turret is down to 0, and the thing
  // is hurt by it ($F71E).
  def(0xF5C1, 'hit_carrier', r => {
    const ix = r.ix, iy = r.iy, k = M[at(ix, 0x0D)];
    let c = 4, age = true;
    if (k === 0x10) age = !((M[at(ix, 0x19)] ^ M[at(iy, 0x19)]) & 1);
    else if (k === 0x0D) age = true;
    else if (k === 0x0B) {
      const s = M[at(ix, 0x1A)];
      if (s === 5) return {};
      if (s) age = false; else c = 0x14;
    } else age = false;
    if (age && M[at(ix, 0x1B)] < c) return {};
    let bays = null;
    if (k === 0x0A) bays = [0xBB79, 0xBB6E];
    else if (k === 0x0C) bays = [0xBB76, 0xBB67];
    if (bays) {
      const n = M[at(ix, 0x19)] & 3;
      if (!M[P.add_a({ hl: bays[0], a: n }).hl]) {
        const st = M[at(P.table_get({ hl: bays[1], a: n }).hl, 0x1A)];
        if (st !== 3) {
          if (st !== 4 || k !== 0x0C || (M[at(ix, 0x19)] & 0x80)) return {};
        }
      }
    }
    if (!P.near_xz({ iy, bc: 0x3B6 }).cf) return {};
    const h = w(0xF558);
    if (0xDE - h - 1 < 0) return {};
    const high = h > 0x7E;
    setw(0x79CD, P.trig({ a: (-M[at(iy, 0x0B)]) & 255 }).hl);
    const e0 = P.diff16({ hl: w(at(ix, 6)), bc: w(at(iy, 6)) }).a;
    const a0 = P.diff16({ hl: w(at(ix, 1)), bc: w(at(iy, 1)) }).a;
    const q = P.far(0, 0xEB4E, { a: a0, e: e0 });
    const l = q.l !== undefined ? q.l : q.hl & 255, e = q.e !== undefined ? q.e : q.de & 255;
    const abs = v => P.abs_a({ a: v }).a;
    let hl;
    if (!high) {
      if (abs(l) >= 0x16 || abs(e) >= 0x39) return {};
      if (M[at(iy, 0x19)] & 1) return P.hit_enemy_carrier({ ix, iy });
      if (abs(e) < 0x0A) hl = 0xBB05;
      else if (!(e & 0x80) || abs(e) < 0x28) hl = 0xBB00;
      else hl = 0xBB06;
    } else {
      if (abs(l) >= 0x0E || abs((e + 0x19) & 255) >= 0x10) return {};
      if (M[at(iy, 0x19)] & 1) return P.hit_enemy_carrier({ ix, iy });
      const a = P.random({}).a;
      hl = a < 0x32 ? 0xBB07 : P.add_a({ hl: 0xBB01, a: a & 3 }).hl;
    }
    const d = P.damage_by({ ix, iy });
    const c2 = d.cf ? (d.a === 0x12 ? 8 : 2) : d.a >> 1;
    const v = M[hl] - c2;
    M[hl] = v < 0 ? 0 : v;
    if (!M[0xBB00] || !M[0xBB02]) P.message_hold({ hl: 0xE1D1 });
    return P.hit_building({ ix, iy });
  });
  // diff16 ($FA3E): HL less BC, sixteenths, as a byte.
  def(0xFA3E, 'diff16', r => ({ a: (((r.hl - r.bc) & 0xFFFF) >> 4) & 255 }));
  // hit_enemy_carrier ($F997): the enemy's carrier hit (a vehicle launching or coming aboard
  // passes): a Walrus bounces off and loses $0A, anything else explodes; the carrier loses half
  // of what it was worth ($1E for a flare, an eighth of its shields for a thing hurt by its
  // kind) and 1, and is destroyed when that is more than it has ($FB00), else 25 points.
  def(0xF997, 'hit_enemy_carrier', r => {
    const ix = r.ix, iy = r.iy;
    if (M[at(ix, 0x0D)] === 0x0B) { const s = M[at(ix, 0x1A)]; if (!s || s === 5) return {}; }
    const q = P.damage_by({ ix, iy });
    let lost = M[at(ix, 0x0D)] !== 0x0C;
    if (!lost) {
      P.bounce({ ix });
      const v = M[at(ix, 0x1E)] - 0x0A;
      M[at(ix, 0x1E)] = v & 255;
      lost = v < 0;
    }
    if (lost) P.explode({ ix });
    let a = q.a;
    if (q.cf) a = q.a === 0x12 ? 0x1E : M[at(ix, 0x1E)] >> 3;
    const c = (a >> 1) + 1, v = M[at(iy, 0x1E)] - c;
    M[at(iy, 0x1E)] = v & 255;
    if (v < 0) return P.destroyed({ ix, iy });
    return P.score_count({ hl: 0x19 });
  });
  // hit_building ($F71E): IX has run into IY. A Walrus loses what it is worth, or against a carrier
  // the most of that, half the carrier's speed and $14, and half its turning and $0F, and bounces
  // off ($F9FD); anything else, or a Walrus with nothing left, explodes and ends the loop. IY then:
  // a building (kind 3 on) whose island byte has bit 7 clear loses from its count by an eighth of
  // that, falling when it runs out (100 points, and for the command centre 900 more and its
  // countdown); otherwise its shields go down (10 points), and it is destroyed when they run out.
  // A Walrus that drives into an enemy command centre from the right side and close enough takes
  // the island ($F84A).
  def(0xF71E, 'hit_building', r => {
    const ix = r.ix, iy = r.iy, q = P.damage_by({ ix, iy });
    let escape = false;
    if (M[at(ix, 0x0D)] === 0x0C) {
      const c = q.a;
      let a = c;
      if (M[at(iy, 0x0D)] === 1) {
        const abs = v => P.abs_a({ a: v }).a;
        if (abs((M[at(ix, 0x0B)] - M[at(iy, 0x0B)]) & 255) >= 0x28 || abs((M[at(ix, 0x15)] - M[at(iy, 0x15)]) & 255) >= 0x12) {
          let m = (abs(M[at(iy, 0x15)]) >> 1) + 0x14;
          if (m < c) m = c;
          const t = (abs(M[at(iy, 0x0C)]) >> 1) + 0x0F;
          a = t >= m ? t : m;
        }
      }
      P.bounce({ ix });
      const v = M[at(ix, 0x1E)] - a;
      M[at(ix, 0x1E)] = v & 255;
      if (v < 0) escape = true;
    } else escape = true;
    if (escape) P.explode({ ix });
    const out = x => Object.assign({}, x || {}, escape ? { escape: true, iy } : {});
    const k = M[at(iy, 0x0D)];
    if (k < 3) return out();
    const hl = (w(0xB95A) + 3 + (k >= 4 ? 1 : 0)) & 0xFFFF;
    if (!(M[hl] & 0x80)) {
      const c = M[hl] & 0x0F;
      P.island_alarm({});
      const a = q.cf ? 0x14 : q.a, b = ((a >> 4) & 0x0F) + 1;
      if (c > b) {
        M[hl] = (M[hl] - b) & 255;
        return out(P.score_add({ hl: 0x32 }));
      }
      M[hl] = (M[hl] & 0x70) | 0x40;
      P.score_add({ hl: 0x64 });
      if (k !== 3) return out();
      P.timer_start({ a: M[0xB908], de: 0xAE69, hl: 0xBB2C });
      P.score_add({ hl: 0x384 });
      return out(P.building_down({ iy }));
    }
    let a = q.a;
    if (q.cf) {
      a = 0x14;
      if (k === 3 && P.abs_a({ a: (M[at(ix, 0x0B)] - 0xC0) & 255 }).a < 8) {
        let d = w(at(ix, 6)) - w(at(iy, 6)) - 1;
        const c1 = d < 0 ? 1 : 0;
        d &= 0xFFFF;
        if (d & 0x8000) d = (-d) & 0xFFFF;
        if (d - 0x50 - c1 < 0) {
          const isl = (w(0xB95A) & 0xFF00) | ((w(0xB95A) + 2) & 255);
          if (M[isl] & 2) return out(P.walrus_takes({}));
        }
      }
    }
    const v = M[at(iy, 0x1E)] - a;
    if (v >= 0) { M[at(iy, 0x1E)] = v; return out(P.score_add({ hl: 0x0A })); }
    P.island_alarm({});
    if (k === 3) P.timer_start({ a: M[0xB908], de: 0xAE69, hl: 0xBB2C });
    return out(P.destroyed({ ix, iy }));
  });
  // walrus_takes ($F84A): the island the Walrus is at is ours: its countdown ($BB2F) started, 750
  // points, its byte 2 marked ours, byte 3 bit 4 set, and by its use its entry at $BA00 set; with
  // every island ours (bank 7, $CAF3) the end ($EEF3).
  def(0xF84A, 'walrus_takes', () => {
    P.timer_start({ a: M[0xB908], de: 0xAE9D, hl: 0xBB2F });
    P.score_count({ hl: 0x2EE });
    const b = w(0xB95A), hl = (b & 0xFF00) | ((b + 2) & 255);
    const a = (M[hl] & 0x78) | 0x81;
    M[hl] = a;
    M[(hl & 0xFF00) | ((hl + 1) & 255)] |= 0x10;
    const c = (((a >> 5) & 3) - 1) & 255;
    if (c) {
      const e = 0xBA00 | ((M[0xB908] * 4) & 255);
      M[e] = 0x81;
      const f = 0xBA00 | ((e + 2) & 255);
      M[f] &= 0x7F;
      if (c & 1) M[f] |= 0x80;
    }
    if (P.far(7, 0xCAF3, {}).a !== 0x20) return {};
    P.score_count({ hl: 0x2710 });
    return P.message_hold({ hl: 0xE127 });
  });
  // island_alarm ($FA93): the island's entry at $BA00 (bit 7) and its byte 5 (bit 5) cleared.
  def(0xFA93, 'island_alarm', () => {
    M[0xBA00 | ((M[0xB908] * 4) & 255)] &= 0x7F;
    const b = w(0xB95A);
    M[(b & 0xFF00) | ((b + 5) & 255)] &= ~0x20;
    return {};
  });
  // destroyed ($FB00): the thing at IY destroyed: the sound $9034, its score (bank 3) and its
  // debris; a carrier or the gun gone with the message at $B063; a building: the island's alarm,
  // the command centre fallen ($FB3A), any other building's byte 4 $50.
  def(0xFB00, 'destroyed', r => {
    const iy = r.iy;
    P.sfx_9034({});
    P.far(3, 0xC3AF, { ix: iy });
    P.debris_throw({ ix: iy });
    const k = M[at(iy, 0x0D)];
    if (k < 3) { M[iy] &= ~1; return P.message({ hl: 0xB063 }); }
    P.island_alarm({});
    if (k === 3) return P.building_down({ iy });
    const b = w(0xB95A);
    M[(b & 0xFF00) | ((b + 4) & 255)] = 0x50;
    return {};
  });
  // building_down ($FB3A): the command centre down: hidden (bit 1), a warning when the island was
  // ours ($E1E1), its byte 2 use 4 and byte 3 bit 6 set.
  def(0xFB3A, 'building_down', r => {
    M[r.iy] |= 2;
    const b = w(0xB95A), hl = (b & 0xFF00) | ((b + 2) & 255);
    if ((M[hl] & 0xE1) === 0x81) P.message_hold({ hl: 0xE1E1 });
    M[hl] = (M[hl] & 0xF8) | 4;
    const h3 = (hl & 0xFF00) | ((hl + 1) & 255);
    M[h3] = (M[h3] & 0x20) | 0x40;
    return {};
  });
  // carrier_watch ($FA4F): the enemy carrier (kind 1, byte $19 bit 0): bit 4 of byte $1D set
  // while our carrier is within $7530 (unless bit 0 is set), bank 7's turn ($CB2F), and with its
  // shields below $32, $82 or $FA by bits 1 to 3 of byte $1D, state 6.
  def(0xFA4F, 'carrier_watch', r => {
    const ix = r.ix;
    if (r.a !== 1 || !(M[at(ix, 0x19)] & 1)) return {};
    if (!(M[at(ix, 0x1D)] & 1)) {
      const near = P.near_carrier_x({ ix, hl: 0x7530 }).cf;
      M[at(ix, 0x1D)] &= ~0x10;
      if (!near) return {};
      M[at(ix, 0x1D)] |= 0x10;
    }
    const q = P.far(7, 0xCB2F, { ix });
    const a = M[at(ix, 0x1E)], f = M[at(ix, 0x1D)];
    const out = { iy: q.iy };
    if (!(f & 2)) return out;
    if (a >= 0x32) {
      if (!(f & 4)) return out;
      if (a >= 0x82) {
        if (!(f & 8)) return out;
        if (a >= 0xFA) return out;
      }
    }
    M[at(ix, 0x1A)] = 6;
    return out;
  });

  // vehicle_page ($DD92): the Walrus page (section 3) or the Manta page (section 4), for the
  // vehicle chosen ($BB95, $BB96; its number less 1 kept at $B943). A vehicle not in its bay
  // ready (state 4) gets a line of text only (the words at $DDC0). Otherwise the panel: the
  // squares and outlines of the bays, the three fittings' pictures, the page's labels, the
  // fitting chosen ($DF62), the fittings in its slots ($E204), the bar of fuel ($E258) and its
  // count, and its picture.
  def(0xDD92, 'vehicle_page', () => {
    P.view_attrs({ a: 0x45 });
    M[0xB943] = ((M[0xB753] === 3 ? M[0xBB95] : M[0xBB96]) - 1) & 255;
    let a = P.vehicle_state({}).a;
    if (a !== 4) {
      if (!a) a = M[0xB753] & 4;
      return P.text_buffer2({ hl: P.table_get({ hl: 0xDDC0, a }).hl });
    }
    P.attr_blocks({ hl: 0xDE39, b: (M[0xB753] + 2) & 255, a: 0x70 });
    P.attr_block({ hl: 0x693A, a: 0x4F });
    P.shape_lines({ iy: 0xDE45 });
    for (let hl = 0x6979, c = 6, b = 0x0C; c; c--, b = 9, hl = (hl + 0x18) & 0xFFFF) M.fill(0x47, hl, hl + b);
    P.glyph16({ hl: 0x73E0, de: 0x6181 });
    P.glyph16({ hl: 0x7470, de: 0x6184 });
    P.glyph16({ hl: 0x7490, de: 0x6187 });
    P.text_list({ hl: 0xAEC9 });
    P.fitting_shown({ a: P.fitting_chosen({}).a });
    P.fitting_slots({});
    P.fuel_bar({});
    if (M[0xB753] === 3) {
      P.shape_lines({ iy: 0xDEB8 });
      P.count_bar({ a: M[0xBB95], hl: 0xB8D2 });
      return P.text_buffer({ a: 0, de: 0x6049, hl: 0xAEE8 });
    }
    P.shape_lines({ iy: 0xDEF8 });
    P.count_bar({ a: M[0xBB96], hl: 0xB8D5 });
    return P.text_buffer({ a: 0, de: 0x6049, hl: 0xAEF5 });
  });
  // attr_blocks ($DF27): B blocks ($DF33) of colour A at the addresses listed at HL.
  def(0xDF27, 'attr_blocks', r => {
    let hl = r.hl;
    for (let b = r.b || 256; b; b--, hl = (hl + 2) & 0xFFFF) P.attr_block({ hl: w(hl), a: r.a });
    return { hl, b: 0 };
  });
  // attr_block ($DF33): a block of two by two cells of colour A at HL, in the buffer's rows of $18.
  def(0xDF33, 'attr_block', r => {
    const hl = r.hl;
    M[hl] = r.a; M[(hl + 1) & 0xFFFF] = r.a; M[(hl + 0x19) & 0xFFFF] = r.a; M[(hl + 0x18) & 0xFFFF] = r.a;
    return { hl: (hl + 0x18) & 0xFFFF };
  });
  // glyph16 ($DF40): a picture of two by two characters from HL (by columns, eight bytes each) to
  // DE in the buffer.
  def(0xDF40, 'glyph16', r => {
    const q = P.glyph_row({ hl: r.hl, de: r.de });
    return P.glyph_row({ hl: q.hl, de: (r.de + 0xC0) & 0xFFFF });
  });
  // glyph_row ($DF4B): two characters side by side from HL to DE.
  def(0xDF4B, 'glyph_row', r => {
    let hl = r.hl, de = r.de;
    for (let c = 2; c; c--, de = (de + 1) & 0xFFFF) {
      for (let b = 8, d = de; b; b--, d = (d + 0x18) & 0xFFFF) { M[d] = M[hl]; hl = (hl & 0xFF00) | ((hl + 1) & 255); }
    }
    return { hl, de };
  });
  // fitting_chosen ($E6D0): the fitting chosen on the page, $BB5B for the Manta, $BB5C the Walrus.
  def(0xE6D0, 'fitting_chosen', () => ({ a: M[M[0xB753] === 4 ? 0xBB5B : 0xBB5C] }));
  // fitting_shown ($DF62): fitting A's picture ($E235) at $618A, its outline (the table at
  // $DFDE), its name and lines about it (the table at $DFF6, a row apart), and the two numbers
  // the vehicle's record keeps for it ($BB7D on), without leading zeros.
  def(0xDF62, 'fitting_shown', r => {
    P.glyph16({ hl: P.fitting_glyph({ a: r.a }).hl, de: 0x618A });
    const a = ((M[0xB753] - 3) * 8 + r.a) & 255;
    P.shape_lines({ iy: P.table_get({ hl: 0xDFDE, a }).hl });
    setw(0xE6C8, 0x0090);
    let hl = P.text_buffer({ hl: P.table_get({ hl: 0xDFF6, a }).hl, de: 0x640D, a: 1 }).hl;
    const b = M[hl];
    P.text_lines({ hl: (hl + 1) & 0xFFFF, de: 0x6601, b });
    hl = P.table_add({ hl: 0xBB7D, a }).hl;
    for (const [n, to] of [[0xB033, 0x652D], [0xB037, 0x649D]]) {
      P.digits3({ a: M[hl], de: n });
      P.text_buffer({ hl: P.no_zeros({ hl: n }).hl, de: to, a: 1 });
      hl = (hl & 0xFF00) | ((hl + 1) & 255);
    }
    return {};
  });
  // no_zeros ($DFD5): HL past up to two leading zeros.
  def(0xDFD5, 'no_zeros', r => {
    let hl = r.hl;
    for (let k = 0; k < 2; k++) { if (M[hl] !== 0x30) return { hl, a: 0x30, zf: false }; hl = (hl + 1) & 0xFFFF; }
    return { hl, a: 0x30, zf: true };
  });
  // fitting_slots ($E204): the fittings in the vehicle's three slots (the list at ($B90E), $FF
  // for an empty one): each one's picture and its square's colour.
  def(0xE204, 'fitting_slots', () => {
    let bc = w(0xB90E);
    for (const [de, hl] of [[0x63D2, 0x698A], [0x6610, 0x69D0], [0x6614, 0x69D4]]) {
      const a = M[bc];
      bc = (bc & 0xFF00) | ((bc + 1) & 255);
      if (a === 0xFF) continue;
      P.glyph16({ hl: P.fitting_glyph({ a }).hl, de });
      P.attr_block({ hl, a: 0x4F });
    }
    return {};
  });
  // fitting_glyph ($E235): the picture of fitting A: none ($7100), and by the page the three
  // kinds at $73A0 and $6F40.
  def(0xE235, 'fitting_glyph', r => {
    const a = r.a;
    if (!a) return { hl: 0x7100, c: 2, a };
    if (M[0xB753] === 4) return a < 2 ? { hl: 0x73A0, c: 3, a } : { hl: 0x6F40, c: 1, a };
    return a < 5 ? { hl: 0x73A0, c: 3, a } : { hl: 0x6F40, c: 1, a };
  });
  // fuel_bar ($E258): 23 bytes from $7E1D down a column of the buffer at $621E, and nine rows of
  // colour 7 added at $61A6.
  def(0xE258, 'fuel_bar', () => {
    let hl = 0x621E, de = 0x7E1D;
    for (let b = 0x17; b; b--, hl = (hl + 0x18) & 0xFFFF) { M[hl] = M[de]; de = (de & 0xFF00) | ((de + 1) & 255); }
    for (let b = 9, h = 0x61A6; b; b--, h = (h + 0x60) & 0xFFFF) M[h] |= 7;
    return {};
  });
  // count_bar ($E27A): entry A of the list at HL, as a bar that many rows high up from $64A7.
  def(0xE27A, 'count_bar', r => {
    const n = M[P.add_a({ hl: r.hl, a: (r.a - 1) & 255 }).hl];
    for (let b = n, hl = 0x64A7; b; b--, hl = (hl - 0x18) & 0xFFFF) M[hl] = 0x3C;
    return {};
  });
  // text_lines ($E6BE): B texts from HL, one under the other from DE, two pixels in, the rows
  // apart the word at $E6C8 says.
  def(0xE6BE, 'text_lines', r => {
    let hl = r.hl, de = r.de;
    for (let b = r.b || 256; b; b--) {
      hl = P.text_buffer({ hl, de, a: 2 }).hl;
      de = (de + w(0xE6C8)) & 0xFFFF;
    }
    return { hl, de };
  });

  // stores_page ($E526): the carrier's stores page: its title, the labels of its rows ($E6A8),
  // the grid ($E66D), and by the list chosen ($B8DC, the table at $E540) its heading and numbers.
  def(0xE526, 'stores_page', () => {
    P.view_attrs({ a: 0x78 });
    P.text_buffer2({ hl: 0xE02E });
    P.stores_labels({});
    P.stores_grid({});
    return P.dispatch({ hl: 0xE540, a: M[0xB8DC] });
  });
  // stores_labels ($E6A8): the 19 labels from $E0BB, ten down the left column and nine down
  // the right, a row of characters apart.
  def(0xE6A8, 'stores_labels', () => {
    setw(0xE6C8, 0x00C0);
    const q = P.text_lines({ hl: 0xE0BB, de: 0x60F4, b: 0x0A });
    return P.text_lines({ hl: q.hl, de: 0x6100, b: 9 });
  });
  // stores_grid ($E66D): the grid's lines (the outline at $E695, twice, the second $60 across)
  // and its two columns of three cells coloured $70.
  def(0xE66D, 'stores_grid', () => {
    P.shape_lines({ iy: 0xE695 });
    P.shape_from({ iy: 0xE695, bc: 0x60, bc_: 0 });
    for (let hl = 0x6919, b = 0x14; b; b--, hl = (hl + 0x0C) & 0xFFFF) M.fill(0x70, hl, hl + 3);
    return {};
  });
  // stores_title ($E6A1): the text at HL as the list's heading.
  def(0xE6A1, 'stores_title', r => P.text_buffer({ hl: r.hl, de: 0x6036, a: 0 }));
  // stores_numbers ($E628): 19 numbers down the two columns, each two digits ($E64E): from the
  // list at HL, bytes, or for list 0 the addresses of the bytes.
  def(0xE628, 'stores_numbers', r => {
    let hl = r.hl;
    for (const [de0, n] of [[0x60F2, 0x0A], [0x60FE, 9]]) {
      let de = de0;
      for (let b = n; b; b--) {
        let a;
        if (!M[0xB8DC]) { a = M[w(hl)]; hl = (hl + 2) & 0xFFFF; } else { a = M[hl]; hl = (hl + 1) & 0xFFFF; }
        de = P.two_digits({ a, de }).de;
      }
    }
    return { hl };
  });
  // two_digits ($E64E): A's last two digits at DE (a leading zero a space), and DE a row down.
  def(0xE64E, 'two_digits', r => {
    P.digits3({ a: r.a, de: 0xAD98 });
    if (M[0xAD99] === 0x30) M[0xAD99] = 0x20;
    P.text_buffer({ hl: 0xAD99, de: r.de, a: 2 });
    return { de: (r.de + 0xC0) & 0xFFFF, hl: r.de };
  });
  // stores_0 ($E61F): what the carrier holds of each (the addresses at $AA07).
  def(0xE61F, 'stores_0', () => { P.stores_title({ hl: 0xE10F }); return P.stores_numbers({ hl: 0xAA07 }); });
  // stores_1 ($E54A): the list at $B818.
  def(0xE54A, 'stores_1', () => { P.stores_title({ hl: 0xE0F5 }); return P.stores_numbers({ hl: 0xB818 }); });
  // stores_3 ($E552): the list at $B82B, the outline at $E586, and the row of the thing chosen
  // ($B970) marked.
  def(0xE552, 'stores_3', () => {
    P.stores_title({ hl: 0xE115 });
    P.stores_numbers({ hl: 0xB82B });
    P.shape_lines({ iy: 0xE586 });
    let a = M[0xB970], hl = 0x6919;
    if (a >= 0x0A) { hl = 0x6925; a -= 0x0A; }
    return P.mark3({ hl: (hl + ((a * 24) & 255)) & 0xFFFF });
  });
  // mark3 ($E57E): three cells of colour $4F at HL.
  def(0xE57E, 'mark3', r => { M.fill(0x4F, r.hl, r.hl + 3); return { hl: (r.hl + 3) & 0xFFFF, b: 0, a: 0x4F }; });
  // stores_4 ($E5AF): every other row of the right column marked, then the list at $B818.
  def(0xE5AF, 'stores_4', () => {
    P.stores_title({ hl: 0xE0F8 });
    let hl = 0x6925;
    for (let c = 5; c; c--) {
      hl = P.mark3({ hl }).hl;
      hl = P.mark3({ hl: (hl + 9) & 0xFFFF }).hl;
      hl = (hl + 0x21) & 0xFFFF;
    }
    return P.stores_numbers({ hl: 0xB818 });
  });
  // stores_2 ($E5D1): for each of the 19 rows, a cell marked by its byte in the list at $B83E (0
  // to 2 cells in), and three words from $AD9C on.
  def(0xE5D1, 'stores_2', () => {
    P.stores_title({ hl: 0xE101 });
    let hl = 0xB83E;
    for (const [de0, iy0, n] of [[0x60F1, 0x6919, 0x0A], [0x60FD, 0x6925, 9]]) {
      let de = de0, iy = iy0;
      for (let b = n; b; b--) {
        const a = (2 - M[hl]) & 255;
        hl = (hl + 1) & 0xFFFF;
        M[P.add_a({ hl: iy, a }).hl] = 0x4F;
        iy = (iy + 0x18) & 0xFFFF;
        let t = 0xAD9C;
        for (let k = 0; k < 3; k++) t = P.text_buffer({ hl: t, de: (de + k) & 0xFFFF, a: 1 }).hl;
        de = (de + 0xC0) & 0xFFFF;
      }
    }
    return {};
  });

  // radar_page ($E7C1): the radar page: its title, a frame of dots, the two lines at ($B967) and
  // ($B969) ($A928), the outline at $E832, and the marks at ($B975) and ($B977) when $B972 and
  // $B973 say ($A94F). Each word is kept the other way round.
  def(0xE7C1, 'radar_page', () => {
    P.view_attrs({ a: 0x45 });
    P.text_buffer2({ hl: 0xB03C });
    for (let l = 0x3C; l < 0x86; l += 2) { P.plot_dot({ hl: 0x4400 | l }); P.plot_dot({ hl: 0x1C00 | l }); }
    for (let h = 0x1E; h < 0x44; h += 2) { P.plot_dot({ hl: h << 8 | 0x3C }); P.plot_dot({ hl: h << 8 | 0x84 }); }
    const swap = a => (M[a] << 8) | M[(a + 1) & 0xFFFF];
    P.dots_a({ hl: swap(0xB967) });
    P.dots_a({ hl: swap(0xB969) });
    P.shape_lines({ iy: 0xE832 });
    if (M[0xB972]) P.dots_b({ hl: swap(0xB975) });
    if (!M[0xB973]) return { a: 0, zf: true };
    return P.dots_b({ hl: swap(0xB977) });
  });
  // map_click ($E85B): a click on the map (bit 1 of $B752) zooms in ($E86F) but in section 2,
  // and is then taken.
  def(0xE85B, 'map_click', () => {
    if (!(M[0xB752] & 2)) return { zf: true };
    if (M[0xB753] !== 2) P.map_zoom({});
    M[0xB752] &= ~2;
    return {};
  });
  // map_zoom ($E86F): the place under the pointer ($B745, $B746), scaled to the map's level
  // (the record at ($BB59): its level, then its x and z), made the map's middle when it is on the
  // map, at the nearest island but at the last level ($E8EB), and the level up one to 7; the
  // pointer back to the middle.
  def(0xE86F, 'map_zoom', () => {
    const sx8 = v => (v << 24 >> 24) & 0xFFFF;
    let hl = sx8((M[0xB745] - 0x80) & 255), de = sx8((0x40 - M[0xB746]) & 255);
    const ix = w(0xBB59);
    for (let b = (~M[ix]) & 7; b; b--) { hl = (hl * 2) & 0xFFFF; de = (de * 2) & 0xFFFF; }
    hl = (hl + w(at(ix, 1))) & 0xFFFF;
    de = (de + w(at(ix, 3))) & 0xFFFF;
    if (P.abs_de({ de }).de > 0x1800) return {};
    if (P.abs_de({ de: hl }).de > 0x3000) return {};
    if (M[ix] !== 7) { const q = P.zoom_snap({ hl, de }); hl = q.hl; de = q.de; }
    setw(at(ix, 1), hl); setw(at(ix, 3), de);
    setw(0xB733, 0x4080);
    if (M[ix] + 1 < 8) M[ix]++;
    return {};
  });
  // zoom_snap ($E8EB): HL and DE scaled down to the islands' grid (a 128th, rounded), and the
  // nearest island's place ($E90D, which follows).
  def(0xE8EB, 'zoom_snap', r => {
    const sra = v => ((v << 16 >> 16) >> 1) & 0xFFFF;
    let hl = r.hl, de = r.de;
    for (let b = 6; b; b--) { hl = sra(hl); de = sra(de); }
    hl = hl === 0xFFFF ? 0 : sra(hl);
    de = de === 0xFFFF ? 0 : sra(de);
    return P.nearest_island({ d: de & 255, e: hl & 255 });
  });
  // The pointers bank 7 draws on the radar: each a short outline built in its place from the
  // angle A (to the nearest eighth, by $A97E) and drawn at the place in HL from $60, $30.
  // shrink ($E741) and shrink16 ($E745): HL's two bytes divided by 32 or 16, H turned round.
  def(0xE741, 'shrink', r => P.shrink16({ hl: (((r.hl >> 8) << 24 >> 25) & 255) << 8 | (((r.hl & 255) << 24 >> 25) & 255) }));
  def(0xE745, 'shrink16', r => {
    const h = (((r.hl >> 8) << 24 >> 28) & 255), l = (((r.hl & 255) << 24 >> 28) & 255);
    const a = (-h) & 255;
    return { hl: a << 8 | l, a, b: 0 };
  });
  // arrow_at ($E724): the outline at IY drawn from x $60 plus L, y $30 less H ($A79A).
  def(0xE724, 'arrow_at', r => {
    const sx = v => v << 24 >> 24;
    return P.shape_from({ iy: r.iy, bc: (0x60 + sx(r.hl & 255)) & 0xFFFF, bc_: (0x30 - sx(r.hl >> 8)) & 0xFFFF });
  });
  // arrow ($E6DD): a four-point arrow at $E71A, pointing at A.
  def(0xE6DD, 'arrow', r => {
    const a = (r.a + 4) & 0xF8;
    setw(0xE71B, P.shrink16({ hl: P.trig({ a }).hl }).hl);
    let q = P.shrink({ hl: P.trig({ a: (a + 0x60) & 255 }).hl }).hl;
    setw(0xE71D, q);
    setw(0xE71F, 0x8000 | ((-(q & 255)) & 255));
    M[0xE721] = (-(q >> 8)) & 255;
    setw(0xE722, P.shrink({ hl: P.trig({ a: (a - 0x60) & 255 }).hl }).hl);
    return P.arrow_at({ iy: 0xE71A, hl: r.hl });
  });
  // pointer ($E76D): a five-point pointer at $E7B5 for A.
  def(0xE76D, 'pointer', r => {
    const a = (r.a + 4) & 0xF8;
    let q = P.shrink({ hl: P.trig({ a: (a + 0x20) & 255 }).hl }).hl;
    setw(0xE7B6, 0x8000 | (q & 255)); M[0xE7B8] = q >> 8;
    q = P.shrink16({ hl: P.trig({ a }).hl }).hl;
    setw(0xE7BD, q);
    setw(0xE7B9, ((-(q >> 8)) & 255) << 8 | ((-(q & 255)) & 255));
    q = P.shrink({ hl: P.trig({ a: (a + 0x40) & 255 }).hl }).hl;
    setw(0xE7BF, q);
    setw(0xE7BB, ((-(q >> 8)) & 255) << 8 | ((-(q & 255)) & 255));
    return { iy: 0xE7B5 };
  });
  // pointer_big ($E752): the pointer at twice the size (each of its steps but 0 doubled).
  def(0xE752, 'pointer_big', r => {
    P.pointer({ a: r.a });
    for (let k = 1; k <= 0x0B; k++) { const v = (M[0xE7B5 + k] * 2) & 255; if (v) M[0xE7B5 + k] = v; }
    return P.arrow_at({ iy: 0xE7B5, hl: r.hl });
  });
  // pointer_at ($E766): the pointer drawn.
  def(0xE766, 'pointer_at', r => { P.pointer({ a: r.a }); return P.arrow_at({ iy: 0xE7B5, hl: r.hl }); });

  // panel_frame ($EA4E): the panel's buffer filled with a grey of alternate pixels ($AA and $55
  // a third of a row of characters at a time), its colours $30, and its frame: the lines listed
  // at $EA78 across ($EAA1) and at $EA9A down ($EAC2).
  def(0xEA4E, 'panel_frame', () => {
    for (let k = 0; k < 8; k++) M.fill(k & 1 ? 0x55 : 0xAA, 0x6000 + k * 0x100, 0x6101 + k * 0x100);
    M.fill(0x30, 0x6800, 0x6900);
    P.hlines({ hl: 0xEA78 });
    return P.vlines({ hl: 0xEA9A });
  });
  // hlines ($EAA1): a count, then lines across: x, y and length set, or x, $FF, y and length
  // cleared.
  def(0xEAA1, 'hlines', r => {
    let hl = r.hl, n = M[hl];
    hl = (hl + 1) & 0xFFFF;
    do {
      const e = M[hl], d0 = M[(hl + 1) & 0xFFFF];
      let b = M[(hl + 2) & 0xFFFF];
      hl = (hl + 3) & 0xFFFF;
      if (d0 !== 0xFF) P.hline_set({ de: d0 << 8 | e, b });
      else { const d = b; b = M[hl]; hl = (hl + 1) & 0xFFFF; P.hline_clear({ de: d << 8 | e, b }); }
      n = (n - 1) & 255;
    } while (n);
    return { hl };
  });
  // vlines ($EAC2): a count, then lines down: x, y and length.
  def(0xEAC2, 'vlines', r => {
    let hl = r.hl, n = M[hl];
    hl = (hl + 1) & 0xFFFF;
    do {
      P.vline({ de: M[(hl + 1) & 0xFFFF] << 8 | M[hl], b: M[(hl + 2) & 0xFFFF] });
      hl = (hl + 3) & 0xFFFF;
      n = (n - 1) & 255;
    } while (n);
    return { hl };
  });
  // hline_set ($EAD5): B pixels set across from x E, y D in the buffer; hline_clear ($EAEB)
  // cleared; vline ($EB03) set down.
  def(0xEAD5, 'hline_set', r => {
    const q = P.buffer_address({ de: r.de });
    let hl = q.hl, c = M[0x6E20 + q.a];
    for (let b = r.b || 256; b; b--) {
      M[hl] |= c;
      const out = c & 1;
      c = (c >> 1) | (out << 7);
      if (out) hl = (hl & 0xFF00) | ((hl + 1) & 255);
    }
    return { hl, c, b: 0 };
  });
  def(0xEAEB, 'hline_clear', r => {
    const q = P.buffer_address({ de: r.de });
    let hl = q.hl, c = (~M[0x6E20 + q.a]) & 255;
    for (let b = r.b || 256; b; b--) {
      M[hl] &= c;
      const out = c & 1;
      c = (c >> 1) | (out << 7);
      if (!out) hl = (hl & 0xFF00) | ((hl + 1) & 255);
    }
    return { hl, c, b: 0 };
  });
  def(0xEB03, 'vline', r => {
    const q = P.buffer_address({ de: r.de });
    let hl = q.hl;
    const c = M[0x6E20 + q.a];
    for (let b = r.b || 256; b; b--) { M[hl] |= c; hl = P.next_row({ hl }).hl; }
    return { hl, c, b: 0 };
  });
  // fitting_has ($EB17): whether vehicle A's three slots (four bytes each from HL) hold a fitting
  // of the kind the caller's other A names ($E235's C): carry with it then.
  def(0xEB17, 'fitting_has', r => {
    return P.fitting_from({ hl: P.table_add({ hl: r.hl, a: (((r.a - 1) & 255) * 2) & 255 }).hl, a: r.a, af_: r.af_ });
  });
  // fitting_from ($EB1C): the same for the slots at HL.
  def(0xEB1C, 'fitting_from', r => {
    let de = r.hl;
    let cur = r.a, alt = (r.af_ || 0) >> 8;
    for (let b = 3; b; b--) {
      const a = M[de];
      de = (de & 0xFF00) | ((de + 1) & 255);
      if (a === 0xFF) { cur = 0; continue; }
      const c = P.fitting_glyph({ a }).c;
      if (alt === c) return { cf: true, a: alt, af_: a << 8, de, c };
      cur = a;
    }
    return { cf: false, a: cur, zf: !cur, de };
  });

  // fire_check ($FD38): fire pressed ($B751 bit 0) fires ($FD4A), unless the game is held
  // ($A76E); the press is then taken.
  def(0xFD38, 'fire_check', () => {
    if (M[0xA76E] & 1) return { cf: true };
    if (M[0xB751] & 1) P.fire_weapon({});
    M[0xB751] &= ~1;
    return {};
  });
  // fire_weapon ($FD4A): the weapon chosen on the vehicle in control (byte $19, bits 2 and 3: its slot)
  // fired. The carrier's own ($FF79). A Walrus's or Manta's fitting in that slot ($EB17) by its
  // kind: a missile ($FD9D), the cannon ($FE37), or one that goes once (the fitting then gone):
  // the command centre pod (kind $13) of the use it names less 1 ($B738), a bomb from a Manta
  // or a flare from a Walrus.
  def(0xFD4A, 'fire_weapon', () => {
    const ix = w(0xB8F9), slot = (M[at(ix, 0x19)] >> 2) & 3;
    if (!slot) return { zf: true };
    if (M[0xB753] === 2) return P.carrier_fire({ af_: slot << 8, ix });
    const walrus = M[0xB753] === 3;
    const q = P.fitting_has({ a: walrus ? M[0xBB6F] : M[0xBB76], hl: walrus ? 0xB800 : 0xB80C, af_: slot << 8 });
    if (!q.cf) return {};
    const de = (q.de & 0xFF00) | ((q.de - 1) & 255);
    if (q.c === 1) return P.fire_missile({ de });
    if (q.c === 2) return P.fire_cannon({});
    const v = M[de];
    M[de] = 0xFF;
    P.weapon_clear({});
    if ((v - 1) & 255) { M[0xB738] = (v - 1) & 255; return P.launch_kind({ a: 0x13 }); }
    return P.launch_kind({ a: M[0xB753] === 4 ? 0x11 : 0x12 });
  });
  // fire_missile ($FD9D): a missile from the fitting at DE. A Manta's first press locks on
  // ($8D3B) and the next fires, the fitting's byte 2 then; a Walrus's drops the guided missile
  // it had in flight ($B9CA) and fires from the fitting, the last one ($05) leaving the slot
  // empty ($FE02).
  def(0xFD9D, 'fire_missile', r => {
    let de = r.de;
    if (M[0xB753] !== 3) {
      setw(0xFDAC, de);
      const q = P.screen_redraw_check({});
      if (q.drop) return {};
      de = w(0xFDAC);
      const ix = w(0xB8F9);
      if (M[at(ix, 0x19)] & 0x80) { M[at(ix, 0x19)] &= 0x7F; M[de] = 2; return P.launch_kind({ a: 0x10 }); }
      if (M[de] === 2) return P.fire_last({ de });
      M[at(ix, 0x19)] |= 0x80;
      return P.launch_kind({ a: 0x10 });
    }
    if (M[0xB9B9] === 0xFF) {
      const iy = w(0xB9CA);
      if ((M[iy] & 1) && M[at(iy, 0x0D)] === 0x10) M[at(iy, 0x17)] = 0;
    }
    M[0xB9C0] = 0xFF; M[0xB9B9] = 0xFF;
    M[at(w(0xB8F9), 0x0C)] = 0;
    if (M[de] === 5) return P.fire_last({ de });
    M[de] = (M[de] - 1) & 255;
    return P.launch_kind({ a: 0x10 });
  });
  // fire_last ($FE02): the fitting at DE used up; the weapon chosen dropped unless another
  // missile fitting is in the slots ($EB1C); then the missile.
  def(0xFE02, 'fire_last', r => {
    const de = r.de;
    M[de] = 0xFF;
    const q = P.fitting_from({ hl: (de & 0xFF00) | (de & 0xFC), a: 0xFF, af_: 0x0100 });
    if (q.cf) M[at(w(0xB8F9), 0x19)] &= 0x7F;
    else P.weapon_clear({});
    return P.launch_kind({ a: 0x10 });
  });
  // weapon_clear ($FE21): no weapon chosen on the vehicle in control, and its icons redrawn.
  def(0xFE21, 'weapon_clear', () => {
    const ix = w(0xB8F9);
    M[at(ix, 0x19)] &= 0xF3;
    P.icon_frames({ b: 1, c: 3, hl: 0x5A83 });
    return { ix };
  });
  // fire_cannon ($FE37): the cannon: a Manta's at 4, a Walrus's at 9 while it has shells ($B9D3
  // on), as a burst ($FE51).
  def(0xFE37, 'fire_cannon', () => {
    if (M[0xB753] === 4) return P.cannon_burst({ a: 4 });
    const hl = P.add_a({ hl: 0xB9D3, a: M[0xBB6F] }).hl;
    if (!M[hl]) return { a: 0, zf: true };
    M[hl] = (M[hl] - 1) & 255;
    return P.cannon_burst({ a: 9 });
  });
  // cannon_burst ($FE51): a shot (kind $0D) worth A ($B737), unless a burst is under way
  // ($B7C5, which the pass steps round to 0).
  def(0xFE51, 'cannon_burst', r => {
    M[0xB737] = r.a;
    if (M[0xB7C5]) return { a: M[0xB7C5], zf: false };
    M[0xB7C5] = 2;
    return P.launch_kind({ a: 0x0D });
  });
  // launch_kind ($FE5E): A thing of kind A ($DA9A) from the launch place at $B723, marked with who
  // fired it (byte $1D: 1 the carrier, 2 a Walrus, 3 a Manta). A missile: the sound $9044, its target
  // the one locked ($B9BF, $B9C1), followed by the view ($B9CA) on screen $0F. A shot: the sound
  // $8FFA, aimed at what the sight shows (bank 0, $C62C) or by the pointer ($B9BB, $B9BD) from the
  // view's heading. From a Manta (section 4) it starts $1E below the launch place, a bomb $32 below
  // from any, a flare at the launch height, and the rest $19 above ($46 for the pod); then it is
  // moved on once or twice from a vehicle going fast enough.
  def(0xFE5E, 'launch_kind', r => {
    const kind = r.a, vix = w(0xB8F9);
    const iy = P.free_slot({}).hl;
    setw(0xFF65, iy);
    P.copy24({ hl: 0xB723, de: iy });
    P.thing_new({ a: kind, iy, ix: vix });
    let a = (M[0xB753] - 1) & 255;
    if (!a) a = 1;
    M[at(iy, 0x1D)] |= a;
    const k = M[at(iy, 0x0D)];
    // the next two tests are made on A, which for a missile holds its target's kind by then
    let t = k;
    if (k === 0x10) {
      P.sfx_9044({});
      M[at(iy, 0x19)] &= ~1;
      if (M[0xB755] === 0x0F) setw(0xB9CA, iy);
      setw(at(iy, 0x16), w(0xB9BF));
      t = M[at(iy, 0x1F)] = M[0xB9C1];
    }
    if (t !== 0x12) {
      if (t === 0x0D) P.sfx_8FFA({});
      let hl = w(at(iy, 4)), bc = 0xFFE2;
      if (M[0xB753] !== 4) {
        if (k === 0x0D) {
          const q = P.far(0, 0xC62C, { ix: vix, iy, hl });
          if (!q.zf) {
            const b = P.bearing({ ix: vix, hl: 0xB723 }).a, h = (b + 0x80) & 255;
            M[at(iy, 0x0B)] = h;
            M[at(iy, 9)] = (-P.aim_pitch({ ix: vix, iy: 0xB723, cf: b + 0x80 > 255 }).a) & 255;
          } else {
            let de = ((M[0xB9BB] - 0x60) & 255) << 8;
            de = ((de << 16 >> 16) >> 2) & 0xFFFF;
            de = P.map_shift({ de }).de;
            setw(at(iy, 0x0A), (w(0xB72D) + de) & 0xFFFF);
            let p = ((((M[0xB9BD] - 0x2C) & 255) << 24) >> 26) & 255;
            p = p === 0xFF ? 0 : ((p << 24) >> 25) & 255;
            M[at(iy, 9)] = P.map_shift({ de: p << 8 }).de >> 8;
          }
        } else M[at(iy, 9)] = 0;
        M[at(iy, 0x0C)] = 0;
        bc = k === 0x13 ? 0x46 : 0x19;
      }
      if (k === 0x11) bc = 0xFFCE;
      setw(at(iy, 4), (hl + bc) & 0xFFFF);
    }
    const ix = w(0xFF65), s = M[at(vix, 0x15)];
    if (s < 0x32) return { ix, iy: vix };
    if (s >= 0x4B) P.move({ ix });
    P.move({ ix });
    return { ix, iy: vix };
  });
  // map_shift ($FF2B): on the map (section 2), DE divided by 2 to the power at $B8FF.
  def(0xFF2B, 'map_shift', r => {
    let de = r.de;
    if (M[0xB753] !== 2 || !M[0xB8FF]) return { de };
    for (let b = M[0xB8FF]; b; b--) de = ((de << 16 >> 16) >> 1) & 0xFFFF;
    return { de, b: 0 };
  });
  // carrier_fire ($FF79): The carrier's weapons: slot 1 the laser ($FFAC); the others a missile when
  // the surface missiles' system ($BB04) is at $2D or more (else the message $E2AC), after the lock
  // ($8D3B), one fewer in store ($BB30), the weapon dropped with the last.
  def(0xFF79, 'carrier_fire', r => {
    const slot = (r.af_ || 0) >> 8;
    if (slot === 1) return P.carrier_laser({});
    if (M[0xBB04] < 0x2D) return P.message({ hl: 0xE2AC });
    setw(0xFF93, r.ix);
    if (P.screen_redraw_check({}).drop) return {};
    const ix = w(0xFF93);
    if ((M[0xBB30] = (M[0xBB30] - 1) & 255)) return P.launch_kind({ a: 0x10 });
    M[at(ix, 0x19)] &= 0xF3;
    P.icon_unlight({ a: 0x3E });
    return P.launch_kind({ a: 0x10 });
  });
  // carrier_laser ($FFAC): the laser heats up by 2 a shot ($B8F0); past $20 it is too hot (the
  // message $E2A2, and its system at $BB03 loses 3); with that system below $1B it fails (the
  // message $E315); otherwise a burst worth 2 and an eighth of its strength.
  def(0xFFAC, 'carrier_laser', () => {
    const a = (M[0xB8F0] + 2) & 255;
    if (a >= 0x21) {
      const v = (M[0xBB03] - 3) & 255;
      if (!(v & 0x80)) M[0xBB03] = v;
      return P.message({ hl: 0xE2A2 });
    }
    M[0xB8F0] = a;
    if (M[0xBB03] < 0x1B) return P.message({ hl: 0xE315 });
    return P.cannon_burst({ a: ((M[0xBB03] >> 4) & 7) + 2 });
  });

  // The enemy carrier's way between islands, for bank 7 ($CC65). The island it is at is $B999;
  // its neighbours, each as its number and its byte 2 (who holds it), are kept at $B9A8 (the
  // next or the one before, by B), $B9AA and $B9AC (the two the island's byte 6 or 7 names
  // in its nibbles, as steps from it), $FFFF for none.
  // nibble_high ($D021): A's top nibble, signed.
  def(0xD021, 'nibble_high', r => { const a = ((r.a << 24) >> 28) & 255; return { a, zf: !a }; });
  // island_word ($E34B): island A's number and its byte 2, in H and L.
  def(0xE34B, 'island_word', r => ({ hl: (r.a & 255) << 8 | M[P.island_byte({ a: r.a, c: 2 }).hl], b: r.a & 255, c: 2 }));
  // island_ahead ($E354): byte 2 of the island A on from $B999.
  def(0xE354, 'island_ahead', r => ({ a: M[P.island_byte({ a: (M[0xB999] + r.a) & 255, c: 2 }).hl] }));
  // next_one ($E333): the island B on from $B999 (when there is one, below 32) at $B9A8, the other
  // two cleared.
  def(0xE333, 'next_one', r => {
    setw(0xB9AA, 0xFFFF); setw(0xB9AC, 0xFFFF);
    const a = (M[0xB999] + r.b) & 255;
    setw(0xB9A8, a < 0x20 ? P.island_word({ a }).hl : 0xFFFF);
    return {};
  });
  // neighbours ($E30C): the two islands byte C of island $B999 names, at $B9AA and $B9AC;
  // neighbours_back ($E2FC) with the one before and byte 6, neighbours_on ($E305) the next and
  // byte 7.
  def(0xE30C, 'neighbours', r => {
    const v = M[P.island_byte({ a: M[0xB999], c: r.c }).hl];
    const lo = P.nibble_signed({ a: v }).a;
    if (lo) setw(0xB9AA, P.island_word({ a: (lo + M[0xB999]) & 255 }).hl);
    const hi = P.nibble_high({ a: v }).a;
    if (!hi) return { a: 0, zf: true };
    setw(0xB9AC, P.island_word({ a: (hi + M[0xB999]) & 255 }).hl);
    return {};
  });
  def(0xE2FC, 'neighbours_back', () => { P.next_one({ b: 0xFF }); return P.neighbours({ c: 6 }); });
  def(0xE305, 'neighbours_on', () => { P.next_one({ b: 1 }); return P.neighbours({ c: 7 }); });
  // route_try ($E2BD): the three at $B9A8 in a random order; the first there whose byte 2 has
  // a bit of C set: its number in A, not zero. Zero (and A 0) when none has; also when the one
  // found second or third is island 0, which so is never chosen that way.
  def(0xE2BD, 'route_try', r => {
    const a = P.random({}).a;
    let bc = w(0xB9A8), de = w(0xB9AA), hl = w(0xB9AC);
    if (a < 0x55) [de, hl] = [hl, de];
    if (a < 0xAB) [bc, de] = [de, bc];
    const c = r.c;
    M[0xE2E8] = bc >> 8;
    if ((bc >> 8) !== 0xFF && (bc & c & 255)) return { a: bc >> 8, zf: false };
    if ((de >> 8) !== 0xFF && (de & c & 255)) return { a: de >> 8, zf: !(de >> 8) };
    if ((hl >> 8) === 0xFF) return { a: 0, zf: true };
    if (!(hl & c & 255)) return { a: 0, zf: true };
    return { a: hl >> 8, zf: !(hl >> 8) };
  });
  // route_a ($E28F), route_b ($E29F), route_c ($E2AF): route_try for holders 1, 2 and 4 in
  // three orders, the first that finds one.
  for (const [a, name, order] of [[0xE28F, 'route_a', [1, 2, 4]], [0xE29F, 'route_b', [1, 4, 2]], [0xE2AF, 'route_c', [2, 4, 1]]]) {
    def(a, name, () => {
      let q;
      for (const c of order) { q = P.route_try({ c }); if (!q.zf) return q; }
      return q;
    });
  }

  // vehicle_halt ($D326): the thing at IX told to stop: bits 6 and 5 of byte $19 set, bit 4
  // cleared; and unless the view is frozen ($A76E bit 0) the pointer drawn again when the
  // screen showing it is up (the carrier's at $B755 5, a Walrus's at $14, a Manta's at $0F).
  def(0xD326, 'vehicle_halt', r => {
    const v = at(r.ix, 0x19);
    M[v] = (M[v] | 0x60) & ~0x10;
    if (M[0xA76E] & 1) return {};
    const k = M[at(r.ix, 0x0D)];
    const want = k === 0x0C ? 0x0F : k === 0x0A ? 0x14 : 5;
    if (M[0xB755] !== want) return {};
    return P.pointer_draw({});
  });

  // count_B901 ($E448): the count at $B901 moved one step: up to $0F, or with bit 7 set down to
  // $80, where it stays.
  def(0xE448, 'count_B901', () => {
    let a = M[0xB901];
    if (a & 0x80) {
      a &= 0x0F;
      if (!a) return {};
      M[0xB901] = ((a - 1) | 0x80) & 255;
      return {};
    }
    a = (a + 1) & 0x0F;
    if (!a) return {};
    M[0xB901] = a;
    return {};
  });

  // nearest_island ($E90D): of the 32 islands at $BC00 (8 bytes each, x and z first), the one
  // nearest to E, D by the sum of the squares (the table at $5B00), a later one winning a tie;
  // none nearer than $7530 gives $FF. Its entry goes to $B95C; HL and DE are its x and z times
  // 128, BC the square of its distance.
  def(0xE90D, 'nearest_island', r => {
    let best = 0x7530, c = 0xFF;
    for (let k = 0; k < 0x20; k++) {
      const iy = 0xBC00 + 8 * k;
      const s = (P.table_word({ a: (M[iy] - r.e) & 255 }).hl + P.table_word({ a: (M[iy + 1] - r.d) & 255 }).hl) & 0xFFFF;
      if (s <= best) { best = s; c = k; }
    }
    const hl = 0xBC00 | ((c * 8) & 255);
    setw(0xB95C, hl);
    const x = M[hl] << 24 >> 24, z = M[at(hl, 1)] << 24 >> 24;
    return { a: c, bc: best, hl: (x * 128) & 0xFFFF, de: (z * 128) & 0xFFFF, iy: 0xBD00 };
  });
  // nearest_island_4 ($E964): nearest_island for the thing at $BD80.
  def(0xE964, 'nearest_island_4', () => {
    const x6 = P.times6_hi({ hl: 0xBD81 }).de;
    const z6 = P.times6_hi({ hl: 0xBD86 }).de;
    return P.nearest_island({ e: x6 >> 8, d: z6 >> 8 });
  });

  // free_slot ($E9FE): the first of the 17 things from $BDA0 not in use, with carry; when all
  // are, the drone ($08) or else the missile ($0D) with the highest byte $1B, without; or $BFA0.
  def(0xE9FE, 'free_slot', () => {
    for (let hl = 0xBDA0, b = 0x11; b; b--, hl = at(hl, 0x20)) if (!(M[hl] & 1)) return { hl, cf: true };
    let q = P.oldest_of({ c: 8, hl: 0xBFC0 });
    if (q.zf) q = P.oldest_of({ c: 0x0D, hl: q.hl });
    if (!q.zf) return { hl: q.hl, a: q.a, cf: false, zf: false };
    return { hl: 0xBFA0, a: 0, cf: false, zf: true };
  });
  // oldest_of ($EA22): of the 17 things from $BDA0 of kind C, the one whose byte $1B is highest
  // (more than 0), in HL; A that byte, zero when none.
  def(0xEA22, 'oldest_of', r => {
    let best = 0, hl = r.hl;
    for (let ix = 0xBDA0, b = 0x11; b; b--, ix = at(ix, 0x20)) {
      if (M[at(ix, 0x0D)] !== r.c) continue;
      if (best < M[at(ix, 0x1B)]) { best = M[at(ix, 0x1B)]; hl = ix; }
    }
    return { a: best, hl, zf: !best, cf: false };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
