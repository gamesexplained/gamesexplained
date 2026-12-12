// The ATF in flight: the controls read, the thrust, speed, height, banking and fuel, the height of
// the ground under it, its shadow and its picture.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};

G.flight = function (P) {
  const M = P.M, w = P.w, setw = P.setw;

  // read_controls ($F000): the controls into $FF1B: bit 0 fire, 1 dive, 2 climb, 3 right, 4 left,
  // 5 thrust down (A), 6 thrust up (Q). Q, A and SPACE (fire) always from the keys; the rest
  // from the cursor keys, the Kempston joystick or Interface 2 ($FF56 0, 1, 2)
  P.def(0xF000, 'read_controls', function (r) {
    const io = P.io;
    let h = 0;
    if (!(io.in(0xFDFE) & 1)) h |= 0x20;
    if (!(io.in(0xFBFE) & 1)) h |= 0x40;
    if (!(io.in(0x7FFE) & 1)) h |= 0x01;
    const kind = M[0xFF56];
    if (!kind) {
      io.in(0xF7FE);
      if (!(io.in(0xF7FE) & 0x10)) h |= 0x10;
      const a = io.in(0xEFFE);
      if (!(a & 1)) h |= 0x01;
      if (!(a & 4)) h |= 0x08;
      if (!(a & 8)) h |= 0x02;
      if (!(a & 16)) h |= 0x04;
    } else if (kind === 1) {
      const a = io.in(0x011F);
      if (a & 1) h |= 0x08;
      if (a & 2) h |= 0x10;
      if (a & 4) h |= 0x04;
      if (a & 8) h |= 0x02;
      if (a & 16) h |= 0x01;
    } else {
      const a = io.in(0xEFFE);
      if (!(a & 1)) h |= 0x01;
      if (!(a & 2)) h |= 0x02;
      if (!(a & 4)) h |= 0x04;
      if (!(a & 8)) h |= 0x08;
      if (!(a & 16)) h |= 0x10;
    }
    M[0xFF1B] = h;
    return { a: h, h };
  });

  // fly ($8E0C): a pass of flight. The controls read, and lost to damage: none at all with the
  // control figure ($FF29) at 0 (the power figure goes to 0 too, and the ATF dives), now and then
  // below 50; the automatic landing's own ($BBB3) taken in place of the keys', which also drop
  // climb and dive at speed 8 or more, as terrain following does at any speed. The thrust (0-31)
  // limited by the power figure ($FF28), moved by Q and A, and with no fuel run down; the speed
  // a step towards the thrust every fourth pass (three quarters of it with the undercarriage
  // down); below speed 8 the ATF sinks. Banking turns the heading and the view, climbing and
  // diving move the height by 2; the fuel burns at 8 x the speed a pass, a unit each time
  // $FF22 runs out; the distance flown moves the view on a row each 64 units, and over a runway
  // takes its lights out of the landscape row by row; then the ground's height, the shadow,
  // terrain following's own height, and the ATF drawn
  P.def(0x8E0C, 'fly', function (r) {
    const old = M[0xFF1B];
    P.read_controls({});
    const ctl = M[0xFF29];
    if (!ctl) {
      M[0xFF28] = 0;
      M[0xFF1B] = (M[0xFF1B] & 1) | 2;
    } else if (ctl < 0x32) {
      const b = (ctl * 5) & 255;
      const a = P.random_byte({}).a;
      if (a >= b) M[0xFF1B] &= 1;
    }
    let cut = false;
    if (M[0xBBB3]) {
      M[0xFF1B] = (M[0xFF1B] & 1) | old;
      if (M[0xFF19] >= 8) cut = true;
    } else if (M[0xFF24]) cut = true;
    if (cut) M[0xFF1B] &= 0xF9;
    // the thrust
    let p = M[0xFF28] >> 2;
    const most = (p + (p >> 2)) & 255;
    if (M[0xFF20] >= most) M[0xFF20] = most;
    const keys = M[0xFF1B];
    let down = !!(keys & 0x20);
    if (keys & 0x40) {
      if (M[0xFF21] !== 0xFF) {
        if (M[0xFF20] !== most) M[0xFF20] = (M[0xFF20] + 1) & 255;
        down = null;
      } else down = true;      // with the fuel gone the game tests bit 5 of $FF21 ($FF): A
    }
    if (down === true && M[0xFF20]) M[0xFF20] = (M[0xFF20] - 1) & 255;
    // the speed towards the thrust
    let target = M[0xFF20];
    if (M[0xFF25]) target = ((target + (target >> 1)) & 255) >> 1;
    const speed = M[0xFF19];
    if (target !== speed) {
      M[0x9261] = (M[0x9261] + 1) & 3;
      if (!M[0x9261]) M[0xFF19] = (target < speed ? speed - 1 : speed + 1) & 255;
    }
    if (M[0xFF19] < 8 && M[0xFF0D]) M[0xFF0D] = (M[0xFF0D] - 1) & 255;
    if (M[0xFF21] === 0xFF) {
      const t = (M[0xFF20] - 1) & 255;
      M[0xFF20] = t & 0x80 ? 0 : t;
    }
    // banking, in the air and away from a runway
    if (M[0xFF0D] && !(M[0xFF4F] | M[0xFF50])) {
      const k = M[0xFF1B];
      if (k & 0x10) {
        if (M[0xFF1A] !== 0xFC) M[0xFF1A] = (M[0xFF1A] - 1) & 255;
        M[0xFF18] = (M[0xFF18] - 1) & 255;
        const a = (M[0xFF0A] - 1) & 255;
        M[0xFF0A] = a;
        if (a & 8) {
          M[0xFF0A] = a & 7;
          if (M[0xFF70] !== 0x0A) M[0xFF70] = (M[0xFF70] + 2) & 255;
          M[0xFF1D] = (M[0xFF1D] - 1) & 255;
        }
        P.scroll_horizon_right({});
      } else if (k & 0x08) {
        if (M[0xFF1A] !== 4) M[0xFF1A] = (M[0xFF1A] + 1) & 255;
        M[0xFF18] = (M[0xFF18] + 1) & 255;
        const a = (M[0xFF0A] + 1) & 255;
        M[0xFF0A] = a;
        if (a & 8) {
          M[0xFF0A] = a & 7;
          if (M[0xFF70]) M[0xFF70] = (M[0xFF70] - 2) & 255;
          M[0xFF1D] = (M[0xFF1D] + 1) & 255;
        }
        P.scroll_horizon_left({});
      }
    }
    // climbing and diving
    {
      const k = M[0xFF1B];
      if (M[0xFF19] >= 8 && (k & 4)) {
        if (M[0xFF0D] !== 0x26) M[0xFF0D] = ((M[0xFF0D] + 2) & 0xFE) & 255;
      } else if (k & 2) {
        const t = M[0xFF0D] - 2;
        M[0xFF0D] = t < 0 ? 0 : t;
      }
    }
    // level out with no bank key held
    if (!(M[0xFF1B] & 0x18) && M[0xFF1A]) M[0xFF1A] = (M[0xFF1A] & 0x80 ? M[0xFF1A] + 1 : M[0xFF1A] - 1) & 255;
    // the fuel
    {
      const t = w(0xFF22) - ((M[0xFF19] * 8) & 255);
      setw(0xFF22, t & 0xFFFF);
      if (t < 0) M[0xFF21] = (M[0xFF21] - 1) & 255;
    }
    // the distance flown, a row of the landscape each 64
    let a = (M[0xFF0C] + M[0xFF19]) & 255;
    M[0xFF0C] = a;
    if (a & 0x40) {
      M[0xFF0C] = a & 0x3F;
      M[0xFF1D] = (M[0xFF1D] - 8) & 255;
      M[0xFF6F] = (M[0xFF6F] + 0x10) & 255;
      if (M[0xFF50]) { let t = (M[0xFF50] + 1) & 255; if (t === 5) t = 0; M[0xFF50] = t; }
      if (M[0xFF4F]) {
        const n = (M[0xFF4F] - 1) & 255;
        M[0xFF4F] = n;
        if (!n) M[0xFF50] = 1;
        const h = M[0xFF1E] << 8;
        let l = M[0xFF1D];
        const z = () => { M[h | l] = 0; };
        l = (l + 1) & 255;
        if (n === 4 || n === 5) z();
        l = (l + 1) & 255;
        if (n === 4 || n === 5 || n === 6) z();
        l = (l + 1) & 255; z();
        l = (l + 1) & 255; z();
        if (n === 4 || n === 5) { l = (l + 1) & 255; z(); l = (l + 1) & 255; z(); }
      }
    }
    M[0xFF0B] = M[0xFF0C] >> 2;
    P.ground_height({});
    P.draw_shadow({});
    if (M[0xFF19] >= 8 && (M[0xFF24] || M[0xBBB3])) {
      let t = (((M[0xFF19] >> 2) + ((M[0x917B] + 0x0C) & 255)) & 255) & 0xFE;
      if (t >= 0x28) t = 0x26;
      const alt = M[0xFF0D];
      if (alt !== t) M[0xFF0D] = (alt < t ? alt + 2 : alt - 1) & 255;
    }
    P.draw_atf({});
    return {};
  });

  // ground_height ($90AF): the ground's height under the ATF at $917B, from the hills ($80) in the
  // landscape ring at the two points either side of it on its row and the row behind ($917C,
  // $917D), each taken across the cell by $FF0A and between the rows by the step $FF0B
  P.def(0x90AF, 'ground_height', function (r) {
    const h = M[0xFF1E] << 8;
    let l = (M[0xFF1D] + 0x23) & 255;
    const side = (k) => {
      const b = M[h | l] & 0x80 ? 0x17 : 0;
      l = (l + 1) & 255;
      const a = M[h | l] & 0x80 ? 0x17 : 0;
      M[0x917C + k] = a < b ? a : b;
      let v = (a - b) & 255, wgt = M[0xFF0A];
      if (a < b) { wgt = (7 - M[0xFF0A]) & 255; v = 0x17; }
      const s = wgt ? (v * wgt) & 255 : 0;
      M[0x917C + k] = (M[0x917C + k] + (s >> 3)) & 255;
    };
    side(0);
    l = (l - 9) & 255;
    side(1);
    const a = M[0x917C], b = M[0x917D];
    M[0x917B] = a < b ? a : b;
    let d = (b - a) & 255, wgt = M[0xFF0B];
    if (b < a) { wgt = (0x0F - M[0xFF0B]) & 255; d = (-d) & 255; }
    const hl = d * wgt;
    M[0x917B] = (M[0x917B] + ((((hl >> 1) & 255) >> 3))) & 255;
    return { hl: 0x917B, a: M[0x917B] };
  });

  // draw_shadow ($917E): the ATF's shadow for its bank, from $D837, ORed in at the ground's height
  P.def(0x917E, 'draw_shadow', function (r) {
    if (M[0xFF5D]) return {};
    let hl = (0xE74E - (M[0x917B] << 5)) & 0xFFFF;
    const a = ((M[0xFF1A] + 4) << 1) & 255;
    M[0x91AB] = a; M[0x91AE] = (a + 1) & 255;
    let de = w((0xD837 + ((a << 24) >> 24)) & 0xFFFF);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 4; x++) { M[hl] |= M[de]; hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; }
      hl = (hl + 0x1C) & 0xFFFF;
    }
    return {};
  });

  // draw_atf ($91C5): the ATF for its bank, its mask ANDed and its picture (256 bytes on) ORed in at
  // its height; while it crashes ($FF5D) the explosion's picture for the stage from $9248
  P.def(0x91C5, 'draw_atf', function (r) {
    if (M[0xFF5D] < 6) {
      const top = (0xE70E - (M[0xFF0D] << 5)) & 0xFFFF;
      const a = ((M[0xFF1A] + 4) << 1) & 255;
      M[0x91F4] = a; M[0x91F7] = (a + 1) & 255;
      let de = w((0xD5A5 + ((a << 24) >> 24)) & 0xFFFF);
      let hl = top;
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 4; x++) { M[hl] &= M[de]; hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; }
        hl = (hl + 0x1C) & 0xFFFF;
      }
      de = (de + 0x100) & 0xFFFF;
      hl = top;
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 4; x++) { M[hl] |= M[de]; hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; }
        hl = (hl + 0x1C) & 0xFFFF;
      }
    }
    let a = M[0xFF5D];
    if (!a) return {};
    if (!(a & 1)) a = (a - 1) & 255;
    a = (a - 1) & 255;
    const pic = w((0x9248 + a) & 0xFFFF);
    P.draw_sprite({ h: (0x46 - M[0xFF0D]) & 255, l: 0x80, de: pic });
    return {};
  });

  // damage_and_crash ($9262): with the power figure at 0 the crash begins ($FF5D counts its stages
  // and the four figures go to 0, the crash's effect asked for); flying into an enemy aircraft
  // ahead at the same height costs 10 of power and control and sends it down; at the ground's
  // height with the undercarriage up and the thrust off the power goes to 0; touching the ground
  // (anywhere but a runway with the undercarriage down) shakes the view and takes up to 10 more
  // from a figure picked at random (power most often); the first time the power falls below 21
  // with the ATF on the ground the figures are kept for the crash report ($FF2C)
  P.def(0x9262, 'damage_and_crash', function (r) {
    if (M[0xFF5D] || !M[0xFF28]) {
      if (!M[0xFF5D]) { M[0xFF5D] = 1; M[0xFF28] = M[0xFF29] = M[0xFF2A] = M[0xFF2B] = 0; }
      M[0xFF58] |= 0x10;
    }
    if (M[0xFF5D]) M[0xFF5D] = (M[0xFF5D] + 1) & 255;
    let hitGround = false;
    const alt = M[0xFF0D];
    if (alt >= 0x14 && alt < 0x1C) {
      for (let k = 0, hl = 0x9764; k < 4; k++, hl += 9) {
        if (!M[hl]) continue;
        const x = M[hl + 3], y = M[hl + 4];
        if (x < 0x76 || x >= 0x8A || y < 0x24 || y >= 0x32) continue;
        M[0xFF28] = M[0xFF28] >= 10 ? M[0xFF28] - 10 : 0;
        M[0xFF29] = M[0xFF29] >= 10 ? M[0xFF29] - 10 : 0;
        M[hl] = 2;
        hitGround = true;
        break;
      }
    }
    if (!hitGround) {
      if (M[0xFF25]) {
        if (M[0xFF4F] || M[0xFF50]) return {};
      } else if (!M[0xFF20] && M[0xFF0D] === M[0x917B]) M[0xFF28] = 0;
      if (M[0x917B] < M[0xFF0D]) return {};
      M[0xFF0D] = M[0x917B];
    }
    M[0xFF6E] = 7;
    if (!M[0xFF19]) M[0xFF28] = 0;
    const b = P.random_byte({}).a;
    const k = b & 0x80 ? 0 : b & 3;
    M[0x9334] = k; M[0x934B] = k;
    let a = M[0xFF28 + k] - 10;
    if (a >= 0) { a -= b >> 6; if (a < 0) a = 0; } else a = 0;
    M[0xFF28 + k] = a;
    if (M[0xFF28] >= 0x15) return {};
    if (M[0x917B] < M[0xFF0D]) return {};
    if (M[0xFF27]) return {};
    M[0xFF27] = 1;
    for (let j = 0; j < 4; j++) M[0xFF2C + j] = M[0xFF28 + j];
    return {};
  });

  // crash_report ($9371): the view cleared, the crash (or OUT OF FUEL) reported with the four
  // figures as they were, and the ATFs left; then up to 150 delays, until fire
  P.def(0x9371, 'crash_report', function* (r) {
    P.show_score_and_aircraft({});
    P.clear_view({ a: 0xC0 });
    P.print_text({ hl: 0x93FB });
    P.print_text({ hl: M[0xFF21] & 0x80 ? 0x9426 : 0x940D });
    P.print_text({ hl: 0x943F });
    let hl = 0x0A12;
    for (let k = 0; k < 4; k++) {
      P.set_print_position({ hl });
      const v = M[0xFF2C + k];
      if (v === 100) P.print_number_byte({ a: v, cf: true });
      else { P.print_character({ a: 0x20 }); P.print_number_byte({ a: v, cf: false }); }
      P.print_character({ a: 0x25 });
      hl += 0x100;
    }
    if (M[0xFF5E]) {
      P.print_text({ hl: 0x948C });
      P.print_character({ a: (M[0xFF5E] + 0x30) & 255 });
      P.print_text({ hl: 0x9493 });
    } else P.print_text({ hl: 0x94A9 });
    for (let b = 0x96; b > 0; b--) {
      P.delay({});
      yield { cp: 0x93E8, tstates: P.DELAY_T };
      P.read_controls({});
      if (M[0xFF1B] & 1) { M[0xFF58] |= 2; return {}; }
    }
    return {};
  });

  // find_base_under_atf ($F090): the base among the first 16 objects whose square the ATF is in
  // (coordinates to the square's centre) marked with bit 5, and kept at $F0D5
  P.def(0xF090, 'find_base_under_atf', function (r) {
    const y = (M[0xFF10] & 0xF8) | 8, x = (M[0xFF0E] & 0xF8) | 8;
    let ix = 0x6500;
    for (let b = 0x10; b > 0; b--, ix += 6) {
      if (y !== M[ix + 1] || M[0xFF11] !== M[ix + 2] || x !== M[ix + 3] || M[0xFF0F] !== M[ix + 4]) continue;
      M[ix] |= 0x20;
      setw(0xF0D5, ix);
      return { ix };
    }
    return { ix };
  });
  // clear_base_mark ($F0CF)
  P.def(0xF0CF, 'clear_base_mark', function (r) {
    const hl = w(0xF0D5);
    M[hl] &= ~0x20 & 255;
    return { hl };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
