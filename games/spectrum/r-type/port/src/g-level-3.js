// Level 3's aliens ($F0E6-$F6EA): the giant battleship, its hull, engines, guns and turrets.
// The level's moving routines ($C4C0) and after-routines ($C4C2) take the registers move_alien
// leaves in P.R (b row, c column, de the path, a' the sprite, carry when the alien was destroyed,
// zero when it was not hit) and return the address the game goes on to. The level keeps in its
// code an attack entry ($F7AB), 23 shells the guns fire ($F716: kind, column, row), the guns'
// counters ($F75B) and several tables of shapes and scores.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G['level-3'] = function (P) {
  const M = P.M, w = P.w, setw = P.setw, R = P.R;
  const phase = () => M[0x7A89] & 1;
  const drop = l => P.drop_powerup(l, 0xF671, 0xF6A8);
  // the part's number ($F6D6): the high four bits of its routines' byte, less 2
  const part = () => (((M[R.iy + 5] >> 4) & 0x0F) - 2) & 255;
  // set the sprite to l and the drawing's way to h ($F153)
  const look = (l, h) => {
    R.l = l; R.h = h;
    R.a = l; R.ex();
    M[R.de()] = (M[R.de()] & 0xFC) | h;
    return 0x9168;
  };
  // aim by the ship's place: [sprite, way] for the three gun shapes
  const ship = () => ({ row: M[0x7AA2], nose: (M[0x7AA1] + 1) & 255, col: M[0x7AA1] });
  // the end of a part that sinks below row $11 ($F329), else it is drawn as sprite l
  const sink = l => {
    if (R.b < 0x11) return look(l, 0);
    M[R.iy] = 0;
    R.b = (R.b - 2) & 255;
    M[0x7ACF] = R.c; M[0x7AD0] = R.b;
    return destroyed(P.de_after_score(P.explode_alien(R.de())));
  };
  // a part destroyed ($F33E): its explosion made bigger ($48) with a sound; the fifth part
  // (the bridge) adds a second five columns right; it scores by the table at $F792
  const destroyed = de => {
    M[w(0x7AD1)] = 0x48;
    P.play_effect(0x0A82);
    let a = part();
    if (a === 4) {
      R.c = (R.c + 5) & 255;
      M[0x7ACF] = R.c; M[0x7AD0] = R.b;
      P.explode_alien(de);
      P.play_effect(0x0A82);
      M[w(0x7AD1)] = 0x48;
      a = part();
    }
    P.add_score(M[(0xF792 + a) & 0xFFFF], 3);
    return 0x91B1;
  };
  // an engine part that rises a row every eighth pass once its counter has started (when its
  // hit points fall below $28), until it sinks off ($F27E, $F2AC, $F300)
  const engine = (counter, l) => {
    if (M[counter]) {
      if (M[0x7A89] & 7) return look(l, 0);
      M[counter]++;
      R.b = (R.b + 1) & 255;
      return sink(l);
    }
    if (M[R.iy] < 0x28) M[counter] = 1;
    return look(l, 0);
  };
  P.LEVELS[3] = {
    0xF0E6: () => (R.cf ? 0x9195 : 0x9168),
    0xF0EC: () => (R.cf ? 0x9195 : 0xF0EF),
    // moved every other pass: on odd passes alien_place keeps the moved place and draws it there; on
    // even passes alien_draw draws it at the moved place without keeping it
    0xF0EF: () => (phase() ? 0x9168 : 0x916E),
    0xF0FA: () => (R.cf ? 0x9195 : 0xF0EF),
    // the hull, every eighth pass: sprites $29-$56 in a row from its column, those on the
    // playfield, marked $9C
    0xF0FF: () => {
      M[0x7A9C] = 0x9C;
      if (M[0x7A89] & 7) return 0x91A5;
      for (let a = 0x29, c = R.c; a !== 0x57; a++, c = (c + 1) & 255) {
        if (c >= 0x1F || !c) continue;
        const s = P.level_sprite(a);
        P.draw_sprite(R.b, c, s.de, s.hl);
      }
      M[R.de()] &= 0xFC;
      return 0x9168;
    },
    // guns turned to the ship: three shapes for above, level and below it
    0xF13A: () => {
      if (R.cf) return 0x9195;
      const s = ship();
      if (s.row >= R.b) return look(0x19, 0);
      if (s.nose === R.c) return look(0x1B, 0);
      return look(0x1A, s.nose < R.c ? 0 : 1);
    },
    0xF15D: () => {
      if (R.cf) { P.add_score(1, 3); return 0x91B1; }
      const s = ship();
      if (s.row < R.b) {
        if (s.col === R.c) return look(0x16, 0);
        return look(0x18, s.col < R.c ? 0 : 1);
      }
      return look(0x17, s.nose < R.c ? 0 : 1);
    },
    0xF187: () => {
      if (R.cf) return 0x9195;
      const s = ship();
      if (((s.row - 1) & 255) >= R.b) {
        if (s.col === R.c) return look(0x1B, 2);
        return look(0x1A, s.col < R.c ? 2 : 3);
      }
      return look(0x19, s.col < R.c ? 2 : 3);
    },
    // the engines and the funnel: flash white on odd passes when hit; destroyed, they explode
    // and score. The funnel (part 0) leans with $7DF9 by the table at $F760 once its hit points
    // fall below $28, and its smoke ($22/$23) rises every 32 passes; every eighth pass it puts
    // out a puff (sprites $64-$66 by turns) into the shells at $F752.
    0xF1A8: () => {
      if (R.cf) return destroyed(R.de());
      if (!R.zf && phase()) M[0x8EB1] = 0x47;
      const k = part();
      if (k === 1) return look(0x5E, 0);
      if (k === 2) return engine(0x7DFA, 0x1D);
      if (k === 3) return engine(0x7DFB, 0x1C);
      if (k !== 0) {
        if (M[0x7DFF]) M[0x7DFF]--;
        else if (R.c < 0x24 && ((M[0x7AA2] - 1) & 255) === R.b) {
          M[0xF7AD] = R.b; M[0xF7AC] = R.c; M[0xF7AB] = 0x2A;
          P.spawn_alien(0xF7AB);
          M[0x7DFF] = 0x10;
        }
        return engine(0x7DFC, 0x28);
      }
      const b0 = R.b, c0 = R.c, d0 = R.d, e0 = R.e;
      let b = b0, c = c0;
      const n = M[0x7DF9];
      if (n) {
        if (!(M[0x7A89] & 7)) {
          const a = M[0x7DF9] = (n + 1) & 255;
          const hl = (0xF760 + ((a * 2) & 255)) & 0xFFFF;
          c = (c + M[hl]) & 255; b = (b + M[hl + 1]) & 255;
        }
      } else {
        if (M[R.iy] < 0x28) M[0x7DF9] = 1;
        if (M[0x7A84] >= 0x0B) {
          if (!(((M[0x7A84] * 4 + M[0x7A83]) >> 2) & 3)) {
            if (!(M[0x7A89] & 0x1F)) P.play_effect(0x0783);
            const keep = M[0x7A9C];
            M[0x7A9C] = 0x80;
            const s = P.level_sprite(phase() + 0x22);
            P.draw_sprite(R.b, (R.c - 6) & 255, s.de, s.hl);
            M[0x7A9C] = keep;
          }
          if (!(M[0x7A89] & 7)) {
            let a = (M[0xF75F] + 1) & 255;
            if (a === 3) a = 0;
            M[0xF75F] = a;
            const [kind, hl] = a === 0 ? [0x65, 0xF752] : a === 1 ? [0x64, 0xF755] : [0x66, 0xF758];
            M[hl] = kind; M[hl + 1] = (R.c + 2) & 255; M[hl + 2] = R.b;
          }
        }
      }
      R.b = b; R.c = c; R.d = d0; R.e = e0;
      return sink(0x1E);
    },
    // a gun turret: its counter at $F75B + its part steps on (sprites $60-$66 by the counter's
    // high bits); at its first step the shells are cleared; else, when the shell its shape
    // points along is free, it fires one ($10 + its move, from the table at $F702)
    0xF379: () => {
      // destroyed, it scores 500 and goes on with the DE the score left, which points into the
      // ROM, as its path
      if (R.cf) { P.add_score(5, 3); R.setde(P.de_after_score(0x0503)); return 0x91A5; }
      const k = part();
      const at = (0xF75B + k) & 0xFFFF;
      let v, hi;
      do {
        v = (M[at] + 1) & 255;
        if (v === 0x60) v = 0;
        M[at] = v;
        hi = (v >> 4) & 7;
      } while (!hi);
      const l = (hi + 0x5F) & 255;
      if (M[R.iy + 8] === 1) { P.fill_zero(0xF716, 0x45); return look(l, k); }
      const e = (k * 5 + l - 0x60) & 255;
      const move = M[(0xF702 + e) & 0xFFFF];
      let rec = (0xF716 + 3 * e) & 0xFFFF;
      M[((l === 0x60 ? rec + 0x0F : rec) - 3) & 0xFFFF] = 0;
      if (!M[rec]) {
        M[rec] = move | 0x10;
        M[rec + 1] = (R.c + 1) & 255; M[rec + 2] = (R.b + 1) & 255;
      }
      return look(l, k);
    },
    // the bridge's mast, drawn at map columns $1F-$32 by the table at $F797 (bit 7 the way, the
    // rest the sprite), every other map column, a sound on the fourth of every 32 passes
    0xF3F4: () => {
      if (R.cf) { P.add_score(8, 3); return 0x91B1; }
      const col = M[0x7A84];
      if (col < 0x1F || col >= 0x33) return look(0x65, 0);
      const v = M[0xF797 + col - 0x1F];
      const h = v >> 7, l = v & 0x7F;
      if (!(col & 1)) return look(l, h);
      if ((M[0x7A89] & 0x1F) === 4) P.play_effect(0x0783);
      const keep = M[0x7A9C];
      let b = R.b;
      if (((l + 1) & 255) !== 0x66) b = (b - 1) & 255;
      M[0x7A9C] = 0x80;
      setw(0xF466, h ? 0x8D65 : 0x8CFD);
      const s = P.level_sprite((l + 1 + phase()) & 255);
      P.callPlain(w(0xF466), (b + 2) & 255, R.c, s.de, s.hl);
      M[0x7A9C] = keep;
      return look(l, h);
    },
    // the boss's core: hit, its hit points are held at the last value ($7DFE) unless its shape
    // is $15; drawn with a second part ($10) a column right that drifts with the table at $F7B0;
    // its shape is picked by the scroll's place ($F7AE), and at places 3-6 it sends an alien
    // ($26-$29 by the refresh register) every fourth pass
    0xF47B: () => {
      if (R.cf) { P.add_score(1, 5); P.boss_killed(); return 0x91B1; }
      if (!R.zf && M[0xF7AF] !== 0x15) M[R.iy] = M[0x7DFE];
      M[0x7DFE] = M[R.iy];
      const keep = M[0x7A9C];
      const e = (M[0x7A84] * 4 + M[0x7A83]) & 0x0F;
      M[0xF7AE] = e;
      if (!(M[0x7A89] & 7)) {
        const a = M[0xF7B0 + e];
        if (a >= 0x80) R.c = (R.c + 1) & 255;
        else if (a >= 0x40) R.c = (R.c - 1) & 255;
      }
      M[0x7A9C] = 0x80;
      const s = P.level_sprite(0x10);
      P.draw_sprite(R.b, (R.c + 1) & 255, s.de, s.hl);
      M[0x7A9C] = keep;
      let l;
      const t = ((M[0x7A89] + 0x10) >> 2) & 3;
      if (e >= 3 && e <= 6) {
        if (!(M[0x7A89] & 3)) {
          M[0xF7AD] = R.b; M[0xF7AC] = (R.c + 1) & 255;
          M[0xF7AB] = (P.readR() & 3) + 0x26;
          P.spawn_alien(0xF7AB);
        }
        l = 0x11;
      } else if (e === 0x0A || e === 0x0B) l = t + 0x12;
      else if (e === 0x0E || e === 0x0F) l = 0x15 - t;
      else l = e >= 0x0C ? 0x15 : 0x11;
      M[0xF7AF] = l;
      return look(l, 0);
    },
    // a gun that fires along its line ($22-$25: down, down-right, right, up-right) when the ship
    // is on it, one shot at a time ($7DFD counts down from $80)
    0xF55A: () => {
      if (R.cf) { P.add_score(2, 3); return 0x91B1; }
      if (M[0x7DFD]) M[0x7DFD]--;
      const e = (M[0x7AA1] + 1) & 255, d = M[0x7AA2];
      const k = part();
      const l = 0x58 + Math.min(k, 5);
      const b0 = R.b, c0 = R.c;
      let b = R.b, c = R.c, a = 0;
      if (k === 0) { if (e === c && d >= b) { b++; a = 0x22; } }
      else if (k === 1 || k === 3) { if (((d - b) & 255) === ((e - c) & 255)) { b++; c++; a = 0x23; } }
      else if (k === 2 || k === 4) { if (d === b && e >= c) { c++; a = 0x24; } }
      else if (((-(d - b)) & 255) === ((e - c) & 255)) { b--; a = 0x25; }
      if (a) {
        M[0xF7AD] = b & 255; M[0xF7AC] = c & 255; M[0xF7AB] = a;
        if (!M[0x7DFD]) { P.spawn_alien(0xF7AB); M[0x7DFD] = 0x80; }
      }
      R.b = b0; R.c = c0;
      return look(l, 0);
    },
    // run into background or an egg, it explodes with a sound
    0xF5EF: () => {
      if (P.map_cell(R.b, R.c).a < 0xFA) return 0xF0EF;
      M[R.iy] = 0;
      M[0x7ACF] = R.c; M[0x7AD0] = R.b;
      P.explode_alien(R.de());
      P.play_effect(0x0382);
      return 0x91B1;
    },
    // the shells: each moves by its kind's low four bits and is drawn as the level's sprite its
    // high four bits name, marked $80; off the playfield, into the ship, background or an alien
    // that cannot be hurt, it ends ($80)
    0xF60B: () => {
      M[0x7A9C] = 0x80;
      for (let n = 0, hl = 0xF716; n < 0x17; n++, hl += 3) {
        const a = M[hl];
        if (!a || a >= 0x80) continue;
        const m = P.move_by_step(a, M[hl + 2], M[hl + 1]);
        R.b = m.b; R.c = m.c;
        let end = R.b >= 0x14 || R.c >= 0x1F;
        if (!end) {
          const v = P.map_cell(R.b, R.c).a;
          end = v && (v < 6 || v >= 0xFA || v < 0x26 || P.alien_slot_full(v).z);
        }
        if (end) { M[hl] = 0x80; continue; }
        M[hl + 2] = R.b; M[hl + 1] = R.c;
        const s = P.level_sprite((a >> 4) & 0x0F);
        P.draw_sprite(R.b, R.c, s.de, s.hl);
      }
      return 0x91B1;
    },
    0xF66E: () => 0x91A5,
    // the path moves on every other pass
    0xF671: () => (phase() ? 0x91A5 : 0x91B1),
    0xF67C: () => { M[0x8EB1] = 0; return 0x91A5; },
    0xF683: () => 0xF67C, 0xF685: () => 0xF67C, 0xF687: () => 0xF67C, 0xF689: () => 0xF67C,
    0xF68B: () => drop(8), 0xF68F: () => drop(9), 0xF693: () => drop(3), 0xF697: () => drop(4),
    0xF69B: () => drop(5), 0xF69F: () => drop(6), 0xF6A3: () => drop(7),
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
