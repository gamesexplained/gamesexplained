// Level 4's aliens ($F2EE-$F772): the walkers that lay eggs ($FA in the map) behind them, the
// three-part machine and the egg-tasting alien. The level's moving routines ($C4C0) and
// after-routines ($C4C2) take the registers move_alien leaves in P.R (b row, c column, de the path,
// a' the sprite, carry when the alien was destroyed, zero when it was not hit) and return the
// address the game goes on to.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G['level-4'] = function (P) {
  const M = P.M, w = P.w, setw = P.setw, R = P.R;
  const phase = () => M[0x7A89] & 1;
  const drop = l => P.drop_powerup(l, 0xF6FE, 0xF73B);
  const pg = (a, n) => (a & 0xFF00) | ((a + n) & 255);
  // the colour of the place in front and the drawing clip ($F30E): the block of h rows and l
  // columns one column left is coloured $44, the alien's characters marked $FA (eggs, which shots
  // break) and drawn straight to the screen
  const wall = hl => {
    M[0x7A9C] = 0xFA;
    P.colour_block(R.b, (R.c - 1) & 255, hl, 0x44);
    P.set_sprite_clip(0x20);
    P.draw_to_screen();
    return 0x9168;
  };
  // The egg layers ($F32F, $F45D, $F478) keep what they change on the stack ($F466): the mark,
  // A', DE and BC, and the mark set to 0 and drawing to the screen; every way out ($F385) puts
  // them back. The column kept moves a column left every eighth pass with the scroll.
  let fr = null;
  const save = () => {
    fr = { k: M[0x7A9C], a2: R.a2, d: R.d, e: R.e, b: R.b, c: R.c };
    R.a = 0; M[0x7A9C] = 0;
    P.draw_to_screen();
  };
  const back = () => {
    P.draw_to_back();
    R.b = fr.b; R.c = fr.c; R.d = fr.d; R.e = fr.e;
    R.a2 = fr.a2; R.a = fr.k; M[0x7A9C] = fr.k;
    return 0x9168;
  };
  const scroll = () => { if (!(M[0x7A89] & 7)) { fr.c = (fr.c - 1) & 255; return true; } return false; };
  // on the playfield ($F393): rows 0-$13, columns 1-$1E
  const inside = () => R.b < 0x14 && R.c < 0x1F && R.c >= 1;
  // the shown map's copy of an egg's place, and the place left of it, cleared ($F3A3)
  const unshow = de => { M[de + 0x300] = 0; M[pg(de, -1) + 0x300] = 0; };
  const egg = a => { const s = P.level_sprite(a); P.draw_sprite(R.b, R.c, s.de, s.hl); };
  const eggA = () => (M[0x7A89] & 7) + 0x40;
  const eggB = base => ((((M[0x7A89] - 1) ^ 7) & 7) + base) & 255;
  const layer = () => {
    const kind = M[R.de()] & 0x3C;
    if (kind === 0x10) return layDown();
    if (kind === 0x20) return layUp();
    R.b = (R.b + 1) & 255; R.c = (R.c + 2) & 255;
    return layOn();
  };
  // laying going on ($F342): needs the place, the one left of it and the one right of it free of
  // eggs and background; the egg goes in the place, the one left emptied
  const layOn = () => {
    if (scroll()) R.c = (R.c - 1) & 255;
    if (!inside()) return back();
    const de = P.map_cell(R.b, R.c).de;
    R.c = (R.c - 1) & 255;
    if (M[pg(de, -1)] >= 0xFA || M[de] >= 0xFA || M[pg(de, 1)] >= 0xFA) return back();
    M[de] = 0; M[pg(de, -1)] = 0;
    unshow(de);
    egg(eggA());
    M[de] = 0xFA;
    return back();
  };
  // laying going down ($F3AE): a new egg in the place, or a second one where an egg is already
  // to the right (drawn the other way, $58-$5F)
  const layDown = () => {
    R.b = (R.b + 1) & 255; R.c = (R.c + 2) & 255;
    if (!inside()) return back();
    const de = P.map_cell(R.b, R.c).de;
    if (M[de] >= 0xFA || M[pg(de, -1)] >= 0xFA) return back();
    M[pg(de, -1)] = 0; M[de] = 0;
    const a = M[pg(de, 1)] === 0xFA ? eggB(0x58) : eggA();
    R.c = (R.c - 1) & 255;
    egg(a);
    M[de] = 0xFA;
    unshow(de);
    return back();
  };
  // laying going up ($F3F4)
  const layUp = () => {
    scroll();
    R.b = (R.b + 1) & 255; R.c = (R.c + 2) & 255;
    if (!inside()) return back();
    let de = P.map_cell(R.b, R.c).de;
    if (M[de] >= 0xFA || M[pg(de, 1)] >= 0xFA) return back();
    M[pg(de, 1)] = 0; M[de] = 0;
    if (M[pg(de, -1)] === 0xFA) {
      de = pg(de, -1);
      M[de] = 0;
      R.c = (R.c - 1) & 255;
      egg(eggB(0x60));
      M[de] = 0xFA;
      de = pg(de, 1);
    } else {
      R.c = (R.c - 1) & 255;
      egg((((M[0x7A89] - 1) & 7) + 0x40) & 255);
      if (!(M[0x7A89] & 7)) de = pg(de, -1);
    }
    M[de] = 0xFA;
    unshow(de);
    return back();
  };
  // the three-part machine's parts: each has a flash counter ($7DF9-$7DFB); the middle one
  // ($40) starts an alien from the entry at $F4EA at the ship's row when the ship is level with
  // it and within ten columns in front, then waits six of its turns
  const flash = (hl, a) => {
    R.a = a; R.ex();
    if (M[hl]) { M[hl]--; M[0x8EB1] = 0x47; }
    return 0xF2F7;
  };
  P.LEVELS[4] = {
    0xF2EE: () => (R.cf ? 0x9195 : 0x9168),
    0xF2F4: () => (R.cf ? 0x9195 : 0xF2F7),
    // moved every other pass: on odd passes alien_place keeps the moved place and draws it there; on
    // even passes alien_draw draws it at the moved place without keeping it
    0xF2F7: () => (phase() ? 0x9168 : 0x916E),
    0xF302: () => (R.cf ? 0x9195 : 0xF2F7),
    0xF307: () => wall(((0x14 - R.b) & 255) << 8 | 1),
    0xF325: () => wall(0x0301),
    0xF32A: () => wall(0x0101),
    0xF32F: () => { save(); return layer(); },
    0xF45D: () => { save(); R.c = (R.c + 2) & 255; R.b = (R.b - 1) & 255; return layOn(); },
    0xF478: () => { save(); R.b = (R.b + 3) & 255; R.c = (R.c + 1) & 255; return layOn(); },
    0xF482: () => {
      const part = M[R.iy + 5] & 0xF0;
      if (part === 0x30) return flash(0x7DF9, 0x19);
      if (part !== 0x40) return flash(0x7DFB, 0x1B);
      if (M[0x7DFC]) M[0x7DFC]--;
      else {
        const l = (M[0x7AA2] - 1) & 255;
        if (R.b < l && ((R.b + 5) & 255) >= l) {
          const a = (R.c + 0x0A) & 255;
          if (a < M[0x7AA1]) {
            M[0xF4EB] = a; M[0xF4EC] = M[0x7AA2];
            P.spawn_alien(0xF4EA);
            M[0x7DFC] = 6;
          }
        }
      }
      return flash(0x7DFA, 0x1A);
    },
    // a part destroyed: the three parts' records in the explosions cleared, the part's slot
    // emptied, five explosions over its 5 by 5 block (each given the DE the last score left,
    // starting from the slot's address), 50,000 scored; with all three parts gone the map moves
    // on to column $65. Hit, its flash counter starts; it blinks bright every fourth pass.
    0xF4ED: () => {
      const b0 = R.b, c0 = R.c, d0 = R.d, e0 = R.e, flags = R.cf;
      const part = M[R.iy + 5] & 0xF0;
      const [spr, hl, slot, counter] = part === 0x30 ? [0x3A, 0x851C, 0x8513, 0x7DF9]
        : part === 0x40 ? [0x3C, 0x8537, 0x850A, 0x7DFA] : [0x3E, 0x8552, 0x8501, 0x7DFB];
      R.a2 = spr;
      if (!flags) {
        if (!R.zf) M[counter] = 1;
        M[0x8EB1] = (((M[0x7A89] >> 2) | (M[0x7A89] << 6)) & 0x40) + 4;
        return 0xF2F7;
      }
      M[w(0x7AD1)] = 0;
      M[0x8EB1] = 0;
      M[hl] = 0; M[hl + 9] = 0; M[hl + 0x12] = 0;
      M[slot] = 0;
      const c = (M[slot + 3] + 1) & 255, b = M[slot + 4];
      let de = slot;
      for (const [db, dc] of [[2, 2], [0, 0], [0, 4], [4, 4], [4, 0]]) {
        M[0x7ACF] = (c + dc) & 255; M[0x7AD0] = (b + db) & 255;
        de = P.de_after_score(P.explode_alien(de));
      }
      P.add_score(5, 4);
      R.b = b0; R.c = c0; R.d = d0; R.e = e0;
      if ((M[0x8501] + M[0x850A] + M[0x8513]) & 255) return 0x91B1;
      M[0x7A84] = 0x65;
      return 0x91B1;
    },
    // faces the ship, and on odd steps of its path moves a place towards it when the place two
    // beyond is empty
    0xF5BB: () => {
      if (R.cf) return 0x9195;
      const l = M[0x7AA1] >= R.c ? 1 : 0;
      R.l = l; M[R.de()] = (M[R.de()] & 0xFE) | l;
      if (!(M[R.iy + 8] & 1)) return 0xF2F7;
      let b = R.b, c = R.c, h = (b + 1) & 255, ll = (c + 1) & 255;
      if (M[0x7AA2] < h) { b = (b - 1) & 255; h = (h - 2) & 255; } else { b = (b + 1) & 255; h = (h + 2) & 255; }
      if (M[0x7AA1] < ll) { c = (c - 1) & 255; ll = (ll - 2) & 255; } else { c = (c + 1) & 255; ll = (ll + 2) & 255; }
      if (!P.map_cell(h, ll).a) { R.sethl(R.b << 8 | R.c); R.b = b; R.c = c; }
      else R.sethl(b << 8 | c);
      return 0x9168;
    },
    // the egg taster: on the ship's row or column it turns to one of four paths that home in;
    // it is drawn with every character it covers noted as hit (its level sprite), so it breaks
    // the eggs it touches
    0xF60C: () => {
      if (R.b >= 0x14 || R.c >= 0x1F) { M[R.iy] = 0; return 0x91B1; }
      const l = (M[0x7AA1] + 1) & 255, h = M[0x7AA2];
      const k = M[R.de()] & 0x3C;
      let rec = 0;
      if (k === 4 || k === 8) {
        if (R.b === h) rec = R.c >= l ? 0xEF83 : 0xEF6E;
      } else if (R.c === l || ((R.c + 1) & 255) === l || ((R.c + 2) & 255) === l) {
        rec = R.b >= h ? 0xEF7C : 0xEF75;
      }
      if (rec) setw(R.iy + 6, rec);
      M[R.iy + 3] = R.c; M[R.iy + 4] = R.b;
      setw(0x9A1F, 0x8E85);
      M[0x71D0] = 1;
      const kind = [0, 2, 1, 3][M[R.de()] & 3];
      P.draw_noting(R.a2, R.b, R.c, kind);
      P.hits_and_scores(0);
      setw(0x9A1F, 0x8E8C);
      M[0x71D0] = 0;
      return 0x91A5;
    },
    // sprite $12: every fourth pass an alien from the entry at $F6E2, a column to the side it
    // faces, of one of two kinds by the refresh register
    0xF6A7: () => {
      if (R.a2 !== 0x12 || (M[0x7A89] & 3)) return 0xF2F7;
      M[0xF6E4] = R.b; M[0xF6E3] = R.c;
      let a;
      if (M[R.de()] & 1) { M[0xF6E3] = (M[0xF6E3] - 1) & 255; a = (P.readR() & 1) + 0x08; }
      else { M[0xF6E3] = (M[0xF6E3] + 1) & 255; a = (P.readR() & 1) + 0x06; }
      M[0xF6E2] = a;
      P.spawn_alien(0xF6E2);
      P.play_effect(0x1121);
      return 0xF2F7;
    },
    // run into background or an egg, it explodes
    0xF6E5: () => {
      if (P.map_cell(R.b, R.c).a < 0xFA) return 0x9168;
      M[R.iy] = 0;
      M[0x7ACF] = R.c; M[0x7AD0] = R.b;
      P.explode_alien(R.de());
      return 0x91B1;
    },
    0xF6FB: () => 0x91A5,
    // the path moves on every other pass
    0xF6FE: () => (phase() ? 0x91A5 : 0x91B1),
    0xF709: () => { P.draw_to_back(); P.set_sprite_clip(0x1F); return 0x91A5; },
    0xF714: () => { M[0x8EB1] = 0; return 0xF6FE; },
    0xF71A: () => 0xF714, 0xF71C: () => 0xF714,
    0xF71E: () => drop(8), 0xF722: () => drop(9), 0xF726: () => drop(3), 0xF72A: () => drop(4),
    0xF72E: () => drop(5), 0xF732: () => drop(6), 0xF736: () => drop(7),
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
