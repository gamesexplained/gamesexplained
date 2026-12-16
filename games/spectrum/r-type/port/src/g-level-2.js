// Level 2's aliens ($F4F3-$F6E4), with the boss, the snake-tailed Gomander's guard: the level's
// moving routines ($C4C0) and after-routines ($C4C2). Each takes the registers move_alien leaves in
// P.R (b row, c column, de the path, a' the sprite, carry when the alien was destroyed, zero when it
// was not hit) and returns the address the game goes on to.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G['level-2'] = function (P) {
  const M = P.M, w = P.w, R = P.R;
  const phase = () => M[0x7A89] & 1;
  const sprite = a => { R.a = a; R.ex(); };              // EX AF,AF' with the new sprite in A
  const addSprite = n => { R.a2 = (R.a2 + n) & 255; };  // EX AF,AF'; SUB $FD; EX AF,AF'
  const drop = l => P.drop_powerup(l, 0xF625, 0xF669);
  // a part of the boss coloured on the map ($46 over two rows, a row lower when its step's bit 1
  // is set) and the drawing turned to the screen
  const parts = () => {
    R.c = (R.c - 1) & 255;
    if (M[R.de()] & 2) { R.b = (R.b + 1) & 255; P.colour_block(R.b, R.c, 0x0201, 0x46); R.b = (R.b - 1) & 255; }
    else P.colour_block(R.b, R.c, 0x0201, 0x46);
    R.c = (R.c + 1) & 255;
    P.draw_to_screen();
    M[0x7A9C] = 0xFF;
    return 0x9168;
  };
  P.LEVELS[2] = {
    0xF4F3: () => (R.cf ? 0x9195 : 0x9168),
    0xF4F9: () => (R.cf ? 0x9195 : 0xF4FC),
    // moved every other pass: on odd passes alien_place keeps the moved place and draws it there; on
    // even passes alien_draw draws it at the moved place without keeping it
    0xF4FC: () => (phase() ? 0x9168 : 0x916E),
    0xF507: () => (R.cf ? 0x9195 : 0xF4FC),
    // hit and still alive: drawn white ($47) as sprite $20 or $21 by the pass, noted at $7DFA
    0xF50C: () => {
      if (R.cf) return 0x9195;
      if (R.zf) return 0xF4FC;
      M[0x8EB1] = 0x47; M[0x7DFA] = 0x47;
      sprite(phase() + 0x20);
      return 0x916E;
    },
    0xF524: () => { addSprite(3); return 0x9168; },
    // the boss's eye: destroyed, it is marked $FF and shows sprite $1F; while it lives it fires
    // eight bullets every 32 passes and blinks between sprites $16 and $17
    0xF52B: () => {
      if (R.cf) { M[R.iy] = 0xFF; return 0xF54B; }
      if (M[R.iy] === 0xFF) return 0xF54B;
      if (!(M[0x7A89] & 0x1F)) fan();
      sprite(phase() + 0x16);
      return 0x9168;
    },
    0xF54B: () => { sprite(0x1F); return 0x9168; },
    // drawn the other way up and round from its path's step, three sprites on
    0xF54F: () => {
      addSprite(3);
      const v = M[R.de()];
      R.l = (v & 3) ^ 3;
      R.a = (v & 0xFC) | R.l;
      M[R.iy + 3] = R.c; M[R.iy + 4] = R.b;
      return 0x916F;
    },
    // a part of the boss: hit, it gives its hit points back ($3E); the core part (sprite $2C)
    // counts its hits at $7DF9 and at the sixteenth the boss is destroyed. Its first pass
    // clears a block of the map for it, and marks that done by moving on the number of its next
    // path (IY+8, 1 to 2), so it skips its second path.
    0xF566: () => {
      if (!R.zf) return 0xF57B;
      if (M[R.iy + 8] === 1) { M[R.iy + 8]++; R.sethl(0x0405); P.clear_map_block(R.b, R.c, 0x0405); }
      return 0xF4FC;
    },
    0xF57B: () => {
      M[R.iy] = 0x3E;
      if (R.a2 !== 0x2C) return 0xF4FC;
      const n = M[0x7DF9] = (M[0x7DF9] + 1) & 255;
      if (n === 0x10) {
        P.play_effect(0x0983);
        const b = R.b, c = R.c, d = R.d, e = R.e;
        P.boss_killed();
        P.add_score(8, 4);
        M[0x7A9C] = 0xFF;
        R.b = b; R.c = c; R.d = d; R.e = e;
        return 0x9168;
      }
      M[0x8EB1] = phase() + 0x46;
      return 0xF4FC;
    },
    // the boss's parts are put in place over its first passes: at its steps 1, 4, 10 and 12 a
    // block of the map is cleared and coloured, each with its own colour ($30, $31, $30, $2F)
    0xF5BC: () => {
      const k = M[R.iy + 8];
      const colour = { 1: 0x30, 4: 0x31, 0x0A: 0x30, 0x0C: 0x2F }[k];
      if (colour === undefined) { M[R.iy + 3] = R.c; M[R.iy + 4] = R.b; return 0x9195; }
      M[R.iy + 8]++;
      R.a = colour; R.ex();
      P.clear_map_block(R.b, R.c, 0x0305);
      return parts();
    },
    0xF611: () => {
      P.clear_map_block(R.b, R.c, 0x0505);
      P.draw_to_screen();
      M[0x7A9C] = 0xFF;
      return 0x9168;
    },
    0xF622: () => 0x91A5,
    // the path moves on every other pass
    0xF625: () => (phase() ? 0x91A5 : 0x91B1),
    0xF630: () => { M[0x8EB1] = 0; return 0xF625; },
    // after a white flash: back in its own colours and kept on this step of the path
    0xF636: () => {
      if (!M[0x7DFA]) return 0xF625;
      M[0x8EB1] = 0; M[0x7DFA] = 0;
      return 0x91B1;
    },
    0xF646: () => { P.draw_to_back(); return 0x91A5; },
    0xF64C: () => drop(8), 0xF650: () => drop(9), 0xF654: () => drop(3), 0xF658: () => drop(4),
    0xF65C: () => drop(5), 0xF660: () => drop(6), 0xF664: () => drop(7),
  };
  // fan ($F697): eight bullets from the eye at once, one each way, into the eight bullet records
  // at $8386
  const FAN = [0x21, 0x22, 0x24, 0x28, 0x25, 0x26, 0x29, 0x2A];
  const fan = () => {
    const h = (R.b + 1) & 255, l = (R.c + 1) & 255;
    for (let k = 0; k < 8; k++) { const r = 0x8386 + 3 * k; M[r] = FAN[k]; M[r + 1] = l; M[r + 2] = h; }
    P.play_effect(0x0341);
    R.sethl(0x0341);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
