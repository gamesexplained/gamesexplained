// Bank 7: the check of a word from the manual at the start ($C008-$C356); then ($C5E1-$CE38)
// the search for a target near a thing, the marks of the carrier and its vehicles on the map, the
// enemy's aircraft, what is done when a thing is lost, the islands counted by side, the repairs,
// and the enemy carrier's choice of where to go.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank7 = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 7);

  // code_word ($C008): the screen black with white on black text, the random numbers stirred by
  // the refresh register's count, the language ($C2B8, which skips its menu: English), then the
  // question: the page, paragraph and word picked at random from the language's list ($C358: three
  // numbers each), the answer found in the words after it ($C176), and a line to type it on
  // (14 letters, SPACE, DELETE, ENTER). A wrong answer asks another; the second ($C10E counts)
  // clears all memory from $4000, the code running included, and the machine resets.
  def(0xC008, 'code_word', function* () {
    P.io.out(0xFE, 0);
    let b = P.readR();
    do { P.random({}); b = (b - 1) & 255; } while (b);
    M.fill(0, 0x4000, 0x5800);
    M.fill(0x47, 0x5800, 0x5B00);
    M[0xB755] = 5;
    M[0xC175] = P.language({}).a;
    for (;;) {
      M.fill(0, 0x4000, 0x5000);
      P.print_rom({ ix: P.table_get({ hl: 0xC1DD, a: M[0xC175] }).hl, de: 0x4000 });
      const list = P.table_get({ hl: 0xC358, a: M[0xC175] }).hl;
      M[0xC06D] = P.random({}).a & 0x3F;
      P.word_place({ a: M[0xC06D], hl: list });
      let hl = P.add_a({ hl: list, a: 0xC0 }).hl;
      for (let n = M[0xC06D]; n; n--) { while (M[hl] !== 0) hl = (hl + 1) & 0xFFFF; hl = (hl + 1) & 0xFFFF; }
      setw(0xC176, hl);
      P.print_rom({ ix: P.table_get({ hl: 0xC18A, a: M[0xC175] }).hl, de: 0x4800 });
      setw(0xC163, 0xC165);
      M[0xC165] = 0x80; M[0xC166] = 0;
      M[0xC162] = 0;
      for (let typing = true; typing; ) {
        P.print_rom({ ix: 0xC165, de: 0x486A });
        for (;;) {
          let a;
          do { a = yield* P.wait_key(); } while (a < 2);
          if (a === 3) { typing = false; break; }
          if (a === 4) {
            if (!M[0xC162]) continue;
            M[0xC162]--;
            const at = w(0xC163);
            M[at] = 0x20; M[at - 1] = 0x80;
            setw(0xC163, at - 1);
            break;
          }
          if (M[0xC162] === 0x0E) continue;
          M[0xC162]++;
          const at = w(0xC163);
          M[at] = a === 2 ? 0x20 : a; M[at + 1] = 0x80; M[at + 2] = 0;
          setw(0xC163, at + 1);
          break;
        }
      }
      hl = w(0xC176);
      const n = M[0xC162];
      if (n) {
        let ok = true;
        for (let k = 0; k < n; k++, hl = (hl + 1) & 0xFFFF) if (M[0xC165 + k] !== M[hl]) { ok = false; break; }
        if (ok && !M[hl]) return {};
      }
      M[0xC10E] = (M[0xC10E] - 1) & 255;
      if (!M[0xC10E]) {
        return P.RESET;
      }
    }
  });
  // wait_key ($C155): waits for a key typed (bit 0 of $B950, set by the interrupt), takes it
  // from $B955 and clears the bit.
  // Each turn of its loop is a checkpoint (its first instruction).
  def(0xC155, 'wait_key', function* () {
    for (;;) { yield { cp: 0xC155 }; if (P.irqByte(0xB950) & 1) break; }
    const a = P.irqByte(0xB955);
    P.store(0xB950, M[0xB950] & ~1);
    return a;
  });
  // language ($C2B8): no key, and English (0): the menu after the JR at $C2BC ("1) ENGLISH 2)
  // FRANCAIS 3) DEUTCHES" at $C2DE, keys 1 to 3) is never reached.
  def(0xC2B8, 'language', () => {
    P.store(0xB951, 0);
    P.store(0xB950, M[0xB950] & ~1);
    return { a: 0, hl: 0xB950 };
  });
  // word_place ($C11B): the page, paragraph and word of entry A of the list at HL (three bytes)
  // written as two digits each (a leading 0 a space) where the question's table ($C178, three
  // places a language) says.
  def(0xC11B, 'word_place', r => {
    let hl = P.add_a({ hl: r.hl, a: (r.a * 3) & 255 }).hl;
    for (let c = 0; c < 3; c++) {
      P.digits3({ a: M[hl], de: 0xC151 });
      hl = (hl + 1) & 0xFFFF;
      let e = M[0xC152];
      const d = M[0xC153];
      if (e === 0x30) e = 0x20;
      const at = P.table_get({ hl: 0xC178, a: (M[0xC175] * 3 + c) & 255 }).hl;
      M[at] = e; M[(at + 1) & 0xFFFF] = d;
    }
    return { hl, c: 3, a: 3 };
  });
  // print_rom ($C334): the text at IX on the screen from DE on, a character a column, in the
  // ROM's font ($3C00 + 8 x code); codes $80 up from bank 7's own ($C000 + 8 x (code - $80):
  // the cursor).
  def(0xC334, 'print_rom', r => {
    let ix = r.ix, de = r.de;
    for (let a; (a = M[ix]); de = (de & 0xFF00) | ((de + 1) & 255)) {
      ix = (ix + 1) & 0xFFFF;
      let hl = (a * 8 + 0x3C00) & 0xFFFF;
      if (hl & 0x4000) hl |= 0x8000;
      for (let k = 0, d = de; k < 8; k++, d = (d + 0x100) & 0xFFFF) { M[d] = M[hl]; hl = (hl & 0xFF00) | ((hl + 1) & 255); }
    }
    return { ix: (ix + 1) & 0xFFFF, de, a: 0, zf: true };
  });

  const at = (p, d) => (p + d) & 0xFFFF;
  const sg = v => P.sign({ a: v }).a;
  const nm = v => (v & 0x80 ? v - 256 : v);

  // near_target ($C5E1): the Walruses, Mantas and drones (a drone only when bit 0 of its byte $19
  // is clear) within HL of the thing at IX, by the top two bytes of x and of z, listed at $C61F
  // ($C631, $C687 the count); one of them picked at random: the random number, made even, taken
  // from in steps of the table at $C615 (about 256 / the count) until it goes below 0. Carry and
  // HL the one; none, A 0.
  // The list has room for nine: a tenth would be written over the code at $C631.
  // The SBC that takes one x from the other is entered with the carry the CP before it left: set
  // for a Walrus or a Manta, so their distance is one more on the left. And the negation of a
  // distance below 0 ($A8A2) leaves its own value in A, the kind being looked for: from the first
  // thing of the kind that is behind it on x or z, the search compares the rest with that.
  const near_list = (ix, kind) => {
    let iy = 0xBDA0, a = kind;
    for (let b = 0x11; b; b--, iy = at(iy, 0x20)) {
      if (!(M[iy] & 1) || M[at(iy, 0x0D)] !== a) continue;
      let cf;
      if (a !== 0x14) cf = a < 0x14;
      else { if (M[at(iy, 0x19)] & 1) continue; cf = false; }
      let found = true;
      for (const [o, range] of [[2, 0xC667], [7, 0xC67F]]) {
        let hl = w(at(ix, o)) - w(at(iy, o)) - (cf ? 1 : 0);
        cf = hl < 0; hl &= 0xFFFF;
        if (hl & 0x8000) { a = (~hl) & 255; hl = (-hl) & 0xFFFF; }
        const t = hl - w(range) - (cf ? 1 : 0);
        cf = t < 0;
        if (!cf) { found = false; break; }
      }
      if (!found) continue;
      const hl = P.table_add({ hl: 0xC61F, a: M[0xC687] }).hl;
      setw(hl, iy);
      M[0xC687] = (M[0xC687] + 1) & 255;
    }
    return iy;
  };
  def(0xC5E1, 'near_target', r => {
    setw(0xC667, r.hl); setw(0xC67F, r.hl);
    M[0xC687] = 0;
    near_list(r.ix, 0x14); near_list(r.ix, 0x0A);
    const iy = near_list(r.ix, 0x0C);
    const n = M[0xC687];
    if (!n) return { a: 0, zf: true, cf: false, iy };
    const c = M[P.add_a({ hl: 0xC615, a: n }).hl];
    let a = P.random({}).a & 0xFE, hl = 0xC61F;
    for (; a >= c; a -= c) hl = at(hl, 2);
    return { hl: w(hl), a: M[hl], cf: true, iy };
  });

  // map_marks ($C69B): on the map, the carrier ($C6E6) and, but on the carrier's own page
  // ($B753 1), each of the three Walruses or Mantas the page is for, in the air or the water
  // ($A8CE), at its place, and its next waypoint (its slot, $A849) as dots.
  // map_place ($C72A, a thing's x at HL; $C724, a slot's) the x and z times 6, their top two bytes
  // halved one time more than the scale's step ($B944, 0 to 7) and taken from the map's corner
  // ($B945, $B947): carry and HL its place on the map (L across, H down) when within 100 across
  // and 52 down.
  const map_place = (hl, thing) => {
    let q = P.times6_hi({ hl });
    let bc = q.de;
    q = P.times6_hi({ hl: at(q.hl, thing ? 3 : 1) });
    let de = q.de;
    for (let n = ((~M[0xB944]) & 7) + 1; n; n--) {
      bc = (bc & 0x8000) | (bc >> 1);
      de = (de & 0x8000) | (de >> 1);
    }
    const off = (v, lim) => {
      const d = v & 0xFFFF, a = d & 255;
      if (!(d & 0x8000)) return ((d - lim) & 0x8000) ? (-a) & 255 : -1;
      return ((d + lim) & 0x8000) ? -1 : (-a) & 255;
    };
    const c = off(w(0xB945) - bc, 100);
    if (c < 0) return { cf: false };
    const h = off(w(0xB947) - de, 0x34);
    if (h < 0) return { cf: false };
    return { cf: true, hl: h << 8 | c };
  };
  def(0xC72A, 'map_place', r => map_place(r.hl, true));
  def(0xC724, 'map_place_slot', r => map_place(r.hl, false));
  // map_vehicle ($C6D4): a vehicle's mark: dots ($A94F) at the smaller scales, at 6 and 7 an
  // arrow along its heading. map_carrier ($C709): the carrier's: dots, or at scale 6 the pointer
  // and at 7 the pointer doubled.
  def(0xC6D4, 'map_vehicle', r => {
    if (M[0xB944] < 6) return P.dots_b({ hl: r.hl });
    return P.far(6, 0xE6DD, { a: M[at(r.ix, 0x0B)], hl: r.hl });
  });
  def(0xC709, 'map_carrier', r => {
    if (M[0xB944] < 6) return P.dots_b({ hl: r.hl });
    return P.far(6, M[0xB944] === 6 ? 0xE766 : 0xE752, { a: M[at(r.ix, 0x0B)], hl: r.hl });
  });
  const slot_mark = hl => {
    if (!M[hl]) return;
    const q = P.map_place_slot({ hl: (hl & 0xFF00) | ((hl + 1) & 255) });
    if (q.cf) P.dots_a({ hl: q.hl });
  };
  def(0xC6E6, 'map_carrier_marks', () => {
    const q = P.map_place({ hl: 0xBD21 });
    if (q.cf) P.map_carrier({ ix: 0xBD20, hl: q.hl });
    if (M[0xB755] === 6) slot_mark(0xB89D);
    return {};
  });
  def(0xC69B, 'map_marks', () => {
    P.map_carrier_marks({});
    if (M[0xB753] === 1) return { a: 0, zf: true };
    for (let n = 2; n >= 0; n--) {
      M[0xB943] = n;
      if (!P.vehicle_ready().cf) continue;
      const ix = P.vehicle_record().hl;
      const q = P.map_place({ hl: at(ix, 1) });
      if (q.cf) P.map_vehicle({ ix, hl: q.hl });
      slot_mark(P.vehicle_slots_of({}).hl);
    }
    return {};
  });

  // plane_turn ($C786), kind $0B, the enemy's aircraft: every $28 passes ($1C) fuel ($18) burnt,
  // speed / 32 + 1: out of it, state 6 (falling); under $14, state 3 (home). Then its state ($1A,
  // the table at $C7C3), and in all but 5 moved ($F3F5):
  // 0 ($C7D1) speeding up by 5 (to $7E) for 12 passes ($1B); 1 ($C7F8) nose up a step a pass,
  // 4 passes; 2 ($C805) at its target: turned to it, and within $DAC a 1 in 10 chance of a
  // missile ($FD12) given its target; else climbing to $1C2, and above $FF its speed eased to
  // $3C. The last missile (byte $19's low bits) sends it home when bit 7 is set, else gives it
  // two or three more and state 4; a target lost, state 4. 3 ($C881) home: climbing to $FA,
  // turned to the enemy carrier, its speed eased to $7D until within $7D0, and within $1E state 5
  // with the carrier's speed + 8. 4 ($C8C7) away from the target until $1B58 off, then a new one:
  // a 1 in 3 chance our carrier, else one of ours near ($C5E1, a range so big it is any), else
  // our carrier; with $BBA6 set, home. 5 ($C915) landing: turned and levelled a step a pass to
  // the carrier's heading, set on it, coming down 10 a pass once level; at $9B it is gone
  // ($C99D) and the carrier's pause between launches ($BB9B) cleared. 6 ($C96A) falling: nose
  // down, faster.
  const aim = (ix, hl) => { P.far(6, 0xEB33, { ix, a: P.far(6, 0xED67, { ix, hl }).a }); return hl; };
  const ease = (ix, a) => { M[at(ix, 0x15)] = (sg((a - M[at(ix, 0x15)]) & 255) + M[at(ix, 0x15)]) & 255; };
  def(0xC786, 'plane_turn', r => {
    const ix = r.ix;
    const t = (M[at(ix, 0x1C)] - 1) & 255;
    M[at(ix, 0x1C)] = t;
    if (t & 0x80) {
      M[at(ix, 0x1C)] = 0x28;
      const c = (M[at(ix, 0x15)] >> 5) + 1;
      const f = M[at(ix, 0x18)] - c;
      if (f < 0) { M[at(ix, 0x18)] = 0; M[at(ix, 0x1A)] = 6; }
      else { M[at(ix, 0x18)] = f; if (f < 0x14) M[at(ix, 0x1A)] = 3; }
    }
    const move = () => P.far(6, 0xF3F5, { ix });
    switch (M[at(ix, 0x1A)]) {
      case 0: {
        const s = (M[at(ix, 0x15)] + 5) & 255;
        M[at(ix, 0x15)] = s & 0x80 ? 0x7E : s;
        const n = (M[at(ix, 0x1B)] + 1) & 255;
        M[at(ix, 0x1B)] = n;
        if (n >= 0x0C) { M[at(ix, 0x1A)]++; M[at(ix, 0x1B)] = 4; }
        return move();
      }
      case 1:
        M[at(ix, 9)] = (M[at(ix, 9)] - 1) & 255;
        if (!(M[at(ix, 0x1B)] = (M[at(ix, 0x1B)] - 1) & 255)) M[at(ix, 0x1A)]++;
        return move();
      case 2: {
        const q = P.far(6, 0xF347, { ix });
        if (!q.zf) { M[at(ix, 0x1A)] = 4; return move(); }
        const hl = aim(ix, q.hl);
        if (!P.far(6, 0xEBF4, { ix, hl, de: 0x0DAC }).cf) {
          P.far(6, 0xEBB2, { ix, de: 0x01C2 });
          if (M[at(ix, 5)]) ease(ix, 0x3C);
          return move();
        }
        if (P.random({}).a >= 0x19) return move();
        const iy = P.far(6, 0xFD12, { ix }).iy;
        for (const o of [0x16, 0x17, 0x1F]) M[at(iy, o)] = M[at(ix, o)];
        const n = (M[at(ix, 0x19)] - 1) & 255;
        M[at(ix, 0x19)] = n;
        if (n & 3) return move();
        if (n & 0x80) { M[at(ix, 0x1A)] = 3; return move(); }
        M[at(ix, 0x19)] = (P.random({}).a & 1) + 0x82;
        M[at(ix, 0x1A)] = 4;
        return move();
      }
      case 3:
        P.far(6, 0xEBB2, { ix, de: 0x00FA });
        aim(ix, 0xBD80);
        if (!P.far(6, 0xEBF4, { ix, hl: 0xBD80, de: 0x07D0 }).cf) ease(ix, 0x7D);
        else if (P.far(6, 0xEBF4, { ix, hl: 0xBD80, de: 0x001E }).cf) {
          M[at(ix, 0x1A)] = 5;
          ease(ix, (M[0xBD94] + 8) & 255);
        }
        return move();
      case 4: {
        if (M[0xBBA6]) { M[at(ix, 0x1A)] = 3; return move(); }
        const q = P.far(6, 0xF347, { ix });
        if (q.zf) {
          const b = P.far(6, 0xED67, { ix, hl: q.hl }).a;
          P.far(6, 0xEB33, { ix, a: (b + 0x80) & 255 });
          if (P.far(6, 0xEBF4, { ix, hl: q.hl, de: 0x1B58 }).cf) return move();
        }
        let hl = 0xBD20;
        if (P.random({}).a >= 0x55) {
          const s = P.near_target({ ix, hl: 0xBD20 });
          if (s.cf) hl = s.hl;
        }
        setw(at(ix, 0x16), hl);
        M[at(ix, 0x1F)] = M[at(hl, 0x0D)];
        M[at(ix, 0x1A)] = 2;
        return move();
      }
      case 5: {
        M[0xBB9B] = 0x64;
        const c = sg((M[0xBD8B] - M[at(ix, 0x0B)]) & 255);
        M[at(ix, 0x0B)] = (M[at(ix, 0x0B)] + c) & 255;
        const b = sg((-M[at(ix, 0x0C)]) & 255);
        M[at(ix, 0x0C)] = (M[at(ix, 0x0C)] + b) & 255;
        let h = w(at(ix, 4));
        if (!(b | c)) h = (h - 0x0A) & 0xFFFF;
        P.copy8({ hl: 0xBD81, de: at(ix, 1) });
        if (h > 0x9B) { setw(at(ix, 4), h); return {}; }
        M[0xBB9B] = 0;
        return P.thing_lost({ ix });
      }
      case 6: {
        const c = sg((0x40 - M[at(ix, 9)]) & 255);
        M[at(ix, 9)] = (c * 6 + M[at(ix, 9)]) & 255;
        const s = (M[at(ix, 0x15)] + 1) & 255;
        M[at(ix, 0x15)] = s & 0x80 ? 0x7F : s;
        return move();
      }
    }
    return P.jump(w(P.table_add({ hl: 0xC7C3, a: M[at(ix, 0x1A)] }).hl), { ix });
  });

  // thing_lost ($C99D): the thing at IX out of use; if it was the one being looked through
  // ($B8F9), the view's and the vehicle's bytes ($BB4C, $B757) cleared and the pointer back. Then
  // by kind, C its number less one (byte $19's low bits): a Walrus or a Manta marked lost (3 in
  // $BB77 or $BB7A), its two counts set ($B8D2/$B8E6, $B8D5/$B8E3), one fewer ($BB68), its slot
  // list ($B800, $B80C, four bytes each) emptied, its fittings ($BB10 three in the air, $BB19
  // four in the water, a column of three) cleared but $78, and the message ($E32E) with its
  // sound; a drone one fewer at the island ($B9B6); a boat or a ship ($09, $0E) its count, its
  // timer ($BB29), the sound, and when the last ($B97D) is gone $BB28 cleared; a missile with
  // $FF at byte $17 clears $B9B9; an enemy aircraft one fewer ($BB9C).
  const lost_vehicle = (ix, c, base) => {
    let hl = P.table_add({ hl: base, a: (c * 2) & 255 }).hl;
    for (let b = 3; b; b--) { M[hl] = 0xFF; hl = (hl & 0xFF00) | ((hl + 1) & 255); }
    M[hl] = 0;
    let b = 3;
    hl = 0xBB10;
    if (!(M[ix] & 8)) { hl = 0xBB19; b = 4; }
    hl = P.add_a({ hl, a: c }).hl;
    for (let k = 0; k < b; k++) M[at(hl, 3 * k)] = 0;
    M[at(hl, 3)] = 0x78;
    P.sfx_904C({});
    return P.message({ hl: 0xE32E });
  };
  def(0xC99D, 'thing_lost', r => {
    const ix = r.ix;
    M[ix] &= ~1;
    if (ix === w(0xB8F9)) {
      M[0xBB4C] = 0; M[0xB757] = 0;
      if (!M[0xA76E]) P.pointer_draw({});
    }
    const c = ((M[at(ix, 0x19)] & 3) - 1) & 255;
    const set = (hl, v) => { M[P.add_a({ hl, a: c }).hl] = v; };
    switch (M[at(ix, 0x0D)]) {
      case 0x0C:
        set(0xBB77, 3); set(0xB8D2, 0); set(0xB8E6, 0x14);
        M[0xBB68] = (M[0xBB68] - 1) & 255;
        return lost_vehicle(ix, c, 0xB800);
      case 0x0A:
        set(0xBB7A, 3); set(0xB8D5, 0); set(0xB8E3, 0x64);
        M[0xBB68] = (M[0xBB68] - 1) & 255;
        return lost_vehicle(ix, c, 0xB80C);
      case 0x14:
        M[0xB9B6] = (M[0xB9B6] - 1) & 255;
        return {};
      case 0x09: case 0x0E:
        set(0xB972, 0);
        P.timer_of({ hl: 0xBB29, a: c });
        P.sfx_904C({});
        if (!(M[0xB97D] = (M[0xB97D] - 1) & 255)) M[0xBB28] = 0;
        return {};
      case 0x10:
        if (M[at(ix, 0x17)] === 0xFF) M[0xB9B9] = 0;
        return {};
      case 0x0B:
        M[0xBB9C] = (M[0xBB9C] - 1) & 255;
        return {};
    }
    return {};
  });

  // enemy_alert ($CA93): the enemy carrier's pause before it fights back ($BB97, high byte): 8
  // less its islands ($B9B1, up to 7), doubled when its shields are under $80; then a 1 in 5
  // chance of one more aircraft ($BB9A, to 6), else one more drone ($BB99, to $14).
  def(0xCA93, 'enemy_alert', r => {
    let a = M[0xB9B1];
    if (a >= 8) a = 7;
    a = (8 - a) & 255;
    if (!(M[at(r.ix, 0x1E)] & 0x80)) a = (a * 2) & 255;
    setw(0xBB97, a << 8 | (r.hl & 255));
    if (P.random({}).a < 0x32) { if (M[0xBB9A] < 6) M[0xBB9A]++; }
    else if (M[0xBB99] < 0x14) M[0xBB99]++;
    return {};
  });
  // island_sides ($CAC9): the islands with a command centre (byte 2, bits 1 and 7) counted by
  // side (bits 5 and 6) at $B9AE to $B9B1. islands_held ($CAF3): A the islands with bit 0 set.
  def(0xCAC9, 'island_sides', () => {
    setw(0xB9AE, 0); setw(0xB9B0, 0);
    for (let k = 0; k < 0x20; k++) {
      const a = M[0xBC02 + 8 * k];
      if ((a & 2) && (a & 0x80)) M[0xB9AE + ((a >> 5) & 3)]++;
    }
    return {};
  });
  def(0xCAF3, 'islands_held', () => {
    let a = 0;
    for (let k = 0; k < 0x20; k++) if (M[0xBC02 + 8 * k] & 1) a++;
    return { a };
  });
  // repairs ($CB05): every 20 passes ($CB2E), each of the six vehicles in state 1 or 4 ($BB77 on)
  // one more at $B993, to 100; at $4C and over its state is made 4.
  def(0xCB05, 'repairs', () => {
    if ((M[0xCB2E] = (M[0xCB2E] - 1) & 255)) return {};
    M[0xCB2E] = 0x14;
    for (let k = 0; k < 6; k++) {
      const s = M[0xBB77 + k];
      if (s !== 1 && s !== 4) continue;
      let a = M[0xB993 + k];
      if (a >= 0x64) continue;
      a++;
      M[0xB993 + k] = a;
      if (a >= 0x4C) M[0xBB77 + k] = 4;
    }
    return {};
  });
  // carrier_bands ($CB2F): the enemy carrier's distance from ours, kept as bits at the bottom of
  // byte $1D: a run of set bits for each band ($6D60 halved each time) it has come inside, the
  // run grown or cut when it crosses one; inside $3E8 (four bands), the carriers ram: both
  // destroyed ($FB00) and its message ($B04B).
  // The count of wreckage pieces for a carrier is meant to be 6 for this ($FBE8 set, then put
  // back to $0C), but $FBE8 is written while bank 7 is in, so bank 6's table keeps its $0C.
  def(0xCB2F, 'carrier_bands', r => {
    const ix = r.ix;
    let b = 4, hl = 0x6D60, c = M[at(ix, 0x1D)], cf = false;
    const rr = () => { const o = c & 1; c = (c >> 1) | (cf ? 0x80 : 0); cf = !!o; };
    const rl = () => { const o = c >> 7; c = ((c << 1) | (cf ? 1 : 0)) & 255; cf = !!o; };
    const near = d => P.far(6, 0xEC17, { ix, hl: d }).cf;
    const out = () => { M[at(ix, 0x1D)] = c; return {}; };
    for (;;) {
      rr();
      if (!cf) break;
      hl >>= 1; cf = true;
      if (!--b) {
        if (!near(0x0DAC)) { cf = false; rl(); cf = false; rl(); while (cf) rl(); return out(); }
        if (!near(0x03E8)) return {};
        if (M[0xB730] !== 1) {
          M[0xFBE8] = 6;
          P.far(6, 0xFB00, { iy: 0xBD20 });
        }
        P.far(6, 0xFB00, { iy: 0xBD80 });
        M[0xFBE8] = 0x0C;
        return P.message_hold({ ix: 0xBD80, hl: 0xB04B });
      }
    }
    if (near(hl)) { cf = true; rl(); while (cf) rl(); return out(); }
    if (b & 4) return {};
    if (near((hl * 2) & 0xFFFF)) return {};
    cf = false; rl(); cf = false; rl(); while (cf) rl();
    return out();
  });

  // dock_next ($CC0A), the enemy carrier arrived at an island: the arrivals ($B9A6) counted, the
  // waypoint kept ($D05E), the island it was heading for ($B9A7) made the one it is at ($B999)
  // (island 0 while it has no centre (bit 1 of $BC02) starts the timer at $BB2D). By the island's
  // byte 2: bit 0 state 5 with $1B 9, or $0C when its bits 5 and 6 are 2;
  // bit 1 arrivals cleared, state 0 with $1B 2; else state 5 with $1B 6.
  def(0xCC0A, 'dock_next', r => {
    const ix = r.ix;
    M[0xB9A6] = (M[0xB9A6] + 1) & 255;
    P.far(6, 0xD05E, {});
    const a = M[0xB9A7];
    M[0xB999] = a;
    if (!a && !(M[0xBC02] & 2)) P.timer_at({ hl: 0xBB2D });
    const v = M[P.far(6, 0xE360, { a: M[0xB999], c: 2 }).hl];
    if (v & 1) {
      M[at(ix, 0x1A)] = 5; M[at(ix, 0x1B)] = 9;
      if ((v & 0x60) === 0x40) M[at(ix, 0x1B)] = 0x0C;
      return {};
    }
    if (v & 2) { M[0xB9A6] = 0; M[at(ix, 0x1A)] = 0; M[at(ix, 0x1B)] = 2; return {}; }
    M[at(ix, 0x1A)] = 5; M[at(ix, 0x1B)] = 6;
    return {};
  });
  // route_next ($CC65), the enemy carrier's next island: the islands counted by side ($CAC9);
  // after three arrivals one of the next island's neighbours with a base or centre ($E305,
  // $E2AF), or of the one before's, or else where it is. Otherwise, from the island it is at
  // ($B999), the first after it without a centre (byte 2 bit 1): when it is within one, that
  // one, else on through the neighbours ($E305, $E28F); none left (and it at island 0 with a
  // centre), the message at $E2D5; and from island $1F, or with none left, back through the
  // neighbours before ($E2FC, $E29F). The choice goes to $B9A7, its waypoint ($D067), state 2,
  // and bit 5 of $1D set.
  def(0xCC65, 'route_next', r => {
    const ix = r.ix;
    P.island_sides({});
    let a;
    if (M[0xB9A6] >= 3) {
      M[0xB9A6] = 0;
      P.far(6, 0xE305, {});
      let q = P.far(6, 0xE2AF, {});
      if (!q.zf) a = q.a;
      else { P.far(6, 0xE2FC, {}); P.far(6, 0xE2AF, {}); a = M[0xB999]; }
    } else {
      const from = M[0xB999];
      let back = from === 0x1F;
      if (!back) {
        let hl = P.far(6, 0xE360, { a: from, c: 2 }).hl, found = -1;
        for (let b = (0x1F - from) & 255; b; b--, hl = at(hl, 8)) if (!(M[hl] & 2)) { found = hl; break; }
        if (found >= 0) {
          const c = ((found & 255) >> 3) & 0x1F;
          if (P.abs_a({ a: (from - c) & 255 }).a < 2) a = c;
          else { P.far(6, 0xE305, {}); a = P.far(6, 0xE28F, {}).a; }
        } else {
          if (!from && (M[0xBC02] & 2)) P.message_hold({ hl: 0xE2D5 });
          back = true;
        }
      }
      if (back) {
        P.far(6, 0xE2FC, {});
        const q = P.far(6, 0xE29F, {});
        a = q.zf ? M[0xB999] : q.a;
      }
    }
    M[0xB9A7] = a;
    P.far(6, 0xD067, { a });
    M[at(ix, 0x1A)] = 2;
    M[at(ix, 0x1D)] |= 0x20;
    return {};
  });
  // leave_steps ($CD09), the enemy carrier heading for an island: at speed $1E and over its
  // aircraft are called home ($BBA6). Then the step at $BBBE (the table at $CD1E): 0 ($CD28) the
  // nearest island ($E964) noted at $BBBF, step 1; 1 ($CD37) step 2 when bit 0 of $1D is clear,
  // or bit 1 is clear and its shields are $C8 or more; else while the nearest island is the one
  // noted: within 100 of it, step 3; else its heading set between the bearing to the
  // island ($CE10) and either its own offset from that bearing or, when that is $40 or more, its
  // byte $17 (made at least $28), turned there a step of 8 a pass ($CD94); when the nearest is
  // another, that one noted. 2 ($CDBF) the island after the noted one ($1F after $1E) its next
  // ($B9A7, $D067), state 3, step 0. 3 ($CDDB): heading $30, or $B0 once its x is past $BB8, at
  // $CDFB, for step 4.
  // Step 3 writes the 4 that would move it on at $CDFA, the instruction that step 4 starts with,
  // in place of $BBBE: so the step stays 3, and step 4 ($CDFA: turn to the heading at $CDFB,
  // and when the nearest island is $1F or not the one noted, step 2's choice) never runs. Nothing
  // else writes $BBBE, so the port has no step 4.
  const steer = (ix, a) => {
    const d = a;
    const e = (d - M[at(ix, 0x0B)]) & 255;
    if (P.abs_a({ a: e }).a < 0x0A) { M[at(ix, 0x17)] = 0x55; M[at(ix, 0x0B)] = d; return {}; }
    M[at(ix, 0x0B)] = (sg(e) * 8 + M[at(ix, 0x0B)]) & 255;
    return {};
  };
  const next_island = ix => {
    let a = (M[0xBBBF] + 1) & 255;
    if (a === 0x20) a = 0x1E;
    M[0xB9A7] = a;
    P.far(6, 0xD067, { a });
    M[at(ix, 0x1A)] = 3;
    M[0xBBBE] = 0;
    return {};
  };
  def(0xCDBF, 'enemy_next_island', r => next_island(r.ix));
  def(0xCD94, 'enemy_steer', r => steer(r.ix, r.a));
  def(0xCD09, 'leave_steps', r => {
    const ix = r.ix;
    if (M[at(ix, 0x15)] >= 0x1E) M[0xBBA6] = 1;
    switch (M[0xBBBE]) {
      case 0:
        M[0xBBBE] = 1;
        M[0xBBBF] = P.far(6, 0xE964, {}).a;
        return {};
      case 1: {
        const f = M[at(ix, 0x1D)];
        if (!(f & 1) || (!(f & 2) && M[at(ix, 0x1E)] >= 0xC8)) { M[0xBBBE] = 2; return {}; }
        const q = P.far(6, 0xE964, {});
        if (q.a !== M[0xBBBF]) { M[0xBBBF] = q.a; return {}; }
        if (q.bc > 0x64) { M[0xBBBE] = 3; return {}; }
        const b = P.island_bearing({ ix }).a;
        P.far(6, 0xED67, { ix, hl: 0xBD20 });
        let a = P.abs_a({ a: (M[at(ix, 0x0B)] - b) & 255 }).a;
        if (a >= 0x40) {
          a = M[at(ix, 0x17)];
          if (a < 0x28) M[at(ix, 0x17)] = 0x28;
        }
        const s = nm(a) + nm(b);
        const avg = (s >> 1) & 255;
        return steer(ix, (avg + 0x80) & 255);
      }
      case 2:
        return next_island(ix);
      case 3: {
        let a = 0x30;
        if (!(M[at(ix, 3)] & 0x80) && w(at(ix, 2)) > 0x0BB8) a = 0xB0;
        M[0xCDFB] = a;
        M[0xCDFA] = 4;
        return {};
      }
    }
    return P.jump(w(P.table_add({ hl: 0xCD1E, a: M[0xBBBE] }).hl), { ix });
  });
  // island_bearing ($CE10): the island noted at $B95C as a place ($BBB7: x and z from its bytes
  // 0 and 1, $A802) and the bearing to it ($ED71).
  def(0xCE10, 'island_bearing', r => {
    let q = P.recip({ h: M[w(0xB95C)] });
    M[0xBBBA] = q.c; setw(0xBBB8, q.de);
    const hl = w(0xB95C);
    q = P.recip({ h: M[(hl & 0xFF00) | ((hl + 1) & 255)] });
    M[0xBBBD] = q.c; setw(0xBBBB, q.de);
    return P.far(6, 0xED71, { ix: r.ix, hl: 0xBBB7 });
  });
  // smoke ($CBAF), kind 2, an island's gun: while the island ($B95A) burns (byte 2 bit 4), a 6 in
  // 256 chance a pass of a piece of smoke: a new thing ($E9FE) at the gun's place, kind 8, height
  // $300, random drift.
  def(0xCBAF, 'smoke', r => {
    const ix = r.ix;
    if (!(M[at(w(0xB95A), 2)] & 0x10)) return {};
    if (P.random({}).a >= 6) return {};
    const iy = P.far(6, 0xE9FE, {}).hl;
    P.copy12({ hl: ix, de: iy });
    P.far(6, 0xDA9A, { a: 8, iy, ix });
    M[at(iy, 4)] = 0; M[at(iy, 5)] = 3; M[at(iy, 0x16)] = 0x7F;
    const c = P.random({}).a;
    M[at(iy, 0x15)] = (nm(c) >> 2) & 255;
    const b = ((c << 3) | (c >> 5)) & 255;
    M[at(iy, 0x17)] = (nm(b) >> 2) & 255;
    M[at(iy, 0x18)] = ((c & 0x1F) - 0x0F) & 255;
    M[at(iy, 0x19)] = ((b & 0x1F) - 0x0F) & 255;
    return { iy };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
