// The five bands' creatures and items: load_band ($977A), load_bands ($9AAE), the shifts as the
// view scrolls a band (shift_bands_down $9732, shift_bands_up $9755), the flying creatures'
// heights (fly_heights $991B), their moves (move_creatures $999A) and what Harry touched
// (check_hits $9AB7).
(function (root) {
'use strict';
const G = root.PFGroups = root.PFGroups || {};
G.things = function (P) {
  const M = P.M;
  const CX = 0x29, DIR = 0x2E, THINGS = 0x33, CFRAME = 0x38, IFRAME = 0x3F, FLAGS = 0x9A, HITS = 0x94,
    CLOCK = 0x27, STATE = 0xA1, HX = 0x19, BAND = 0x1C;
  const zp = P.zp, zpw = P.zpw;

  // load_band ($977A): band x from the map
  P.load_band = function (x) {
    M[0x0D] = x;
    const s = M[0x1D] + x + (M[0x1E] >= 2 ? 1 : 0);
    const row = ((s & 255) - 2 - (s > 255 ? 0 : 1)) & 255;
    let y;
    if (row >= 0x1D) {
      zpw(FLAGS, x, 0);
      zpw(THINGS, x, 0);
      y = 0;
    } else {
      const r3 = row << 3;
      const cell = ((r3 & 255) + M[0x4E] + ((r3 >> 8) & 1)) & 255;
      zpw(FLAGS, x, M[0xAAE3 + cell]);
      let a = M[0xA27F + cell];
      for (;;) {
        zpw(THINGS, x, a);
        a &= 0x0F;
        if (a !== 4) { y = a; break; }
        if (M[0x77] & 2) { a = zp(THINGS, x) & 0xF0; continue; }
        y = zp(THINGS, x);
        break;
      }
    }
    zpw(CX, x, M[0xA377 + y]);
    zpw(DIR, x, M[0xA37F + y]);
    zpw(HITS, x, 0);
  };
  // load_bands ($9AAE)
  P.load_bands = function () { for (let x = 4; x >= 0; x--) P.load_band(x); };
  // shift_bands_down ($9732) and shift_bands_up ($9755)
  const TABLES = [CX, THINGS, CFRAME, DIR, IFRAME, FLAGS];
  P.shift_bands_down = function () {
    for (let x = 4; x >= 1; x--) for (const t of TABLES) M[t + x] = M[t + x - 1];
    P.load_band(0);
    M[BAND] = (M[BAND] + 1) & 255;
  };
  P.shift_bands_up = function () {
    for (let x = 0; x < 4; x++) for (const t of TABLES) M[t + x] = M[t + x + 1];
    P.load_band(4);
    M[BAND] = (M[BAND] - 1) & 255;
  };
  // fly_heights ($991B)
  P.fly_heights = function () {
    const c = M[CLOCK];
    if (!(c & 3)) {
      let a = c & 0x3C;
      if (a >= 0x20) a ^= 0x3C;
      a = (a >> 2) + 0x0A;
      M[0x26] = a;
      a += 7; M[0x21] = a;
      a += 6; M[0x22] = a;
      let b = c & 0x7C;
      if (b >= 0x40) b ^= 0x7C;
      M[0x24] = (b >> 2) + 0x0E;
    }
    const x = c >> 5;
    M[0x3D] = M[0x9972 + x];
    const v = (c & M[0x997A + x]) ^ M[0x9982 + x];
    M[0x3E] = ((v >> 2) + 0x4D + ((v >> 1) & 1)) & 255;
    const w = (c & M[0x998A + x]) ^ M[0x9992 + x];
    M[0x25] = ((w >> 1) + 0x0A + (w & 1)) & 255;
  };
  // move_creatures ($999A)
  P.move_creatures = function () {
    for (let x = 4; x >= 0; x--) {
      let y = zp(THINGS, x) & 0x0F;
      let frameDone = false;
      P.count('cr' + y);
      if (y === 4) {
        // the rat
        if (!(M[0x77] & 2)) {
          const still = () => { zpw(CFRAME, x, 0x0E); frameDone = true; };
          if (x !== M[BAND]) still();
          else if (M[STATE] === 0x18 || zp(CX, x) >= M[HX]) {
            zpw(CX, x, zp(CX, x) + 1);
            if (zp(CX, x) > 0x8D) { zpw(CX, x, 0x8D); still(); }
          } else {
            const a = (zp(CX, x) + 6) & 255;
            if (a >= M[HX]) {
              M[HX] = (a - 1) & 255;
              M[STATE] &= 0xFE;
            }
            zpw(CX, x, zp(CX, x) + 1);
            if (zp(CX, x) > 0x8D) {
              M[STATE] = 0x86;
              // go_right loads X with harry_col and leaves it at the new column when it starts the
              // change: the loop goes on from that index, not from the rat's band
              const started = !M[0x51];
              P.go_right();
              if (started) x = M[0x4D];
            }
          }
        }
      } else if (y === 6) {
        // the frog, placed by fly_heights
        zpw(CX, x, M[0x3E]);
        zpw(CFRAME, x, M[0x3D] + M[0xA367 + y]);
        frameDone = true;
      } else if (y && !(M[CLOCK] & 1)) {
        let turn = true;
        if (y === 1) {
          if (M[CLOCK] & 3) turn = null;
          else if (x !== M[BAND] || (M[STATE] & 0x7E) === 6 || M[0x99] >= 0x18) turn = false;
          else if (M[STATE] === 0x19 && (M[CLOCK] & 0x1F)) turn = false;
          if (turn) zpw(DIR, x, ((zp(CX, x) - 2) & 255) >= M[HX] ? 1 : 0);
        }
        if (turn !== null) {
          if (zp(DIR, x)) {
            zpw(CX, x, zp(CX, x) - 1);
            if (!zp(CX, x)) zpw(DIR, x, 0);
          } else {
            zpw(CX, x, zp(CX, x) + 1);
            if (zp(CX, x) > 0xAC) {
              if (y === 2 && (zp(FLAGS, x) & 0x10) && ((x + 1) & 255) === M[BAND] && (M[STATE] & 0x7E) !== 0x12)
                zpw(THINGS, x, zp(THINGS, x) + 1);
              zpw(CX, x, 0);
              zpw(DIR, x, 0);
            }
          }
        }
      }
      if (!frameDone) {
        const flap = (M[0xA36F + y] & M[CLOCK]) ? 2 : 0;
        zpw(CFRAME, x, flap + zp(DIR, x) + M[0xA367 + y]);
      }
      // the band's item
      const k = (zp(THINGS, x) & 0xF0) >> 4;
      zpw(IFRAME, x, ((M[0xA39F + k] & M[CLOCK]) ? 2 : 0) + M[0xA38F + k]);
    }
  };
  // the taken bits of row index v (map row + 3), as the main program reads them: $93 is also where
  // the interrupt keeps the first band's collisions
  const taken = v => P.irqByte((0x74 + v) & 0xFFFF);
  // check_hits ($9AB7)
  P.check_hits = function () {
    if (M[STATE] === 0x18) return;
    for (let x = 4; x >= 0; x--) {
      const hits = () => zp(HITS, x);
      if (hits() & 7) continue;
      if ((hits() & 0x90) === 0x90) {
        const item = zp(THINGS, x) & 0xF0;
        if (item === 0x60) {
          // a checkpoint cross
          const col = M[0x4E], same = col === M[0x4F];
          M[0x4F] = col;
          if (!same) P.play_sfx(5);
          const row = (M[0x1D] + M[BAND] + (M[0x1E] >= 2 ? 1 : 0)) & 255;
          const sameRow = row === M[0x1B];
          M[0x1B] = row;
          if (!sameRow) P.play_sfx(5);
        } else if (item && item < 0x60) {
          P.add_points(M[0x9E1B + (item >> 4)]);
          const v = (x + M[0x1D] + (M[0x1E] >= 2 ? 1 : 0)) & 255;
          M[0x0D] = v;
          const t = taken(v) | M[0xA3B7 + M[0x4E]];
          M[(0x74 + v) & 0xFFFF] = t;
          if (M[0x70]) { M[0x70] = 0; P.start_tune(); }
          P.check_won();
          P.play_sfx(2);
        }
      }
      let burst = false;
      if ((hits() & 0x50) === 0x50) {
        const c = zp(THINGS, x) & 0x0F;
        if (c === 4) {
          // the rat, caught when Harry came onto its screen from the left
          if (M[0x51] || !M[0x52]) continue;
          M[0x77] |= 2;
          zpw(THINGS, x, zp(THINGS, x) & 0xF0);
          zpw(CX, x, 0);
          P.add_points(0x51);
          if (M[0x70]) { M[0x70] = 0; P.start_tune(); }
          P.play_sfx(2);
          continue;
        }
        if (c === 3) {
          // a balloon grabbed
          zpw(THINGS, x, zp(THINGS, x) & 0xF0);
          zpw(CFRAME, x, 0);
          M[STATE] = 0x12 | (M[STATE] & 1);
          M[0x70] = 3;
          P.start_tune();
          continue;
        }
        if ((M[STATE] & 0x7E) === 0x12) burst = true;
        else M[STATE] = 0x98;
      }
      if (!burst && (hits() & 0x60) === 0x60) burst = true;
      if (burst) {
        M[STATE] = (M[STATE] & 1) | 0x8E;
        M[0x70] = 1;
        P.start_tune();
        P.play_sfx(3);
      }
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
