// The ATF's weapons: the cannon's shells (four at $A1A0), the ASRAAM (one at $A37D), the Maverick
// (one at $A6F9) flying in the view and then over the map to its target, the hits on aircraft and
// on installations, and the burst on the horizon for a hit out of sight.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};

G.weapons = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const keyRow = () => P.io.in(0x7FFE);

  // weapons ($9FDA): N changes the missile type (once a press, with no missile in flight); the
  // shells and missiles moved; fire (lost now and then with the weapons figure below 50) shoots
  // two rounds of the cannon a shot, not on the ground nor in the pass after a shot; M launches the
  // missile chosen (a Maverick only with a target locked, $FF3B), not over a runway; then all drawn
  // and their hits found
  P.def(0x9FDA, 'weapons', function (r) {
    if (!(keyRow() & 8) && !(M[0xA721] | M[0xA720])) {
      if (!M[0xA71F]) { M[0xA71F] = 1; M[0xFF39] ^= 1; P.draw_missile_type({}); }
    } else M[0xA71F] = 0;
    P.move_shells({});
    P.move_asraam({});
    P.move_maverick({});
    let skipFire = false;
    if (M[0xA19F]) { M[0xA19F] = 0; skipFire = true; }
    let done = false;
    if (!skipFire) {
      const f = M[0xFF2A];
      if (f < 0x32) {
        const b = (f * 5) & 255;
        if (P.random_byte({}).a >= b) M[0xFF1B] &= 0xFE;
      }
      if (!M[0xFF0D]) done = true;
      else if (M[0xFF1B] & 1) {
        let hl = w(0xFF35);
        if (!hl || hl === 1) done = true;
        else {
          setw(0xFF35, hl - 2);
          if (P.new_shell({}).cf) done = true;
          else M[0xFF58] |= 4;
        }
      }
    }
    if (!done && !(keyRow() & 4) && !M[0xFF4F]) {
      if (!M[0xFF39]) {
        if (M[0xFF37] && !M[0xA720]) {
          M[0xA720] = 1;
          M[0xFF37] = (M[0xFF37] - 1) & 255;
          P.launch_asraam({});
          P.launch_sound({});
        }
      } else if (M[0xFF38] && M[0xFF3B] !== 0xFF && !M[0xA721]) {
        M[0xA721] = 1;
        P.launch_maverick({});
      }
    }
    P.draw_shells({});
    P.shells_hit_aircraft({});
    P.draw_asraam({});
    P.asraam_hits({});
    P.draw_maverick({});
    P.maverick_hits({});
    return {};
  });

  // draw_missile_type ($A0BF): the type chosen ($FF39: 0 ASRAAM, 1 Maverick) drawn on the panel,
  // crossed out ($A0EE) when there are none left of it
  P.def(0xA0BF, 'draw_missile_type', function (r) {
    let de = M[0xFF39] ? 0xA12F : 0xA103, hl = 0x426A;
    for (let b = 0; b < 11; b++) {
      for (let k = 0; k < 4; k++) { M[(hl & 0xFF00) | ((hl + k) & 255)] = M[de++]; }
      hl = P.next_pixel_line({ hl }).hl;
    }
    if (M[0xFF37 + M[0xFF39]]) return {};
    return P.missile_type_off({});
  });
  P.missile_type_off = function (r) {
    let hl = 0x446B;
    for (let b = 0; b < 7; b++) {
      M[hl] &= 0x80;
      const h2 = (hl & 0xFF00) | ((hl + 1) & 255);
      M[h2] &= 3;
      hl = P.next_pixel_line({ hl }).hl;
    }
    return {};
  };
  P.CODE[0xA0EE] = 'missile_type_off';

  // new_shell ($A15B): a shell in a free slot (carry set when there is none): its kind from the bank
  // (1 left, 2 straight, 3 right), at column $80 and line 60 less the height, counting down from 60
  P.def(0xA15B, 'new_shell', function (r) {
    let hl = 0xA1A0, k = 0;
    for (; k < 4; k++, hl += 6) if (!M[hl]) break;
    if (k === 4) return { cf: true };
    let c = 2;
    const a = M[0xFF1A];
    if (a & 0x80) { if (a < 0xFE) c = 1; } else if (a >= 3) c = 3;
    M[hl] = c; M[hl + 1] = 0x80; M[hl + 2] = (0x3C - M[0xFF0D]) & 255; M[hl + 3] = M[0xFF0D];
    M[hl + 4] = 0; M[hl + 5] = 0x3C;
    M[0xA19F] = 1;
    return { cf: false };
  });

  // move_shells ($A1B8): each shell up the view by a quarter of its line and one, its frame on; a
  // banked one across by its own countdown; gone at line 0
  P.def(0xA1B8, 'move_shells', function (r) {
    for (let k = 0, ix = 0xA1A0; k < 4; k++, ix += 6) {
      if (!M[ix]) continue;
      M[ix + 4] = (M[ix + 4] + 1) & 255;
      let a = M[ix + 2];
      a = (a - ((a >> 2) + 1)) & 255;
      M[ix + 2] = a;
      const y = a;
      let b = M[ix + 5];
      const c = (b >> 2) + 1;
      M[ix + 5] = (b - c) & 255;
      if (M[ix] !== 2) M[ix + 1] = (M[ix] > 2 ? M[ix + 1] + c : M[ix + 1] - c) & 255;
      if (!y) M[ix] = 0;
    }
    return {};
  });

  // draw_shells ($A207): each shell's picture for its frame, from $A234
  P.def(0xA207, 'draw_shells', function (r) {
    for (let k = 0, ix = 0xA1A0; k < 4; k++, ix += 6) {
      if (!M[ix]) continue;
      const pic = w((0xA234 + ((M[ix + 4] << 1) & 255)) & 0xFFFF);
      P.draw_sprite({ h: M[ix + 2], l: M[ix + 1], de: pic });
    }
    return {};
  });

  // A hit on an aircraft in the view (stage 1): within a quarter of its line and one of its column,
  // and half that and one of its line
  const hits = (ix, e, d) => {
    let b = ((M[ix + 4] >> 2) + 1) & 255;
    let a = (M[ix + 3] - b) & 255;
    if (a >= e) return false;
    b = (b << 1) & 255;
    if (((a + b) & 255) < e) return false;
    b = ((b >> 1) + 1) & 255;
    a = (M[ix + 4] - b) & 255;
    if (a >= d) return false;
    b = (b << 1) & 255;
    return ((a + b) & 255) >= d;
  };
  const downed = (ix, points) => {
    M[ix] = 2;
    M[0xFF58] |= 0x10;
    M[0xFF79] = (M[0xFF79] + 1) & 255;
    setw(0xFF5B, w(0xFF5B) + points);
    P.show_score({});
  };

  // shells_hit_aircraft ($A276): a shell from line 3 down that hits an aircraft brings it down (20
  // points, a kill counted) and is spent
  P.def(0xA276, 'shells_hit_aircraft', function (r) {
    for (let k = 0, hl = 0xA1A0; k < 4; k++, hl += 6) {
      if (!M[hl]) continue;
      const e = M[hl + 1], d = M[hl + 2];
      if (d < 3) continue;
      for (let j = 0, ix = 0x9764; j < 4; j++, ix += 9) {
        if (M[ix] !== 1 || !hits(ix, e, d)) continue;
        downed(ix, 0x14);
        M[hl] = 0;
        // the game's loop goes on with DE as show_score leaves it ($0100), which no box takes
        break;
      }
    }
    return {};
  });

  // launch_asraam ($A2F0): the missile type crossed out while it flies; the ASRAAM at column $80,
  // line 62 less the height
  P.def(0xA2F0, 'launch_asraam', function (r) {
    P.missile_type_off({});
    M[0xA37D] = 0x80;
    M[0xA37E] = (0x3E - M[0xFF0D]) & 255;
    M[0xA19F] = 1;
    return {};
  });

  // move_asraam ($A307): up the view by an eighth of its line and one; at the top it is gone; the
  // bank keys move it across (to 0 when it goes past either edge)
  P.def(0xA307, 'move_asraam', function (r) {
    if (M[0xA720] !== 1) return {};
    const a = M[0xA37E];
    const b = ((a >> 3) + 1) & 255, c = (b + 1) & 255;
    const y = (a - b) & 255;
    M[0xA37E] = y;
    if (!y) { M[0xA720] = 0; P.draw_missile_type({}); return {}; }
    const k = M[0xFF1B] & 0x18;
    if (!k) return {};
    const x = M[0xA37D];
    const t = k & 0x10 ? x - c : x + c;
    M[0xA37D] = t < 0 || t > 255 ? 0 : t;
    return {};
  });

  // draw_asraam ($A340): its exhaust flickered at random in two of its pictures' bytes, and the
  // picture for its line
  P.def(0xA340, 'draw_asraam', function (r) {
    if (M[0xA720] !== 1) return {};
    const b = P.random_byte({}).a & 0x18;
    M[0xA384] = (M[0xA384] & 0xE7) | b;
    M[0xA389] = (M[0xA389] & 0xE7) | b;
    const y = M[0xA37E];
    P.draw_sprite({ h: y, l: M[0xA37D], de: y >= 0x14 ? 0xA37F : y >= 5 ? 0xA385 : 0xA38A });
    return {};
  });

  // asraam_hits ($A38E): on the installation in the view (not a kind 5) when it is within 8 lines
  // below the target and a quarter of its line and one across: the target hit at the centre of the
  // ATF's square; otherwise on an aircraft (15 points)
  P.def(0xA38E, 'asraam_hits', function (r) {
    if (M[0xA720] !== 1) return {};
    if (M[0xFF5F] && M[0xFF71] !== 5) {
      const dy = M[0xFF61] - M[0xA37E];
      if (dy >= 0 && dy < 8) {
        let d = (M[0xFF60] - M[0xA37D]) & 255;
        if (d & 0x80) d = (-d) & 255;
        if (((M[0xA37E] >> 2) + 1) >= d) {
          M[0xFF58] |= 0x10;
          M[0xFF78] = 1;
          P.hit_target({ a: 0, hl: (w(0xFF0E) & 0xFFF0) | 8, de: (w(0xFF10) & 0xFFF0) | 8 });
          M[0xA720] = 0;
          P.draw_missile_type({});
          return {};
        }
      }
    }
    const e = M[0xA37D], d = M[0xA37E];
    for (let j = 0, ix = 0x9764; j < 4; j++, ix += 9) {
      if (M[ix] !== 1 || !hits(ix, e, d)) continue;
      downed(ix, 0x0F);
      M[0xA720] = 0;
      P.draw_missile_type({});
      // the loop goes on with D zero (draw_missile_type's), which no box takes
      break;
    }
    return {};
  });

  // launch_maverick ($A454): one fewer, the launch's sound, the type crossed out; aimed at the
  // target locked from the database ($FF30, $FF32): within 10 units ($A709) and in the view it
  // homes on the picture there; otherwise it flies off ahead, left or right by the bearing, and
  // then over the map
  P.def(0xA454, 'launch_maverick', function (r) {
    M[0xFF38] = (M[0xFF38] - 1) & 255;
    P.launch_sound({});
    P.missile_type_off({});
    const br = P.bearing_and_range({ args: [w(0xFF32), w(0xFF10), w(0xFF30), w(0xFF0E)] });
    M[0xFF3A] = br.hl & 255;
    const ix = 0xA6F9;
    let straight = false;
    if (br.hl < 10) { M[0xA709] = 1; if (M[0xFF5F]) { M[ix + 1] = 0; straight = true; } }
    else M[0xA709] = 0;
    if (!straight) {
      let a = (br.a - M[0xFF18] + 0x2B) & 255, c = 2;
      if (a >= 0x56) { a -= 0x56; c = 3; if (a >= 0x56) c = 1; }
      M[ix + 1] = c;
    }
    M[ix] = 0; M[ix + 2] = 0x80; M[ix + 3] = 0;
    M[ix + 4] = M[ix + 1] === 1 ? 0x78 : M[ix + 1] === 3 ? 0x88 : 0x80;
    M[ix + 5] = (0x3E - M[0xFF0D]) & 255;
    setw(ix + 6, w(0xFF0E)); setw(ix + 8, w(0xFF10));
    M[ix + 10] = M[0xFF60]; M[ix + 11] = M[0xFF61];
    setw(ix + 12, w(0xFF30)); setw(ix + 14, w(0xFF32));
    M[0xA19F] = 1;
    return {};
  });

  // move_maverick ($A514): its fuel ($A6FB) counts down, and at the end it is gone. Homing in the
  // view ($A6FA = 0) it climbs the view by an eighth of its line and one and closes across on the
  // target's column (until it leaves the view's top, when it flies on over the map); flying off to
  // a side it turns to home when the target comes into view, or climbs out of the view; over the
  // map ($A6F9) it steps a unit towards the target in each direction a pass, if it flew off ahead
  P.def(0xA514, 'move_maverick', function (r) {
    if (M[0xA721] !== 1) return {};
    let hl = (w(0xA6FB) - 1) & 0xFFFF;
    setw(0xA6FB, hl);
    if (hl & 0x8000) { M[0xA721] = 0; P.draw_missile_type({}); return {}; }
    if (!M[0xA6FA]) {
      let a = M[0xA6FE];
      let b = ((a >> 3) + 1) & 255;
      a = (a - b) & 255;
      M[0xA6FE] = a;
      if (!a) { M[0xA6F9] = 1; M[0xA6FA] = 1; return {}; }
      b = (b << 1) & 255;
      const c = M[0xA703], e = M[0xA6FD];
      let d = e - c, v;
      if (d < 0) { d = (-d) & 255; v = d < b ? M[0xA703] : (e + b) & 255; }
      else v = d < b ? M[0xA703] : (e - b) & 255;
      M[0xA6FD] = v;
      return {};
    }
    if (M[0xA709] && M[0xFF5F]) { M[0xA6FA] = 0; M[0xA703] = M[0xFF60]; M[0xA704] = M[0xFF61]; }
    if (M[0xA6F9]) {
      if (M[0xA6FA] !== 2) { setw(0xA6FB, w(0xA6FB) - 1); return {}; }
      const b = P.bearing_and_range({ args: [w(0xA701), w(0xA707), w(0xA6FF), w(0xA705)] }).a;
      if (w(0xA705) !== w(0xA6FF)) {
        let de = w(0xA6FF);
        de = (b & 0x80 ? de + 1 : de - 1) & 0xFFFF;
        setw(0xA6FF, de & 0x7FF);
      }
      if (w(0xA707) !== w(0xA701)) {
        let de = w(0xA701);
        de = (((b - 0x40) & 0x80) ? de - 1 : de + 1) & 0xFFFF;
        setw(0xA701, de & 0x3FF);
      }
      return {};
    }
    M[0xA6FD] = (M[0xA6FD] + ((M[0xA6FA] * 2 - 4) & 255)) & 255;
    const a = M[0xA6FE];
    const y = (a - ((a >> 3) + 1)) & 255;
    M[0xA6FE] = y;
    if (!y) M[0xA6F9] = 1;
    return {};
  });

  // draw_maverick ($A61C): in the view, the picture for its line
  P.def(0xA61C, 'draw_maverick', function (r) {
    if (M[0xA721] !== 1 || M[0xA6F9]) return {};
    const y = M[0xA6FE];
    P.draw_sprite({ h: y, l: M[0xA6FD], de: y >= 0x14 ? 0xA70A : y >= 5 ? 0xA710 : 0xA715 });
    return {};
  });

  // maverick_hits ($A649): homing in the view, it hits the target within 10 lines below it and a
  // quarter of its line and one across, and turns off to a side if it passes; over the map, it
  // hits on reaching the target's place, and a hit 11 units or more from the ATF bursts on the
  // horizon
  P.def(0xA649, 'maverick_hits', function (r) {
    if (M[0xA721] !== 1) return {};
    if (!M[0xA6FA]) {
      const dy = M[0xA704] - M[0xA6FE];
      if (dy < 0) return {};
      if (dy >= 0x0A) {
        M[0xA6FA] = M[0xA6FD] & 0x80 ? 3 : 1;
        M[0xA709] = 0;
        return {};
      }
      let d = (M[0xA703] - M[0xA6FD]) & 255;
      if (d & 0x80) d = (-d) & 255;
      if (((M[0xA6FE] >> 2) + 1) < d) return {};
      M[0xFF58] |= 0x10;
      M[0xFF78] = 1;
      M[0xA721] = 0;
      P.draw_missile_type({});
      P.hit_target({ hl: w(0xA705), de: w(0xA707) });
      return {};
    }
    if (!M[0xA6F9]) return {};
    if (w(0xA6FF) !== w(0xA705) || w(0xA701) !== w(0xA707)) return {};
    M[0xA721] = 0;
    P.draw_missile_type({});
    P.hit_target({ hl: w(0xA705), de: w(0xA707) });
    M[0xFF58] |= 0x10;
    const br = P.bearing_and_range({ args: [w(0xFF32), w(0xFF10), w(0xFF30), w(0xFF0E)] });
    if (br.hl - 11 - (br.cf ? 1 : 0) < 0) return {};
    P.far_hit({});
    return {};
  });

  // launch_sound ($A719)
  P.def(0xA719, 'launch_sound', function (r) { M[0xFF58] |= 8; return { hl: 0xFF58 }; });

  // hit_target ($A722): the installation at X (HL), Y (DE) hit, unless it is the ATF's own base,
  // which only gets the message. A kind-0 object loses half its strength, a quarter within 50
  // units, an eighth within 25 ($FF3A, the Maverick's distance at launch); the others a random
  // amount, a Maverick's more the nearer it was launched. With none left it is destroyed: $FE,
  // the loss and the destruction counted, the view flashed ($FF52), points for an enemy's; a
  // damaged enemy's damage scores too. HIT or HIT AND DESTROYED, or the warning for an allied one,
  // queued; carry set when destroyed
  P.def(0xA722, 'hit_target', function (r) {
    const X = r.hl !== undefined ? r.hl : (r.h << 8 | r.l), Y = r.de !== undefined ? r.de : (r.d << 8 | r.e);
    setw(0xA8E7, X); setw(0xA8E9, Y);
    let ix = 0x6500, b = 0x40;
    for (; b > 0; b--, ix += 6) {
      const a = M[ix];
      if (a === 0xFF || a === 0xFE) continue;
      if (w(ix + 1) === Y && w(ix + 3) === X) break;
    }
    if (!b) return {};
    let destroyed = false;
    if (!(w(0xFF14) === w(ix + 1) && w(0xFF12) === w(ix + 3))) {
      if (!(M[ix] & 7)) {
        b = M[ix + 5] >> 1;
        const a = M[0xFF3A];
        if (a < 0x32) b >>= 1;
        if (a < 0x19) b >>= 1;
        M[ix + 5] = b;
        if (!b) destroyed = true;
      } else {
        const rb = P.random_byte({}).a;
        let a = M[0xFF39] ? (0x64 - M[0xFF3A]) & 255 : 0;
        a += rb;
        if (a > 255) a = 0xFF;
        if (a >= M[ix + 5]) destroyed = true;
        else { b = a; M[ix + 5] = (M[ix + 5] - b) & 255; }
      }
    }
    if (!destroyed) {
      const enemy = M[ix] & 0x80;
      if (enemy) { setw(0xFF5B, w(0xFF5B) + (b & 255)); P.show_score({}); }
      P.queue_message({ hl: enemy ? 0xA828 : 0xA884 });
      return { cf: false };
    }
    M[0xFF71] = 5;
    if (M[ix] & 0x80) {
      const a = ((P.random_byte({}).a & 0x0F) + M[ix + 5]) & 255;
      setw(0xFF5B, w(0xFF5B) + a);
      P.show_score({});
    }
    const kind = M[ix] & ~0x40 & 255;
    M[ix] = 0xFE;
    P.count_loss({ a: kind });
    P.count_destroyed({ a: kind });
    M[0xFF52] = 0x1C;
    P.queue_message({ hl: kind & 0x80 ? 0xA856 : 0xA8B4 });
    return { cf: true };
  });

  // far_hit ($A8EB): the burst on the horizon begins
  P.def(0xA8EB, 'far_hit', function (r) { M[0xFF77] = 1; M[0xA992] = 1; return { a: 1 }; });

  // far_hit_burst ($A8F4): its seven frames from $A93E, two passes each, drawn at $42EB on the
  // horizon in yellow ($2A) and then the horizon put back
  P.def(0xA8F4, 'far_hit_burst', function (r) {
    if (!M[0xFF77]) return {};
    const n = (((M[0xA992] - 1) & 255) >> 1) + 1;
    let de = (0xA93E + 12 * (n - 1)) & 0xFFFF, hl = 0x42EB;
    for (let c = 0; c < 6; c++) {
      M[hl] = M[de]; M[(hl + 1) & 0xFFFF] = M[(de + 1) & 0xFFFF];
      de = (de + 2) & 0xFFFF;
      hl = (hl + 0x100) & 0xFFFF;
    }
    setw(0x58EB, 0x2A2A);
    M[0xA992] = (M[0xA992] + 1) & 255;
    if (M[0xA992] !== 0x0E) return {};
    M[0xFF77] = 0;
    setw(0x58EB, 0x2828);
    P.draw_horizon({});
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
