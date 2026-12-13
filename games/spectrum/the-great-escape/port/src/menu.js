/* port/src/menu.js */
// The start ($F163) and the menu ($F1E0-$F545): the screen's frame, flag, medals and bell drawn
// from the static tiles at $7F00, the menu of controls with its tune on the beeper, the keys the
// player defines, and the game set up and started.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a), setWord = (a, v) => TGE.setWord(M, a, v);
    const lo = (hl, n) => (hl & 0xFF00) | ((hl + n) & 0xFF);

    // $F163: where the loader hands over ($F068 jumps here). The screen cleared, the flag
    // coloured, the first control highlighted, the frame and menu drawn, the score shown and the
    // menu run until the game starts. Then the table of reversed bytes is built at $7F00 (over the
    // static tiles, no longer wanted), the eight slots for characters on screen set up (the first
    // for the hero, the rest empty), the buffers from $8100 cleared, and a new game begun.
    P.start = function* () {
      P.wipe_full_screen();
      P.flag_colour(0x44);
      P.set_menu_attrs(0x44, 0x46);
      P.plot_statics();
      P.draw_score();
      yield* P.menu_screen();
      for (let l = 0; l < 256; l++) {
        let a = l, c = 0;
        for (let k = 0; k < 8; k++) { c = (c << 1) | (a & 1); a >>= 1; }
        M[0x7F00 + l] = c;
      }
      for (let s = 0; s < 8; s++) M.copyWithin(0x8000 + 0x20 * s, 0xF1C9, 0xF1C9 + 0x17);
      for (let s = 1; s < 8; s++) { M[0x8000 + 0x20 * s] = 0xFF; M[0x8001 + 0x20 * s] = 0xFF; }
      M.fill(0, 0x8100, 0x8218);
      try { P.reset_game(); } catch (e) { if (e !== TGE.RESTART) throw e; }
      yield* P.main_loop(true);
    };

    // $F257: the screen's pixels cleared, its colours white on black, the border black.
    P.wipe_full_screen = function () {
      M.fill(0, 0x4000, 0x5800);
      M.fill(0x07, 0x5800, 0x5B00);
      P.io.out(0xFE, 0);
    };

    // $F408: the colour e for menu line a, ten cells from $590D, a line being 64 bytes on; the
    // count is a byte, so the start calls it with $44 and comes back round to the first line.
    P.set_menu_attrs = function (a, e) {
      let hl = 0x590D;
      for (let b = a; b; b--) hl = lo(hl, 0x40);
      for (let k = 0; k < 10; k++) { M[hl] = e; hl = lo(hl, 1); }
    };

    // $F1E0: the eighteen runs of static tiles listed at $F076 (the window's border, the flag's
    // pole and grass, the medals, the bell and the corners), then the eight lines of the menu at
    // $F446.
    P.plot_statics = function () {
      let hl = 0xF076;
      for (let b = 0x12; b; b--) {
        const de = word(hl); hl += 2;
        hl = P.plot_static_tiles(de, hl, (M[hl] & 0x80) ? 0xFF : 0x00);
      }
      let p = 0xF446;
      for (let b = 8; b; b--) p = P.plot_text(p);
    };

    // $F20B: a run of static tiles from screen address de: a count (bit 7 set for a run down the
    // screen, clear across, kept at $F075) and the tiles' numbers, each nine bytes at $7F00 + 9n,
    // eight of pixels and a colour. Gives back the address after the run.
    P.plot_static_tiles = function (de, hl, dir) {
      M[0xF075] = dir;
      let b = M[hl] & 0x7F;
      hl = (hl + 1) & 0xFFFF;
      let scr = de;
      do {
        let src = (0x7F00 + M[hl] * 9) & 0xFFFF;
        let d = scr;
        for (let k = 0; k < 8; k++) {
          M[d] = M[src];
          d = (((d >> 8) + 1) & 0xFF) << 8 | (d & 0xFF);
          src = (src + 1) & 0xFFFF;
        }
        d = (((d >> 8) - 1) & 0xFF) << 8 | (d & 0xFF);
        const hi = d >> 8;
        const at = hi < 0x48 ? 0x58 : hi < 0x50 ? 0x59 : 0x5A;
        M[(at << 8) | (d & 0xFF)] = M[src];
        if (!M[0xF075]) scr = ((((d >> 8) - 7) & 0xFF) << 8) | ((d + 1) & 0xFF);
        else scr = P.line_down(d);
        hl = (hl + 1) & 0xFFFF;
        b = (b - 1) & 0xFF;
      } while (b);
      return hl;
    };

    // $F41C: the menu's keys: 1 to 4 (the first held) choose a control, 0 starts; $FF for none.
    P.menu_keyscan = function () {
      let a = (~P.io.in(0xF7FE)) & 0x0F;
      if (a) {
        let e = 0;
        for (let b = 4; b; b--) { e++; if (a & 1) break; a >>= 1; }
        return e;
      }
      if (!(P.io.in(0xEFFE) & 0x01)) return 0;
      return 0xFF;
    };

    // $F271: a control chosen moves the highlight ($F445 is the choice: 0 keys, 1 Kempston,
    // 2 Sinclair, 3 Protek, from the table at $F43D). 0 copies the chosen input routine to $F075,
    // where the game calls it, has the player define the keys if the choice is the keyboard, and
    // starts the game: true.
    P.check_menu_keys = function* () {
      const a = P.menu_keyscan();
      if (a === 0xFF) return false;
      if (a) {
        P.set_menu_attrs(M[0xF445], 0x07);
        M[0xF445] = a - 1;
        P.set_menu_attrs(a - 1, 0x46);
        return false;
      }
      const two = (M[0xF445] * 2) & 0xFF;
      const src = word(0xF43D + two);
      M.copyWithin(0xF075, src, src + 0x4A);
      if (!two) yield* P.choose_keys();
      return true;
    };

    // $F335: the game window's 23 bytes of each of its 128 lines cleared, through the table of
    // screen addresses at $EDD3 popped as a stack; sp, kept at $EDD1, is the stack pointer here.
    P.wipe_game_window = function (sp) {
      setWord(0xEDD1, sp);
      for (let r = 0; r < 128; r++) {
        let hl = word(0xEDD3 + 2 * r);
        for (let k = 0; k < 23; k++) { M[hl] = 0; hl = lo(hl, 1); }
      }
    };

    // $F350: CHOOSE KEYS: the prompts from $F2AD, then for each of the five keys a scan of the
    // keyboard's eight half-rows (their high bytes at $F2E2) until one is pressed that is not
    // taken already. A key is taken only after a scan with none down, so one held is never taken
    // twice. Its half-row and bit go into the five pairs at $F06B and its name is written beside
    // its prompt, the screen address put in the instruction at $F3E8: from the glyphs at $F303
    // (five a half-row), or for ENTER, CAPS, SYMBOL and SPACE a word at $F2EB. After a pause, the
    // question: N starts the choice again.
    P.choose_keys = function* () {
      for (;;) {
        P.wipe_game_window(0xFFF6);
        P.set_window_colour(0x07);
        let hl = 0xF2AD;
        for (let b = 6; b; b--) hl = P.plot_text(hl);
        M.fill(0, 0xF06B, 0xF075);
        let p = 0xF32B;
        for (let k = 5; k; k--) {
          setWord(0xF3E9, word(p)); p += 2;
          // A and A' as the scan keeps them: A' is non-zero until a scan has found no key down
          let a1 = 0xFF, a2 = 0, t, row, c, b;
          scan: for (;;) {
            t = a1; a1 = a2; a2 = t;
            yield;
            let q = 0xF2E1, d = 0xFF;
            for (;;) {
              q++; d = (d + 1) & 0xFF;
              a1 = M[q];
              if (!a1) continue scan;
              b = a1;
              const e = (~P.io.in((b << 8) | 0xFE)) & 0xFF;
              c = 0x20;
              let hit = false;
              for (;;) {
                const out = c & 1; c >>= 1;
                if (out) break;
                if (c & e) { hit = true; break; }
              }
              if (!hit) continue;
              a1 = c & e;
              t = a1; a1 = a2; a2 = t;
              if (a1) continue scan;
              a1 = d; t = a1; a1 = a2; a2 = t;
              row = d;
              let s = 0xF06A, dup = false;
              for (;;) {
                s++;
                a1 = M[s];
                if (!a1) break;
                s++;
                if (a1 !== b) continue;
                a1 = M[s];
                if (a1 === c) { dup = true; break; }
              }
              if (dup) continue scan;
              M[s] = b; M[lo(s, 1)] = c;
              t = a1; a1 = a2; a2 = t;
              break scan;
            }
          }
          let g = (0xF302 + ((row * 5) & 0xFF)) & 0xFFFF;
          for (let m = c; ; ) { g = (g + 1) & 0xFFFF; const out = m & 1; m >>= 1; if (out) break; }
          let n = 1;
          if (M[g] & 0x80) { g = 0xF2EB + (M[g] & 0x7F); n = M[g]; g++; }
          let de = word(0xF3E9);
          do { de = P.plot_char(g, de); g = (g + 1) & 0xFFFF; n = (n - 1) & 0xFF; } while (n);
        }
        yield { tstates: 0xFFFF * 26 - 5 + 10 };
        if (yield* P.ask_yes_no()) return;
      }
    };

    // $F4B7: the menu, until 0 starts the game: the keys, the flag, then a note of the tune, two
    // voices from $F546 and $F7C7 (each a list of notes ending $FF), played together on the
    // beeper for 24 x 255 turns of a loop: each voice counts down its period (note_period) and
    // turns the speaker over when it runs out. Note 0 (its period $FEFE) is a rest in the first
    // voice; in the second it plays the first voice's note instead.
    P.menu_screen = function* () {
      for (;;) {
        yield { cp: 0xF4B7 };
        if (yield* P.check_menu_keys()) return;
        yield { cp: 0xF4BA };
        P.wave_flag();
        let t = 16 + 6;
        let i = (word(0xF541) + 1) & 0xFFFF;
        for (;;) {
          setWord(0xF541, i);
          t += 16 + 10 + 11 + 7 + 7;
          if (M[(0xF546 + i) & 0xFFFF] !== 0xFF) { t += 12; break; }
          t += 7 + 10 + 12; i = 0;
        }
        const v0 = P.note_period(M[(0xF546 + i) & 0xFFFF]);
        t += v0.t + 4 + 16 + 6;
        let j = (word(0xF543) + 1) & 0xFFFF;
        for (;;) {
          setWord(0xF543, j);
          t += 16 + 10 + 11 + 7 + 7;
          if (M[(0xF7C7 + j) & 0xFFFF] !== 0xFF) { t += 12; break; }
          t += 7 + 10 + 12; j = 0;
        }
        let v1 = P.note_period(M[(0xF7C7 + j) & 0xFFFF]);
        t += v1.t + 4 + 4 + 11 + 7;
        if (v1.b === 0xFF) { v1 = { b: v0.b, c: v0.c, d: v0.b, e: v0.c }; t += 7 + 4 + 10 + 4 + 4 + 4 + 12; }
        else t += 12 + 10;
        const ch = [{ b: v0.b, c: v0.c, d: v0.d, e: v0.e, l: 0 }, { b: v1.b, c: v1.c, d: v1.d, e: v1.e, l: 0 }];
        t += 7;
        for (let a = 0x18; a; a--) {
          t += 4 + 7;
          for (let h = 0xFF; h; h--) {
            for (let k = 0; k < 2; k++) {
              const v = ch[k];
              v.b = (v.b - 1) & 0xFF;
              if (v.b) t += 13;
              else {
                t += 8 + 4 + 10;
                v.c = (v.c - 1) & 0xFF;
                if (!v.c) {
                  v.l ^= 0x10;
                  t += 4 + 7 + 4 + 11;
                  yield { tstates: t };
                  t = 0;
                  P.io.out(0xFE, v.l);
                  t += 4 + 4;
                  v.c = v.e; v.b = v.d;
                }
              }
              t += 4;
            }
            t += 4 + 10;
          }
          t += 4 + 4 + 10;
        }
        t += 10;
        yield { tstates: t };
      }
    };

    // $F52C: note a's period from the table at $FA48 (two bytes a note): b and c, each one more
    // than the table's (c once more when b comes round to 0), the counts of the loop's inner and
    // outer turns; d and e keep them to start again. t: its T-states, the call included.
    P.note_period = function (a) {
      const p = (0xFA48 + ((a * 2) & 0xFF)) & 0xFFFF;
      let b = M[p], c = M[(p + 1) & 0xFFFF];
      c = (c + 1) & 0xFF; b = (b + 1) & 0xFF;
      let t = 17 + 4 + 10 + 4 + 7 + 11 + 7 + 6 + 7 + 4 + 4;
      if (!b) { c = (c + 1) & 0xFF; t += 7 + 4; } else t += 12;
      t += 7 + 4 + 4 + 10;
      return { b, c, d: b, e: c, t };
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
// end of port/src/menu.js
