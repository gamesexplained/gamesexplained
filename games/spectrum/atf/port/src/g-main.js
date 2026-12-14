// The main program ($8000-$8104), the interrupt ($8301-$83FA) and the small routines around them:
// the title and the hall of fame in turn, a new war, the reports and the arming screen before each
// sortie, the flight loop, and what follows a landing, a crash or the end of the war.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};

G.main = function (P) {
  const M = P.M, w = P.w, setw = P.setw;

  // The main program's checkpoints: the address of each CALL in its body.
  const FLIGHT = [0x805E, 0x8061, 0x8064, 0x8067, 0x806A, 0x806D, 0x8070, 0x8073, 0x8076, 0x8079, 0x807C, 0x807F,
    0x8082, 0x8085, 0x8088, 0x808B, 0x808E, 0x8091, 0x8094, 0x8097, 0x809A, 0x809D, 0x80A0];
  const FLIGHT_CALLS = ['clear_view_buffer', 'landscape_grid', 'draw_landscape', 'draw_ground_objects', 'fly',
    'damage_and_crash', 'move_interceptors', 'scramble_interceptors', 'enemy_aircraft', 'enemy_shots', 'weapons', 'sams',
    'hold_mode', 'copy_view', 'far_hit_burst', 'change_terrain', 'move_over_map', 'show_heading', 'scanner_update',
    'show_hud', 'switches', 'computer', 'message_line'];
  P.CHECKPOINTS = [0x8007, 0x800A, 0x8011, 0x8017, 0x8022, 0x8025, 0x8028, 0x802B, 0x8033, 0x8036, 0x8039, 0x803C,
    0x8042, 0x8048, 0x804B, 0x804E, 0x8051, ...FLIGHT, 0x80B1, 0x80BB, 0x80BE, 0x80C6, 0x80CB, 0x80D5, 0x80D8, 0x80E0,
    0x80E3, 0x80E9, 0x80EF, 0x80F2, 0x80FF,
    // in the security check, after each question picked from the refresh register
    0xE80F, 0xE935,
    // each turn of a loop that reads the keys: the title's wait, a menu, the hall of fame's wait and
    // its name, the reports' wait for fire, the arming screen and the crash report after each delay;
    // and back from the arming screen, where the interrupt that plays its key click has run
    0x7134, 0x7022, 0x6DF3, 0x7156, 0x7977, 0x8AF8, 0x93E8, 0x8054,
    // each click of the database's beep
    0xB5FB];
  P.PASS_AT = 0x805E;

  // the delay loop ($8D57): 128 x 256 turns of DJNZ, 428,321 T-states from the CALL to the RET
  P.DELAY_T = 428321;
  P.def(0x8D57, 'delay', function (r) { return {}; });

  // main ($8000), from at: $8000 (the hand-over and the restart) or $805E (a moment of play saved
  // where the flight loop begins).
  P.main = function* (at) {
    for (;;) {
      if (at === 0x8000) {
        M[0x83FC] = 0;
        yield { cp: 0x8007 }; P.setup_interrupt({});
        yield { cp: 0x800A }; P.silence({});
        M[0xFF53] = 0;
        yield { cp: 0x8011 }; const t = yield* P.title_menu({});
        if (!t.cf) {
          yield { cp: 0x8017 }; yield* P.hall_of_fame({ a: t.a, cf: true });
          continue;
        }
        setw(0xFF5B, 0);
        yield { cp: 0x8022 }; P.clear_screen({});
        yield { cp: 0x8025 }; P.new_war({});
        yield { cp: 0x8028 }; P.new_game({});
        yield { cp: 0x802B }; P.make_small_map({});
        M[0xFF5E] = 3;
        at = 0x8033;
      }
      if (at === 0x8033) {
        yield { cp: 0x8033 }; P.count_forces({});
        yield { cp: 0x8036 }; yield* P.intelligence_map({});
        yield { cp: 0x8039 }; yield* P.status_report({});
        yield { cp: 0x803C }; const r = P.war_over({});
        if (r.a & 255) {
          yield { cp: 0x8042 }; yield* P.game_over({ a: r.a });
          at = 0x80F2;
        } else {
          yield { cp: 0x8048 }; P.draw_cockpit({});
          yield { cp: 0x804B }; P.scanner_draw({});
          yield { cp: 0x804E }; P.draw_undercarriage({});
          yield { cp: 0x8051 }; yield* P.arming({});
          yield { cp: 0x8054 };
          M[0xFF53] = 1;
          M[0xFF58] |= 1;
          at = 0x805E;
        }
      }
      if (at === 0x805E) {
        // the flight loop, until a crash ($FF5D reaches $18) or the end of a landing ($BBB5 = 6)
        for (;;) {
          for (let k = 0; k < FLIGHT.length; k++) {
            yield { cp: FLIGHT[k] };
            const f = P[FLIGHT_CALLS[k]];
            if (P.GEN.has(FLIGHT_CALLS[k])) yield* f({}); else f({});
          }
          if (M[0xFF5D] === 0x18) { at = 0x80C4; break; }
          if (M[0xBBB5] === 6) { at = 0x80B1; break; }
        }
      }
      if (at === 0x80B1) {
        // landed: the war moves on a turn, and the mission's report
        yield { cp: 0x80B1 }; P.silence({});
        M[0xFF75] = 0; M[0xFF53] = 0;
        yield { cp: 0x80BB }; P.war_turn({});
        yield { cp: 0x80BE }; yield* P.mission_report({});
        at = 0x8033;
        continue;
      }
      if (at === 0x80C4) {
        // crashed: a pause, the aircraft back at its base, the war's turn, one ATF fewer, the crash
        // and the mission reported; a new ATF, or with none left the end of the game
        for (let b = 0x10; b > 0; b--) { yield { cp: 0x80C6 }; P.delay({}); }
        yield { cp: 0x80CB }; P.silence({});
        M[0xFF75] = 0; M[0xFF53] = 0;
        yield { cp: 0x80D5 }; P.restore_position({});
        yield { cp: 0x80D8 }; P.war_turn({});
        M[0xFF5E] = (M[0xFF5E] - 1) & 255;
        const last = M[0xFF5E] === 0;
        yield { cp: 0x80E0 }; yield* P.crash_report({});
        yield { cp: 0x80E3 }; yield* P.mission_report({});
        if (!last) {
          yield { cp: 0x80E9 }; P.new_game({});
          at = 0x8033;
          continue;
        }
        yield { cp: 0x80EF }; P.count_forces({});
        at = 0x80F2;
      }
      if (at === 0x80F2) {
        // the game over: the score offered to the hall of fame
        yield { cp: 0x80F2 }; P.silence({});
        M[0xFF53] = 0; M[0xFF52] = 0;
        yield { cp: 0x80FF }; yield* P.hall_of_fame({ a: 0, hl: w(0xFF5B), cf: false });
        at = 0x8000;
      }
    }
  };
  P.GEN.add('main');

  // The program as the page and the lockstep run it: main from the security check before it
  // ('security'), from the hand-over (true) or from the flight loop (false), started again at $8000
  // when the interrupt asks for the hidden restart.
  P.program = function* (boot) {
    if (boot === 'security') yield* P.security_check({});
    let at = boot ? 0x8000 : 0x805E;
    for (;;) {
      P.restart = false;
      const g = P.main(at);
      let r = g.next();
      while (!r.done) {
        const x = yield r.value;
        if (P.restart) break;
        r = g.next(x);
      }
      at = 0x8000;
    }
  };

  // setup_interrupt ($8301): the random seed from the refresh register; JR at $FFFF (whose offset is
  // the ROM's first byte, $F3, so it lands at $FFF4) and JP $831F at $FFF4; IM 2 with I = $82,
  // where every byte of $8200-$8300 is $FF, so the vector is $FFFF.
  P.def(0x8301, 'setup_interrupt', function (r) {
    M[0xF167] = P.readR();
    M[0xFFFF] = 0x18;
    M[0xFFF4] = 0xC3;
    setw(0xFFF5, 0x831F);
    return {};
  });

  // silence ($8749): no effect asked for and none playing
  P.def(0x8749, 'silence', function (r) {
    M[0xFF59] = 0; M[0xFF58] = 0;
    return { a: 0 };
  });

  // restore_position ($674B): the ATF back at the base it took off from
  P.def(0x674B, 'restore_position', function (r) {
    setw(0xFF0E, w(0xFF12)); setw(0xFF10, w(0xFF14));
    return { hl: w(0xFF14) };
  });

  // war_turn ($CCF6): between sorties, the base's mark taken off, strengths grown, forces moved,
  // battles fought, installations built, and the mark put back
  P.def(0xCCF6, 'war_turn', function (r) {
    P.find_base_under_atf({});
    P.grow_strengths({});
    P.move_forces({});
    P.battles({});
    P.build_installations({});
    return P.clear_base_mark({});
  });

  // fill_screen_colour ($6F38): the border and every attribute: paper and ink both colour A
  P.def(0x6F38, 'fill_screen_colour', function (r) {
    const a = r.a & 7;
    M[0xFF5A] = r.a & 255;
    P.io.out(0xFE, r.a & 255);
    const v = (r.a | (a << 3)) & 255;
    M.fill(v, 0x5800, 0x5B00);
    return { a: v, b: 0, c: 0, hl: 0x5B00, de: 0x5B01 };
  });

  // hold_mode ($8702): H held stops the game, the beeper silenced and HOLD shown, until H is let
  // go, pressed and let go again
  const hHeld = () => !(P.io.in(0xBFFE) & 0x10);
  P.def(0x8740, 'wait_h_released', function* (r) {
    while (hHeld()) yield;
    return {};
  });
  P.def(0x8702, 'hold_mode', function* (r) {
    if (!hHeld()) return {};
    P.silence({});
    for (let k = 0; k < 8; k++) { M[0x4825 + (k << 8)] = 0; M[0x4833 + (k << 8)] = 0; }
    P.print_text({ hl: 0x8753 });
    yield* P.wait_h_released({});
    while (!hHeld()) yield;
    yield* P.wait_h_released({});
    for (let k = 0; k < 0x12; k++) M[0x5923 + k] = M[0x5922];
    M[0xFF58] |= 1;
    return {};
  });

  // The interrupt ($831F), fifty times a second: the hidden restart; the frame counter; the
  // view's paper flashed red after a hit; the sortie's clock; the view shaken and the alarm clicked
  // while the warning ($FF6E) runs; and a frame of the beeper's effects.
  P.interrupt = function () {
    P.inIrq = true;
    try {
      const row = h => P.io.in((h << 8) | 0xFE);
      // CAPS SHIFT and SPACE held, and every key of 1-5 and 6-0
      const all = !(row(0xFE) & 1) && !(row(0x7F) & 1) && ((row(0xF7) | 0xE0) & 255) === 0xE0 && ((row(0xEF) | 0xE0) & 255) === 0xE0;
      if (all) {
        M[0x83FC] = (M[0x83FC] + 1) & 255;
        if (M[0x83FC] === 0x18) { P.restart = true; return; }
      } else M[0x83FC] = 0;
      setw(0xFF54, w(0xFF54) + 1);
      if (M[0xFF53]) {
        const hit = M[0xFF52];
        let c = 0x28;
        if ((hit & 3) === 3) { M[0xFF52] = 0; c = 0x10; }
        if (M[0x5828] !== c) {
          for (let y = 0; y < 7; y++) for (let x = 0; x < 20; x++) { const a = 0x5822 + y * 32 + x; M[a] = (M[a] & 0xC7) | c; }
        }
        if (hit) M[0xFF52] = hit - 1;
      }
      if (M[0xFF75]) {
        let n = (M[0x83FB] + 1) & 255;
        if (n === 0x5A) { setw(0xFF72, w(0xFF72) + 1); n = 0; }
        M[0x83FB] = n;
      }
      if (!(M[0xFF6E] & 0x7F)) M[0xBF3C] = 6;
      else {
        const a = M[0xBF3C];
        M[0xBF3C] = a === 6 ? 7 : a === 7 ? 5 : 7;
        if (M[0xFF57]) P.io.out(0xFE, P.irqR() & 0x10);
        M[0xFF6E] = ((M[0xFF6E] - 1) & 255) ^ 0x80;
      }
      P.beeper_effects({});
    } finally { P.inIrq = false; }
  };
  // the refresh register as the interrupt reads it for the alarm's click ($83E1): P.io.irqR in the
  // tests, a number of the page's own otherwise
  P.irqR = () => (P.io.irqR ? P.io.irqR() : P.readR()) & 255;
};
})(typeof window !== 'undefined' ? window : globalThis);
