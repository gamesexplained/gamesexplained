// Level 8's aliens ($EEEC-$F12C), the last level and its boss: the level's moving routines
// ($C4C0) and after-routines ($C4C2). Each takes the registers move_alien leaves in P.R (b row,
// c column, de the path, a' the sprite, carry when the alien was destroyed, zero when it was not
// hit) and returns the address the game goes on to. The level keeps three variables in its code:
// the last side an alien came from ($EF8E) and two attack entries ($EF8F, $EFC2) it fills in.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G['level-8'] = function (P) {
  const M = P.M, w = P.w, setw = P.setw, R = P.R;
  const phase = () => M[0x7A89] & 1;
  const drop = l => P.drop_powerup(l, 0xF0B7, 0xF0EC);
  // next_byte ($F11A): the byte after ($7ACD), which moves on (the random walk through the ROM)
  const nextByte = () => { const hl = (w(0x7ACD) + 1) & 0xFFFF; setw(0x7ACD, hl); R.sethl(hl); return P.readAt(hl); };
  // the place along the map's scroll: $7A84 (the column of the map), $7A83 and $7A82
  const at = (c, b, a) => M[0x7A84] === c && M[0x7A83] === b && M[0x7A82] === a;
  P.LEVELS[8] = {
    0xEEEC: () => (R.cf ? 0x9195 : 0x9168),
    0xEEF2: () => (R.cf ? 0x9195 : 0xEEF5),
    // moved every other pass: on odd passes alien_place keeps the moved place and draws it there; on
    // even passes alien_draw draws it at the moved place without keeping it
    0xEEF5: () => (phase() ? 0x9168 : 0x916E),
    0xEF00: () => (R.cf ? 0x9195 : 0xEEF5),
    // the boss's mouth: at map column $36 (with $7A82 and $7A83 at 0) the four aliens in slots
    // 20-23 are replaced by the ones in the entry at $EFC2; every sixteenth pass an alien comes
    // at the ship from one of four sides, never the side before
    0xEF05: () => {
      if (M[0x7A84] === 0x36 && !((M[0x7A83] + M[0x7A82]) & 255)) {
        for (let ix = 0x85AC, n = 4; n; n--, ix += 9) {
          M[ix] = 0;
          M[0xEFC3] = M[ix + 3]; M[0xEFC4] = M[ix + 4];
          P.spawn_alien(0xEFC2);
        }
      }
      return 0xEF17;
    },
    0xEF17: () => {
      if (M[0x7A89] & 0x0F) return 0x9168;
      let e = (M[0x7AA1] + 1) & 255, d = M[0x7AA2];
      let side = nextByte() & 3;
      if (side === M[0xEF8E]) side = (side + 1) & 3;
      M[0xEF8E] = side;
      let kind;
      if (side === 3) { e = (e + d - 2) & 255; d = 0x12; kind = 7; }
      else if (side === 2) { e = (e - d + 1) & 255; d = 0x12; kind = 8; }
      else if (side === 1) { e = (e + d - 4) & 255; d = 2; kind = 9; }
      else { e = (e - d + 2) & 255; d = 2; kind = 0x0A; }
      M[0xEF8F] = kind; M[0xEF90] = e; M[0xEF91] = d;
      let r = P.random_byte() & 3;
      if (r === 3) r = 1;
      M[0xEF8F] = (M[0xEF8F] + r * 4) & 255;
      P.spawn_alien(0xEF8F);
      return 0x9168;
    },
    // homing: a step towards the ship's row and column
    0xEFC5: () => {
      const sb = M[0x7AA2], sc = M[0x7AA1];
      if (sb !== R.b) R.b = (R.b + (sb < R.b ? -1 : 1)) & 255;
      if (sc !== R.c) R.c = (R.c + (sc < R.c ? -1 : 1)) & 255;
      return 0x9168;
    },
    // drawn in the colour its routine number says ($42, $43, $44 or, for 5, $42)
    0xEFE0: () => {
      let a = M[R.iy + 5] & 0x0F;
      if (a === 5) a = 0x0A;
      M[0x8EB1] = ((a - 8) & 255) | 0x40;
      return 0x9168;
    },
    // once on its second path (IY+8, the number of its next path, is 2) the stars go out and
    // three sounds start, and IY+8 moves on to 3, so it skips its third path; it flashes
    0xEFF5: () => {
      if (M[R.iy + 8] === 2) {
        M[R.iy + 8]++;
        P.stars_off();
        P.play_effect(0x1F81); P.play_effect(0x2041); P.play_effect(0x2181);
      }
      let a = M[0x7A89] & 7;
      if (a < 2) a = (a & 1) + 6;
      M[0x8EB1] = (a + 0x40) & 255;
      return 0x9168;
    },
    0xF029: () => {
      if (at(0x20, 1, 1)) P.clear_map_block(R.b, R.c, 0x0205);
      return 0xEEF5;
    },
    // the boss's eye: each hit that destroys it gives it its hit points back ($3E) and counts at
    // $7DF9; it flashes on even passes when not hit, and its lower part (sprite $29) is drawn four
    // rows down
    0xF04A: () => {
      if (R.cf) { M[R.iy] = 0x3E; M[0x7DF9] = (M[0x7DF9] + 1) & 255; }
      if (R.cf || !R.zf) { if (!phase()) M[0x8EB1] = 0x44; }
      const s = P.level_sprite(0x29);
      P.draw_sprite((R.b + 4) & 255, R.c, s.de, s.hl);
      return 0xEEF5;
    },
    // at ten hits the boss is destroyed: the attack table moves on to $E82C at map column $3D,
    // every alien is cleared, and it scores 10,500
    0xF07F: () => {
      if (M[0x7DF9] !== 0x0A) return 0xF0B7;
      P.boss_killed();
      setw(0x7A90, 0xE82C);
      M[0x7A84] = 0x3D;
      P.fill_zero(0x8501, 0xFC);
      P.add_score(1, 5);
      P.add_score(5, 4);
      R.setde(P.de_after_score(0x0504));
      return 0x9195;
    },
    0xF0AD: () => { M[R.iy] = 0x3E; return 0x9168; },
    0xF0B4: () => 0x91A5,
    // the path moves on every other pass
    0xF0B7: () => (phase() ? 0x91A5 : 0x91B1),
    0xF0C2: () => { M[0x8EB1] = 0; return 0x91A5; },
    0xF0C9: () => { M[0x8EB1] = 0; return 0xF0B7; },
    0xF0CF: () => drop(8), 0xF0D3: () => drop(9), 0xF0D7: () => drop(3), 0xF0DB: () => drop(4),
    0xF0DF: () => drop(5), 0xF0E3: () => drop(6), 0xF0E7: () => drop(7),
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
