// Level 5's aliens ($E1E8-$E773), with the boss whose 24 cells break away and come at the ship:
// the level's moving routines ($C4C0) and after-routines ($C4C2). Each takes the registers
// move_alien leaves in P.R (b row, c column, de the path, a' the sprite, carry when the alien was
// destroyed, zero when it was not hit) and returns the address the game goes on to. The level
// keeps in its code an attack entry ($E317), the boss's cells' orders ($E641: three bytes a cell,
// a direction or with bit 7 a homing move and its target) and the eight directions ($E689).
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G['level-5'] = function (P) {
  const M = P.M, w = P.w, setw = P.setw, R = P.R;
  const phase = () => M[0x7A89] & 1;
  const drop = l => P.drop_powerup(l, 0xE5E5, 0xE613);
  const addSprite = n => { R.a2 = (R.a2 + n) & 255; };
  // drawn as the engine draws an alien ($E714, $E74C: sprite A', the path's step's low bits)
  const draw = () => { R.a = M[R.de()]; P.ENGINE_ALIEN[0x916F](); };
  const each = f => { for (let ix = 0x8501, n = 0x1C; n; n--, ix += 9) f(ix); };
  const group = ix => (M[ix + 5] & 0xF0) === (M[R.iy + 5] & 0xF0);
  // the boss's cell for this alien ($E693): its order's address and first byte
  const order = () => { const hl = (0xE641 + 3 * ((((M[0x7A9C] & 0x7F) - 1) & 255))) & 0xFFFF; R.sethl(hl); R.a = M[hl]; return hl; };
  // a step in direction a ($E6A6): 1 up, 2 down, 3 left, 4 right, 5-8 the diagonals
  const MOVES = { 1: [-1, 0], 2: [1, 0], 3: [0, -1], 4: [0, 1], 5: [-1, -1], 6: [-1, 1], 7: [1, -1] };
  const step = a => {
    const [db, dc] = MOVES[a] || [1, 1];
    M[R.iy + 4] = (M[R.iy + 4] + db) & 255; M[R.iy + 3] = (M[R.iy + 3] + dc) & 255;
    R.c = M[R.iy + 3]; R.b = M[R.iy + 4];
  };
  // an alien sent from the entry at $E317 two columns left of this one, at row b
  const send = b => {
    M[0xE319] = b;
    M[0xE318] = (M[R.iy + 3] - 2) & 255;
    P.spawn_alien(0xE317);
    return 0xE1F1;
  };
  // the way the ship is, for the turners ($E528): [record, path, routine number]
  const TURN = {
    0xE579: [0xDE7C, 0xE07C, 0x10], 0xE583: [0xDE85, 0xE088, 0x20], 0xE58D: [0xDE8E, 0xE094, 0x30],
    0xE597: [0xDE97, 0xE0A0, 0x40], 0xE5A1: [0xDEA0, 0xE0AC, 0x50], 0xE5AB: [0xDEA9, 0xE0B8, 0x60],
    0xE5B5: [0xDEB2, 0xE0C4, 0x70], 0xE5BF: [0xDEBB, 0xE0D0, 0x80],
  };
  P.LEVELS[5] = {
    0xE1E8: () => (R.cf ? 0x9195 : 0x9168),
    0xE1EE: () => (R.cf ? 0x9195 : 0xE1F1),
    // moved every other pass: on odd passes alien_place keeps the moved place and draws it there; on
    // even passes alien_draw draws it at the moved place without keeping it
    0xE1F1: () => (phase() ? 0x9168 : 0x916E),
    0xE1FC: () => (R.cf ? 0x9195 : 0xE1F1),
    // destroyed, every alien of its group takes the next of eight records ($DD83 on, 15 bytes
    // apart) from the start of its path
    0xE201: () => {
      if (!R.cf) return 0xE706;
      let c = 3;
      each(ix => {
        if (!group(ix)) return;
        c = (c + 1) & 7;
        setw(ix + 6, 0xDD83 + ((c * 15) & 255));
        M[ix + 8] = 0;
      });
      return 0x91B1;
    },
    // destroyed, the aliens of its group further along their paths turn to routine $0B or $0C
    0xE249: () => {
      if (!R.cf) { addSprite(3); return 0xE706; }
      each(ix => {
        if (!M[ix] || !group(ix) || M[R.iy + 8] >= M[ix + 8]) return;
        const k = M[ix + 5] & 0x0F;
        if (k === 5) return;
        M[ix + 5] = (M[ix + 5] & 0xF0) | (k === 3 ? 0x0B : 0x0C);
      });
      return 0x91B1;
    },
    0xE29D: () => { addSprite(6); return 0xE706; },
    // faces the ship, and on odd steps of its path moves a place towards it when the place two
    // beyond is empty
    0xE2A4: () => {
      if (R.cf) return 0x91B1;
      const l = M[0x7AA1] >= R.c ? 1 : 0;
      R.l = l; M[R.de()] = (M[R.de()] & 0xFE) | l;
      if (!(M[R.iy + 8] & 1)) return 0xE1F1;
      let b = R.b, c = R.c, h = (b + 1) & 255, ll = (c + 1) & 255;
      if (M[0x7AA2] < h) { b = (b - 1) & 255; h = (h - 2) & 255; } else { b = (b + 1) & 255; h = (h + 2) & 255; }
      if (M[0x7AA1] < ll) { c = (c - 1) & 255; ll = (ll - 2) & 255; } else { c = (c + 1) & 255; ll = (ll + 2) & 255; }
      if (!P.map_cell(h, ll).a) { R.sethl(R.b << 8 | R.c); R.b = b; R.c = c; }
      else R.sethl(b << 8 | c);
      return 0x9168;
    },
    // every 32 passes (eight into the count) an alien from the entry at $E317
    0xE2F5: () => {
      if (R.cf) return 0x91B1;
      if ((M[0x7A89] - 8) & 0x1F) return 0xE1F1;
      return send(M[R.iy + 4]);
    },
    // every 32 passes an alien from the entry at $E317, up to three rows lower by the refresh
    // register
    0xE31A: () => {
      if (R.cf) return 0x91B1;
      if (M[0x7A89] & 0x1F) return 0xE1F1;
      return send(((P.readR() & 3) + M[R.iy + 4]) & 255);
    },
    // a cell of the boss: drawn as one of four sprites by the refresh register, white ($46)
    // when hit. While the boss's cells fly ($7DF9) it follows its order's direction. Otherwise,
    // once in place, now and then (one pass in eight, one time in eight by the refresh register,
    // and only one cell at a time, $7DFA) a cell is given the way to the ship and the target
    // where the ship is; a cell with a direction goes until it reaches the playfield's edge (then
    // bit 7 is set: home), one with bit 7 set moves a place a pass back to its place in the boss.
    0xE341: () => {
      if (R.cf) return 0x91B1;
      if (!R.zf) M[0x8EB1] = 0x46;
      const l = P.readR() & 3;
      R.l = l;
      R.a = (l + 0x1E) & 255; R.ex();
      M[R.de()] = (M[R.de()] & 0xFC) | l;
      if (M[0x7DF9]) { order(); step(R.a); return 0x916E; }
      if (M[R.iy + 8] < 3) return 0xE1F1;
      const hl = order();
      const a = R.a;
      if (!a) {
        if (M[0x7DFA] || (M[0x7A89] & 7) || (P.readR() & 7)) return 0xE1F1;
        M[0x7DFA] = 1;
        const b1 = (R.b + 1) & 255, c1 = (R.c + 1) & 255;
        let k = 0;
        if (M[0x7AA2] !== b1) k |= M[0x7AA2] < b1 ? 1 : 2;
        if (M[0x7AA1] !== c1) k |= M[0x7AA1] < c1 ? 4 : 8;
        R.sethl(0xE689 + ((k - 1) & 255));
        M[hl] = M[R.hl()];
        M[(hl + 1) & 0xFFFF] = (R.c - M[0x85EE]) & 255;
        M[(hl + 2) & 0xFFFF] = (R.b - M[0x85EF]) & 255;
        return 0xE1F1;
      }
      if (a < 0x80) {
        step(a);
        if (R.c === 1 || R.c === 0x1C || R.b === 0 || R.b === 0x11) { M[hl] |= 0x80; return 0xE1F1; }
        return 0x916E;
      }
      const b0 = R.b, c0 = R.c;
      const tb = (M[0x85EF] + M[(hl + 2) & 0xFFFF]) & 255;
      if (tb !== R.b) R.b = (R.b + (tb < R.b ? -1 : 1)) & 255;
      const tc = (M[0x85EE] + M[(hl + 1) & 0xFFFF]) & 255;
      if (tc !== R.c) R.c = (R.c + (tc < R.c ? -1 : 1)) & 255;
      R.sethl(hl);
      if (R.b === b0 && R.c === c0) M[hl] = 0;
      return 0xE1F1;
    },
    // the boss: destroyed, it gets its hit points back ($3E) and counts at $7DFB; the fourth
    // time it explodes over its 4 by 4 block, every alien explodes, it scores 20,000 and the map
    // moves on to column $5D. Its sixth step ($22) sets its cells flying in the eight
    // directions; its first ends that.
    0xE421: () => {
      if (R.cf) {
        M[R.iy] = 0x3E;
        const hl = w(0x7AD1);
        M[hl] = 0;
        const n = M[0x7DFB] = (M[0x7DFB] + 1) & 255;
        if (n === 4) {
          M[R.iy] = 0;
          M[hl] = 0x30;
          let de = R.de();
          for (const [db, dc] of [[0, 0], [0, 3], [3, 3], [3, 0]]) {
            M[0x7ACF] = (R.c + dc) & 255; M[0x7AD0] = (R.b + db) & 255;
            de = P.de_after_score(P.explode_alien(de));
          }
          P.add_score(2, 4);
          each(ix => {
            if (!M[ix]) return;
            M[ix] = 0;
            M[0x7ACF] = M[ix + 3]; M[0x7AD0] = M[ix + 4];
            P.explode_alien(0x0009);
          });
          M[0x7A84] = 0x5D;
          return 0x91B1;
        }
        R.zf = false;
      }
      if (!R.zf && phase()) M[0x8EB1] = 0x47;
      M[0x7DFA] = 0;
      const k = M[R.iy + 8];
      if (k === 1) { P.fill_zero(0xE641, 0x48); return 0xE1F1; }
      if (k === 0x22) {
        for (let n = 0, hl = 0xE641; n < 0x18; n++, hl += 3) M[hl] = (n & 7) + 1;
        M[0x7DF9] = 1;
        M[R.iy + 3] = (M[R.iy + 3] + 1) & 255;
        R.c = M[R.iy + 3];
        return 0x916E;
      }
      M[R.de()] &= 0xFC;
      return 0xE1F1;
    },
    0xE4FD: () => 0xE746,
    0xE500: () => { addSprite(3); return 0xE746; },
    // once on its second path (IY+8, the number of its next path, is 2), it ends off the
    // playfield; on it, it turns to whichever of two paths its routine number gives goes towards
    // the ship
    0xE507: () => {
      if (M[R.iy + 8] !== 2) return 0xE706;
      const offC = R.c >= 0x28 && R.c < 0xF5, offB = R.b >= 0x1E && R.b < 0xF5;
      if (offC || offB) { M[R.iy] = 0; return 0xE706; }
      M[R.iy + 8]--;
      const l = (M[0x7AA1] + 1) & 255, h = M[0x7AA2];
      const b = (R.b + 1) & 255, c = (R.c + 1) & 255;
      const k = (M[R.iy + 5] >> 4) & 0x0F;
      let to;
      if (k === 2 || k === 8) to = h >= b ? 0xE5A1 : 0xE58D;
      else if (k === 3 || k === 7) to = l >= c ? 0xE597 : 0xE5BF;
      else if (k === 4 || k === 6) to = h >= b ? 0xE579 : 0xE5B5;
      else to = l >= c ? 0xE5AB : 0xE583;
      const [rec, path, n] = TURN[to];
      setw(R.iy + 6, rec); setw(R.iy + 1, path);
      M[R.iy + 5] = (M[R.iy + 5] & 0x0F) | n;
      return 0xE746;
    },
    0xE5E2: () => 0x91A5,
    // the path moves on every other pass
    0xE5E5: () => (phase() ? 0x91A5 : 0x91B1),
    0xE5F0: () => { M[0x8EB1] = 0; return 0xE5E5; },
    0xE5F6: () => drop(8), 0xE5FA: () => drop(9), 0xE5FE: () => drop(3), 0xE602: () => drop(4),
    0xE606: () => drop(5), 0xE60A: () => drop(6), 0xE60E: () => drop(7),
    // moved on odd passes, drawn every pass; the path moves on every other pass
    0xE706: () => {
      if (phase()) { M[R.iy + 3] = R.c; M[R.iy + 4] = R.b; }
      draw();
      return phase() ? 0x91A5 : 0x91B1;
    },
    // moved and drawn every pass, and the path moves on
    0xE746: () => { M[R.iy + 3] = R.c; M[R.iy + 4] = R.b; draw(); return 0x91A5; },
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
