// The enemy in the air: interceptors scrambled from enemy installations near the ATF and flown
// towards it on the map ($FF7A, four of 8 bytes), the aircraft they become in the view ($9764,
// four of 9 bytes), their cannon fire, and the SAMs.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};

G.enemy = function (P) {
  const M = P.M, w = P.w, setw = P.setw;

  // scramble_interceptors ($94BF): in the air and with the automatic landing off, now and then (one
  // pass in two, one in four with terrain following) the enemy installation at the pointer
  // $953D, walked through the object table a pass at a time, launches an interceptor when the ATF
  // is within 700 units of it, at a chance of (rating + 2) / 8
  P.def(0x94BF, 'scramble_interceptors', function (r) {
    if (M[0xBBB3] || !M[0xFF0D]) return {};
    const l = P.random_byte({}).a;
    const skip = M[0xFF24] ? l & 3 : l & 1;
    if (!skip) {
      const ix = w(0x953D);
      const a = M[ix];
      if (a !== 0xFF && a !== 0xFE && (a & 0x80)) {
        const d = P.distance({ args: [w(ix + 1), w(0xFF10), w(ix + 3), w(0xFF0E)] }).hl;
        if (d < 0x2BC) {
          const b = (M[0xFF51] + 2) & 255;
          if ((P.random_byte({}).a & 7) < b) P.launch_interceptor({});
        }
      }
    }
    setw(0x953D, w(0x953D) + 6);
    M[0x953C] = (M[0x953C] + 1) & 0x3F;
    if (!M[0x953C]) setw(0x953D, 0x6500);
    return {};
  });

  // launch_interceptor ($953F): in the first slot whose word at +5 is 0, an interceptor 48 units
  // south-west of the ATF plus one of 24 offsets around a square ($95A5), with a time to give up
  // of 128-255 passes at +7
  P.def(0x953F, 'launch_interceptor', function (r) {
    let ix = 0xFF7A, k = 0;
    for (; k < 4; k++, ix += 8) if (!(M[ix + 5] | M[ix + 6])) break;
    if (k === 4) return {};
    M[ix] = 0;
    let a;
    do a = P.random_byte({}).a & 0x1F; while (a >= 0x18);
    a = (a * 2) & 255;
    M[0x957D] = a; M[0x9594] = (a + 1) & 255;
    let hl = ((w(0xFF10) - 0x30) & 0x3FF) + M[(0x95A5 + a) & 0xFFFF];
    M[ix + 1] = hl & 255; M[ix + 2] = (hl >> 8) & 255;
    hl = ((w(0xFF0E) - 0x30) & 0x7FF) + M[(0x95A5 + a + 1) & 0xFFFF];
    M[ix + 3] = hl & 255; M[ix + 4] = (hl >> 8) & 255;
    M[ix + 7] = P.random_byte({}).a | 0x80;
    return {};
  });

  // move_interceptors ($95D5): every other pass, each interceptor in use: one riding with the ATF
  // (bit 7) keeps its place; one leaving (bit 0) flies off away from the ATF's heading; one within
  // 4 units (of the distance's low byte) enters the view from the side it comes in on; the rest
  // step a unit towards the ATF in each direction until their time runs out
  P.def(0x95D5, 'move_interceptors', function (r) {
    M[0x9704] ^= 1;
    if (!M[0x9704]) return {};
    for (let k = 0, ix = 0xFF7A; k < 4; k++, ix += 8) {
      if (!(M[ix + 5] | M[ix + 6])) continue;
      const a = M[ix];
      if (a & 1) {
        const b = M[0x96FC + (((M[0xFF18] + 0x90) & 255) >> 5)];
        if (b & 0x80) { const v = (w(ix + 1) - 1) & 0xFFFF; M[ix + 1] = v & 255; M[ix + 2] = (v >> 8) & 3; }
        if (b & 0x10) { const v = (w(ix + 1) + 1) & 0xFFFF; M[ix + 1] = v & 255; M[ix + 2] = (v >> 8) & 3; }
        if (b & 0x08) { const v = (w(ix + 3) - 1) & 0xFFFF; M[ix + 3] = v & 255; M[ix + 4] = (v >> 8) & 7; }
        if (b & 0x01) { const v = (w(ix + 3) + 1) & 0xFFFF; M[ix + 3] = v & 255; M[ix + 4] = (v >> 8) & 7; }
        continue;
      }
      if (!(a & 0x80)) {
        const br = P.bearing_and_range({ args: [w(ix + 1), w(0xFF10), w(ix + 3), w(0xFF0E)] });
        if ((br.hl & 255) >= 4) {
          M[ix + 7] = (M[ix + 7] - 1) & 255;
          if (!M[ix + 7]) { M[ix] |= 1; continue; }
          let de = w(ix + 3);
          de = (w(0xFF0E) >= de ? de + 1 : de - 1) & 0xFFFF;
          setw(ix + 3, de);
          de = w(ix + 1);
          de = (w(0xFF10) >= de ? de + 1 : de - 1) & 0xFFFF;
          setw(ix + 1, de);
          continue;
        }
        let t = (M[0xFF18] - br.a + 0x20) & 255, side = 4;
        if (t >= 0x40) { t -= 0x40; side = 2; if (t >= 0x40) { t -= 0x40; side = 1; if (t >= 0x40) side = 3; } }
        P.interceptor_into_view({ a: side, ix });
      }
      setw(ix + 3, w(0xFF0E));
      setw(ix + 1, w(0xFF10));
    }
    return {};
  });

  // interceptor_into_view ($9705): an aircraft in the first free record at $9764, coming in from
  // side A (1 ahead, at a random column; 2-4 the other sides, from $9788), unless it comes from
  // ahead while an aircraft is leaving ($99BE); the interceptor marked as riding with the ATF
  P.def(0x9705, 'interceptor_into_view', function (r) {
    const dir = r.a & 255, ix = r.ix;
    const a = P.random_byte({}).a;
    M[0x9788] = ((a & 0x0F) + (a & 0x80 ? 0x40 : 0xB0)) & 255;
    let hl = 0x9764, k = 0;
    for (; k < 4; k++, hl += 9) if (!M[hl]) break;
    if (k === 4) return { a: dir, ix };
    if (dir === 1 && M[0x99BE]) return { a: dir, ix };
    M[hl] = 1; M[hl + 1] = 1; M[hl + 2] = dir;
    const t = (0x9788 + (((dir - 1) * 2) & 255)) & 0xFFFF;
    M[hl + 3] = M[t]; M[hl + 4] = M[t + 1]; M[hl + 5] = 0x4F;
    M[ix] |= 0x80;
    return { a: dir, ix };
  });

  const clamp8 = v => (v < 0 ? 0 : v > 255 ? 255 : v);
  // the banking keys move what is in the view the other way
  const bankShift = (v, by) => {
    const k = M[0xFF1B];
    if (k & 0x10) return { v: clamp8(v + by), moved: true };
    if (k & 0x08) return { v: clamp8(v - by), moved: true };
    return { v, moved: false };
  };

  // enemy_aircraft ($9790): the aircraft in the view moved, then drawn
  P.def(0x9790, 'enemy_aircraft', function (r) {
    P.move_enemy_aircraft({});
    return P.draw_enemy_aircraft({});
  });

  // move_enemy_aircraft ($9797): each aircraft in the view ($9764: in use, stage, side it came
  // from, column, line, its step through the table of lines at $99D4, and its weave's timer, turn
  // and length). Coming in (stage 1): one from ahead drops down the view and may hang at line $4B
  // ahead of the ATF a while ($99BE, $99BF), firing at a chance of (rating x 8 + 64) / 256; one
  // from a side slides across, two pixels a pass (and the half step $99C0 every other pass), until
  // it reaches the middle, where it turns to stage 2 with a weave. Stage 2: it weaves across by the
  // table's step and closes on the ATF down the lines, firing at the same chance, until it passes
  // the foot of the view, when it is gone and an interceptor riding with the ATF leaves. Banking
  // moves them across too. On the ground the bank keys are dropped
  P.def(0x9797, 'move_enemy_aircraft', function (r) {
    M[0x99C0] ^= 1;
    if (!M[0xFF0D]) M[0xFF1B] &= 0xE7;
    const chance = () => P.random_byte({}).a < ((M[0xFF51] * 8 + 0x40) & 255);
    for (let k = 0, ix = 0x9764; k < 4; k++, ix += 9) {
      if (!M[ix]) continue;
      let gone = false;
      if (M[ix + 1] === 1) {
        let slide = true;
        if (M[ix + 2] === 1) {
          if (M[ix + 4] === 0x4B && M[0x99BE]) {
            M[0x99BF] = (M[0x99BF] - 1) & 255;
            if (M[0x99BF]) {
              if (chance()) P.enemy_fires({ a: 2, hl: w(ix + 3) });
            } else M[0x99BE] = 0;
          } else {
            const at = (0x99D4 + M[ix + 5]) & 0xFFFF;
            let a = M[ix + 5] - 2;
            if (a < 0) { a = 0; M[ix] = 0; }
            M[ix + 5] = a;
            const v = M[at];
            M[ix + 4] = v;
            const t = (v - 1) & 255;
            if (!t) gone = true;
            else if (t >= 0x49 && t < 0x53) {
              M[0x99BE] = 1;
              M[0x99BF] = ((P.random_byte({}).a & 0x0F) + 0x20 + M[0xFF51] * 4) & 255;
            }
          }
        }
        if (!gone) {
          if (M[ix + 2] === 1) {
            // from ahead: towards the middle, or out from it by the line
            if (M[ix + 4] === 0x4B) {
              if (M[0x99BE] && M[ix + 3] !== 0x80) {
                const a = M[ix + 3];
                M[ix + 3] = (a < 0x80 ? a + 2 : a - 2) & 0xFE;
              }
            } else {
              let b = M[ix + 4] >> 4;
              b = ((b >> 1) + b) & 255;
              const a = M[ix + 3];
              M[ix + 3] = (a & 0x80 ? a + b : a - b) & 255;
            }
          } else {
            const a = M[ix + 3];
            if (a === 0x80 || a === 0x7F) {
              M[ix + 1] = 2;
              M[ix + 5] = 8;
              let t = P.random_byte({}).a;
              t = t & 0x80 ? 0xFF : (t & 7) + 8;
              M[ix + 6] = t; M[ix + 8] = t;
              M[ix + 7] = ((P.random_byte({}).a & 0x83) + 1) & 255;
              slide = false;
            } else if (a >= 0x80) M[ix + 3] = (a - 2 - M[0x99C0]) & 255;
            else M[ix + 3] = (a + 2 + M[0x99C0]) & 255;
          }
          if (slide && M[ix + 4] >= 2) {
            const a = M[ix + 3], kk = M[0xFF1B];
            if (kk & 0x10) M[ix + 3] = (a + 2) & 255;
            else if (kk & 0x08) M[ix + 3] = (a - 2) & 255;
          }
        }
      } else {
        const e = M[ix + 5];
        const step = (M[(0x99D4 + e) & 0xFFFF] - M[(0x99D3 + e) & 0xFFFF]) & 255;
        M[0x99C1] = step;
        M[ix + 6] = (M[ix + 6] - 1) & 255;
        if (!M[ix + 6]) { M[ix + 7] ^= 0x80; M[ix + 6] = M[ix + 8]; }
        const n = M[ix + 7] & 0x7F;
        const b = n ? (step * n) & 255 : 0;
        M[ix + 3] = M[ix + 7] & 0x80 ? clamp8(M[ix + 3] + b) : clamp8(M[ix + 3] - b);
        const s = bankShift(M[ix + 3], (step * 6) & 255);
        if (s.moved) M[ix + 3] = s.v;
        M[ix + 5] = (M[ix + 5] + 3) & 255;
        M[ix + 4] = M[(0x99D4 + M[ix + 5]) & 0xFFFF];
        if (chance()) P.enemy_fires({ a: 1, hl: w(ix + 3) });
        if (M[ix + 4] >= 0x5E) gone = true;
      }
      if (gone) { M[ix] = 0; P.free_riding_interceptor({}); }
    }
    return {};
  });

  // free_riding_interceptor ($99C2): the first interceptor riding with the ATF (bit 7) leaves (1);
  // with none the byte after the four ($FF9A) gets the 1
  P.def(0x99C2, 'free_riding_interceptor', function (r) {
    let hl = 0xFF7A;
    for (let b = 4; b > 0; b--, hl += 8) if (M[hl] & 0x80) break;
    M[hl] = 1;
    return { hl };
  });

  // draw_enemy_aircraft ($9A2C): each aircraft and its shadow (below it by a quarter, an eighth and
  // a sixteenth of its line) from the pictures for its stage and distance; one hanging ahead
  // banks left or right; an exploding one (2-7) shows the explosion for its distance, and at the
  // end frees its record and the interceptor riding with the ATF ($80)
  const SIZES = [[0x04, 0x9BD8, 0x9D5B], [0x0A, 0x9BCC, 0x9D53], [0x14, 0x9BB5, 0x9D42], [0x28, 0x9B8F, 0x9D24]];
  const SIZES2 = [[0x04, 0x9BDC, 0x9D5F], [0x0A, 0x9BE0, 0x9D63], [0x14, 0x9BEA, 0x9D6B], [0x28, 0x9C01, 0x9D7C]];
  P.def(0x9A2C, 'draw_enemy_aircraft', function (r) {
    for (let k = 0, ix = 0x9764; k < 4; k++, ix += 9) {
      const st = M[ix];
      if (!st) continue;
      let pic;
      if (st >= 2) {
        let a = (st + 1) & 255;
        if (a === 8) {
          let iy = 0xFF7A;
          for (let b = 4; b > 0; b--, iy += 8) if (M[iy] === 0x80) break;
          M[iy] = M[iy + 3] = M[iy + 4] = M[iy + 5] = M[iy + 6] = 0;
          M[ix + 3] = M[ix + 4] = 0;
          a = 0;
        }
        M[ix] = a;
        const y = M[ix + 4];
        pic = y < 0x0A ? 0x9DC4 : y < 0x14 ? 0x9DD4 : y < 0x28 ? 0x9DEE : 0x9E22;
      } else {
        const y = M[ix + 4];
        let hl, de;
        if (M[ix + 1] === 1 && y === 0x4B && M[0x99BE] && M[ix + 3] !== 0x80) {
          de = 0x9D9A; hl = M[ix + 3] & 0x80 ? 0x9CB2 : 0x9C6A;
        } else {
          const tab = M[ix + 1] === 1 ? SIZES : SIZES2;
          [hl, de] = M[ix + 1] === 1 ? [0x9B4C, 0x9CFA] : [0x9C27, 0x9D9A];
          for (const [lim, h2, d2] of tab) if (y < lim) { hl = h2; de = d2; break; }
        }
        let a = y >> 2, b = a;
        a = (a + y) & 255; b >>= 1; a = (a + b) & 255; b >>= 1; a = (a + b) & 255;
        P.draw_sprite({ h: a, l: M[ix + 3], de });
        pic = hl;
      }
      P.draw_sprite({ h: M[ix + 4], l: M[ix + 3], de: pic });
    }
    return {};
  });

  // enemy_fires ($9E72): a shot in the first free one of the eight at $9FA9 (kind, drift, column,
  // line): kind 2, from an aircraft hanging ahead, drifts towards the middle ($0C, bit 7 for the
  // right); kind 1 from a weaving one, fired only from line 5 down
  P.def(0x9E72, 'enemy_fires', function (r) {
    const hl = r.hl !== undefined ? r.hl : (r.h << 8 | r.l);
    const d = hl >> 8, e = hl & 255, c = r.a & 255;
    if (c !== 2 && d < 5) return {};
    let at = 0x9FA9, k = 0;
    for (; k < 8; k++, at += 4) if (!M[at]) break;
    if (k === 8) return {};
    M[at] = c;
    let v = 0;
    if (c === 2) v = e === 0x80 ? 0 : e < 0x80 ? 0x0C : 0x8C;
    M[at + 1] = v; M[at + 2] = e; M[at + 3] = d;
    return {};
  });

  // enemy_shots ($9EA8): each shot moved: kind 1 down the view, faster as it comes, until line $5A
  // (banking moves it across); kind 2 up the view and towards the middle, until it leaves the top.
  // One at the ATF's lines and between columns $78 and $88 hits it: the view shakes and a figure
  // picked at random (power most often) loses rating / 2 + 1. Each drawn at one of three sizes
  P.def(0x9EA8, 'enemy_shots', function (r) {
    for (let k = 0, ix = 0x9FA9; k < 8; k++, ix += 4) {
      const kind = M[ix];
      if (!kind) continue;
      if (kind === 1) {
        const a = M[ix + 3];
        const v = (a + (a >> 2) + 1) & 255;
        M[ix + 3] = v;
        if (v >= 0x5A) { M[ix] = 0; continue; }
        const s = bankShift(M[ix + 2], M[ix + 3] >> 2);
        if (s.moved) M[ix + 2] = s.v;
      } else {
        const dr = M[ix + 1] & 0x7F;
        if (dr) {
          const b = (dr - (dr >> 3)) & 255;
          M[ix + 1] = ((M[ix + 1] & 0x80) + b) & 255;
          M[ix + 2] = (M[ix + 1] & 0x80 ? M[ix + 2] - b : M[ix + 2] + b) & 255;
        }
        const a = M[ix + 3], t = a - ((a >> 2) + 1);
        M[ix + 3] = t & 255;
        if (t < 0) { M[ix] = 0; continue; }
      }
      const top = (0x46 - M[0xFF0D]) & 255, y = M[ix + 3], x = M[ix + 2];
      if (!(top < y) && !(((top - 0x0E) & 255) >= y) && x >= 0x78 && x < 0x88) {
        M[0xFF6E] = 7;
        const rb = P.random_byte({}).a;
        const f = rb & 0x80 ? 0 : rb & 3;
        M[0x9F72] = f; M[0x9F79] = f;
        const b = ((M[0xFF51] >> 1) + 1) & 255;
        const t = M[0xFF28 + f] - b;
        M[0xFF28 + f] = t < 0 ? 0 : t;
      }
      const h = M[ix + 3];
      const b = h < 8 ? 0 : h < 0x14 ? 2 : 4;
      P.draw_sprite({ h, l: M[ix + 2], de: w(0x9FC9 + b) });
    }
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
