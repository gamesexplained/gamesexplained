// Level 7's aliens ($F4EF-$F771): the level's moving routines ($C4C0) and after-routines ($C4C2).
// Each takes the registers move_alien leaves in P.R (b row, c column, de the path, a' the sprite,
// carry when the alien was destroyed, zero when it was not hit) and returns the address the game
// goes on to. The level keeps three attack entries in its code ($F526, $F56D, $F6F9) and fills in
// their places before it starts an alien from one.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G['level-7'] = function (P) {
  const M = P.M, w = P.w, setw = P.setw, R = P.R;
  const phase = () => M[0x7A89] & 1;
  const drop = l => P.drop_powerup(l, 0x91A5, 0xF73A, 0xF6FF);
  // a second sprite drawn at (b + db, c + dc), the registers kept
  const second = (a, db, dc) => { const s = P.level_sprite(a); P.draw_sprite((R.b + db) & 255, (R.c + dc) & 255, s.de, s.hl); };
  // which way the ship is: bit 0 of the path's step set when the ship is not left of column c + k
  const face = k => { const l = ((M[0x7AA1] + k) & 255) >= R.c ? 1 : 0; R.l = l; M[R.de()] = (M[R.de()] & 0xFE) | l; };
  P.LEVELS[7] = {
    0xF4EF: () => (R.cf ? 0x9195 : 0x9168),
    0xF4F5: () => (R.cf ? 0x9195 : 0xF4F8),
    // moved every other pass: on odd passes alien_place keeps the moved place and draws it there; on
    // even passes alien_draw draws it at the moved place without keeping it
    0xF4F8: () => (phase() ? 0x9168 : 0x916E),
    0xF503: () => (R.cf ? 0x9195 : 0xF4F8),
    // every sixteenth pass, an alien from the entry at $F526 two columns to its left
    0xF508: () => {
      if (R.cf) return 0x9195;
      if (M[0x7A89] & 0x0F) return 0xF4F8;
      M[0xF528] = M[R.iy + 4];
      M[0xF527] = (M[R.iy + 3] - 2) & 255;
      P.spawn_alien(0xF526);
      return 0xF4F8;
    },
    // at row $11, or destroyed, it ends; before map column $5D it leaves an alien of a random
    // kind from the entry at $F56D at its column, with a random move
    0xF529: () => {
      if (!R.cf && M[R.iy + 4] !== 0x11) return 0x9168;
      M[R.iy] = 0;
      if (M[0x7A84] >= 0x5D) return 0x9168;
      P.random_byte();
      const v = P.readAt(w(0x7ACD));
      M[0xF56F] = ((v & 7) + 0xF9) & 255;
      M[0xF56E] = M[R.iy + 3];
      let a = (v & 3) + 0x2A;
      if (a === 0x2D) a = (v & 0xC0) ? 0x2C : 0x2D;
      M[0xF56D] = a;
      P.spawn_alien(0xF56D);
      return 0x9195;
    },
    // the boss: each time it is destroyed it gets its hit points back ($3E) and counts at $7DFA;
    // the fourth time it explodes for good. Its second part (sprite $29) is drawn two columns
    // right, and it flashes white on even passes when hit.
    0xF570: () => {
      if (R.cf) {
        const n = M[0x7DFA] = (M[0x7DFA] + 1) & 255;
        if (n === 4) {
          M[0x8EB1] = 0;
          R.a = 0; R.ex();
          second(R.a, 0, 0);
          second(0x29, 0, 2);
          R.c = (R.c + 2) & 255;
          P.boss_killed();
          P.add_score(1, 4);
          return 0x91B1;
        }
        M[w(0x7AD1)] = 0;
        M[R.iy] = 0x3E;
        R.zf = ((n + 1) & 255) === 0;
      }
      if (!R.zf && !phase()) M[0x8EB1] = 0x47;
      second(0x29, 0, 2);
      return 0xF4F8;
    },
    // turned to face the ship; destroyed, it makes two explosions three rows apart
    0xF5D0: () => {
      if (!R.cf) { face(1); return 0x9168; }
      M[0x7ACF] = R.c; M[0x7AD0] = R.b;
      // the second is given the DE the first's score left
      const de = P.de_after_score(P.explode_alien(R.de()));
      M[0x7AD0] = (R.b + 3) & 255;
      P.explode_alien(de);
      return 0x91B1;
    },
    // a big alien: destroyed, it counts at $7DF9 and gets its hit points back; the sixth time two
    // explosions start (columns +6 and +3) and it scores 40,000. It flashes white on even passes
    // when hit, and is drawn as sprite $32 with a second part two rows down.
    0xF5FA: () => {
      if (R.cf) {
        const n = M[0x7DF9] = (M[0x7DF9] + 1) & 255;
        if (n === 6) {
          R.c = (R.c + 6) & 255;
          M[0x7ACF] = R.c; M[0x7AD0] = R.b;
          P.explosion_start(P.explosion_slot().hl);
          R.c = (M[0x7ACF] - 3) & 255; R.b = M[0x7AD0];
          M[0x7ACF] = R.c;
          P.explosion_start(P.explosion_slot().hl);
          P.add_score(4, 4);
          return 0x91B1;
        }
        M[w(0x7AD1)] = 0;
        M[R.iy] = 0x3E;
      } else if (!R.zf && !phase()) M[0x8EB1] = 0x47;
      second(0x32, 2, 0);
      R.a = R.a2; R.a2 = 0x32;
      return 0xF4F8;
    },
    0xF65C: () => {
      P.clear_map_block(R.b, R.c, 0x0206);
      P.draw_to_screen();
      M[0x7A9C] = 0xFF;
      return 0x9168;
    },
    // faces the ship, and on odd steps of its path moves a place towards it when the place two
    // beyond is empty
    0xF66D: () => {
      if (R.cf) return 0x9195;
      face(0);
      if (!(M[R.iy + 8] & 1)) return 0xF4F8;
      let b = R.b, c = R.c, h = (b + 1) & 255, l = (c + 1) & 255;
      if (M[0x7AA2] < h) { b = (b - 1) & 255; h = (h - 2) & 255; } else { b = (b + 1) & 255; h = (h + 2) & 255; }
      if (M[0x7AA1] < l) { c = (c - 1) & 255; l = (l - 2) & 255; } else { c = (c + 1) & 255; l = (l + 2) & 255; }
      if (!P.map_cell(h, l).a) { R.sethl(R.b << 8 | R.c); R.b = b; R.c = c; }
      else R.sethl(b << 8 | c);
      return 0x9168;
    },
    // sprite $1D: every fourth pass an alien from the entry at $F6F9, a column to the side it
    // faces, of one of two kinds by the refresh register
    0xF6BE: () => {
      if (R.a2 !== 0x1D || (M[0x7A89] & 3)) return 0xF4F8;
      M[0xF6FB] = R.b; M[0xF6FA] = R.c;
      let a;
      if (M[R.de()] & 1) { M[0xF6FA] = (M[0xF6FA] - 1) & 255; a = (P.readR() & 1) + 0x12; }
      else { M[0xF6FA] = (M[0xF6FA] + 1) & 255; a = (P.readR() & 1) + 0x10; }
      M[0xF6F9] = a;
      P.spawn_alien(0xF6F9);
      P.play_effect(0x1121);
      return 0xF4F8;
    },
    0xF6FC: () => 0x91A5,
    // the path moves on every other pass
    0xF6FF: () => (phase() ? 0x91A5 : 0x91B1),
    0xF70A: () => { M[0x8EB1] = 0; return 0xF6FF; },
    0xF710: () => { P.draw_to_back(); return 0x91A5; },
    0xF716: () => { M[0x8EB1] = 0; return 0x91A5; },
    0xF71D: () => drop(8), 0xF721: () => drop(9), 0xF725: () => drop(3), 0xF729: () => drop(4),
    0xF72D: () => drop(5), 0xF731: () => drop(6), 0xF735: () => drop(7),
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
