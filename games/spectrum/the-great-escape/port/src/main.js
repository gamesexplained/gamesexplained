/* port/src/main.js */
// The main loop ($9D78) and the routines next to it in memory ($9DCF-$A15E): morale, the BREAK
// key, the player's controls, the flag that says whether the hero is where his routine allows,
// the bell, the score and the morale flag's movement.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a), setWord = (a, v) => TGE.setWord(M, a, v);

    // $9D78: the game proper begins by putting the hero in his room, then the main loop runs for
    // good. A RESTART (the stack reset and $691A's jump back to the loop) starts it again at $9D7B.
    // inLoop: start at $9D7B, as a moment of play saved there does.
    P.main_loop = function* (inLoop) {
      let first = !inLoop;
      for (;;) {
        try {
          if (first) { first = false; P.enter_room(); }
          for (;;) {
            yield { cp: 0x9D7B }; P.check_morale();
            yield { cp: 0x9D7E }; yield* P.check_break();
            yield { cp: 0x9D81 }; P.message_tick();
            yield { cp: 0x9D84 }; P.read_controls();
            yield { cp: 0x9D87 }; yield* P.check_bounds();
            yield { cp: 0x9D8A }; P.restore_tiles();
            yield { cp: 0x9D8D }; P.move_one_character();
            yield { cp: 0x9D90 }; P.run_suspicion();
            yield { cp: 0x9D93 }; P.drop_offscreen();
            yield { cp: 0x9D96 }; P.bring_in_characters();
            yield { cp: 0x9D99 }; P.mark_nearby_items();
            yield { cp: 0x9D9C }; P.ring_bell();
            yield { cp: 0x9D9F }; P.animate_all();
            yield { cp: 0x9DA2 }; P.scroll_map();
            yield { cp: 0x9DA5 }; P.message_tick();
            yield { cp: 0x9DA8 }; P.ring_bell();
            yield { cp: 0x9DAB }; P.draw_sprites();
            yield { cp: 0x9DAE }; P.blit_window();
            yield { cp: 0x9DB1 }; P.ring_bell();
            yield { cp: 0x9DB8 }; if (M[0xA146]) P.night_lights();
            yield { cp: 0x9DBF }; if (M[0x68A0]) P.indoor_delay();
            yield { cp: 0x9DC2 }; P.wave_flag();
            yield { cp: 0x9DCA }; if ((M[0xA12F] & 0x3F) === 0) P.timed_event();
          }
        } catch (e) {
          if (e !== TGE.RESTART) throw e;
        }
      }
    };

    // Registers one routine leaves and a later one uses without setting: C after message_tick,
    // which the lock-picking message is queued with (queue_message keeps it beside the message).
    P.leak = { c: 0, f: 0 };

    // $9DCF: morale below 2 queues MORALE IS ZERO and takes the controls away for good.
    P.check_morale = function () {
      if (M[0xA13C] >= 2) return;
      P.queue_message(0x0F, 0x00);
      M[0xA13B] = 0xFF;
      M[0xA139] = 0;
    };

    // $9DE5: CAPS SHIFT and SPACE together ask whether to give up; Y starts a new game, any other
    // answer puts the picture back as it was.
    P.check_break = function* () {
      P.leak.c = 0xFE;
      if (P.io.in(0xFEFE) & 1) return;
      if (P.io.in(0x7FFE) & 1) return;
      P.clear_screen();
      if (yield* P.ask_yes_no()) { P.reset_game(); return; }
      if (M[0x68A0] === 0) { P.redraw_outdoors(); return; }
      P.enter_room();
    };

    // $9E07: the player's input, once a pass, unless the hero is in solitary or has no morale left.
    P.read_controls = function () {
      if (M[0xA13A] | M[0xA13B]) return;
      const busy = M[0x8001] & 3;
      if (busy) {
        M[0xA139] = 0x1F;
        if (busy === 1) P.picking_lock(); else P.cutting_wire();
        return;
      }
      let a = P.read_input();
      if (a === 0) {
        if (M[0xA139] === 0) return;
        M[0xA139]--;
        a = 0;
      } else {
        M[0xA139] = 0x1F;
        let flag = 0;
        if (M[0xA13F]) {
          // in bed: he gets up
          setWord(0x8002, 0x012C);
          setWord(0x8004, 0x2E2E);
          setWord(0x800F, 0x002E);
          setWord(0x8011, 0x002E);
          M[0x8013] = 0x18;
          M[0x6C61] = 0x09;
          flag = 0xA13F;
        } else if (M[0xA137]) {
          // at the breakfast bench: he stands up
          setWord(0x8002, 0x002B);
          M[0x800F] = 0x34;
          M[0x8011] = 0x3E;
          M[0x6F58] = 0x0D;
          flag = 0xA137;
        }
        if (flag) {
          M[flag] = 0;
          P.setup_room();
          P.draw_room_tiles();
        }
        if (a >= 9) { P.fire_action(a); a = 0x80; }
      }
      // 9E8F: a change of input is marked for the animation
      if (a === M[0x800D]) return;
      M[0x800D] = a | 0x80;
    };

    // $9E98: while a lock is picked the controls wait for the game counter to reach the time set.
    P.picking_lock = function () {
      if (M[0xA145] !== M[0xA12F]) return;
      const door = word(0xA143);
      M[door] &= 0x7F;
      P.queue_message(0x06, P.leak.c);
      P.stop_lock_or_wire();
    };
    // $9EAA: the hero is no longer picking a lock or cutting wire.
    P.stop_lock_or_wire = function () { M[0x8001] &= 0xFC; };

    // $9EB2: cutting through the fence; for the last three counts the hero walks into it.
    P.cutting_wire = function () {
      const left = (M[0xA145] - M[0xA12F]) & 0xFF;
      if (left === 0) {
        M[0x800E] = 0;
        M[0x800D] = 0x80;
        M[0x8013] = 0x18;
        P.stop_lock_or_wire();
        return;
      }
      if (left >= 4) return;
      M[0x800D] = M[0x9EE0 + (M[0x800E] & 3)];
    };

    // $9F21: where the hero is against where his routine lets him be; also the escape at the
    // edge of the map.
    P.check_bounds = function* () {
      if (M[0x68A0] === 0) {
        const cf = P.pos_to_small(0x800F, 0x81B8);
        if (word(0x8018) - 0x06C8 - (cf ? 1 : 0) >= 0) return yield* P.escaped();
        if (word(0x801A) - 0x0448 >= 0) return yield* P.escaped();
      } else {
        M[0x81B8] = M[0x800F]; M[0x81B9] = M[0x8011]; M[0x81BA] = M[0x8013];
      }
      if (M[0x8001] & 3) return P.flag_red();
      if (M[0xA13D] >= 0x64) return M[0x68A0] === 2 ? P.flag_green() : P.flag_red();
      if (M[0xA13A]) return P.flag_green();
      const route = M[0x8002];
      let c = M[0x8003];
      if (route & 0x80) c = (c + 1) & 0xFF;
      if (route === 0xFF) {
        const area = (M[0x8003] & 0xF8) === 8 ? 1 : 2;
        return P.in_place(area) ? P.flag_green() : P.flag_red();
      }
      const r = route & 0x7F;
      let hl = 0x9EE4, found = false;
      for (let b = 7; b; b--) {
        if (M[hl] === r) { found = true; hl++; break; }
        hl += 3;
      }
      if (!found) return P.flag_green();
      const list = word(hl);
      if (P.in_place(M[(list + c) & 0xFFFF])) return P.flag_green();
      let p = list;
      if (M[0x8002] & 0x80) p++;
      for (let i = 0; ; i++) {
        const v = M[(p + i) & 0xFFFF];
        if (v === 0xFF) return P.flag_red();
        if (P.in_place(v)) {
          P.set_hero_route(M[0x8002], i);
          return P.flag_green();
        }
      }
    };
    P.flag_green = function () { P.set_flag(0x00, 0x44); };
    P.flag_red = function () {
      if (M[0x5842] === 0x42) return;
      M[0x800D] = 0;
      P.set_flag(0xFF, 0x42);
    };
    // $9FE1: the flag's state and its colour; going green stops the bell.
    P.set_flag = function (state, colour) {
      M[0xA138] = state;
      if (M[0x5842] === colour) return;
      if (colour === 0x44) M[0xA130] = 0xFF;
      P.flag_colour(colour);
    };

    // $A007: whether the hero is in a place: bit 7 set, a room by number; otherwise one of the
    // three areas of the camp outdoors. True for the zero flag set.
    P.in_place = function (a) {
      if (a & 0x80) return (a & 0x7F) === M[0x68A0];
      if (M[0x68A0]) return false;
      return P.in_area(a, 0x81B8);
    };
    // $A01A: whether the position at de is inside the area's rectangle (at $9F15, four bytes each).
    P.in_area = function (a, de) {
      let hl = (0x9F15 + ((a * 4) & 0xFF)) & 0xFFFF;
      for (let i = 0; i < 2; i++) {
        const v = M[de + i];
        if (v < M[hl]) return false;
        if (v >= M[hl + 1]) return false;
        hl += 2;
      }
      return true;
    };

    // $A035: the game counter moves on, and every other pass the flag moves one line towards the
    // morale and is drawn, waving.
    P.wave_flag = function () {
      const n = M[0xA12F] = (M[0xA12F] + 1) & 0xFF;
      if (n & 1) return;
      const want = M[0xA13C];
      if (want !== M[0xA140]) {
        if (want > M[0xA140]) { M[0xA140]++; setWord(0xA141, P.line_up(word(0xA141))); }
        else { M[0xA140]--; setWord(0xA141, P.line_down(word(0xA141))); }
      }
      const src = (M[0xA12F] & 2) ? 0xDA29 : 0xDA6B;
      P.plot_bitmap(3, 0x19, src, word(0xA141));
    };
    // $A071: the flag's colour, three cells wide and 19 rows down.
    P.flag_colour = function (a) {
      let hl = 0x5842;
      for (let b = 0x13; b; b--) { M[hl] = a; M[hl + 1] = a; M[hl + 2] = a; hl += 0x20; }
    };
    // $A082: the screen address one pixel line up.
    P.line_up = function (hl) {
      if (hl & 0x0700) return hl - 0x100;
      return (hl + ((hl & 0xFF) < 0x20 ? 0xFFE0 : 0x06E0)) & 0xFFFF;
    };
    // $A095: indoors the pass is slowed by a count of 4,095.
    P.indoor_delay = function () { P.spend(4095 * 26 + 10 - 5); };
    // $A09E: the bell rings while $A130 says so: 0 for ever, $FF not at all, otherwise that many
    // more calls.
    P.ring_bell = function () {
      const n = M[0xA130];
      if (n === 0xFF) return;
      if (n) {
        M[0xA130] = n - 1;
        if (n === 1) { M[0xA130] = 0xFF; return; }
      }
      if (M[0x518E] === 0x3F) { P.draw_bell(0xA147); return; }
      P.draw_bell(0xA153);
      P.beep(0x25, 0x30);
    };
    // $A0C9: the bell's picture, one byte across and 12 lines down.
    P.draw_bell = function (de) { P.plot_bitmap(1, 0x0C, de, 0x518E); };
    // $A0D2 and $A0E0: morale up or down by b, between 0 and $70.
    P.morale_up = function (b) { M[0xA13C] = Math.min(0x70, M[0xA13C] + b); };
    P.morale_down = function (b) { M[0xA13C] = Math.max(0, M[0xA13C] - b); };
    // $A0E9: an escape-worthy deed: morale 10 and 50 points.
    P.reward_big = function () { P.morale_up(0x0A); P.add_score(0x32); };
    // $A0F2: a small deed: morale 5 and 5 points.
    P.reward_small = function () { P.morale_up(0x05); P.add_score(0x05); };
    // $A0F9: b points added to the five digits at $A132, one at a time, then drawn.
    P.add_score = function (b) {
      for (; b; b = (b - 1) & 0xFF) {
        let hl = 0xA136;
        for (;;) {
          M[hl] = (M[hl] + 1) & 0xFF;
          if (M[hl] !== 10) break;
          M[hl] = 0; hl--;
        }
      }
      P.draw_score();
    };
    // $A10B: the score's five digits, every other column from $5094.
    P.draw_score = function () {
      let de = 0x5094;
      for (let i = 0; i < 5; i++) { P.plot_glyph(M[0xA132 + i], de); de += 2; }
    };
    // $A11D: the speaker toggled b times, c turns of a delay loop apart (the delay is written into
    // the loop at $A126).
    P.beep = function (b, c) {
      M[0xA126] = c;
      let a = 0x10;
      do {
        P.io.out(0xFE, a);
        P.spend(16 * (c || 256) + 33);
        a ^= 0x10;
        b = (b - 1) & 0xFF;
      } while (b);
    };
    // Time a routine spends in a loop of its own, for a page's clock (the lockstep times the game).
    P.spend = function (t) { if (P.io.spend) P.io.spend(t); };
  });
})(typeof window !== 'undefined' ? window : globalThis);
