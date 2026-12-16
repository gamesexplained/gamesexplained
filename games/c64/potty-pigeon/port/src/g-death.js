// A death and the game's end: the pigeon falls to the ground, flaps on its back with a buzz,
// falls off the screen, and the death tune plays while it rises again (pigeon_dies, $CBAE). With
// no lives left, game_over ($CD70): the landscape's start, the screen dark, GAME OVER, the moon,
// and a gravestone rising out of the ground under its own raster interrupt
// (game_over_interrupt, $CD8B), the tune played on until fire or SPACE, or its end.
(function (root) {
'use strict';
const G = root.PPGroups = root.PPGroups || {};
G.death = function (P) {
  const M = P.M;
  const io = P.io;
  const vic = (r, v) => io.vicWrite(r, v & 255);
  const vr = r => io.vicRead(r);
  const sid = (r, v) => io.sidWrite(r, v & 255);

  P.CHECKPOINTS.push(0xCBE3, 0xCBB1, 0xCBFB, 0xCD2E, 0xCD93, 0xCEB6);

  // pigeon_dies ($CBAE): returns where the program goes, start_level ($62AE) or game_over ($CD70)
  P.pigeon_dies = function* () {
    // fall_to_ground ($CBE3): a line a step down to line $DA, its tone falling with it
    const fall = function* (head, bottom) {
      let c = 0;
      for (;;) {
        yield c ? { cp: head, cycles: c } : { cp: head };
        if (P.fall_tone().x >= bottom) return;
        vic(0x01, vr(0x01) + 1);
        c = P.loopXY(0xE6, 0xDC);
      }
    };
    yield* fall(0xCBE3, 0xDA);
    // j_CBB1: 59 steps of the buzz, the wing beat on its back
    let c = 0;
    for (;;) {
      yield c ? { cp: 0xCBB1, cycles: c } : { cp: 0xCBB1 };
      M[0x5640] = (M[0x5640] + 1) & 255;
      if (P.dying_noise().x === 0x3C) break;
      let x = (M[0x07F8] + 1) & 255;
      if (x >= 0x86) x = 0x80;
      M[0x07F8] = x;
      c = P.loopXY(0x82, 0xE6);
    }
    yield* fall(0xCBFB, 0xFF);
    M[0x5640] = 0;
    return yield* P.start_death_tune();
  };
  // fall_tone ($CC13) and dying_noise ($CC29), on voice 1; each returns X as it leaves it
  P.fall_tone = function () {
    const x = vr(0x01);
    sid(0x04, 0); sid(0x01, x); sid(0x05, 0x02); sid(0x04, 0x11);
    return { x };
  };
  P.dying_noise = function () {
    const x = M[0x5640];
    sid(0x04, 0); sid(0x01, x); sid(0x05, 0x11); sid(0x04, 0x81);
    return { x };
  };

  // start_death_tune ($CC3F) through death_tune_timers ($CD07) and lose_a_life ($CD63): the
  // pigeon white, the death tune's voices from $8500, $87A6 and $8809; with the LIVES digit at
  // 0 the game is over, else a life goes and the tune plays
  P.start_death_tune = function* () {
    vic(0x27, 1);
    M[0xDD] = 0x85; M[0xDC] = 0x00;
    M[0xDF] = 0x87; M[0xDE] = 0xA6;
    M[0xE1] = 0x88; M[0xE0] = 0x09;
    M[0x5647] = 1; M[0x5648] = 1;
    M[0x5649] = 1; M[0x564A] = 1;
    const x = P.silence_dropping().x;
    if (x === 0x30) return 0xCD70;
    M[0x0415] = (M[0x0415] - 1) & 255;
    return yield* P.death_tune_wait();
  };
  // silence_dropping ($6331): the dropping's sound off; X the LIVES digit
  P.silence_dropping = function () { M[0x5622] = 0; return { x: M[0x0415] }; };

  // A wait of counters in RAM ($564A, $564B), each counted up to its end and back to 0: the cycles
  // it takes. The death tune's steps are 100 by 18 of them, the game over's 100 by 22.
  P.count_delay = function (outerEnd) {
    let c = 0;
    for (;;) {
      do { M[0x564A] = (M[0x564A] + 1) & 255; c += 15; } while (M[0x564A] < 0x64);
      M[0x564A] = 0;
      M[0x564B] = (M[0x564B] + 1) & 255;
      c += 21;
      if (M[0x564B] >= outerEnd) break;
    }
    M[0x564B] = 0;
    return c;
  };
  // death_tune_wait ($CD10): a step of the tune about every half second; the pigeon rises a line a
  // step, to line $88; the tune's eighth bass note ends it, and restart_level ($CD47) starts the
  // level again (the main loop's return address pulled from the stack)
  P.death_tune_wait = function* () {
    for (;;) {
      const c = P.count_delay(0x12);
      yield { cp: 0xCD2E, cycles: c };
      P.play_tune_step();
      if (M[0xE0] >= 0x21) break;
      vic(0x01, vr(0x01) - 1);
      if (vr(0x01) < 0x88) vic(0x01, vr(0x01) + 1);
    }
    vic(0x27, 7);
    M[0x5640] = 0;
    M[0x01] = (M[0x01] + 1) & 255;
    M[0x17BF] = 0; M[0x17BB] = 0;
    M[0x01] = (M[0x01] - 1) & 255;
    return 0x62AE;
  };

  // game_over ($CD70): the map's window back to its start and drawn, the interrupt vector to
  // game_over_interrupt; then game_over_screen
  P.game_over = function* () {
    M[0x0341] = 0; M[0x0342] = 0x40;
    P.draw_landscape();
    P.sei();
    M[0x0314] = 0x8B; M[0x0315] = 0xCD;
    yield { cp: 0xCD93 };
    P.cli();
    vic(0x20, 0); vic(0x21, 0);
    vic(0x16, 0x17);
    for (let y = 0; y < 0x8C; y++) for (const o of [0xF0, 0x17C, 0x208, 0x294]) io.colourWrite(o + y, 0x0E);
    for (let y = 0; y < 0xC8; y++) io.colourWrite(0x320 + y, 0x0A);
    vic(0x23, 0x0B);
    // write_game_over ($CED7)
    for (let x = 0; x < 9; x++) { M[0x0487 + x] = M[0xCEFE + x]; io.colourWrite(0x87 + x, 1); }
    // game_over_sprites ($CE7A): the moon, then the tune on till fire, SPACE or its end
    vic(0x15, 0x03);
    vic(0x02, 0xFF); vic(0x03, 0x50);
    vic(0x28, 0x0B);
    M[0x07F9] = 0xF8;
    vic(0x10, 0);
    for (;;) {
      const c = P.count_delay(0x16);
      yield { cp: 0xCEB6, cycles: c };
      if (P.game_over_keys()) break;
      if (M[0xE0] >= 0x6A) break;
    }
    M[0x01] = (M[0x01] + 1) & 255;
    return 0xCEC1;
  };
  // game_over_keys ($6310): SPACE (any key in column 4 with row 1 left out) or fire ends the game
  // over (true); else the tune's step
  P.game_over_keys = function () {
    io.ciaWrite(0, 0x02);
    if (!(io.ciaRead(1) & 0x10)) return true;
    io.ciaWrite(0, 0xFF);
    if (!(io.ciaRead(0) & 0x10)) return true;
    P.play_tune_step();
    return false;
  };

  // game_over_interrupt ($CD8B) through game_over_bands ($CDCB): two bands a frame. At line 0 the
  // gravestone (sprite 0, frame $F6, grey) rises a line every eleven frames, to line $BA, and the
  // ten drops (characters $CC-$CF) step on; at line $CB sprite 0's frame becomes $FE, empty, so
  // the stone is cut off at the ground
  P.game_over_interrupt = function () {
    vic(0x19, 0x79);
    M[0xCDCA] = (M[0xCDCA] + 1) & 255;
    if (M[0xCDCA] === 0) {
      vic(0x12, 0);
      M[0x07F8] = 0xFE;
      return;
    }
    vic(0x12, 0xCB);
    M[0xCDCA] = 0xFF;
    let x = (M[0x564C] + 1) & 255;
    if (x >= 0x0B) {
      const y = (vr(0x01) - 1) & 255;
      if (y >= 0xBA) vic(0x01, y);
      x = 0;
    }
    M[0x564C] = x;
    M[0x07F8] = 0xF6;
    vic(0x27, 0x0C);
    // the drops: ten entries of three bytes at $CF08, a screen address and a character ($CC-$CF)
    for (let i = 0; i < 0x1D; i += 3) {
      let p = M[0xCF08 + i] | M[0xCF09 + i] << 8;
      M[0xF0] = p & 255; M[0xF1] = p >> 8;
      const ch = (M[0xCF0A + i] + 1) & 255;
      M[0xCF0A + i] = ch;
      if (ch >= 0xD0) {
        // a drop that has gone through its four characters moves up a row and a column to the
        // left; past the top of the screen it comes back near the bottom
        let q = (M[0xCF08 + i] | M[0xCF09 + i] << 8) - 0x29;
        M[0xCF08 + i] = q & 255; M[0xCF09 + i] = (q >> 8) & 255;
        if (M[0xCF09 + i] < 4) {
          q = (M[0xCF08 + i] | M[0xCF09 + i] << 8) + 0x2EC;
          M[0xCF08 + i] = q & 255; M[0xCF09 + i] = (q >> 8) & 255;
        }
        M[0xCF0A + i] = 0xCC;
      }
      if (M[p] >= 0xCC) M[p] = 0x20;
      p = M[0xCF08 + i] | M[0xCF09 + i] << 8;
      M[0xF0] = p & 255; M[0xF1] = p >> 8;
      if (M[p] === 0x20) M[p] = M[0xCF0A + i];
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
