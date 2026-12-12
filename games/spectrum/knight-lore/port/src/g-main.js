// The main program ($6100, $AF6C-$B095) and what waits for keys: the cold start and the restart,
// the menu, the life, room and pass loops, the object loop and the end of each pass, the pause,
// the game over and the end of the quest. P.program() is the whole game from the loader's
// hand-over, a generator (core.js): it yields { cp: a } at each checkpoint (P.CHECKPOINTS), the
// addresses where the game's main program calls a routine, a bare yield for each turn of a loop
// that polls the keys, and catches the ways the game leaves its routines by the stack.
(function (root) {
'use strict';
const G = root.KLGroups = root.KLGroups || {};

G.main = function (P) {
  const M = P.M;
  const V = { seed: 0x5BA0, pass_count: 0x5BA2, control_mode: 0x5BA4, rnd: 0x5BA5, prev_control_mode: 0x5BA6,
    room_played: 0x5BB2, new_room_draw: 0x5BB7, text_drawn: 0x5BB8, lives: 0x5BBA, obj_counter: 0x5BBC,
    draw_count: 0x5BBE, quest_won: 0x5BC3, snd_request: 0x5BC5, menu_key_held: 0x5BD2, room_colour: 0x5BAD };
  P.V = V;
  P.CHECKPOINTS = [0xAF88, 0xAF9F, 0xAFA2, 0xAFA5, 0xAFAB, 0xAFAE, 0xAFB1, 0xAFB4, 0xAFB7, 0xAFBA, 0xAFBD, 0xAFC7,
    0xB000, 0xB015, 0xB018, 0xB01B, 0xB01E, 0xB021, 0xB028, 0xB03F,
    0xB04C, 0xB04F, 0xB052, 0xB055, 0xB058, 0xB05F, 0xB062, 0xB065, 0xB068, 0xB06B, 0xB06E, 0xB071, 0xB074,
    0xBD23, 0xB2BE, 0xBA22, 0xBA93, 0xBAC4, 0xBACA];

  // read_keys ($B5F7): A on the port's high byte both for an OUT to port $FD (which nothing on the
  // 48K answers) and for the keyboard's half-rows read through port $FE; gives the keys held in
  // those half-rows, bits 0-4 set for each, and Z when none
  P.def(0xB5F7, 'read_keys', r => {
    const a = r.a & 255;
    P.io.out((a << 8) | 0xFD, a, P.T);
    const v = (~P.io.in((a << 8) | 0xFE)) & 0x1F;
    return { a: v, zf: v === 0 };
  });
  const keys = row => P.read_keys({ a: row }).a;

  // pause ($D50E): CAPS SHIFT or SPACE held alone (in the half-rows of Z and B, where the turning
  // keys are) pauses: the key let go, a blip, any press of it again and its release, a blip
  P.def(0xD50E, 'pause', function* () {
    const k = keys(0x7E);
    if (!(k & 1) || (k & 0x1E)) return {};
    while (keys(0x7E) & 1) yield;
    P.snd_pause({});
    while (!(keys(0x7E) & 1)) yield;
    while (keys(0x7E) & 1) yield;
    P.snd_pause({});
    return {};
  });

  // menu ($BD0C): the options' highlights cleared, the menu drawn, and its loop: 1 to 4 choose the
  // controls (control_mode bits 1-2), 5 turns directional control on or off (bit 3) once a press,
  // a blip when the choice changes; 0 starts the game. Each turn of the loop moves the seed on by
  // one, so the time spent at the menu seeds the game.
  P.def(0xBD0C, 'menu', function* () {
    M[V.text_drawn] = 0;
    for (let k = 0; k < 8; k++) M[0xBDA2 + k] &= 0x7F;
    P.clear_buffer({});
    P.draw_menu_text({});
    P.menu_highlight({});
    for (;;) {
      yield { cp: 0xBD23 };
      P.draw_menu_text({});
      yield* P.play_tune_once({ de: 0xB253 });
      const e = keys(0xF7);
      let a = M[V.control_mode];
      M[V.prev_control_mode] = a;
      if (e & 1) a &= 0xF9;
      if (e & 2) a = (a & 0xF9) | 2;
      if (e & 4) a = (a & 0xF9) | 4;
      if (e & 8) a |= 6;
      M[V.control_mode] = a;
      if (e & 16) {
        if (!(M[V.menu_key_held] & 1)) { M[V.menu_key_held] |= 1; a = M[V.control_mode] ^= 8; }
      } else M[V.menu_key_held] &= 0xFE;
      if (a !== M[V.prev_control_mode]) P.snd_blip({});
      if (keys(0xEF) & 1) return {};
      M[V.seed] = (M[V.seed] + 1) & 255;
      P.menu_highlight({});
    }
  });

  // play_tune_once ($B2B6): the title tune, the first time only (tune_played), stopped by any key
  P.def(0xB2B6, 'play_tune_once', function* (r) {
    if (M[0x5BD1]) return {};
    M[0x5BD1] |= 1;
    return yield* P.play_tune_breakable(r);
  });
  // play_tune_breakable ($B2BE): the tune at DE, note by note until its $FF, while no key is held
  P.def(0xB2BE, 'play_tune_breakable', function* (r) {
    let de = r.de & 0xFFFF;
    for (;;) {
      yield { cp: 0xB2BE };
      if (keys(0)) return { de };
      if (M[de] === 0xFF) return { de };
      de = P.play_note({ de, a: M[de] }).de;
    }
  });

  // wait_key_timeout ($BA9B): B x 65,536 turns of 95 T-states, about 1.8 seconds for each of B,
  // or until a key is held. The port yields a turn of the page's line for each 224 T-states.
  P.def(0xBA9B, 'wait_key_timeout', function* (r) {
    let turns = (((r.b & 255) || 256) * 65536), t = 0;
    while (turns--) {
      if (keys(0)) return { zf: false };
      t += 95;
      if (t >= 224) { t -= 224; yield; }
    }
    return { zf: true };
  });

  // game_over ($BA22): the end of the quest when it is won, or else the summary
  P.def(0xBA22, 'game_over', function* () {
    if (M[V.quest_won]) return yield* P.victory_screen();
    return yield* P.summary_screen();
  });
  // summary_screen ($BA29): the screen and buffer cleared, the six lines of the summary, the days
  // taken, the rating, the charms collected (as BCD, ten and over moved on by 6), the border, the
  // buffer copied; then every key let go, the game over tune (stopped by a key) and a wait of about
  // 14 seconds or until a key, and the restart
  P.def(0xBA29, 'summary_screen', function* () {
    P.summary_draw({});
    while (keys(0)) yield;
    yield* P.play_tune_breakable({ de: 0xB218 });
    yield { cp: 0xBA93 };
    yield* P.wait_key_timeout({ b: 8 });
    return {};
  });
  P.summary_draw = () => {
    P.clear_buffer({});
    P.clear_screen({});
    P.print_lines({ de_: 0xBB4C, hl: 0xBB52, de: 0xBB5E, b: 6 });
    P.print_bcd({ hl: 0xE8E2, de: 0x5BB9, b: 1 });
    P.calc_rating({});
    const c = ((M[0x5BC6] << 1 | M[0x5BC6] >> 7) & 0xC0);
    let a = (M[V.quest_won] & 1) | c;
    a = ((a << 3) | (a >> 5)) & 0x0E;
    P.print_string({ hl: 0x2758, de: P.w(0xBBB7 + a) });
    const s = M[0x5BBB] - 10;
    if (s >= 0) M[0x5BBB] = (s | 0x10) & 255;
    P.print_bcd({ hl: 0xE2EA, de: 0x5BBB, b: 1 });
    P.draw_border({});
    P.copy_buffer({});
    return {};
  };
  // victory_screen ($BAAB): the screen cleared, the six lines saying the quest is done, the victory
  // tune, a wait of about 14 seconds or until a key, then the summary
  P.def(0xBAAB, 'victory_screen', function* () {
    P.clear_buffer({});
    P.clear_screen({});
    M[V.text_drawn] = 0;
    P.print_lines({ de_: 0xBAD2, hl: 0xBAD8, de: 0xBAE4, b: 6 });
    yield { cp: 0xBAC4 };
    P.play_tune({ de: 0xB239 });
    yield { cp: 0xBACA };
    yield* P.wait_key_timeout({ b: 8 });
    return yield* P.summary_screen();
  });

  // The object loop's dispatch ($AFD5): the handler for the record's type, from the table at $B096,
  // entered with HL its address, A that address's low byte, BC $B096 and the record in IX.
  // Types with nothing to do (0, 1, $86-$8C and $BA) point at a bare RET, flash_screen's last ($C2CB).
  P.def(0xAFD5, 'dispatch_object', r => {
    const ix = r.ix & 0xFFFF, h = P.w(0xB096 + 2 * M[ix]);
    if (h === 0xC2CB) return { ix, hl: h, a: h & 255, bc: 0xB096 };
    return P.jump(h, Object.assign({}, r, { ix, hl: h, a: h & 255, bc: 0xB096 }));
  });

  // clear_redraw_flags ($B088): bit 5 of +7 of every record cleared
  P.def(0xB088, 'clear_redraw_flags', () => {
    for (let k = 0, a = 0x5C0F; k < 0x28; k++, a += 0x20) M[a] &= 0xDF;
    return { b: 0, de: 0x20, hl: 0x5C0F + 0x28 * 0x20 };
  });

  // The game from the loader's hand-over ($6100), or (from: 'pass') from the start of a pass, as
  // the lockstep starts it from a moment of play.
  P.program = function* (from = 'entry') {
    let at = from;
    for (;;) {
      try {
        if (at === 'entry') {
          // start ($AF6C): the low byte of FRAMES kept as the seed, the variables cleared
          const a = M[0x5C78];
          P.clear_bytes({ hl: 0x5BA0, bc: 0x568 });
          M[V.seed] = a;
          at = 'init';
        } else if (at === 'restart') {
          P.clear_bytes({ hl: 0x5BA8, bc: 0x560 });
          at = 'init';
        }
        if (at === 'init') {
          yield { cp: 0xAF88 };
          P.build_tables({});
          M[V.room_played] = 0;
          M[0xD16D] = 0;
          M[V.lives] = 5;
          M[V.seed] = (M[V.seed] + M[V.pass_count]) & 255;
          yield { cp: 0xAF9F };
          P.clear_screen({});
          yield { cp: 0xAFA2 };
          yield* P.menu();
          yield { cp: 0xAFA5 };
          P.play_tune({ de: 0xB20E });
          yield { cp: 0xAFAB };
          P.rotate_charm_list({});
          yield { cp: 0xAFAE };
          P.init_player_records({});
          yield { cp: 0xAFB1 };
          P.init_sun({});
          yield { cp: 0xAFB4 };
          P.scatter_charms({});
          at = 'life';
        }
        if (at === 'life') {
          yield { cp: 0xAFB7 };
          P.new_life({});
          at = 'room';
        }
        if (at === 'room') {
          yield { cp: 0xAFBA };
          P.enter_room({});
          at = 'pass';
        }
        for (;;) {
          yield { cp: 0xAFBD };
          at = 'room';
          M[V.obj_counter] = M[V.pass_count];
          for (let ix = 0x5C08; ix < 0x6108;) {
            yield { cp: 0xAFC7 };
            M[V.obj_counter] = (M[V.obj_counter] + 1) & 255;
            let out = null;
            try {
              const r = P.save_old_rect({ ix });
              out = P.dispatch_object({ ix, de: r.de });
            } catch (e) {
              if (e !== P.NEXT) throw e;
            }
            if (out && out.ix !== undefined) ix = out.ix & 0xFFFF;
            M[V.rnd] = (M[V.rnd] + P.readR()) & 255;
            ix = (ix + 0x20) & 0xFFFF;
          }
          yield { cp: 0xB000 };
          if ((yield* P.end_of_pass()) === 'life') { at = 'life'; break; }
          at = 'pass';
        }
      } catch (e) {
        if (e === P.ROOM) { at = 'room'; continue; }
        if (e === P.OVER) { yield { cp: 0xBA22 }; yield* P.game_over(); at = 'restart'; continue; }
        throw e;
      }
    }
  };

  // end_of_pass ($B000): the pass counted, the random number moved on by a byte of memory chosen
  // by the count, the room marked played, the pause, the cauldron's magic, the picture built and
  // drawn, the pass's sound, and a delay that shortens as more is drawn (6 less the rectangles
  // drawn, each 1,280 turns of a 26 T-state loop); in a new room the panel drawn and the buffer
  // copied whole. Gives 'life' when Sabreman's two records are both gone.
  P.def(0xB000, 'end_of_pass', function* () {
    const pc = (P.w(V.pass_count) + 1) & 0xFFFF;
    P.setw(V.pass_count, pc);
    M[V.rnd] = (M[V.rnd] + P.readAt(pc) + (pc & 255) + (pc >> 8)) & 255;
    M[V.room_played] |= 1;
    yield { cp: 0xB015 };
    yield* P.pause();
    yield { cp: 0xB018 };
    P.spawn_cauldron_magic({});
    yield { cp: 0xB01B };
    P.build_draw_list({});
    yield { cp: 0xB01E };
    P.draw_picture({});
    yield { cp: 0xB021 };
    if (M[V.snd_request]) P.snd_bump({ a: M[V.snd_request] });
    yield { cp: 0xB028 };
    const b = (6 - M[V.draw_count]) & 255;
    if (!(b & 0x80) && b) { P.T += b * 33298 - 5; P.count('exact', b * 33298 - 5); }
    yield { cp: 0xB03F };
    if (M[V.new_room_draw]) {
      M[V.new_room_draw] = 0;
      yield { cp: 0xB04C }; P.attrs_fill({ a: M[V.room_colour] });
      yield { cp: 0xB04F }; P.draw_inventory({});
      yield { cp: 0xB052 }; P.colour_panel({});
      yield { cp: 0xB055 }; P.colour_sun_window({});
      yield { cp: 0xB058 }; P.draw_panel({});
      yield { cp: 0xB05F }; P.draw_sun_moon({ ix: 0xC44D });
      yield { cp: 0xB062 }; P.draw_day_label({});
      yield { cp: 0xB065 }; P.draw_days({});
      yield { cp: 0xB068 }; P.draw_lives_icon({});
      yield { cp: 0xB06B }; P.draw_lives({});
      yield { cp: 0xB06E }; P.copy_buffer({});
      yield { cp: 0xB071 }; P.clear_redraw_flags({});
    }
    yield { cp: 0xB074 };
    M[V.snd_request] = 0;
    return (M[0x5C08] | M[0x5C28]) ? 'pass' : 'life';
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
