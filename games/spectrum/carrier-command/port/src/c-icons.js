// What the panel's icons do when clicked, by the icon's number ($952D-$9E40). The click handler
// (click, c-ui.js) sends each range of numbers to its routine here.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.icons = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const s8 = v => (v & 0x80 ? v - 256 : v);

  // right_icon ($952D): icons $0D to $11, the right column: the page of the section. The pair's
  // number (section times five plus page) decides: in section 2 only the first two pages; in the
  // carrier's own section ($B753 0) page 3 does nothing, page 4 turns the sound on or off ($B949),
  // and a page already showing ($B7C7) is not drawn again. The page is remembered for the section
  // ($B7C7, or $B8D8 up) and drawn (page_icon).
  P.def(0x952D, 'right_icon', r => {
    P.view_cyan({});
    const c = (r.a - 0x0D) & 255, b = M[0xB753];
    const a = (b * 5 + c) & 255;
    if (a < 5) {
      if (c === 3) return { zf: true };
      if (c === 4) return sound_toggle();
      // (a test for page 3 here, clearing $B764, can never be met: page 3 has returned above)
      if (M[0xB7C7] === c) return { zf: true };
    } else if (a >= 10 && a < 15 && c >= 2) return { cf: false };
    const hl = b ? P.add_a({ hl: 0xB8D8, a: b - 1 }).hl : 0xB7C7;
    M[hl] = c;
    P.icon_frame({ hl: 0x583D, b: 5 });
    return P.page_icon({ a: c });
  });
  const sound_toggle = () => {
    M[0xB949] ^= 1;
    if (M[0xB949]) { P.sound_reset({}); M[0xB9F8] = 0; } else P.ay_silence({});
    return M[0xB949] ? P.icon_light({ a: 0x11 }) : P.icon_unlight({ a: 0x11 });
  };
  // weapon_or_adjust ($95A1): icons $12 to $16. $12 and $13 the laser and the missiles of the
  // vehicle in control ($95CA); $14 stops the vehicle turning (its byte $17); $15 (up) and $16 (down) step a
  // setting ($B903 the way, 1 up): on page 1 the setting at ($BB59), 0 to 7; on others, the
  // carrier's $B900 (0 or 1) or the vehicle's $B8FF (0 to 3).
  P.def(0x95A1, 'weapon_or_adjust', r => {
    const a = r.a;
    if (a < 0x14) return weapon_toggle(a);
    if (a === 0x14) { M[(w(0xB8F9) + 0x17) & 0xFFFF] = 0; return { a: 0 }; }
    const up = (a - 0x16) & 1;
    M[0xB903] = up;
    const step = up ? 1 : 0xFF;
    if (M[0xB754] === 1) {
      const hl = w(0xBB59), v = (step + M[hl]) & 255;
      if (v < 8) M[hl] = v;
      return { a: v };
    }
    if (M[0xB753] === 1) {
      const v = (step + M[0xB900]) & 255;
      if (v < 2) M[0xB900] = v;
      return { a: v };
    }
    const v = (M[0xB8FF] + step) & 255;
    if (v < 4) M[0xB8FF] = v;
    return { a: v };
  });
  // The laser ($12) and missiles ($13) of the vehicle in control ($BB4C, $B8F9). A vehicle with
  // bit 6 of its byte $19 set has no laser, and its missile icon arms a launch: in state $0A, its
  // byte $1D at $86 (its count in the low four bits at 6) moved on, with $1F and $1B set. Otherwise
  // bit 4 (laser) and bit 5 (missiles) of byte $19 toggled, one off when the other goes on; the
  // missiles' going on clears a slot of the chosen vehicle's ($A841, 49 bytes back).
  const weapon_toggle = c => {
    if (!M[0xBB4C]) return { zf: true };
    const ix = w(0xB8F9), at = d => (ix + d) & 0xFFFF;
    if (M[at(0x19)] & 0x40) {
      if (c === 0x12) return { zf: true };
      if (M[at(0x0D)] !== 0x0A) return { zf: false };
      const v = M[at(0x1D)];
      if (!(v & 0x80) || (v & 0x0F) !== 6) return { zf: false };
      M[at(0x1D)] = (v + 1) & 255;
      M[at(0x1F)] = 0x27;
      M[at(0x1B)] = 0x1E;
      return {};
    }
    let a = M[at(0x19)];
    if (c === 0x12) {
      if (!(a & 0x10)) a &= 0xDF;
      a ^= 0x10;
    } else {
      if (!(a & 0x20)) {
        M[0xB943] = (M[M[0xB753] === 3 ? 0xBB6F : 0xBB76] - 1) & 255;
        M[(P.vehicle_slots({}).hl - 0x31) & 0xFFFF] = 1;
        a &= 0xEF;
      }
      a ^= 0x20;
    }
    M[at(0x19)] = a;
    return P.weapon_lights({ a: a >> 2 });
  };
  // steer_icon ($9655): icons $17 to $1A. On page 1, the place at ($BB59) moved: $17/$18 across
  // and $19/$1A (the word two bytes before) by $B942 times 8 a click, kept within $3000 or $1800
  // either side; on other pages $17/$18 turn the course ($BB4F) by a step halved $B8FF times,
  // and $19/$1A the carrier's $BD29 by 2, within 29 either side.
  P.def(0x9655, 'steer_icon', r => {
    const k = (r.a - 0x17) & 255;
    if (M[0xB754] === 1) {
      let a = k, limit = 0x1800, ix = w(0xBB59);
      if (!(a & 2)) { ix = (ix - 2) & 0xFFFF; limit = 0x3000; a ^= 1; }
      let hl = (M[0xB942] * 8) & 0xFFFF;
      if (a & 1) hl = (-hl) & 0xFFFF;
      hl = (hl + w((ix + 3) & 0xFFFF)) & 0xFFFF;
      const size = hl & 0x8000 ? (-hl) & 0xFFFF : hl;
      if (size - limit - 1 >= 0) return { cf: false };
      setw((ix + 3) & 0xFFFF, hl);
      return { hl };
    }
    if (k < 2) {
      let de = (((k * 2 - 1) * 2) & 255) << 8;
      for (let n = M[0xB8FF]; n; n--) de = ((de & 0x8000) | (de >> 1)) & 0xFFFF;
      setw(0xBB4F, (w(0xBB4F) + de) & 0xFFFF);
      M[0xB8FB] = 0;
      return { de, a: 0 };
    }
    const v = (M[0xBD29] + (k & 1 ? 2 : 0xFE)) & 255;
    if (Math.abs(s8(v)) >= 0x1E || v === 0x80) return { cf: false };
    M[0xBD29] = v;
    return { a: v };
  });
  // target_icon ($96CC): Icons $1B and $1C. $1B, on a vehicle under direct control and not on a set
  // course (bit 5 of its byte $19), sets its speed wanted ($17) from where the pointer clicked in the
  // strip at y $8C-$AB, higher faster (0 to $1F): for a flying vehicle (bit 3 of its first byte)
  // times 4, otherwise less 8 and doubled on the carrier's section. $1C clears the five bytes at
  // ($BB59), or on screen $0A runs bank 6's $FD4A.
  P.def(0x96CC, 'target_icon', r => {
    if (r.a !== 0x1B) {
      if (M[0xB755] === 0x0A) return P.far(6, 0xFD4A, {});
      M.fill(0, w(0xBB59), w(0xBB59) + 5);
      return { b: 0 };
    }
    if (!M[0xBB4C]) return { zf: true };
    const ix = w(0xB8F9);
    if (M[(ix + 0x19) & 0xFFFF] & 0x20) return { zf: false };
    let a = (M[0xB732] - 0x8C) & 255;
    if (M[0xB732] < 0x8C || a >= 0x20) return { cf: false };
    a = (~a) & 0x1F;
    if (M[ix] & 8) a = (a * 4) & 255;
    else { a = (a - 8) & 255; if (M[0xB753] === 1) a = (a * 2) & 255; }
    M[(ix + 0x17) & 0xFFFF] = a;
    return { a };
  });
  // hangar_icon ($971B): Icons $1D (launch), $1E (dock) and $1F (repair) for the Walrus or Manta
  // chosen ($BB95, $BB96) on sections 3 and 4; the Manta's section needs the carrier's lift ($BB05)
  // at 50 or more first, except to launch. Each says why it cannot in the message line.
  P.def(0x971B, 'hangar_icon', r => {
    const icon = r.a;
    if (icon !== 0x1D && M[0xB753] === 4 && M[0xBB05] < 0x32) return P.message({ hl: 0xE09D });
    const walrus = M[0xB753] === 3;
    const n = walrus ? M[0xBB95] : M[0xBB96];
    const states = walrus ? 0xBB77 : 0xBB7A;
    if (icon === 0x1D) return launch(n, walrus, states);
    if (icon === 0x1F) return repair(n, walrus, states);
    return dock(n, walrus, states);
  });
  // launch ($9750): a vehicle in its bay (state 4) is put on the deck, if bank 6 ($EB7C) finds the
  // way clear and fewer than four are out ($BB68): its record ($E9FE) starts as a copy of the
  // carrier's place, is listed ($BB67 or $BB6E), given its kind ($0C Walrus, $0A Manta, bank 6
  // $DA9A), its fuel ($B992 up or $B995 up), and its speed from $B8D1 or $B8D4 (times 8, $FF at
  // most).
  const launch = (n, walrus, states) => {
    M[0x9769] = states & 255; M[0x976A] = states >> 8;
    const st = P.add_a({ hl: states, a: (n - 1) & 255 }).hl;
    M[0x9781] = st & 255; M[0x9782] = st >> 8;
    if (M[st] !== 4) return P.message({ hl: 0xE0B4 });
    if (P.far(6, 0xEB7C, { hl: states }).zf) return P.message({ hl: walrus ? 0xDEF8 : 0xDF01 });
    if (M[0xBB68] === 4) return P.message({ hl: 0xDEE4 });
    M[0xBB68]++;
    M[st] = 0;
    const iy = P.far(6, 0xE9FE, {}).hl;
    P.copy12({ hl: 0xBD20, de: iy });
    const slot = P.table_add({ hl: walrus ? 0xBB67 : 0xBB6E, a: n }).hl;
    M[slot] = iy & 255; M[(slot & 0xFF00) | ((slot + 1) & 255)] = iy >> 8;
    P.far(6, 0xDA9A, { c: n, a: walrus ? 0x0C : 0x0A, iy, de: iy, hl: (slot & 0xFF00) | ((slot + 1) & 255) });
    const at = d => (iy + d) & 0xFFFF;
    if (!walrus) M[at(0x1B)] = 0xAA;
    M[at(0x1E)] = M[P.add_a({ hl: walrus ? 0xB992 : 0xB995, a: n }).hl];
    if (walrus) { M[P.add_a({ hl: 0xB9D3, a: n }).hl] = 0x28; M[at(0x16)] &= ~1; M[iy] |= 2; }
    const x = M[P.add_a({ hl: walrus ? 0xB8D1 : 0xB8D4, a: n }).hl];
    M[at(0x18)] = x & 0x20 ? 0xFF : (x * 8) & 255;
    M[at(0x1C)] = 0x0A;
    return {};
  };
  // dock ($9812): a vehicle out (state 0) and back at the carrier (its byte $1A clear) goes into
  // its bay: state 4, or 1 (repairs) when its damage ($1E) is under 75, which is kept ($B993 up,
  // $B996 up for a Manta, bit 3 of its first byte); its speed kept ($B8D2, $B8D5), one fewer out,
  // and its fittings back in the stores (vehicles_home).
  const dock = (n, walrus, states) => {
    const k = (n - 1) & 255;
    M[0x9866] = k;
    M[0xB943] = k;
    const st = P.add_a({ hl: states, a: k }).hl;
    if (M[st]) return P.message({ hl: 0xE04A });
    const ix = P.vehicle_record({}).hl, at = d => (ix + d) & 0xFFFF;
    if (M[at(0x1A)]) return P.message({ hl: 0xE04A });
    const manta = M[ix] & 8;
    const a = M[at(0x1E)];
    M[P.add_a({ hl: manta ? 0xB996 : 0xB993, a: k }).hl] = a;
    M[st] = a < 0x4B ? 1 : 4;
    M[ix] &= ~1;
    M[P.add_a({ hl: manta ? 0xB8D5 : 0xB8D2, a: k }).hl] = (M[at(0x18)] >> 3) & 0x1F;
    M[0xBB68] = (M[0xBB68] - 1) & 255;
    P.vehicles_home({ a: M[at(0x19)] & 0x80 ? 0xFF : 0 });
    return P.message({ hl: 0xDF0A });
  };
  // repair ($9885): a vehicle being repaired (state 3) is rebuilt from the stores' spare frames
  // ($BB33 Walrus, $BB32 Manta): one fewer, state 4, its timers cleared (three or four, three
  // bytes apart, from $BB18 or $BB0F) and its damage at 100.
  const repair = (n, walrus, states) => {
    const st = P.add_a({ hl: states, a: (n - 1) & 255 }).hl;
    M[0x98B1] = st & 255; M[0x98B2] = st >> 8;
    if (M[st] !== 3) return P.message({ hl: 0xDF15 });
    const spare = walrus ? 0xBB33 : 0xBB32;
    if (!M[spare]) return P.message({ hl: 0xDF19 });
    M[spare]--;
    M[st] = 4;
    let hl = P.add_a({ hl: walrus ? 0xBB18 : 0xBB0F, a: n }).hl;
    for (let b = walrus ? 4 : 3; b; b--) { M[hl] = 0; hl = (hl + 3) & 0xFFFF; }
    M[P.add_a({ hl: walrus ? 0xB992 : 0xB995, a: n }).hl] = 0x64;
    return {};
  };
  // system_icon ($98DB): Icons $20 to $29 on the damage screen, the carrier's systems: the icon lit
  // among its eight frames; $28 and $29 only set $B93A (the repair screen). Otherwise the system
  // ($B939, $B938 bit 0 for the eighth) chosen and its name, " STATE: " and its state ($BB00 up, as a
  // percentage, leading zeros left out) written into one of two buffers ($9958, $9959, used in turn)
  // and shown as the message.
  P.def(0x98DB, 'system_icon', r => {
    P.frame_icons_eight({ a: r.a });
    P.icon_light({ a: r.a });
    M[0xB93A] = 0;
    const a = (r.a - 0x20) & 255;
    if (a >= 8) { M[0xB93A] = 1; return { cf: false }; }
    M[0xB938] = (M[0xB938] & ~1) | (a === 7 ? 1 : 0);
    M[0xB939] = a;
    P.digits3({ a: M[P.add_a({ hl: 0xBB00, a }).hl], de: 0x9951 });
    const buf = w(0x9956) ^ 1;
    setw(0x9956, buf);
    let de = buf;
    const copy = hl => { let v; do { v = M[hl]; M[de] = v; hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; } while (v); };
    copy(P.table_get({ hl: 0x9978, a }).hl);
    de = (de - 1) & 0xFFFF;
    for (let k = 0; k < 8; k++) M[de++] = M[0x9949 + k];
    let hl = 0x9951;
    if (M[hl] === 0x30) { hl++; if (M[hl] === 0x30) hl++; }
    copy(hl);
    return P.message({ hl: buf });
  });
  // fitting_icon ($998B): icons $2A to $2F on the Walrus's and Manta's pages (the one chosen,
  // $BB4D or $BB4E, in $B943) and the carrier's.
  P.def(0x998B, 'fitting_icon', r => {
    M[0xB943] = (M[M[0xB753] === 3 ? 0xBB4D : 0xBB4E] - 1) & 255;
    const icon = r.a;
    if (icon < 0x2B) return aim(r);
    if (icon === 0x2B) return unload(r);
    return load(r);
  });
  // $2A ($99A3): the target to aim at, written at ($BB59) as 6 and two halved words: on the
  // carrier's section with a target island ($BB5D), the island's place from ($BB3B), refused
  // (message $DF34) when its low byte is 0 and its third byte has bit 1 set (the test reads the
  // zero flag of the DEC L that puts HL back, not the byte); otherwise the place of the vehicle
  // in control (or the carrier) times 6 over 256, halved and rounded towards zero.
  const store6 = (bc, de) => {
    let hl = w(0xBB59);
    for (const v of [6, bc & 255, bc >> 8, de & 255, de >> 8]) { M[hl] = v; hl = (hl & 0xFF00) | ((hl + 1) & 255); }
    return { hl, bc, de };
  };
  const half = v => { v = ((v & 0x8000) | (v >> 1)) & 0xFFFF; return v === 0xFFFF ? 0 : v; };
  const aim = () => {
    if (M[0xB753] === 1 && M[0xBB5D]) {
      const hl = w(0xBB3B);
      if (!(hl & 255) && (M[(hl & 0xFF00) | ((hl + 2) & 255)] & 2)) return P.message({ hl: 0xDF34 });
      const b = M[hl], d = M[(hl & 0xFF00) | ((hl + 1) & 255)];
      return store6(((b << 8) & 0x8000) | (b << 7), ((d << 8) & 0x8000) | (d << 7));
    }
    const q = P.control_record({});
    let hl = q.cf ? q.hl : 0xBD20;
    const x = P.times6_hi({ hl: (hl + 1) & 0xFFFF });
    const z = P.times6_hi({ hl: (x.hl + 3) & 0xFFFF });
    return store6(half(x.de), half(z.de));
  };
  // $2C to $2F ($9A0C): on the carrier's section with a target island, the island picked on the
  // map ($B906) made the target ($BB3B, $BB3D) when it is one the carrier can reach (bits 0 and 7
  // of its byte at $BC02 + 8n) and the target list ($B818, 19 bytes) cleared; otherwise a fitting
  // from the stores: the six bytes of the vehicle's slot copied, the slot marked 2, and bank 6's
  // $D326 fits it on the vehicle in control (the carrier's own after the timer $BB28 has run out).
  const load = () => {
    if (M[0xB753] === 1 && M[0xBB5D]) {
      if (M[0xBB59] < 5) return P.message({ hl: 0xDF2B });
      const c = M[0xB906];
      if (c === 0xFF) return P.message({ hl: 0xDF2B });
      if (M[0xBB3D] === c) return P.message({ hl: 0xDF30 });
      const l = (((c * 4) + 1) * 2) & 255;
      if ((M[0xBC00 | l] & 0x81) !== 0x81) return P.message({ hl: 0xDF3C });
      M[0xBB3B] = (l - 2) & 255;
      M[0xBB3D] = c;
      M.fill(0, 0xB818, 0xB818 + 0x13);
      return P.message({ hl: 0xDF44 });
    }
    const hl = P.vehicle_slots({}).hl, de = (hl - 0x31) & 0xFFFF;
    if (!M[hl]) return P.message({ hl: 0xDF49 });
    P.copy6({ hl: (hl + 1) & 0xFFFF, de: (de + 1) & 0xFFFF });
    M[de] = 2;
    const q = P.control_record({});
    if (!q.cf) return { cf: false };
    if (M[0xB753] === 1 && M[0xB97D]) P.timer_at({ hl: 0xBB28 });
    P.far(6, 0xD326, { ix: q.hl, hl: q.hl });
    return P.message({ hl: 0xDF4D });
  };
  // $2B ($9AAB): a fitting taken off. On the first pages, the slot emptied and marked 1, and bit 6
  // of the vehicle's byte $19 cleared; from page 3, a vehicle back with its load (byte $1A at 4)
  // unloads (byte $1A one less).
  const unload = () => {
    const page = M[0xB754];
    if (page < 3) {
      if (page === 1 && M[0xBB5D] === 1) return { zf: true };
      const hl = P.vehicle_slots({}).hl;
      if (!M[hl]) return { zf: true };
      M[hl] = 0;
      M[(hl - 0x31) & 0xFFFF] = 1;
      const q = P.control_record({});
      if (!q.cf) return { cf: false };
      M[(q.hl + 0x19) & 0xFFFF] &= ~0x40;
      return P.message({ hl: 0xDF5A });
    }
    M[0xB943] = (M[M[0xB753] === 3 ? 0xBB52 : 0xBB51] - 1) & 255;
    if (!P.vehicle_ready({}).cf) return { cf: false };
    const ix = P.vehicle_record({}).hl;
    if (M[(ix + 0x1A) & 0xFFFF] !== 4) return { zf: false };
    M[(ix + 0x1A) & 0xFFFF]--;
    M[(ix + 0x19) & 0xFFFF] &= ~0x40;
    M[(P.vehicle_slots({}).hl - 0x31) & 0xFFFF] = 1;
    return P.message({ hl: 0xDE7E });
  };
  // drone_icon ($9B10): icons $2D to $33, the carrier's drones (two: $BB53 picks, $B972/$B973
  // their states). $2D/$2E choose one; $30 launches it (bank 6 $EB85 checks the deck; one fewer
  // in store, $BB31) or, when it is up, brings it nearer home and back down at state 1; $31 sends
  // it out again (state 2); $32 sets its course to the places at $B967 and $B969 (each pulled in to
  // a fixed place when near the carrier); $33 steps the pattern of those places ($B93D, the table
  // at $9B6C).
  const absA = v => (v & 0x80 ? (-v) & 255 : v);
  const drone = () => (M[0xBB53] === 1 ? 0xB972 : 0xB973);
  P.def(0x9B10, 'drone_icon', r => {
    const a = r.a;
    if (a < 0x30) {
      M[0xBB53] = (a - 0x2D) & 255;
      P.icon_light({ a });
      return P.icon_unlight({ a: a ^ 1 });
    }
    if (a === 0x30) return drone_launch();
    if (a === 0x31) {
      const de = drone(), v = M[de];
      if (!v) return P.message({ hl: 0xDF64 });
      if (v !== 2) {
        if (!P.far(6, 0xEB85, { a: v, de }).cf) return { cf: false };
        M[de] = 2;
      }
      return P.message({ hl: 0xDF6D });
    }
    if (a === 0x32) {
      let hl = w(0xB967);
      if (absA(hl & 255) < 0x14 && absA(hl >> 8) < 0x24) hl = 0xD400;
      setw(0xB967, hl); setw(0xB979, hl);
      hl = w(0xB969);
      if (absA(hl & 255) < 0x0E && absA(hl >> 8) < 0x1F) hl = 0xDA00;
      setw(0xB97B, hl); setw(0xB969, hl);
      return P.message({ hl: 0xDF74 });
    }
    const k = M[0xB93D] = (M[0xB93D] + 1) & 3;
    setw(0xB967, w(0x9B6C + k * 4));
    setw(0xB969, w(0x9B6E + k * 4));
    return { hl: w(0xB969) };
  });
  const drone_launch = () => {
    const de = drone(), v = M[de];
    if (v) {
      if (v === 1) return P.message({ hl: 0xDF8E });
      M[de] = v - 1;
      return P.message({ hl: 0xDF82 });
    }
    if (!M[0xBB31]) return P.message({ hl: 0xE2BC });
    if (!P.far(6, 0xEB85, { a: M[0xBB31], de }).cf) return { cf: false };
    M[de] = 1;
    M[0xB974] = 1;
    M[0xBB31]--;
    M[0xB97D]++;
    const c = M[0xBB53];
    M[P.add_a({ hl: 0xBB28, a: c }).hl] = 0;
    setw(c === 1 ? 0xB975 : 0xB977, 0xE000);
    return P.message({ hl: 0xDF9C });
  };
  // deck_icon ($9C30): icons $34 (launch from the deck) and $35 (land) for the Walrus or Manta
  // chosen on page 5 up ($BB51 Manta, $BB52 Walrus; $B904 $0000 or $8000 for the kind).
  P.def(0x9C30, 'deck_icon', r => {
    const manta = M[0xB753] === 4;
    M[0xB943] = (M[manta ? 0xBB51 : 0xBB52] - 1) & 255;
    setw(0xB904, manta ? 0 : 0x8000);
    return r.a === 0x34 ? take_off(manta) : land(manta);
  });
  // $34: a vehicle in its bay (state 0) and ready (byte $1A not 5) leaves if bank 6 ($EB85) says
  // the carrier is slow enough: byte $1A 1, its fittings armed (bank 6 $D326), the radar's mark
  // ($B9B7, $B9B8), and its start: a Walrus down the ramp astern at the carrier's speed (up to 7)
  // backwards, a Manta off the deck at the carrier's speed and climbing.
  const take_off = manta => {
    if (P.vehicle_state({}).a) return P.message({ hl: 0xDFD2 });
    const ix = P.vehicle_record({}).hl, at = d => (ix + d) & 0xFFFF;
    if (M[at(0x1A)] === 5) return P.message({ hl: 0xDFD2 });
    if (!P.far(6, 0xEB85, {}).cf) return { cf: false };
    M[at(0x1A)] = 1;
    M[0xB904] = 1;
    P.far(6, 0xD326, { ix });
    M[0xB9B8] = 0x41;
    M[0xB9B7] = (M[0xB943] + 0x81) & 255;
    const speed = M[0xBD35];
    if (!manta) {
      M[0xB9B7] &= 0x7F;
      M[at(0x1B)] = 0x14;
      M[0xB901] = 0x8F;
      M[at(0x17)] = 0x0F;
      M[at(0x15)] = (-(speed < 8 ? speed : 7)) & 255;
      return P.message({ hl: 0xDFAB });
    }
    M[at(0x1B)] = 0x1E;
    M[at(0x15)] = speed;
    M[at(0x17)] = (speed + 0x28) & 255;
    return P.message({ hl: 0xDFBB });
  };
  // $35: a vehicle out (state 2) and on its way back (byte $1A 3) is taken in (byte $1A 4): a
  // Manta at once, a Walrus only when bank 0's $EB4E, turning its place from the carrier's by the
  // carrier's heading, finds it astern and close enough to the ramp.
  const land = manta => {
    const st = P.vehicle_state({}).a;
    if (st !== 2) return P.message({ hl: st & 1 ? 0xDFD2 : 0xDFD6 });
    const ix = P.vehicle_record({}).hl, at = d => (ix + d) & 0xFFFF;
    const a = M[at(0x1A)];
    if (!a) return P.message({ hl: 0xDFD6 });
    if (a < 3) return P.message({ hl: 0xDFC5 });
    if (a === 6) return {};
    if (a !== 3) return P.message({ hl: 0xDFDF });
    if (!manta) {
      setw(0x79CD, P.trig({ a: (-M[0xBD2B]) & 255 }).hl);
      const sra = v => ((v & 0x80) | (v >> 1)) & 255;
      const e = sra((-(M[0xBD27] - M[at(0x07)])) & 255);
      const q = P.jump(0xEB4E, { a: sra((-(M[0xBD22] - M[at(0x02)])) & 255), e, ix });
      const e2 = (q.e + 2) & 255;
      if (!(e2 & 0x80)) return P.message({ hl: 0xE1EB });
      const c = ((-e2) + 4) & 255;
      if (absA(q.l) >= c) return P.message({ hl: 0xE1EB });
    }
    M[at(0x1A)] = 4;
    P.far(6, 0xD326, { ix });
    return P.message({ hl: 0xDFC2 });
  };
  // target_island_icon ($9D4F): icons $36 and $37, which of two targets the carrier's pages show
  // ($BB5D).
  P.def(0x9D4F, 'target_island_icon', r => {
    const k = (r.a - 0x36) & 255;
    M[0xBB5D] = k;
    P.icon_light({ a: r.a });
    return P.icon_unlight({ a: ((k ^ 1) + 0x36) & 255 });
  });
  // repair_icon ($9D62): icons $38 to $3C, what the carrier's repair crew works on ($B8DC).
  P.def(0x9D62, 'repair_icon', r => {
    M[0xB8DC] = (r.a - 0x38) & 255;
    P.icon_frames({ bc: 0x0105, hl: 0x5A23 });
    return P.icon_light({ a: r.a });
  });
  // mode_icon ($9D75): Icons $3D and $3E, the vehicle in control's mode in bits 2-3 of its byte $19:
  // $3D sets 1; $3E sets 2 when the stores have a missile ($BB30), and otherwise, or when it is 2
  // already, clears the mode to 0.
  P.def(0x9D75, 'mode_icon', r => {
    const ix = w(0xB8F9), at = (ix + 0x19) & 0xFFFF, mode = (M[at] >> 2) & 3;
    if (r.a === 0x3D) {
      if (mode === 1) return { zf: true };
      M[at] = (M[at] & 0xF3) | 4;
      P.icon_unlight({ a: 0x3E });
      return P.icon_light({ a: 0x3D });
    }
    if (mode === 2 || !M[0xBB30]) { M[at] &= 0xF3; return P.icon_unlight({ a: 0x3D }); }
    M[at] = (M[at] & 0xF3) | 8;
    P.icon_unlight({ a: 0x3D });
    return P.icon_light({ a: 0x3E });
  });
  // strip_icon ($9DCD): icons $3F and $40, settings taken from where the pointer clicked in the
  // strip at y $8C-$AB (0 to 31 from the bottom): $3F on the Manta's page its height ($B8DB up, a
  // word, the place times 64); $40 a Manta's speed ($B8E2 up, times 4), a Walrus's ($B8E5 up,
  // less 8) or the carrier's ($B8EF, less 8, doubled), refused below the bottom eight.
  P.def(0x9DCD, 'strip_icon', r => {
    if (r.a === 0x3F && M[0xB753] !== 4) return { zf: false };
    const y = M[0xB732];
    if (y < 0x8C) return { cf: true };
    if (y - 0x8C >= 0x20) return { cf: false };
    const c = (~(y - 0x8C)) & 0x1F;
    if (r.a === 0x3F) {
      const hl = P.table_add({ hl: 0xB8DB, a: M[0xBB4E] }).hl;
      M[hl] = (c & 3) << 6; M[(hl & 0xFF00) | ((hl + 1) & 255)] = c >> 2;
      return { hl };
    }
    const s = M[0xB753];
    if (s !== 1 && s !== 3) { M[P.add_a({ hl: 0xB8E2, a: M[0xBB4E] }).hl] = (c * 4) & 255; return {}; }
    if (c < 8) return P.message({ hl: 0xE15D });
    if (s === 1) { M[0xB8EF] = ((c - 8) * 2) & 255; return {}; }
    M[P.add_a({ hl: 0xB8E5, a: M[0xBB4D] }).hl] = c - 8;
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
