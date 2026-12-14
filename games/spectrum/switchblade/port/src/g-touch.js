// What happens when objects touch ($9615-$9A26, $A652-$A6A0): Hiro losing energy and lives,
// the sparkles of a broken block, the touches between Hiro's blows or thrown weapons and the
// enemies, an enemy touching Hiro, what Hiro picks up, the score, and making an object from its
// template.
(function (root) {
'use strict';
(root.SBGroups = root.SBGroups || {}).touch = P => {
  const M = P.M;
  const ST = (a, v) => P.store(a, v & 255);
  const IB = a => P.irqByte(a);
  // the Z80's DAA after an add (n false) or a subtract (n true) of x and y with carry in c
  const daa = (x, y, c, n) => {
    const sum = n ? x - y - c : x + y + c;
    const h = n ? ((x & 15) - (y & 15) - c) < 0 : ((x & 15) + (y & 15) + c) > 15;
    let a = sum & 255, cy = n ? sum < 0 : sum > 255, d = 0;
    if (h || (a & 15) > 9) d = 6;
    if (cy || a > 0x99) { d |= 0x60; cy = true; }
    a = (n ? a - d : a + d) & 255;
    return { a, cf: cy, sf: !!(a & 0x80), zf: !a };
  };

  // lose_energy ($9615): Hiro loses A of his energy ($6642), unless the shield is up ($6651);
  // his move is cancelled. At none, and not already won ($6652): the shield goes up for $AA
  // frames (shield), energy and the rest of the start values from $5C00 come back (10 bytes, or 7
  // while a Medusa-type is out in the room, $9A59), and a life goes ($664D, BCD): with none left the
  // game is over (to $5C42); the lives are printed.
  P.def(0x9615, 'lose_energy', r => {
    r.c = r.a;
    r.a = IB(0x6651);
    if (r.a) { r.zf = false; return r; }
    ST(0x6650, 0);
    let a = (M[0x6642] - r.c) & 255;
    if (a && !(a & 0x80)) { M[0x6642] = a; return r; }
    if (IB(0x6652)) { r.zf = false; return r; }
    P.shield({ b: 0, c: 0xAA });
    const n = M[0x9A59] ? 7 : 10;
    for (let k = 0; k < n; k++) M[0x6642 + k] = M[0x5C00 + k];
    const d = daa(M[0x664D], 1, 0, true);
    M[0x664D] = d.a;
    if (d.sf) throw P.goto(0x5C42);
    P.bcd_text({ hl: 0x664D, de: 0x6664, b: 1 });
    P.print_panel_texts({});
    return r;
  });

  // sparkle ($965F): three sparkles (type $47) about the cell at $69E2 (cell_pixels, two pixels
  // on), each in a free slot of $62-$65 with three bytes of its template from $7B88 back, for
  // $AA frames.
  P.def(0x965F, 'sparkle', r => {
    const s = P.cell_pixels({});
    const d = (s.d + 2) & 255;
    M[0x9684] = s.e; M[0x9685] = d;
    let hl = 0x7B88;
    for (let b = 3; b; b--) {
      for (let k = 0; k < 3; k++) { M[0x6586 - k] = M[hl]; hl--; }
      const f = P.free_slot({ b: 4, h: 0x62, l: 2 });
      if (f.cf) continue;
      P.spawn({ a: 0x47, b: M[0x9685], c: M[0x9684], h: f.h, de: 0x6582 });
      P.word_timer({ h: f.h, b: 0, c: 0xAA });
    }
    return r;
  });

  // touches ($9698): what an object touches as it moves. Hiro, with bare hands, mid-blow ($34)
  // in its frame that lands (bit 4 of $02): his box narrowed to one cell in front at chest
  // height (lower for the sweep, move 3) against every enemy (hit_objects), then put back. A
  // thrown weapon (types $40-$46) against every enemy; anything else against Hiro (hiro_touch,
  // or held_touch when it has bit 2 of its $10).
  P.def(0x9698, 'touches', r => {
    const o = r.h << 8;
    r.l = 0x10; r.a = IB(o + 0x10) & 0x30;
    if (r.a) { r.zf = false; return r; }
    if (r.h === 0x5D) {
      r.a = M[0x664B];
      if (r.a) { r.zf = false; return r; }
      r.l = 0x34; r.a = M[o + 0x34];
      if (!r.a) { r.zf = true; return r; }
      r.l = 2;
      if (!(M[o + 2] & 0x10)) { r.zf = true; return r; }
      const keep = [M[0x5D2A], M[0x5D2B], M[0x5D2C], M[0x5D2D]];
      if (M[o + 0x1B] & 0x80) M[o + 0x2B] = (M[o + 0x2A] + 1) & 255;
      else M[o + 0x2A] = (M[o + 0x2B] - 1) & 255;
      if (M[0x69E1] === 3) M[o + 0x2C]++;
      M[o + 0x2C] = (M[o + 0x2C] + 1) & 255;
      M[o + 0x2D] = M[o + 0x2C];
      P.hit_objects(r);
      M[0x5D2A] = keep[0]; M[0x5D2B] = keep[1]; M[0x5D2C] = keep[2]; M[0x5D2D] = keep[3];
      return r;
    }
    if (IB(o + 0x10) & 4) return P.held_touch(r);
    r.l = 0x1C; r.a = M[o + 0x1C];
    if (!r.a) { r.zf = true; return r; }
    if (r.a < 0x40 || r.a >= 0x47) return P.hiro_touch(r);
    return P.hit_objects(r);
  });
  // hit_objects ($96FF): the blow or weapon at page H against each of $5E-$65 (hit_one); a hit
  // that ends the blow returns at once.
  P.def(0x96FF, 'hit_objects', r => {
    for (r.b = 8, r.d = 0x5E; r.b; r.b--, r.d++) {
      P.hit_one(r);
      if (r.skip) { r.skip = 0; return r; }
    }
    return r;
  });
  // hit_one ($970A): page D hit by H when it is out, not waiting ($28), not made from a block
  // (bit 7 of its type), not dying or hurt, and their boxes overlap (overlaps_window). Below
  // type $23 a guard of the two kinds $19 and $1A turns into another (its $0A, $0B and type from
  // $5ED6 or $5EDA), effect 6. A Medusa-type ($25-$29) is noted ($97B5) and, hit by a weapon, a
  // sparkle. Its energy ($13) falls by the blow's power (the weapon's $13, else the move): left
  // with some, effect $0C and it is hurt (its $10 bit 4) when it has a hurt frame ($08); with none
  // it dies (enemy_dies). The blow ends (bit 4 of $02 cleared) and, unless it is the weapon $41
  // that goes through, the loop with it; a thrown weapon (not Hiro) is spent (kill_object).
  P.def(0x970A, 'hit_one', r => {
    const o = r.h << 8, t = r.d << 8;
    if (!(M[t + 2] & 1)) { r.cf = false; return r; }
    if (M[t + 0x28]) { r.zf = false; return r; }
    if (M[t + 0x1C] & 0x80) { r.cf = true; return r; }
    if (IB(t + 0x10) & 0x30) { r.zf = false; return r; }
    if (!P.overlaps_window({ h: r.h, d: r.d }).cf) { r.cf = false; return r; }
    M[0x97B5] = 0;
    r.e = 0x1C; r.a = M[t + 0x1C];
    if (r.a < 0x23) {
      let src;
      if (r.a === 0x19) src = 0x5ED6; else if (r.a === 0x1A) src = 0x5EDA; else return r;
      ST(t + 0x10, IB(t + 0x10) & 0x7F);
      M[t + 0x0A] = M[src]; M[t + 0x0B] = M[src + 1]; M[t + 0x1C] = M[src + 2];
      ST(0x8454, 6);
      return blowEnds(r, o);
    }
    if (r.a >= 0x25 && r.a < 0x2A) {
      M[0x97B5] = r.a;
      if (r.h === 0x5D) { r.zf = true; return r; }
      if (M[t + 0x1C] !== 0x25) P.sparkle({});
    }
    r.l = 0x13; r.a = M[o + 0x13];
    if (!r.a) r.a = M[0x69E1];
    r.c = r.a;
    r.a = M[t + 0x13];
    if (!r.a) { r.zf = true; return r; }
    r.a = (r.a - r.c) & 255; M[t + 0x13] = r.a;
    if (((r.a - 1) & 255) & 0x80) {
      P.enemy_dies(r);
      ST(t + 0x10, IB(t + 0x10) | 0x20);
      return blowEnds(r, o);
    }
    ST(0x8454, 0x0C);
    if (M[t + 8]) ST(t + 0x10, IB(t + 0x10) | 0x10);
    return blowEnds(r, o);
  });
  const blowEnds = (r, o) => {
    M[o + 2] &= ~0x10 & 255;
    r.l = 0x1C; r.a = M[o + 0x1C];
    if (r.a === 0x41) { r.zf = true; return r; }
    r.skip = 1;
    if (r.a === 0x24) { r.zf = true; return r; }
    return P.kill_object(r);
  };
  // enemy_dies ($97A8): the enemy at D dies: one that was a Medusa-type (the note at $97B5)
  // clears $9A59 (no Medusa-type out) and, with another of type $2A about, that one dies and the
  // door opens (door_clear, effect 3); with none, Havok is beaten: the game is won ($6652 1),
  // $CA points for each life left, effect 4. Any other gives effect 2. Its points (its $0B) are
  // added (add_score) and printed.
  P.def(0x97A8, 'enemy_dies', r => {
    const keep = { iy: r.iy, d: r.d, e: 0, h: r.h, l: r.l, b: r.b, c: r.c };
    r.iy = r.d << 8;
    let e = 2;
    if (M[0x97B5]) {
      M[0x9A59] = 0;
      let h = 0x5D, found = 0;
      for (let b = 10; b; b--, h++) if (M[h << 8 | 0x1C] === 0x2A) { found = h; break; }
      if (found) {
        P.kill_object({ h: found });
        P.door_clear({});
        e = 3;
      } else {
        ST(0x6652, 1);
        for (let n = M[0x664D] & 0x0F; n; n--) P.add_score({ e: 0xCA, iy: r.iy });
        e = 4;
      }
    }
    ST(0x8454, e);
    P.add_score({ e: M[(keep.d << 8) + 0x0B], iy: r.iy });
    P.print_panel_texts({});
    r.iy = keep.iy; r.d = keep.d; r.h = keep.h; r.l = 0x20; r.b = keep.b; r.c = keep.c; r.e = 0x10;
    return r;
  });
  // hiro_touch ($9801): an object meets Hiro (his box one row lower for the test) when Hiro is
  // not mid-blow (or it is type $2D). Types below $23 are things to pick up (pick_up). Unless
  // the shield is up or he is already hurt: types $37-$3D are crushers and traps that catch him
  // where his line less theirs matches their $11 or $12 (held_touch's bit 2 of $10); $23-$34
  // knock him back $18 lines, or $2F when it hit him from behind; $35-$36 the same, $36 only from
  // its $32 frame $0D on. He loses 4 of his energy (8 to type $2D, lose_energy) and is hurt.
  P.def(0x9801, 'hiro_touch', r => {
    const o = r.h << 8;
    r.l = 0x1C; r.a = M[o + 0x1C];
    if (r.a !== 0x2D) { r.a = M[0x5D34]; if (r.a) { r.zf = false; return r; } }
    r.d = 0x5D; r.e = 0x2C;
    r.c = M[0x5D2C]; M[0x5D2C] = (r.c + 1) & 255;
    const hit = P.overlaps_window({ h: r.h, d: 0x5D }).cf;
    M[0x5D2C] = r.c; r.a = r.c;
    if (!hit) { r.cf = false; return r; }
    r.l = 0x1C; r.a = M[o + 0x1C];
    if (r.a < 0x23) return P.pick_up(r);
    if (IB(0x6651)) { r.zf = false; return r; }
    r.e = 0x10;
    if (IB(0x5D10) & 0x10) { r.zf = false; return r; }
    r.a = M[o + 0x1C];
    if (r.a >= 0x3E) { r.cf = false; return r; }
    if (r.a >= 0x37) {
      ST(o + 0x10, IB(o + 0x10) | 8); ST(0x5D10, IB(0x5D10) | 8);
      r.a = (M[0x5D00] - M[o]) & 255;
      if (r.a === M[o + 0x11] || r.a === M[o + 0x12]) ST(o + 0x10, IB(o + 0x10) | 4);
      return r;
    }
    let k;
    if (r.a < 0x35) k = ((M[0x5D1B] ^ M[o + 0x1B]) & 0x80) ? 0x18 : 0x2F;
    else {
      if (r.a === 0x36 && M[o + 0x32] < 0x0D) { r.cf = true; return r; }
      k = 0x18;
    }
    M[0x69DC] = k;
    ST(0x8454, M[0x987C]);
    r.a = M[o + 0x1C] === 0x2D ? 8 : 4;
    P.lose_energy(r);
    const a = M[0x5D30] & 7;
    if (a) { M[0x5D30] = a; M[0x5D02] = 3; return r; }
    ST(0x5D10, IB(0x5D10) | 0x10);
    return r;
  });
  // held_touch ($9854): a trap holding Hiro (bit 2 of $10) touches again; the bit is cleared and,
  // when it was set by this touch, Hiro is hurt as by any other.
  P.def(0x9854, 'held_touch', r => {
    const o = r.h << 8;
    ST(o + 0x10, IB(o + 0x10) & ~4 & 255);
    P.hiro_touch(r);
    r.l = 0x10;
    const was = IB(o + 0x10) & 4;
    ST(o + 0x10, IB(o + 0x10) & ~4 & 255);
    if (!was) { r.zf = true; return r; }
    return hurtHiro(r, o);
  });
  const hurtHiro = (r, o) => {
    const k = ((M[0x5D1B] ^ M[o + 0x1B]) & 0x80) ? 0x18 : 0x2F;
    M[0x69DC] = k;
    ST(0x8454, M[0x987C]);
    r.a = M[o + 0x1C] === 0x2D ? 8 : 4;
    P.lose_energy(r);
    const a = M[0x5D30] & 7;
    if (a) { M[0x5D30] = a; M[0x5D02] = 3; return r; }
    ST(0x5D10, IB(0x5D10) | 0x10);
    return r;
  };
  // pick_up ($98AD): what Hiro picked up goes (kill_object), its reward (reward), the panel
  // printed.
  P.def(0x98AD, 'pick_up', r => {
    P.kill_object(r);
    P.reward(r);
    return P.print_panel_texts({});
  });
  // reward ($98B6): by the type picked up (effect 8): below 7 points (its template's second
  // byte); 7-$10 a letter of EXTRA or BONUS (letter); $11-$17 a weapon: its two characters on the
  // panel ($6671), its number ($664B) and 16 throws ($6649, none for bare hands); $18 a piece of
  // the Fireblade (blade_piece), which ends there until the sixteenth, when the Fireblade is the
  // weapon; $19 the meter's least up 2 (to $10); $1A its rate up 1 (to 3); $1B 16 more throws, or
  // $82 points with bare hands; $1C the meter's least back to 0 and $1D its rate back to 1 (each
  // $8E points); $1E full energy; $1F the shield for $355.
  P.def(0x98B6, 'reward', r => {
    ST(0x8454, 8);
    const t = r.a;
    let hl = (P.w(0x7200 + (((t & 0x7F) << 1) & 255)) + 1) & 0xFFFF;
    if (t < 7) return P.add_score({ e: M[hl], iy: r.iy });
    if (t < 0x11) return P.letter({ hl });
    if (t < 0x19) {
      if (M[hl]) { if (P.blade_piece({ a: M[hl], hl, iy: r.iy }).out) return r; }
      return P.set_weapon({ hl: hl + 1 });
    }
    switch (t) {
      case 0x19: { const a = M[0x6647] + 2; if (a >= 0x11) return r; M[0x6647] = a; ST(0x6645, a); return r; }
      case 0x1A: { const a = M[0x6644] + 1; if (a >= 4) return r; M[0x6644] = a; return r; }
      case 0x1B: if (M[0x664B]) { M[0x6649] = 0x10; return r; } return P.add_score({ e: 0x82, iy: r.iy });
      case 0x1C: M[0x6647] = 0; ST(0x6645, 0); return P.add_score({ e: 0x8E, iy: r.iy });
      case 0x1D: M[0x6644] = 1; return P.add_score({ e: 0x8E, iy: r.iy });
      case 0x1E: M[0x6642] = 0x20; return r;
      case 0x1F: return P.shield({ b: 0x03, c: 0x55 });
      default: return P.add_score({ e: M[hl], iy: r.iy });
    }
  });
  // set_weapon ($98F3): the weapon at HL taken: its frame set and the next ($6671, $6672), its
  // power ($664B) and its bar full ($6649 $10; 0 for the fists, which have none).
  P.def(0x98F3, 'set_weapon', r => {
    const a = M[r.hl];
    M[0x6671] = a; M[0x6672] = (a + 1) & 255;
    const w = M[(r.hl + 1) & 0xFFFF];
    M[0x664B] = w;
    M[0x6649] = w ? 0x10 : 0;
    return { a: M[0x6649], hl: (r.hl + 1) & 0xFFFF, de: 0x6672 };
  });
  // blade_piece ($9908): a piece of the Fireblade: its points (entry A), a sparkle, and the count
  // of pieces ($664E) one more: only at 16 (bit 4) does Hiro take the Fireblade ($C6 more
  // points); before that the reward ends here (out).
  P.def(0x9908, 'blade_piece', r => {
    P.add_score({ e: r.a, iy: r.iy });
    P.sparkle({});
    M[0x664E] = (M[0x664E] + 1) & 255;
    if (!(M[0x664E] & 0x10)) return { out: true };
    P.add_score({ e: 0xC6, iy: r.iy });
    return {};
  });
  // letter ($9997): a letter of EXTRA or BONUS lit on the panel (attribute $47 at $5A00 + its
  // template's fourth byte); EXTRA all lit (as at $5C3D) turns to the finished colours ($5C38)
  // for a life more and message 1; BONUS, message 2 and $C2 points.
  P.def(0x9997, 'letter', r => {
    let hl = (r.hl + 2) & 0xFFFF;
    M[0x5A00 | M[hl]] = 0x47;
    const same = de => { for (let k = 0; k < 5; k++) if (M[de + k] !== M[0x5C3D + k]) return false; return true; };
    if (same(0x5AE9)) {
      for (let k = 0; k < 5; k++) M[0x5AE9 + k] = M[0x5C38 + k];
      ST(0x79FF, 1);
      M[0x664D] = daa(1, M[0x664D], 0, false).a;
      return P.bcd_text({ hl: 0x664D, de: 0x6664, b: 1 });
    }
    if (!same(0x5AF2)) return r;
    for (let k = 0; k < 5; k++) M[0x5AF2 + k] = M[0x5C38 + k];
    M[0x79FF] = 2;
    return P.add_score({ e: 0xC2, iy: r.iy });
  });
  // shield ($9962): the flashing shield (type $48, slot $65) at Hiro's place eight pixels on,
  // or where it is already; it lasts BC frames; $6651 says it is up. shield_again ($995C) with
  // the time left in its $1E.
  P.def(0x995C, 'shield_again', () => P.shield({ c: M[0x651E], b: M[0x651F] }));
  P.def(0x9962, 'shield', r => {
    let c = M[0x6500], b = M[0x6501];
    if (!(M[0x6502] & 1)) { c = M[0x5D00]; b = (M[0x5D01] + 8) & 255; }
    const s = P.spawn({ a: 0x48, b, c, h: 0x65, de: 0x6594 });
    ST(0x6651, s.a);
    return P.word_timer({ h: 0x65, b: r.b, c: r.c });
  });
  // add_score ($99E7): the points of entry E in the table at $5D00 (a byte kept at the scorer's
  // $39, then three BCD bytes) added to the score at $6653-$6656 and written out at $665B.
  P.def(0x99E7, 'add_score', r => {
    let e = r.e;
    const first = M[0x5D00 | e];
    e = (e + 3) & 255;
    M[(r.iy + 0x39) & 0xFFFF] = first;
    let c = 0, hl = 0x6656;
    for (let b = 3; b; b--) {
      const d = daa(M[0x5D00 | e], M[hl], c, false);
      M[hl] = d.a; c = d.cf ? 1 : 0;
      hl--; e = (e - 1) & 255;
    }
    M[hl] = daa(0, M[hl], c, false).a;
    return P.bcd_text({ hl: 0x6653, de: 0x665B, b: 4 });
  });
  // bcd_text ($9A11): B BCD bytes from HL written out as digits at DE.
  P.def(0x9A11, 'bcd_text', r => {
    let hl = r.hl, de = r.de;
    for (let b = r.b; b; b--) {
      M[de++] = ((M[hl] >> 4) & 0x0F) + 0x30;
      M[de++] = (M[hl] & 0x0F) + 0x30;
      hl++;
    }
    return { hl, de, b: 0 };
  });

  // template_of ($A652): the template of object type A (the word at $7200 + 2A).
  P.def(0xA652, 'template_of', r => ({ de: P.w(0x7200 + (((r.a & 0x7F) << 1) & 255)), a: r.a & 0x7F }));
  // spawn ($A65D): an object of type A made at page H from the template at DE, at line C and
  // pixel B: its $1C-$41 cleared, the template's 18 bytes to $03-$14, the frame set its last
  // byte names (frame_set_copy), frame time and facing 1, status 1 ($81 for type $2A); a
  // Medusa-type ($25-$29) is noted at $9A59 as out in the room. DE the object's $1C.
  P.def(0xA65D, 'spawn', r => {
    const o = r.h << 8;
    M[o] = r.c; M[o + 1] = r.b;
    for (let l = 0x1C; l < 0x42; l++) { if (l >= 0x1D && l <= 0x1F) ST(o + l, 0); else M[o + l] = 0; }
    for (let k = 0; k < 18; k++) M[o + 3 + k] = M[(r.de + k) & 0xFFFF];
    const fs = M[(r.de + 17) & 0xFFFF];
    P.frame_set_copy({ a: fs, de: o + 0x15 });
    M[o + 0x1A] = 1; M[o + 0x1B] = 1;
    M[o + 0x3C] = M[o + 0x14];
    M[o + 2] = r.a === 0x2A ? 0x81 : 1;
    M[o + 0x1C] = r.a;
    if (r.a >= 0x25 && r.a < 0x2A) M[0x9A59] = r.a;
    return { a: r.a, de: o + 0x1C, d: r.h, e: 0x1C, h: (r.de + 17) >> 8, l: (r.de + 17) & 255 };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
