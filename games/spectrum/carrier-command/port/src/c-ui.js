// The panel's clicks, the sound effects and the speed keys ($8A72-$90F3).
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.ui = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const neg = v => (-v) & 255;
  const sb = v => (v & 0x80) !== 0;            // a byte's sign

  // click ($8A72): a click (bit 0 of $B751) while the pointer shows and the game is not busy
  // ($B936). Above y = 128 it is in the 3D view or the map ($9FE1 says which); below, the
  // attribute under it says: a BRIGHT cell is an icon, numbered by the screen's table at ($B93F)
  // (icon_number). The icon's number picks its handler. The click is cleared on the way out.
  P.def(0x8A72, 'click', function* () {
    if (!(M[0xA76E] & 1) || !(M[0xB751] & 1) || (M[0xB936] & 1)) return {};
    yield* P.click_icon();
    P.store(0xB751, M[0xB751] & ~1);
    M[0xB758] = 0;
    return { a: 0 };
  });
  P.click_icon = function* () {
    let a, hl = w(0xB731);
    if ((hl >> 8) < 0x80) {
      const r = P.jump(0x9FE1, { hl });
      if (r.cf) { M[0xB8FC] = 0x30; a = r.a; }
      else {
        const q = P.jump(0xA064, { hl: w(0xB731) });
        if (!q.cf) return;
        P.jump(0xEDE9, q);
        return;
      }
    } else {
      const r = P.jump(0x9FCE, { hl });
      const at = (r.hl + 0x5800) & 0xFFFF;
      a = M[at];
      M[0xB8FC] = a;
      if (!(a & 0x40)) return;
      a = P.icon_number({ a: at & 255, hl: w(0xB93F) }).a;
      if (!a) return;
    }
    M[0xB750] = a;
    if ((M[0xB8FC] & 0x3F) !== 0x30 && (a < 0x12 || a >= 0x14)) return;
    P.sfx_click({});
    if (a < 0x04) return P.vehicle_button({ a });
    if (a === 0x07) return yield* P.pause({ a });
    if (a < 0x07) return P.weapon_icon({ a });
    if (a < 0x0D) return P.jump(0x90F4, { a });
    for (const [top, to] of [[0x12, 0x952D], [0x17, 0x95A1], [0x1B, 0x9655], [0x1D, 0x96CC], [0x20, 0x971B], [0x2A, 0x98DB],
      [0x2E, 0x998B], [0x34, 0x9B10], [0x36, 0x9C30], [0x38, 0x9D4F], [0x3D, 0x9D62], [0x3F, 0x9D75], [0x41, 0x9DCD]]) {
      if (a < top) return P.jump(to, { a });
    }
    if (a === 0x41) return P.jump(0x9E41, { a });
  };

  // icon_number ($8B36): the icon at attribute offset A (low byte) in the table at HL: a count of
  // groups, then each group's icon number, its count of cells and the cells' offsets. 0 for none.
  P.def(0x8B36, 'icon_number', r => {
    const e = r.a;
    let hl = r.hl, c = M[hl];
    if (!c) return { a: 0, zf: true };
    do {
      hl++;
      const d = M[hl]; hl++;
      let b = M[hl];
      do { hl++; if (M[hl] === e) return { a: d, zf: true, hl }; } while (--b & 255);
      c = (c - 1) & 255;
    } while (c);
    return { a: 0, zf: true, hl };
  });

  // vehicles_home ($8B4D): the three slots of the vehicle at ($B90E): each one's fitting that is
  // not $FF is counted back into the carrier's stores ($BB7D + 2 x fitting) and the slot marked
  // empty; a Manta's fuel pod (fitting 3, when A was $FF) tops up the carrier's fuel ($BB91,
  // at most 99) instead. Ends the list with 0.
  P.def(0x8B4D, 'vehicles_home', r => {
    M[0x8B6C] = r.a;
    let hl = w(0xB90E);
    for (let b = 3; b; b--) {
      let a = M[hl];
      if (a !== 0xFF) {
        const c = a;
        let home = true;
        if (M[0xB753] !== 3) {
          a = (a + 8) & 255;
          if (a === 0x0B) {
            if (M[0x8B6C] !== 0xFF) a = 0x0B;
            else {
              const ix = w(0xB8F9);
              M[(ix + 0x19) & 0xFFFF] &= 0x7F;
              M[0x8B6C] = 0;
              let f = (M[0xBB91] + 2) & 255;
              if (f >= 0x64) f = 0x63;
              M[0xBB91] = f;
              home = false;
            }
          }
        } else a = c;
        if (home) { const e = (a * 2 + 0x7D) & 255; M[0xBB00 | e] = (M[0xBB00 | e] + 1) & 255; }
        M[hl] = 0xFF;
      }
      hl = (hl & 0xFF00) | ((hl + 1) & 255);
    }
    M[hl] = 0;
    return { hl };
  });

  // vehicle_button ($8B97): icons 0 to 3, the left-hand buttons of the Walrus and Manta screens:
  // what each does depends on the page ($B754), through the tables at $8BAB (Walrus) and $8BB3
  // (Manta).
  P.def(0x8B97, 'vehicle_button', r => {
    const c = r.a, page = M[0xB754];
    const manta = M[0xB753] === 4;
    const to = w((manta ? 0x8BB3 : 0x8BAB) + 2 * page);
    return P.jump(to, { a: page, c });
  });
  const pick = (to, light) => P.def(to, 'pick_' + to.toString(16).toUpperCase(), r => {
    P.jump(0xA04A, {});
    const c = r.c;
    light(c);
    return P.jump(0x9E6F, { a: c, c });
  });
  pick(0x8BBB, c => { M[0xBB4D] = c; });
  pick(0x8BC5, c => { M[0xBB95] = c; setw(0xB90E, 0xB800 | ((c - 1) * 4 & 255)); M[0xB90D] = 0xC8; });
  pick(0x8BE0, c => { M[0xB9B8] = 0; M[0xB904] = 0; M[0xBB52] = c; });
  pick(0x8BF1, c => { M[0xBB4E] = c; });
  pick(0x8BFB, c => { M[0xBB96] = c; setw(0xB90E, 0xB800 | (((c - 1) * 4 + 0x0C) & 255)); M[0xB90D] = 0x4B; });
  pick(0x8C16, c => { M[0xB9B8] = 0; M[0xB904] = 0; M[0xBB51] = c; });
  // vehicle_select ($8C27): page 0's buttons pick the Walrus or Manta to control: the vehicle's
  // record becomes the one in control ($B8F9) when it is out, and its weapon icons are lit.
  P.def(0x8C27, 'vehicle_select', r => {
    const c = r.c;
    P.jump(0xA026, {});
    P.jump(0x932B, {});
    M[0xB943] = (c - 1) & 255;
    M[M[0xB753] === 3 ? 0xBB6F : 0xBB76] = c;
    P.jump(0x9E6F, { a: c, c });
    setw(0xB97E, 0);
    const a = P.jump(0xA8D7, {}).a;
    if (a !== 0 && a !== 2) {
      if (a === 3) return P.jump(0xFA71, {});
      setw(0xB8F9, 0xBD20);
      return P.jump(0xFA3F, {});
    }
    const hl = P.jump(0xA8EC, {}).hl;
    setw(0xB8F9, hl);
    M[hl] |= 2;
    M[0xBB4C] = 1;
    P.jump(0xFA3F, {});
    const v = M[(w(0xB8F9) + 0x19) & 0xFFFF];
    if ((v >> 2) & 3) P.jump(0x9E6F, { a: ((v >> 2) & 3) + 3 });
    return P.weapon_lights({ a: v >> 2 });
  });
  // weapon_lights ($8C86): the laser and missile icons ($12, $13) lit as bits 2 and 3 of A say,
  // bits 4 and 5 of a vehicle's byte $19 shifted down two
  P.def(0x8C86, 'weapon_lights', r => {
    P.jump((r.a & 0x04) ? 0x9E6F : 0x9E75, { a: 0x12 });
    P.jump((r.a & 0x08) ? 0x9E6F : 0x9E75, { a: 0x13 });
    return {};
  });
  // weapon_icon ($8CA5): icons 4 to 6, the fitting in use on the vehicle in control: bank 6
  // ($EB17) says whether it has one, and bits 2 and 3 of its byte $19 record it.
  P.def(0x8CA5, 'weapon_icon', r => {
    const icon = r.a;
    P.jump(0xA056, { bc: 0x0103, hl: 0x5A83 });
    M[0xB943] = (M[M[0xB753] === 3 ? 0xBB6F : 0xBB76] - 1) & 255;
    if (!P.jump(0xA8CE, {}).cf) return {};
    const hl = M[0xB753] === 4 ? 0xB80C : 0xB800;
    const ix = w(0xB8F9);
    const q = P.far(6, 0xEB17, { a: M[(ix + 0x19) & 0xFFFF] & 3, hl, b: icon, af_: ((icon - 3) & 255) << 8 });
    let c = 0;
    if (q.cf) { P.jump(0x9E6F, { a: (q.a + 3) & 255 }); c = (q.a * 4) & 255; }
    const v = (M[(ix + 0x19) & 0xFFFF] & 0xF3) | c;
    M[(ix + 0x19) & 0xFFFF] = v;
    return P.weapon_lights({ a: v >> 2 });
  });

  // pause ($8D05): icon 7. Lit; waits for fire to be let go, silences the chip, waits for a press
  // and a release (each after a short delay, the interrupts off all the while), then the sound
  // back and the icon unlit.
  P.def(0x8D05, 'pause', function* () {
    P.jump(0x9E6F, { a: 7 });
    while (P.jump(0xA074, {}).cf) yield;
    P.ay_silence();
    yield;
    while (!P.jump(0xA074, {}).cf) yield;
    yield;
    while (P.jump(0xA074, {}).cf) yield;
    P.ay_write();
    M[0xB9F8] = 0;
    P.store(0xB751, 0);
    return P.jump(0x9E75, { a: 7 });
  });
  // delay ($8D31): 768 turns of an empty loop
  P.def(0x8D31, 'delay', () => ({ b: 0, c: 0, zf: true }));

  // screen_redraw_check ($8D3B): whether the screen's set-up (bank 0, $C62C) runs again: when
  // $B9B9 was set and the screen is still the one recorded at $B9BA, it is skipped. Drops its
  // caller's return when it runs it, and sets the countdown $B9B9 to 12 when that says so.
  // The caller's own return is dropped when the set-up runs (drop: 1), so that the caller
  // returns at once to its own caller.
  P.def(0x8D3B, 'screen_redraw_check', r => {
    if (M[0xB9B9]) { M[0xB9B9] = 0; if (M[0xB755] === M[0xB9BA]) return { a: M[0xB755], zf: true, hl: 0xB9BA }; }
    const q = P.far(0, 0xC62C, r);
    if (q.zf) return Object.assign({}, q, { drop: 1 });
    M[0xB9B9] = 0x0C;
    M[0xB9BA] = M[0xB755];
    return Object.assign({}, q, { a: M[0xB755], drop: 1 });
  });

  // sound_effects ($8D62): each frame, the sound chip's image at $B9E4 (the fourteen registers)
  // made up from the engine of the vehicle in control and the effects' countdowns at $B9F2-$B9FD,
  // then written to the chip (ay_write). Off when $B949 is 0 (the sound icon) or $B9F8 is set.
  P.def(0x8D62, 'sound_effects', () => {
    if (!M[0xB949] || M[0xB9F8]) return {};
    const hl = 0xB9EB;
    M[hl] = 0x3F; M[0xB9EC] = 0; M[0xB9ED] = 0; M[0xB9EE] = 0; M[0xB9F7] = 0;
    M[0x8FB1] = 0x0E;
    const noise = a => {                       // $8E2C: the engine as noise
      const c = neg(a);
      const same = M[0xB9EF] === c;
      M[0xB9EF] = c;
      if (same) M[0x8FB1] = 0x0B;
      M[0xB9E4] = 0; M[0xB9E5] = 0; M[0xB9EC] = 0x10; M[0xB9F1] = 0x0E;
      M[hl] = (M[hl] & ~1) | 8;
    };
    if (!M[0xB754] && M[0xB753]) {
      if (M[0xB9E3]) {
        M[0xB9EA] = 0x1F; M[hl] = (M[hl] | 1) & ~8; M[0xB9EC] = 4; M[0xB9F7] = 4;
      } else if (M[0xBB4C]) {
        const ix = w(0xB8F9), at = k => (ix + k) & 0xFFFF;
        const t = M[at(0x0D)], a15 = M[at(0x15)];
        if (t < 0x0A) {
          const c = a15;
          if ((M[at(0x0C)] | c) && (M[0xBB36] | M[0xBB39])) {
            const c2 = P.jump(0xA8C9, { a: c }).a;
            const b = P.jump(0xA8C9, { a: M[at(0x0C)] }).a;
            let a = (b * 3) & 255;
            if (a < c2) a = c2;
            noise((a - 0xC8) & 255);
          }
        } else if (t !== 0x0A) {
          if (M[at(0x18)]) noise(((P.jump(0xA8C9, { a: a15 }).a * 4) - 0xF0) & 255);
        } else {
          const c = a15 >> 1;
          M[0xB9EA] = (a15 >> 2) ^ 0x1F;
          M[0xB9EC] = 5;
          const m1a = M[at(0x1A)], b = M[at(0x1B)];
          let mode;
          if (sb((m1a - 1) & 255)) mode = 'top';
          else if (sb((m1a - 2) & 255)) mode = 'mid';
          else if (((m1a - 3) & 255) !== 0) mode = 'low';
          else {
            const d = M[at(0x1D)];
            if (!(d & 0x80)) mode = 'low';
            else if ((d & 0x0F) === 6) mode = 'top';
            else if ((d & 0x0F) === 7) mode = 'mid';
            else mode = 'low';
          }
          let a;
          if (mode === 'mid' && b < 0x0F) mode = 'low';
          if (mode === 'mid') { const v = 8 - ((b >> 2) & 7); M[0xB9EC] = v & 255; M[0xB9F7] = v & 255; a = (b * 6) & 255; }
          else if (mode === 'top') { const v = 8 - ((b >> 5) & 7); M[0xB9EC] = v & 255; M[0xB9F7] = v & 255; a = b; }
          else a = (0x5A - c) & 255;
          M[0xB9E4] = a; M[0xB9E5] = 0;
          M[hl] &= ~9;
        }
      }
    }
    let a;
    if (!sb(a = (M[0xB9F2] - 1) & 255)) {
      M[0xB9F2] = a;
      M[0xB9ED] = (a >= 0x10 ? 0x0F : a) >> 1;
      setw(0xB9E6, 0x0050); M[hl] &= ~2;
    }
    if (!sb(a = (M[0xB9F3] - 1) & 255)) { M[0xB9F3] = a; P.sfx_level(a, a); }
    if (!sb(a = (M[0xB9F4] - 1) & 255)) { M[0xB9F4] = a; P.sfx_level(a >> 2, a >> 2); }
    if (!sb(a = (M[0xB9F5] - 1) & 255)) {
      M[0xB9F5] = a; setw(0xB9E6, 0x00C8); M[0xB9ED] = 8; M[hl] = (M[hl] & ~2) | 0x10;
    }
    if (!sb(a = (M[0xB9F6] - 1) & 255)) {
      M[0xB9F6] = a; M[0xB9EA] = a; M[0xB9ED] = ((~a & 255) >> 1) & 0x0F; M[hl] = (M[hl] | 2) & ~0x10;
    }
    if (M[0xB9F9]) {
      M[0xB9F9] = 0;
      setw(0xB9E6, P.jump(0xA861, {}).a & 0xF0); M[0xB9ED] = 8; M[hl] = (M[hl] & ~2) | 0x10;
    }
    if (!sb(a = (M[0xB9FA] - 1) & 255)) {
      M[0xB9FA] = a; M[0xB9ED] = a >> 1; setw(0xB9E6, 0x0FFF); M[hl] = (M[hl] & ~2) | 0x10;
    }
    if (M[0xB9FB]) {
      M[0xB9FB] = (M[0xB9FB] - 1) & 255;
      if (M[0xB9F7] < 0x0A) { M[0xB9ED] = 0x0A; M[0xB9F7] = 0x0A; M[0xB9EA] = 0x1F; M[hl] = (M[hl] & ~0x10) | 2; }
    }
    if (M[0xB9FC]) {
      const c = M[0xB9FC] = (M[0xB9FC] - 1) & 255;
      M[0xB9ED] = ((c >> 2) + 5) & 255;
      setw(0xB9E6, ((c ^ 0x1F) * 4 + 0x7F) & 255);
      M[hl] = (M[hl] & ~2) | 0x10;
    }
    if (M[0xB9FD]) {
      const c = M[0xB9FD] = (M[0xB9FD] - 1) & 255;
      setw(0xB9E6, (c & 0x10) ? 0x0080 : 0x0180);
      M[0xB9ED] = 8; M[hl] = (M[hl] | 0x10) & ~2;
    }
    return P.ay_write();
  });
  // $8FB5: channel C's level (A / 2) and the noise period (C), when louder than the level already
  // set this frame ($B9F7); channel C's noise on.
  P.sfx_level = (a, c) => {
    const b = a >> 1;
    if (M[0xB9F7] >= b) return;
    M[0xB9EE] = b; M[0xB9EA] = c & 255; M[0xB9EB] &= ~0x20;
  };
  // ay_write ($8F9D): the image at $B9E4 to the chip's registers 0 up to the count at $8FB1 (14,
  // or 11 to leave the envelope running).
  P.def(0x8F9D, 'ay_write', () => {
    const n = M[0x8FB1];
    let a = 0, v = 0;
    do { P.io.out(0xFFFD, a); v = M[0xB9E4 + a]; P.io.out(0xBFFD, v); a = (a + 1) & 255; } while (a !== n);
    return { a, zf: true, hl: 0xB9E4 + n, bc: 0xBFFD, af_: v << 8 };
  });
  // sound_reset ($8FC8): the image cleared, the mixer to $3F (every channel off), then
  // ay_silence.
  P.def(0x8FC8, 'sound_reset', () => { M.fill(0, 0xB9E4, 0xB9F8); M[0xB9EB] = 0x3F; return P.ay_silence(); });
  // ay_silence ($8FD7): every register 0 but the mixer, $3F; the count at $8FB1 and $B9F8 to 14.
  P.def(0x8FD7, 'ay_silence', () => {
    for (let a = 0; a < 14; a++) { P.io.out(0xFFFD, a); P.io.out(0xBFFD, a === 7 ? 0x3F : 0); }
    M[0x8FB1] = 0x0E; M[0xB9F8] = 0x0E;
    return { a: 0x0E, zf: true, bc: 0xBFFD };
  });
  // The effects: each starts a countdown that sound_effects plays out, keeping every register.
  // sfx_904C loads $60 but its JR lands two bytes short, on the LD A,$40 at $9052, so it starts $40.
  for (const [a, name, at, v] of [[0x8FFA, 'sfx_8FFA', 0xB9FC, 0x1F], [0x9002, 'sfx_9002', 0xB9FB, 0x11],
    [0x9007, 'sfx_9007', 0xB9FB, 0x23], [0x900F, 'sfx_900F', 0xB9FA, 0x1E], [0x9017, 'sfx_9017', 0xB9F9, 0x01], [0x901F, 'sfx_901F', 0xB9F2, 0x01],
    [0x9024, 'sfx_click', 0xB9F2, 0x12], [0x902C, 'sfx_902C', 0xB9F3, 0x20], [0x9034, 'sfx_9034', 0xB9F4, 0x80],
    [0x903C, 'sfx_903C', 0xB9F5, 0x07], [0x9044, 'sfx_9044', 0xB9F6, 0x1E], [0x904C, 'sfx_904C', 0xB9FD, 0x40],
    [0x9051, 'sfx_9051', 0xB9FD, 0x40]]) {
    P.def(a, name, () => { M[at] = v; return {}; });
  }

  // speed_keys ($9059): with no click pending, the keys for faster, slower and stop ($B71C,
  // $B71E, $B720: each a half-row's port byte and a mask) change the set speed (byte $17) of the
  // vehicle in direct control: by 1 for the carrier (up to 23, down to -7), 2 for a Walrus (47,
  // -14), 4 for a Manta (126, not below 0). On screen $0B and $0F up, keys 1, 2 and 3 are clicks
  // at x = 32, 56 and 80, y = 144: the icons there.
  P.def(0x9059, 'speed_keys', () => {
    if (M[0xB751] & 1) return {};
    let c = 0xFE;
    const key = at => { const k = w(at); return (P.io.in(((k & 255) << 8) | c) & (k >> 8)) === 0; };
    if (M[0xBB4C]) {
      const ix = w(0xB8F9), at = k => (ix + k) & 0xFFFF;
      if (!(M[at(0x19)] & 0x20)) {
        let d = 0;
        if (key(0xB71C)) d = 1;
        else if (key(0xB71E)) d = 0xFF;
        else if (key(0xB720)) M[at(0x17)] = 0;
        // plug-in point (take): faster and slower at the press, then once a step while held
        if (d && !P.plug.take(d === 1 ? 'faster' : 'slower')) d = 0;
        if (d) {
          c = d;
          const t = M[at(0x0D)];
          let hi = 0x18, lo = 0xF9;
          if (t !== 0x0C) {
            c = (c << 1) & 255;
            if (t === 1) { hi = 0x30; lo = 0xF2; } else { c = (c << 1) & 255; hi = 0x7F; lo = 0x00; }
          }
          const a = (M[at(0x17)] + c) & 255;
          if (!sb(a)) { if (a >= hi) return {}; M[at(0x17)] = a; }
          else { if (!lo) return {}; if (a >= lo) M[at(0x17)] = a; }
        }
      }
    }
    const s = M[0xB755];
    if (s !== 0x0B && s < 0x0F) return {};
    const k = P.io.in(0xF700 | c);
    let x;
    if (!(k & 1)) x = 0x20;
    else if (!(k & 2)) x = 0x38;
    else if (k & 4) return {};
    else { if (s === 0x0B) return {}; x = 0x50; }
    // plug-in point (take): the icon's key once a press
    if (!P.plug.take('icon' + x)) return {};
    setw(0xB731, 0x9000 | x);
    P.store(0xB751, M[0xB751] | 1);
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
