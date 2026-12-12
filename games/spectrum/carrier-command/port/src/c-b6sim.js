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

  // objects_turn ($C79C): the pass over the things ($C7AD), run once more for each pass the game
  // fell behind ($B98E), which is then cleared.
  def(0xC79C, 'objects_turn', () => {
    let n = M[0xB98E];
    if (n) {
      for (; n; n--) P.objects_pass({});
      M[0xB98E] = 0;
    }
    return P.objects_pass({});
  });
  // objects_pass ($C7AD): each thing in use moved by its kind's routine (the table at $C7FC), and
  // if still in use checked against the others ($F4CF), its number kept at $C834 as it goes; then
  // the count at $B901 moved on, the islands' turn (bank 3) and bank 7's ($CB05), and the byte at
  // $B7C5, when set, stepped round 1, 2, 3, 0.
  def(0xC7AD, 'objects_pass', () => {
    M[0xC834] = 0;
    for (let ix = 0xBD00, b = 0x18; b; b--, ix = at(ix, 0x20)) {
      if (M[ix] & 1) {
        P.dispatch({ hl: 0xC7FC, a: M[at(ix, 0x0D)], ix });
        if (M[ix] & 1) P.jump(0xF4CF, { ix });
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
  // for each eight of the larger of its speed and twice its turning, twice that when the game
  // fell behind: the fuel ($BB36 high, $BB39 low) runs out with the message at $E1DE, and below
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
  // carrier_move ($CB9D): the supplies used (bank 3), the carrier's top speed (half the engine's
  // state at $BB06, no more than $2F, $19 when $B97D is set) and no speed without fuel; speed and
  // place moved on ($F3B7, $F3CC, $F3F5), twice when the game fell behind and it is clear of the
  // island; the view's sway ($BB4F) moved by the turning. On the screens with the carrier's
  // rudder ($12) and the throttle ($17), the needle at $B905 moves a step towards its mark.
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
    const ix = r.ix;
    P.turn({ ix });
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
    if (M[at(ix, 0x1A)] === 6) return P.jump(0xFB66, { ix });
    if ((M[at(ix, 0x19)] & 0x20) && (M[at(ix, 0x1D)] & 0x80)) return put(de);
    if (((0x90 - M[at(ix, 0x15)]) & 255) >> 2 < M[at(ix, 9)]) return P.jump(0xFB66, { ix });
    const e = (M[at(ix, 9)] >> 2) + 1;
    M[at(ix, 9)] = 0xFF;
    const q = P.far(0, 0xE959, { a: ((M[at(ix, 0x15)] >> 4) & 7) + 1, e });
    const left = M[at(ix, 0x1E)] - (q.hl & 255);
    M[at(ix, 0x1E)] = left & 255;
    if (left < 0) return P.jump(0xFB66, { ix });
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
    P.jump(0xEF55, { ix, iy });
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
  // enemy_move ($CEE0): moved without turning (byte $0C is a count here), twice when the game
  // fell behind.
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
  def(0xDA9A, 'thing_new', r => {
    const iy = r.iy;
    M[at(iy, 0x0D)] = r.a; M[iy] = 1; M[at(iy, 0x19)] = 0; M[at(iy, 0x1D)] = 0;
    if (r.a < 8) return {};
    return P.dispatch(Object.assign({}, r, { hl: 0xDAB2, a: r.a - 8 }));
  });
  const flies = iy => { M[iy] |= 8; };
  def(0xDACC, 'new_8', r => {
    const iy = r.iy;
    flies(iy);
    M[at(iy, 0x1B)] = 1;
    if (M[at(iy, 5)] & 0x80) { M[at(iy, 5)] = 0; M[at(iy, 4)] = 0; }
    return {};
  });
  def(0xDAE2, 'new_boat', r => {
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
  def(0xDB1F, 'new_drone', r => {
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
  def(0xDB80, 'new_13', r => {
    const iy = r.iy;
    flies(iy);
    M[at(iy, 0x15)] = 0x59; M[at(iy, 0x1B)] = 0; M[at(iy, 0x1A)] = M[0xB737]; M[at(iy, 0x1D)] = 0x40; M[at(iy, 0x1E)] = 1;
    return {};
  });
  def(0xDB9B, 'new_15', r => {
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
  def(0xDBE2, 'new_17', r => {
    const iy = r.iy;
    M[at(iy, 0x1A)] = 0xF6; M[at(iy, 0x1B)] = 0; M[at(iy, 0x1E)] = 1;
    const ix = w(0xB8F9);
    let a = (M[at(ix, 0x15)] + 0x32) & 255;
    if (a & 0x80) a = 0x7F;
    M[at(iy, 0x15)] = a;
    return Object.assign(P.jump(0x900F, {}), { ix });
  });
  def(0xDC02, 'new_18', r => {
    const iy = r.iy;
    M[at(iy, 0x15)] = 0x32; M[at(iy, 0x1B)] = 0; M[at(iy, 0x1E)] = 1;
    return {};
  });
  def(0xDC0F, 'new_19', r => {
    const iy = r.iy;
    M[at(iy, 0x19)] = M[0xB738]; M[at(iy, 0x15)] = 0x1E;
    M[at(iy, 0x0B)] = (M[at(iy, 0x0B)] + 0x40) & 255;
    M[at(iy, 0x1C)] = 0x32;
    M[at(r.ix, 0x1B)] = 0;
    M[at(iy, 0x1E)] = 1;
    return P.jump(0x900F, {});
  });
  def(0xDC30, 'new_20', r => {
    const iy = r.iy;
    flies(iy);
    M[at(iy, 0x19)] = ((r.c & 1) ^ 7) | ((r.b << 3) & 255);
    M[at(iy, 0x1A)] = 0; M[at(iy, 0x15)] = 0x14; M[at(iy, 0x1E)] = 0x1E; M[at(iy, 0x1C)] = 7; M[at(iy, 0x18)] = 0xFA;
    return {};
  });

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
