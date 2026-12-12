/* port/src/main.js */
// The main loop ($9D7B) and the routines it calls first: morale, BREAK, the controls.
TGE.parts.push(function (P, M) {
  'use strict';
  const { RESTART } = TGE;

  // $9D7B: one pass of the game. Each call is a checkpoint, the address of its CALL. A routine that
  // resets the stack and jumps back here ($691A) throws RESTART, and the loop starts again at the top.
  P.main_loop = function* () {
    for (;;) {
      try {
        for (;;) {
          yield { cp: 0x9D7B }; P.check_morale();
          yield { cp: 0x9D7E }; yield* P.check_break();
          yield { cp: 0x9D81 }; P.message_tick();
          yield { cp: 0x9D84 }; P.read_controls();
          yield { cp: 0x9D87 }; P.check_bounds();
          yield { cp: 0x9D8A }; P.restore_tiles();
          yield { cp: 0x9D8D }; P.move_one_character();
          yield { cp: 0x9D90 }; P.run_suspicion();
          yield { cp: 0x9D93 }; P.drop_offscreen();
          yield { cp: 0x9D96 }; P.bring_in_characters();
          yield { cp: 0x9D99 }; P.mark_nearby_items();
          yield { cp: 0x9D9C }; yield* P.ring_bell();
          yield { cp: 0x9D9F }; P.animate_all();
          yield { cp: 0x9DA2 }; P.scroll_map();
          yield { cp: 0x9DA5 }; P.message_tick();
          yield { cp: 0x9DA8 }; yield* P.ring_bell();
          yield { cp: 0x9DAB }; P.draw_sprites();
          yield { cp: 0x9DAE }; P.blit_window();
          yield { cp: 0x9DB1 }; yield* P.ring_bell();
          yield { cp: 0x9DB4 }; if (M[0xA146]) P.night_lights();
          yield { cp: 0x9DBB }; if (M[0x68A0]) yield* P.indoor_delay();
          yield { cp: 0x9DC2 }; P.wave_flag();
          yield { cp: 0x9DC5 }; if ((M[0xA12F] & 0x3F) === 0) P.timed_event();
        }
      } catch (e) {
        if (e !== RESTART) throw e;
      }
    }
  };
}); // end of port/src/main.js
