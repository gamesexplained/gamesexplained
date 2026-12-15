// Level 6's aliens ($E640-$E73D): the level's moving routines ($C4C0) and after-routines ($C4C2).
// Each takes the registers the engine's move_alien leaves in P.R (b row, c column, de the path, a'
// the sprite, carry when the alien was destroyed) and returns the address the game goes on to.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G['level-6'] = function (P) {
  const M = P.M, w = P.w, setw = P.setw, R = P.R;
  // draw a second sprite, $0E, beside the alien (to the left, or to the right mirrored), marked
  // in the map as $9A
  const beside = (dc, drawer) => {
    const keep = M[0x7A9C];
    M[0x7A9C] = 0x9A;
    const s = P.level_sprite(0x0E);
    P.callPlain(drawer, R.b, (R.c + dc) & 255, s.de, s.hl);
    M[0x7A9C] = keep;
    R.a = keep;
    return 0x9168;
  };
  const drop = l => P.drop_powerup(l, 0xE6DC, 0xE706);
  const odd = () => (M[0x7A89] & 1) !== 0;
  P.LEVELS[6] = {
    0xE640: () => (R.cf ? 0x9195 : 0x9168),
    0xE643: () => 0x9168,
    0xE646: () => (R.cf ? 0x9195 : 0xE649),
    // moved every other pass: on odd passes alien_place keeps the moved place and draws it there; on
    // even passes alien_draw draws it at the moved place without keeping it
    0xE649: () => (odd() ? 0x9168 : 0x916E),
    0xE654: () => (R.cf ? 0x9195 : 0xE649),
    // the alien with a second part on its left (its step's bit 0 cleared) or right (set)
    0xE659: () => {
      if (R.cf) return 0xE680;
      M[R.de()] &= 0xFE;
      return beside(-2, 0x8CFD);
    },
    0xE680: () => { const hl = (w(0x7AD1) + 1) & 0xFFFF; M[hl] = (M[hl] - 2) & 255; return 0x9195; },
    0xE689: () => {
      if (R.cf) return 0x9195;
      M[R.de()] |= 1;
      return beside(2, 0x8D65);
    },
    0xE6B2: () => {
      if (R.cf) { M[w(0x7AD1)] = 0; return 0x9195; }
      return 0xE6BC;
    },
    0xE6BC: () => {
      if (M[0x85E1] === 0x0C) return 0xE649;
      R.a = 0; M[R.iy] = 0;
      return 0x91B1;
    },
    0xE6CB: () => {
      if (!R.cf) return 0x9168;
      const hl = (w(0x7AD1) + 2) & 0xFFFF; M[hl] = (M[hl] - 3) & 255;
      return 0x9195;
    },
    0xE6D9: () => 0x91A5,
    // the path moves on every other pass
    0xE6DC: () => (odd() ? 0x91A5 : 0x91B1),
    0xE6E7: () => 0xE6D9,
    0xE6E9: () => drop(8), 0xE6ED: () => drop(9), 0xE6F1: () => drop(3), 0xE6F5: () => drop(4),
    0xE6F9: () => drop(5), 0xE6FD: () => drop(6), 0xE701: () => drop(7),
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
