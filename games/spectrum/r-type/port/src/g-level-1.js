// Level 1's aliens ($F3A5-$F7E9), with the boss and its tail: the level's moving routines
// ($C4C0) and after-routines ($C4C2). Each takes the registers move_alien leaves in P.R (b row,
// c column, de the path, a' the sprite, carry when the alien was destroyed, zero when it was not
// hit) and returns the address the game goes on to. The level keeps attack entries in its code
// ($F5E5, $F6E7, $F725), the boss's tail's shape (the moves at $F7EA: seven bytes a pose, two
// moves a byte) and two operands it writes into its own code ($F66B, $F6DA).
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G['level-1'] = function (P) {
  const M = P.M, w = P.w, setw = P.setw, R = P.R;
  const phase = () => M[0x7A89] & 1;
  const drop = l => P.drop_powerup(l, 0x91A5, 0xF77C, 0xF745);
  const sprite = a => { R.a = a; R.ex(); };
  const addSprite = n => { R.a2 = (R.a2 + n) & 255; };
  // with the scroll ($F7CA): a column left every eighth pass, except at map columns $6B-$73,
  // where the boss stands
  const scroll = () => {
    const a = M[0x7A84];
    if (a < 0x74 && a >= 0x6B) return;
    if (M[0x7A89] & 7) return;
    R.c = (R.c - 1) & 255; M[R.iy + 3] = R.c;
  };
  // the explosions drawn before the aliens ($8656), so that they cover them (a sprite is drawn only
  // in cells the character map still has empty), or after ($866B): the main loop's CALL $C40E
  // written at one place and NOPs at the other
  const explosionsAt = (call, nops) => {
    M[call] = 0xCD; M[call + 1] = 0x0E; M[call + 2] = 0xC4;
    M[nops] = 0; M[nops + 1] = 0; M[nops + 2] = 0;
  };
  // the explosion in a slot at hl ($F53B), if it holds an alien, a column left of it
  const blast = hl => {
    if (!M[hl]) return;
    M[hl] = 0;
    R.c = (M[hl + 3] - 1) & 255; R.b = M[hl + 4];
    M[0x7ACF] = R.c; M[0x7AD0] = R.b;
    P.explosion_start(P.explosion_slot().hl);
  };
  const toShipRow = () => {
    const l = (R.b + 2) & 255, s = M[0x7AA2];
    if (s !== l) R.b = (R.b + (s < l ? -1 : 1)) & 255;
  };
  P.LEVELS[1] = {
    0xF3A5: () => (R.cf ? 0x9195 : 0x9168),
    0xF3AB: () => (R.cf ? 0x9195 : 0xF3AE),
    // moved every other pass: on odd passes alien_place keeps the moved place and draws it there; on
    // even passes alien_draw draws it at the moved place without keeping it
    0xF3AE: () => (phase() ? 0x9168 : 0x916E),
    0xF3B9: () => (R.cf ? 0x9195 : 0xF3AE),
    // the boss's parts: each destroyed has its explosion moved a column left (byte +1 of the
    // explosion record just started, at ($7AD1), is its column) and counts at $7DFA; at four the
    // map goes on to column $73 and the attack table to $EC97
    0xF3BE: () => {
      scroll();
      if (!R.cf) return 0x9168;
      const hl = (w(0x7AD1) & 0xFF00) | ((w(0x7AD1) + 1) & 255);
      M[hl] = (M[hl] - 1) & 255;
      const n = M[0x7DFA] = (M[0x7DFA] + 1) & 255;
      if (n !== 4) return 0x9195;
      M[0x7A84] = 0x73;
      setw(0x7A90, 0xEC97);
      return 0x9195;
    },
    // the boss's heart: destroyed while the boss is right of the slot at $8555, it is marked 2;
    // left of it, the boss's death starts ($7DF9 = $1A, scoring 1,500, the explosions drawn
    // before the aliens, so that they cover the boss) and each pass an explosion goes off until $7DF9 counts down to the
    // alien's own number. Its sprite is three on from the path's.
    0xF3E3: () => {
      if (R.cf) {
        if (M[0x8555] < M[R.iy + 3]) {
          M[0x7DF9] = 0x1A;
          M[R.iy] = 0x3F;
          explosionsAt(0x8656, 0x866B);
          P.add_score(1, 4);
          P.add_score(5, 3);
          return dying();
        }
        M[R.iy] = 2;
        M[w(0x7AD1)] = 0;
      }
      const a = M[0x7DF9];
      if (a && a !== 7) M[0x7DF9] = a - 1;
      addSprite(3);
      return 0xF408;
    },
    0xF408: () => {
      const a = M[0x7DF9];
      if (a === 7) { explosionsAt(0x866B, 0x8656); return blink(); }
      if (a) return dying();
      return 0xF417;
    },
    0xF417: () => {
      if (!M[0x85D8] || ((M[0x7A89] + 1) & 7)) return 0xF3AE;
      R.c = (R.c - 1) & 255;
      return 0xF3AE;
    },
    // a part that gets in the way: every eighth pass a block of the map round it is cleared and
    // coloured, its characters marked as the boss's ($DC up), drawn straight to the screen, as
    // sprite $45 when in line with the ship's nose and $44 else; destroyed, its explosion is
    // moved a column left (byte +1 of the record at ($7AD1) is the explosion's column)
    0xF468: () => {
      if (R.cf) {
        P.clear_map_block(R.b, R.c, 0x0203);
        R.c = (R.c - 1) & 255;
        const hl = (w(0x7AD1) & 0xFF00) | ((w(0x7AD1) + 1) & 255);
        M[hl] = (M[hl] - 1) & 255;
        sprite(0x46);
        return 0x9168;
      }
      if (M[0x7A89] & 7) { M[R.iy + 3] = R.c; M[R.iy + 4] = R.b; return 0x9195; }
      if (!M[R.iy + 3]) { M[R.iy] = 0; return 0x91B1; }
      P.set_sprite_clip(0x20);
      P.colour_block(R.b, (R.c - 1) & 255, 0x0201, 0x46);
      P.clear_map_block(R.b, R.c, 0x0202);
      M[0x7A9C] = ((M[0x7A9C] & 0x1F) + 0xDC) & 255;
      P.draw_to_screen();
      sprite(0x44);
      const a = (M[0x7AA1] + 1) & 255;
      if (a === R.c) { R.a = 0x45; R.ex(); R.a = M[R.de()]; }
      else { R.a = M[R.de()]; if (a >= R.c) R.a = (R.a + 1) & 255; }
      M[R.iy + 3] = R.c; M[R.iy + 4] = R.b;
      return 0x916F;
    },
    // at its first step, a sound; the sound is marked as played by moving on the number of the
    // alien's next path (IY+8, 1 to 2), so the alien skips its second path: types 9 and 21 run
    // the path at $F219 three times where their records list it four times
    0xF4D8: () => {
      if (M[R.iy + 8] !== 1) return 0x9168;
      M[R.iy + 8]++;
      P.play_effect(0x0941);
      return 0x9168;
    },
    // the boss's body, marked $9C (the flashing value shots pass): at map column $73, on the
    // sixteenth of every 32 passes, the four aliens in slots 20-23 explode; past it the alien in
    // slot 2 moves a column left every eighth pass
    0xF4EC: () => {
      M[0x7A9C] = 0x9C;
      scroll();
      const col = M[0x7A84];
      if (col === 0x73 && (M[0x7A89] & 0x1F) === 0x10) {
        const b = R.b, c = R.c;
        for (let hl = 0x85AC, n = 0; n < 4; n++, hl += 9) blast(hl);
        R.b = b; R.c = c;
      } else if (col > 0x73 && !(M[0x7A89] & 7)) M[0x850D] = (M[0x850D] - 1) & 255;
      return (M[0x7A89] & 7) ? 0x91B1 : 0x9168;
    },
    // the boss's tail: fourteen segments (sprite $39) laid from its column by the moves of the
    // pose for this pass, marked $80; with the slot 2 alien (the heart) gone, the boss is destroyed
    0xF559: () => {
      scroll();
      const pose = (M[0x7A89] >> 1) & 0x0F;
      let hl = 0xF7EA + 7 * pose;
      M[0x7A9C] = 0x80;
      R.b = 0x0F; R.c = M[R.iy + 3];
      for (let k = 0x0E; k; k--) {
        let a;
        if (!(k & 1)) a = M[hl] & 0x0F;
        else { a = (M[hl] >> 4) & 0x0F; hl++; }
        const m = P.move_by_step(a, R.b, R.c);
        R.b = m.b; R.c = m.c;
        const s = P.level_sprite(0x39);
        P.draw_sprite(R.b, R.c, s.de, s.hl);
      }
      if (M[0x850A]) return 0x91B1;
      P.boss_killed();
      P.add_score(3, 4);
      return 0x91B1;
    },
    // homes in on the ship's row on odd steps; at its sixth step it sends an alien from the entry
    // at $F5E5 a row below
    0xF5AD: () => {
      if (R.cf) return 0x9195;
      const k = M[R.iy + 8];
      if (k === 6) {
        M[0xF5E7] = (R.b + 1) & 255;
        P.spawn_alien(0xF5E5);
        P.play_effect(0x0941);
        return 0x9168;
      }
      if (k & 1) toShipRow();
      return 0x9168;
    },
    0xF5E8: () => { R.c = (R.c - 1) & 255; return 0x9168; },
    // faces the ship, and on odd steps of its path moves a place towards it when the place two
    // beyond is empty
    0xF5EC: () => {
      if (R.cf) return 0x9195;
      const l = M[0x7AA1] >= R.c ? 1 : 0;
      R.l = l; M[R.de()] = (M[R.de()] & 0xFE) | l;
      if (!(M[R.iy + 8] & 1)) return 0xF3AE;
      let b = R.b, c = R.c, h = (b + 1) & 255, ll = (c + 1) & 255;
      if (M[0x7AA2] < h) { b = (b - 1) & 255; h = (h - 2) & 255; } else { b = (b + 1) & 255; h = (h + 2) & 255; }
      if (M[0x7AA1] < ll) { c = (c - 1) & 255; ll = (ll - 2) & 255; } else { c = (c + 1) & 255; ll = (ll + 2) & 255; }
      if (!P.map_cell(h, ll).a) { R.sethl(R.b << 8 | R.c); R.b = b; R.c = c; }
      else R.sethl(b << 8 | c);
      return 0x9168;
    },
    // the big walker: from its ninth step it follows the ship's row and every sixteenth pass
    // fires its bullet ($83D1, of the kind written at $F66B); sprite $2B at row $0D turns its
    // gun to the ship and draws it; every 32 passes it sends four aliens ($26-$29) in a row
    0xF63D: () => {
      if (R.cf) return 0x9195;
      if (M[R.iy + 8] >= 9) {
        toShipRow();
        if (!(M[0x7A89] & 0x0F)) {
          P.play_effect(0x1281);
          if (!M[0x83D1]) { M[0x83D1] = M[0xF66B]; M[0x83D2] = (R.c + 1) & 255; M[0x83D3] = (R.b + 2) & 255; }
        }
      }
      if (R.a2 === 0x2B && M[R.iy + 4] === 0x0D) gun();
      return send();
    },
    // sprite $19: every fourth pass an alien from the entry at $F725, a column to the side it
    // faces, of one of two kinds by the refresh register
    0xF6EA: () => {
      if (R.a2 !== 0x19 || (M[0x7A89] & 3)) return 0xF3AE;
      M[0xF727] = R.b; M[0xF726] = R.c;
      let a;
      if (M[R.de()] & 1) { M[0xF726] = (M[0xF726] - 1) & 255; a = (P.readR() & 1) + 0x24; }
      else { M[0xF726] = (M[0xF726] + 1) & 255; a = (P.readR() & 1) + 0x22; }
      M[0xF725] = a;
      P.spawn_alien(0xF725);
      P.play_effect(0x1121);
      return 0xF3AE;
    },
    // run into background or an egg, or onto the boss's body ($9C), it explodes
    0xF728: () => {
      const a = P.map_cell(R.b, R.c).a;
      if (a < 0xFA && a !== 0x9C) return 0xF3AE;
      M[R.iy] = 0;
      M[0x7ACF] = R.c; M[0x7AD0] = R.b;
      P.explode_alien(R.de());
      return 0x91B1;
    },
    0xF742: () => 0x91A5,
    // the path moves on every other pass
    0xF745: () => (phase() ? 0x91A5 : 0x91B1),
    0xF750: () => { P.draw_to_back(); return 0xF745; },
    0xF755: () => { P.draw_to_back(); P.set_sprite_clip(0x1F); return 0x91A5; },
    0xF75F: () => drop(8), 0xF763: () => drop(9), 0xF767: () => drop(3), 0xF76B: () => drop(4),
    0xF76F: () => drop(5), 0xF773: () => drop(6), 0xF777: () => drop(7),
  };
  // the heart dying ($F447): while $7DF9 is below the alien's number, an explosion a column left,
  // and the heart drawn as sprite $10 with its hit points back
  const dying = () => {
    if (M[0x7DF9] >= (M[0x7A9C] & 0x1F)) return 0xF417;
    M[0x7ACF] = (R.c - 1) & 255; M[0x7AD0] = R.b;
    P.explode_alien(R.de());
    return blink();
  };
  const blink = () => { sprite(0x10); M[R.iy] = 0x3F; return 0xF417; };
  // the gun ($F6A4): turned to face the ship (bit 0 of the step, the bullet's kind $B4 or $B8
  // written at $F66B, the drawer at $F6DA) and drawn a row down, sprite $2F or $30 by the pass
  const gun = () => {
    const b = R.b, c0 = R.c, de = R.de();
    M[de] &= 0xFE;
    let bb = (b + 1) & 255, c = c0;
    const e = (c + 3) & 255;
    if (((M[0x7AA1] + 1) & 255) >= e) { M[de] |= 1; M[0xF66B] = 0xB8; setw(0xF6DA, 0x8D65); }
    else { c = (c + 4) & 255; M[0xF66B] = 0xB4; setw(0xF6DA, 0x8CFD); }
    const s = P.level_sprite(phase() + 0x2F);
    P.callPlain(w(0xF6DA), bb, c, s.de, s.hl);
  };
  // every 32 passes, four aliens ($26-$29) from the entry at $F6E7 in a row from its place
  const send = () => {
    if (M[0x7A89] & 0x1F) return 0xF3AE;
    for (let a = 0x26, c = R.c; a !== 0x2A; a++, c = (c + 1) & 255) {
      M[0xF6E9] = R.b; M[0xF6E8] = c; M[0xF6E7] = a;
      P.spawn_alien(0xF6E7);
    }
    return 0xF3AE;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
