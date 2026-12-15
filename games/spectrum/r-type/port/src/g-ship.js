// The ship ($94F1-$95F5, $8BAE-$8BE7, $8C8B-$8CC4), the Force ($95F6-$9839, $9921-$9930), the two
// power-up carriers ($983C-$9920), the bits ($9931-$99FD), the homing missiles ($93D0-$94F0) and
// the controls ($8B06-$8B76).
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G.ship = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const page = (hl, n) => (hl & 0xFF00) | ((hl + n) & 255);

  // ---- the controls
  // read_controls ($8B06): the routine for the chosen controls ($74FC) reads them into $74FA: bit
  // 0 left, 1 right, 2 down, 3 up, 4 fire, 5 the Force (SPACE, or the key defined for it)
  P.def(0x8B06, 'read_controls', () => P.callPlain(w(0x74FC)));
  // the 1-5 keys (Interface 2's left port), the defined keys, the Kempston joystick and the 6-0
  // keys (Sinclair's right port)
  const finish = (c, hl) => { if (!released(hl)) c |= 0x20; M[0x74FA] = c; return c; };
  // a key in the table at hl: its half-row's port and its bit; true when it is up
  const released = hl => (P.in(M[hl] << 8 | 0xFE) & M[(hl + 1) & 0xFFFF]) !== 0;
  P.def(0x8B0A, 'keys_1_5', () => finish((P.in(0xF7FE) ^ 0xBF) & 0x1F, 0x7794));
  P.def(0x8B14, 'keys_defined', () => {
    let c = 0, hl = 0x7780;
    for (const bit of [1, 2, 8, 4, 0x10]) { if (!released(hl)) c |= bit; hl += 2; }
    return finish(c, hl);
  });
  P.def(0x8B19, 'kempston', () => {
    let a = P.in(0x001F) & 0x1F;
    if (a && (a & 3)) a ^= 3;
    return finish(a, 0x7794);
  });
  P.def(0x8B2D, 'keys_6_0', () => {
    const v = M[0x5D00 | P.in(0xEFFE)];
    return finish((((v >> 3) | (v << 5)) & 255 ^ 0xBF) & 0x1F, 0x7794);
  });

  // ---- the ship
  // ship_start ($8BAE): the first life ($71D1 still 0) begins with the fly-in from off the left
  // ($83F2 = 1), the shot locked, the appearing flash for 56 passes; a later one with the ship at
  // column 8, row 10, flashing for 32
  P.def(0x8BAE, 'ship_start', () => {
    if (!M[0x71D1]) {
      M[0x71D1]++;
      M[0x7A98] = 0x38; M[0x7AA2] = 0x0A; M[0x95A5] = 0xC9; M[0x7AA1] = 0xFF; M[0x7AA4] = 0; M[0x83F2] = 1;
      return;
    }
    M[0x7A98] = 0x20; M[0x7AA2] = 0x0A; M[0x7AA1] = 0x08; M[0x7AA4] = 0x03;
  });
  // fly_in ($8C8B): the ship flies right to column 28, then back to column 4, where the player
  // takes it, the shot unlocked
  P.def(0x8C8B, 'fly_in', () => {
    const st = M[0x83F2];
    if (!st) return;
    let c = M[0x7AA1], a;
    const b = M[0x7AA2];
    if (st === 1) { c = (c + 1) & 255; if (c === 0x1C) M[0x83F2] = 2; a = 3; }
    else {
      c = (c - 1) & 255; a = 4;
      if (c === 4) { M[0x83F2] = 0; M[0x95A5] = 0; M[0x7AA4] = 3; a = 4; }
    }
    M[0x7AA1] = c; M[0x7AA2] = b;
    P.draw_noting(a, b, c, 0);
    P.appear_flash();
  });
  // ship ($94F1): with the controls the ship moves a character, its sprite ($7AA4, 2-4) tilting
  // as it climbs or dives and easing back to level; it stays in rows 0-19 and columns 1-28. It is
  // drawn noting what it covers: anything there, or background or an egg ahead of its nose, loses
  // it.
  P.def(0x94F1, 'ship', () => {
    if (!M[0x7AA4]) return;
    let l = M[0x7AA1], h = M[0x7AA2];
    const d = h, e = l;
    const b = M[0x74FA];
    if (!(b & 0x0F)) {
      const f = M[0x7AA4];
      if (f >= 4) M[0x7AA4] = f - 1;
      else if (f !== 3) M[0x7AA4] = f + 1;
    } else {
      if (b & 1) l = (l - 1) & 255;
      if (b & 2) l = (l + 1) & 255;
      if (b & 4) { h = (h + 1) & 255; if (M[0x7AA4] !== 2) M[0x7AA4]--; }
      if (b & 8) { h = (h - 1) & 255; if (M[0x7AA4] !== 4) M[0x7AA4]++; }
      if (h >= 0x14) h = d;
      if (!l || l >= 0x1D) l = e;
      M[0x7AA1] = l; M[0x7AA2] = h;
    }
    P.draw_noting(M[0x7AA4], M[0x7AA2], M[0x7AA1], 0);
    if (P.map_cell(M[0x7AA2], (M[0x7AA1] + 3) & 255).a >= 0xFA) return P.kill_ship();
    if (M[0x7A95]) return P.kill_ship();
    P.appear_flash();
  });
  // appear_flash ($9577): while $7A98 counts down the flash (sprite $62) is drawn on the ship in
  // two colours by turns, upside down every other pass; then, unless the shot is locked (RET at
  // $95A5), fire (or a beam charging) shoots and SPACE sends the Force off or calls it back
  P.def(0x9577, 'appear_flash', () => {
    if (M[0x7A98]) {
      M[0x7A98]--;
      const s = P.engine_sprite(0x62);
      const a = (M[0x7A89] & 1) + 0x45;
      M[0x8EB1] = a;
      if (a === 0x45) P.draw_flipped(M[0x7AA2], (M[0x7AA1] - 2) & 255, s.de, s.hl);
      else P.draw_sprite(M[0x7AA2], (M[0x7AA1] - 2) & 255, s.de, s.hl);
      P.own_colours();
    }
    if (M[0x95A5] === 0xC9) return;
    if ((M[0x74FA] & 0x10) || M[0x7ABF]) P.fire();
    if (!(M[0x74FA] & 0x20) || !M[0x7ABE]) return;
    const hl = P.force_record(M[0x7ABE]);
    const side = M[0x7AA3];
    if (!side) {
      if (M[hl] === 3 || M[hl] === 7) M[hl] = 6;
      return;
    }
    let a;
    if (side === 2) { if (M[0x7AA1] < 4) return; a = 5; }
    else { if (M[0x7AA1] >= 0x1A) return; a = 4; }
    M[hl] = a; M[0x7AA3] = 0;
    P.play_effect(0x1481);
  });

  // ---- drawing with hits noted
  // draw_noting ($99FE plain, $9A06 flipped, $9A0E mirrored, $9A16 both): engine sprite a at row b,
  // column c with a NOP in place of the RET at $8EDA, so that every character it cannot be drawn
  // over is noted as a hit
  const DRAWERS = [0x8CFD, 0x8DD3, 0x8D65, 0x8E29];
  // (the sprite looked up by the routine whose address is at $9A1F: engine_sprite, or for one of
  // level 4's aliens level_sprite)
  P.draw_noting = (a, b, c, kind) => {
    const s = P.callPlain(w(0x9A1F), a);
    M[0x8EDA] = 0;
    const r = P.callPlain(DRAWERS[kind], b, c, s.de, s.hl);
    M[0x8EDA] = 0xC9;
    return r;
  };
  P.def(0x99FE, 'draw_noting_plain', (a, b, c) => P.draw_noting(a, b, c, 0));
  P.def(0x9A06, 'draw_noting_flipped', (a, b, c) => P.draw_noting(a, b, c, 1));
  P.def(0x9A0E, 'draw_noting_mirrored', (a, b, c) => P.draw_noting(a, b, c, 2));
  P.def(0x9A16, 'draw_noting_both', (a, b, c) => P.draw_noting(a, b, c, 3));

  // ---- the Force
  // force_record ($9921): the Force's record (its state, column, row) for level a: $7AA8, $7AAB,
  // $7AAE
  P.def(0x9921, 'force_record', a => (a === 1 ? 0x7AA8 : a === 2 ? 0x7AAB : 0x7AAE));
  // The moves the Force tries are written into its code as instructions: INC B ($04), DEC B
  // ($05), INC C ($0C), DEC C ($0D), or NOP
  const step = (op, b, c) => {
    if (op === 0x04) b = (b + 1) & 255; else if (op === 0x05) b = (b - 1) & 255;
    else if (op === 0x0C) c = (c + 1) & 255; else if (op === 0x0D) c = (c - 1) & 255;
    else if (op !== 0x00) throw new Error('force: no move for opcode ' + op.toString(16));
    return { b, c };
  };
  const passable = (b, c) => P.hits_shot(P.map_cell(b, c).a).c;
  // push_away ($978E): if the place one move away is not open (background, an egg or an alien
  // that cannot be hurt), one move back the other way
  P.def(0x978E, 'push_away', (op, undo, b, c) => {
    M[0x9796] = op; M[0x979F] = undo;
    const t = step(op, b, c);
    if (passable(t.b, t.c)) return { b, c };
    return step(undo, b, c);
  });
  // try_move ($97B5): one move if two moves that way are open; if not, and it is a move along the
  // row, one move back
  P.def(0x97B5, 'try_move', (op, undo, b, c) => {
    M[0x97C4] = op; M[0x97C5] = op; M[0x97CF] = op; M[0x97D9] = undo;
    const t = step(op, step(op, b, c).b, step(op, b, c).c);
    if (passable(t.b, t.c)) return step(op, b, c);
    if (undo < 6) return { b, c };
    return step(undo, b, c);
  });
  const DOWN = [0x04, 0x05], UP = [0x05, 0x04], RIGHT = [0x0C, 0x0D], LEFT = [0x0D, 0x0C];
  // home ($9731): the Force moves a character towards the ship, row then column, then is pushed
  // off anything beside it; the result is kept in the playfield
  const home = (b, c) => {
    b = (b + 1) & 255; c = (c + 1) & 255;
    let r = { b, c };
    if (M[0x7AA2] !== r.b) r = P.try_move(...(M[0x7AA2] < r.b ? UP : DOWN), r.b, r.c);
    if (M[0x7AA1] !== r.c) r = P.try_move(...(M[0x7AA1] < r.c ? LEFT : RIGHT), r.b, r.c);
    for (const d of [DOWN, UP, RIGHT, LEFT]) r = P.push_away(d[0], d[1], r.b, r.c);
    b = (r.b - 1) & 255; c = (r.c - 1) & 255;
    if (c >= 0xFE) c = 0;
    if (b === 0xFF) b = 0;
    return { b, c };
  };
  // force ($95F6): the Force of the level held ($7AA8, $7AAB or $7AAE: its state, column, row).
  // States 1 and 2 hold it to the ship's front or back; 4 and 5 send it out forwards or
  // backwards until it meets something (it then turns to 7 or 3); 3 and 7 hold it out there,
  // drifting back towards the ship's own column to 6 characters in front or behind (with a
  // pause of 32 passes, $7AD6, before it comes in further); 6 calls it back. Out of reach, or
  // called back, it homes in on the ship every fourth pass. Drawn with hits noted, it takes the
  // side of the ship it touches. Then the power-up carriers and the bits.
  P.def(0x95F6, 'force', () => {
    let rec, cnt, d, e;
    if (M[0x7AA8]) { cnt = 0x7AB5; rec = 0x7AA9; d = 0x0C; e = 0x06; }
    else if (M[0x7AAB]) { cnt = 0x7AB6; rec = 0x7AAC; d = 0x0C; e = 0x0C; }
    else if (M[0x7AAE]) { cnt = 0x7AB7; rec = 0x7AAF; d = 0x08; e = 0x12; }
    else return P.carriers_and_bits();
    if (M[0x7AD6]) M[0x7AD6]--;
    const state = M[rec - 1];
    let b = M[0x7AA2], c = M[0x7AA1];
    const out = (b2, c2) => { M[rec] = c2; M[page(rec, 1)] = b2; return { b: b2, c: c2 }; };
    let pos;
    const settle = (b2, c2, diff, target, next) => {
      // $9678/$967B: at the target distance it turns to the waiting state, once the pause allows
      let r = { b: b2, c: c2 };
      if (diff !== target) r = home(b2, c2);
      else if (!M[0x7AD6]) { M[rec - 1] = next; M[0x7AD6] = 0x20; }
      if (M[0x7A89] & 3) r = { c: M[0x7ACF], b: M[0x7AD0] };
      M[0x9788] = 0;
      return out(r.b, r.c);
    };
    if (state === 1) pos = out((b - 1) & 255, (c + 3) & 255);
    else if (state === 2) pos = out((b - 1) & 255, (c - 3) & 255);
    else {
      c = M[rec]; b = M[page(rec, 1)];
      if (state === 3) {
        M[0x7ACF] = c; M[0x7AD0] = b; M[0x9788] = 0xC9;
        const diff = ((M[0x7AA1] + 1) - c) & 255;
        if (diff >= 0x0E) { const r = home(b, c); M[0x9788] = 0; pos = settle2(r); }
        else {
          if (diff !== 0x0D) { const r = P.try_move(...LEFT, b, c); b = r.b; c = r.c; }
          if (c < 0xFA && c) c = (c - 1) & 255;
          pos = settle(b, c, diff, 6, 7);
        }
      } else if (state === 7) {
        M[0x7ACF] = c; M[0x7AD0] = b; M[0x9788] = 0xC9;
        const diff = (c - ((M[0x7AA1] + 1) & 255)) & 255;
        if (diff >= 0x0B) { const r = home(b, c); pos = settle2(r); }
        else {
          if (diff !== 0x0A) { const r = P.try_move(...RIGHT, b, c); b = r.b; c = r.c; }
          if (c < 0x1E) c = (c + 1) & 255;
          pos = settle(b, c, diff, 4, 3);
        }
      } else if (state === 4) {
        // sent forwards: on till something ahead of it is not open, or column 29; then state 7
        if (!passable((b + 1) & 255, (c + 3) & 255)) M[rec - 1] = 7;
        else if (c >= 0x1D) { M[rec] = 0x1D; M[rec - 1] = 7; }
        else { c = (c + 1) & 255; M[rec] = c; }
        pos = { b, c };
      } else if (state === 5) {
        // sent backwards: on till something behind it is not open, or column 1; then state 3
        if (!passable((b + 1) & 255, (c - 1) & 255)) M[rec - 1] = 3;
        else if (c < 2) { M[rec] = 1; M[rec - 1] = 3; }
        else { c = (c - 1) & 255; M[rec] = c; }
        pos = { b, c };
      } else if (state === 6) {
        if (!(M[0x7A89] & 3)) { const r = home(b, c); pos = out(r.b, r.c); }
        else pos = { b, c };
      } else pos = { b, c };
    }
    // settle2: home's result when the Force was out of reach (the CALL $9731 from $968F)
    function settle2(r) {
      if (M[0x7A89] & 3) r = { c: M[0x7ACF], b: M[0x7AD0] };
      M[0x9788] = 0;
      return out(r.b, r.c);
    }
    // its sprite turns: counter $7AB5-$7AB7 up to d, the frame e + half of it; on level 2 it is
    // drawn mirrored
    let a = (M[cnt] + 1) & 255;
    if (a === d) a = 0;
    M[cnt] = a;
    const spr = ((a >> 1) + e) & 255;
    if (M[0x7AAB] === 2) P.draw_noting(spr, pos.b, pos.c, 2);
    else P.draw_noting(spr, pos.b, pos.c, 0);
    // touching the ship (a hit on map values 1-5) it takes the ship's front or back
    const n = M[0x7A95];
    for (let k = 0; k < n; k++) {
      if (M[0x7AD8 + k] < 6) {
        const col = (M[rec] + 1) & 255;
        const side = M[0x7AA1] < col ? 1 : 2;
        M[rec - 1] = side; M[0x7AA3] = side;
        P.play_effect(0x1481);
        break;
      }
    }
    P.hits_and_scores(1);
    P.carriers_and_bits();
  });
  // carriers_and_bits ($982A): the two power-up carriers and the bits, the hit list cleared
  // before each
  P.def(0x982A, 'carriers_and_bits', () => {
    P.clear_hit_records(); P.carrier(0x7AC1);
    P.clear_hit_records(); P.carrier(0x7AC5);
    P.clear_hit_records(); P.bits();
  });
  // carrier ($983C at $7AC1, $98A1 at $7AC5): a power-up (+0 its kind, +1 its turn, +2/+3 its
  // column and row) moves left with the scroll and goes off the left; its sprite turns through
  // eight from $71C1 (bit 7: drawn both ways round); it flashes in the colours from $72F5 or by
  // turns; drawn with hits noted, a hit on the ship collects it
  P.def(0x983C, 'carrier', at => {
    if (!M[at]) return;
    const pos = at + 2;
    if (!M[0x7A82]) { M[pos] = (M[pos] - 1) & 255; if (M[pos] === 0xFE) { M[at] = 0; return; } }
    let t = (M[at + 1] + 1) & 255;
    if (t === 8) t = 0;
    M[at + 1] = t;
    let spr = M[0x71C1 + t];
    M[0x7A95] = 0;
    let col = M[0x72F5 + ((M[at] - 1) & 255)];
    if (!col) col = (M[0x7A89] & 3) + 0x42;
    M[0x8EB1] = col;
    if (spr >= 0x80) P.draw_noting(spr & 0x7F, M[pos + 1], M[pos], 3);
    else P.draw_noting(spr, M[pos + 1], M[pos], 0);
    M[0x8EB1] = 0;
    const n = M[0x7A95];
    for (let k = 0; k < n; k++) if (M[0x7AD8 + k] < 6) return P.collect(at);
  });
  // collect ($98BD): 400 points and the sound; the kind: 9 and 8 the bits below and above (8
  // gives the lower one if the upper is there), 7 the homing missiles, 6 only a flash on the ship
  // ($7A98 = $30, which appear_flash counts down; the ship's speed never changes) and 600 more, any other a laser ($7ABD = kind - 2: 3 the reflecting, 4 the ring, 5 the counter-air)
  // with the Force a level up (to 3), which is moved into the new level's record
  P.def(0x98BD, 'collect', at => {
    P.play_effect(0x0D83);
    P.add_score(4, 3);
    const kind = M[at]; M[at] = 0;
    if (kind === 9) return P.give_bit(0x7AA6);
    if (kind === 8) return P.give_bit(M[0x7AA5] === 1 ? 0x7AA6 : 0x7AA5);
    if (kind === 7) { M[0x7AA7] = 1; return; }
    if (kind === 6) { M[0x7A98] = 0x30; P.add_score(6, 3); return; }
    M[0x7ABD] = (kind - 2) & 255;
    let a = (M[0x7ABE] + 1) & 255;
    if (a !== 4) M[0x7ABE] = a;
    const to = P.force_record(a);
    const from = a === 1 ? at : P.force_record((a - 1) & 255);
    const old = M[from];
    M[0x7AA8] = 0; M[0x7AAB] = 0; M[0x7AAE] = 0;
    if (M[0x7ABE] === 1) { M[to] = 4; M[to + 1] = 0; M[to + 2] = 8; return; }
    M[to] = a === 1 ? M[from] : old;
    M[to + 1] = M[from + 1]; M[to + 2] = M[from + 2];
  });
  // give_bit ($994B): a bit, if there is not one there already, its trail of four places all the
  // ship's
  P.def(0x994B, 'give_bit', hl => {
    if (M[hl]) return;
    M[hl] = 1;
    for (let k = 0; k < 4; k++) { M[0x83DA + 2 * k] = M[0x7AA1]; M[0x83DB + 2 * k] = M[0x7AA2]; }
  });
  // bits ($9969): the upper bit four rows above and the lower three below the place the ship was
  // three passes ago (a trail of four at $83DA), each turning through eight sprites from $1E and
  // drawn with hits noted, which hurt what they touch
  P.def(0x9969, 'bits', () => {
    if (M[0x7AA5]) {
      const de = trail();
      M[0x7AB1] = de & 255; M[0x7AB2] = ((de >> 8) - 4) & 255;
      const a = spin(0x7AB8, 8);
      P.draw_noting(a, M[0x7AB2], M[0x7AB1], 0);
      P.hits_and_scores(1);
    }
    if (M[0x7AA6]) {
      const de = trail();
      M[0x7AB3] = de & 255; M[0x7AB4] = ((de >> 8) + 3) & 255;
      const a = spin(0x7AB9, 8);
      P.draw_noting(a, M[0x7AB4], M[0x7AB3], 1);
      P.hits_and_scores(1);
    }
  });
  // spin ($99AE): a turn counter of 16, its half + $16 + b
  const spin = (hl, b) => { let a = (M[hl] + 1) & 255; if (a === 0x10) a = 0; M[hl] = a; return ((a >> 1) + 0x16 + b) & 255; };
  // trail ($99DA): the ship's place written into the trail; the next entry, the oldest, back (its
  // column one to the right)
  const trail = () => {
    const k = M[0x7A89] & 3;
    let hl = 0x83DA + 2 * k;
    M[hl] = M[0x7AA1]; M[hl + 1] = M[0x7AA2];
    hl += 2;
    if (k === 3) hl = 0x83DA;
    return M[hl + 1] << 8 | ((M[hl] + 1) & 255);
  };

  // ---- the homing missiles
  // missiles ($93D0): two, at $7AE7 and $7AED (+0/+1 the path, +2 column, +3 row, +4 the slot it
  // chases, +5 which path), each told where the other is; then $83ED counts down
  P.def(0x93D0, 'missiles', () => {
    P.missile(0x7AE7, 0x7AED);
    P.missile(0x7AED, 0x7AE7);
    if (M[0x83ED]) M[0x83ED]--;
  });
  const MISSILE_DRAW = [0x99FE, 0x9A0E, 0x9A06, 0x9A16];
  // missile ($93F0): along its path two bytes a step (its sprite, and its move in bits 2-5, how it
  // is drawn in bits 0-1); off the playfield, into anything but an alien or empty space, or once it
  // has hurt something it ends. At the end of a path ($FF) it takes another: from the ship it looks
  // for an alien one or two columns ahead that the other missile is not after, and goes straight,
  // up or down to it
  P.def(0x93F0, 'missile', (ix, iy) => {
    for (;;) {
      if (!M[ix]) return;
      let hl = M[ix] << 8 | M[ix + 1];
      let c = M[ix + 2], b = M[ix + 3];
      if (M[hl] === 0xFF) { new_path(ix, iy, b, c); continue; }
      if (c >= 0x1F || (b && b >= 0x15)) { M[ix] = 0; return; }
      const d = M[hl], e = M[(hl + 1) & 0xFFFF];
      hl = (hl + 2) & 0xFFFF;
      const mv = P.move_by_step(((e >> 2) | (e << 6)) & 0x0F, b, c);
      b = mv.b; c = mv.c;
      if (!P.hits_alien(P.map_cell((b + 1) & 255, c).a).c) { M[ix] = 0; return; }
      M[ix] = hl >> 8; M[ix + 1] = hl & 255; M[ix + 2] = c; M[ix + 3] = b;
      const f = MISSILE_DRAW[e & 3];
      setw(0x9461, f);
      P.callPlain(f, ((M[0x7A89] & 1) + d) & 255, b, c);
      if (P.hits_and_scores(0)) M[ix] = 0;
      return;
    }
  });
  const new_path = (ix, iy, b, c) => {
    const k = M[ix + 5];
    let hl;
    if (k === 1) {
      hl = 0x7D98;
      for (let l = 0x1C, de = 0x8501; l; l--, de = (de + 9) & 0xFFFF) {
        if (!M[de]) continue;
        const col = M[de + 3], a = (col - 1) & 255;
        if (!a || a >= 0x20) continue;
        if (a !== c && ((a - 1) & 255) !== c) continue;
        if (M[iy + 4] >= 0x14 || M[iy + 4] === l) continue;
        M[ix + 4] = l;
        const row = M[de + 4];
        if (row === b) { hl = 0x7D98; break; }
        if (row >= b) { M[ix + 5] = 4; hl = 0x7DA6; } else { M[ix + 5] = 2; hl = 0x7D9B; }
        break;
      }
    } else if (k === 2) { M[ix + 5]++; hl = 0x7D9F; }
    else if (k === 3) hl = 0x7D9F;
    else if (k === 4) { M[ix + 5]++; hl = 0x7DAA; }
    else if (k === 5) hl = 0x7DAA;
    else hl = 0x7D98;
    M[ix] = hl >> 8; M[ix + 1] = hl & 255;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
