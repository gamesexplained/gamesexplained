// The game's start and its main loop ($6000, $995A-$9B3D, $AC28-$AC76, $B1B7-$B26A, $A1FF-$A2BC,
// $9F6A-$9F90): the menu and a new game, the loop that visits every slot of objects and gives
// Sabre Man his turn each frame, the end of each pass (the pause key, a new creature, the fire),
// the players' lives, the amulet's screen and the end.
//
// The main loop ($99AA) visits the slots from $970E to $982D, twelve bytes each, calling each
// object's handler through the table at $9B3E by its kind (+0). Before each slot ($99B2) it looks at
// FRAMES: when the interrupt has moved it on, Sabre Man's slot ($9702) runs first, with the
// interrupts off, and then the slot that was due. The port yields { cp: $99AA } where a pass starts
// and { cp: $99B2 } before each slot, the lockstep's checkpoints, and { cp: $B3F2 } at each turn of
// the menu.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};

G.main = function (P) {
  const M = P.M;
  P.CHECKPOINTS = [0x99AA, 0x99B2, 0xB3F2, 0xB422];

  // The program from the loader's hand-over ($6000): the interrupts off, the stack at $6000, the
  // start ($995A)
  P.def(0x6000, 'entry', function* () {
    P.di();
    return yield* P.start({});
  });
  P.program = () => P.entry({});
  // the JP (HL) the main loop dispatches through ($5CB0, in the BASIC area)
  P.def(0x5CB0, 'jp_hl_trampoline', function* (r) { return yield* P.jumpGen(r.hl, r); });
  // start ($995A): the loader's check (FRAMES's middle byte $7D, which its timing leaves), the
  // screen and the panel, the shift tables, then menu and game for good
  P.def(0x995A, 'start', function* () {
    if (M[0x5C79] !== 0x7D) throw new Error('start: FRAMES\'s middle byte is not $7D, so the game returns to the loader');
    P.clear_variables({});
    P.out(0x00FE, 0);
    P.clear_colours({});
    P.clear_screen({});
    P.make_shift_tables({});
    for (let l = 0; l < 0x20; l++) M[0x5800 + l] = 0x47;
    P.print_hud({});
    for (let l = 0x20; l < 0x40; l++) M[0x5800 + l] = 0x46;
    P.print_score_1({});
    P.print_score_2({});
    P.print_high({});
    for (;;) {
      try {
        yield* P.new_session({});
      } catch (e) {
        if (e !== P.MENU) throw e;
      }
    }
  });
  // $998F: the menu, the scores cleared, the start tune, a new game, and the main loop
  P.def(0x998F, 'new_session', function* () {
    yield* P.menu({});
    P.clear_bytes({ hl: 0x9698, bc: 0x02C2 });
    P.print_score_1({});
    P.print_score_2({});
    yield* P.play_tune({ de: 0xBD45 });
    P.new_game({});
    return yield* P.main_loop({});
  });

  // main_loop ($99AA): never returns; the game over leaves it by P.MENU
  P.def(0x99AA, 'main_loop', function* () {
    let d = 0x98, e = 0x2E;
    for (;;) {
      yield { cp: 0x99AA };
      P.ei();
      let ix = 0x970E;
      for (;;) {
        yield { cp: 0x99B2 };
        const now = P.frames();
        let carry = 0;
        if (now !== M[0x9696]) {
          carry = M[0x9696] < now ? 1 : 0;
          P.di();
          M[0x9696] = P.frames();
          M[0x9697] = 1;
          P.setw(0x96A9, ix);
          ix = 0x9702;
        }
        M[0x9695] = (M[0x9695] + P.readR() + carry) & 255;
        const h = P.w(0x9B3E + 2 * M[ix]);
        P.count('slot');
        yield* P.jp_hl_trampoline({ ix, a: h & 255, b: 0x9B, c: 0x3E, d, e, h: h >> 8, l: h & 255, hl: h });
        const n = P.next_object({ ix });
        ({ ix, d, e } = n);
        if (n.end) break;
      }
      yield* P.end_of_pass({});
    }
  });
  // next_object ($99F0): the next slot; after Sabre Man's turn, back to the slot that was due, with
  // the interrupts on again. end is set after the last slot.
  P.def(0x99F0, 'next_object', r => {
    const ix = r.ix + 12;
    if (M[0x9697]) {
      M[0x9697] = 0;
      P.ei();
      return { ix: P.w(0x96A9), d: 0x97, e: 0x0E, end: false };
    }
    return { ix, d: 0x98, e: 0x2E, end: ix >= 0x982E };
  });
  // end_of_pass ($9A1D): the pass counter, the random byte stirred by it and FRAMES, the pause key,
  // a new creature, the fire
  P.def(0x9A1D, 'end_of_pass', function* () {
    const hl = (P.w(0x9693) + 1) & 0xFFFF;
    P.setw(0x9693, hl);
    const l = (M[0x9695] + (hl & 255)) & 255;
    M[0x9695] = (P.frames() + l) & 255;
    yield* P.pause({ d: 0x98 });
    P.spawn_nasty({});
    P.spawn_fire({});
    return {};
  });

  // pause ($AC28): CAPS SHIFT or SPACE alone (port $7EFE, bit 0, the rest of the two half-rows up)
  // pauses until pressed again, the border flashing red and blue with each frame. It writes $7E to
  // port $7EFD first, an odd port no 48K answers.
  const turn = 7 + 11 + 11 + 8 + 12;
  P.def(0xAC28, 'pause', function* (r) {
    let d = r.d & 255, a;
    P.ei();
    const look = () => { P.out(0x7EFD, 0x7E); return P.in(0x7EFE); };
    a = look();
    if (a & 1) return { d };
    if ((~a) & 0x1E) return { d };
    while (!(look() & 1)) yield { tstates: turn };
    for (;;) {
      const f = P.frames();
      while (P.frames() === f) yield { tstates: 19 };
      d = (d + 4) & 255;
      const v = (P.rlc(d, 2) & 2) | 1;
      P.out(v << 8 | 0xFE, v);
      a = look();
      if (!(a & 1)) break;
    }
    while (!(look() & 1)) yield { tstates: turn };
    P.out(0x00FE, 0);
    return { d };
  });

  // spawn_nasty ($9A3C): after the wait $96B1, while Sabre Man walks or fights, a sparkle in a free
  // slot of the six at $9792 when his room has fewer creatures than $96BE, at a free spot
  P.def(0x9A3C, 'spawn_nasty', () => {
    if (M[0x96B5]) return {};
    if (M[0x96B1]) { M[0x96B1]--; return {}; }
    if (((M[0x9702] - 0x10) & 255) >= 0x20) return {};
    let ix = 0x9792, k = 0;
    for (; k < 6; k++, ix += 12) if (!M[ix]) break;
    if (k === 6) return {};
    let d = 0;
    for (let hl = 0x9792, b = 6; b; b--, hl += 12) if (M[hl] && M[hl + 1] === M[0x9703]) d = (d + 1) & 255;
    if (M[0x96BE] === d) return {};
    if (P.free_spot({ ix }).cf) return {};
    M[ix + 5] = M[0x9AB8 + (M[0x9693] & 3)];
    M[ix] = 1;
    for (let j = 6; j < 12; j++) M[ix + j] = 0;
    return P.draw_sprite({ ix });
  });
  // spawn_fire ($9ABC): the bush fire ($9762), once $96B4 has counted down, in line with Sabre Man
  P.def(0x9ABC, 'spawn_fire', () => {
    if (((M[0x9702] - 0x10) & 255) >= 0x20) return {};
    if (M[0x96B5]) return {};
    if (M[0x9762]) return {};
    if (M[0x96B4]) { M[0x96B4]--; if (M[0x96B4]) return {}; }
    const ix = 0x9762;
    if (P.fire_place({ ix }).cf) return {};
    M[ix] = 0x34;
    M[ix + 5] = 0x46;
    for (let j = 6; j < 12; j++) M[ix + j] = 0;
    return P.draw_sprite({ ix });
  });
  // a place for a new object: in Sabre Man's room, not touching him, clear of the scenery
  const place = (ix, e, d) => {
    M[ix + 1] = M[0x9703];
    if (P.touching({ ix, b: 0x17, c: 0x17 }).cf) return { cf: true };
    return P.scenery_block({ ix, e, d, b: 0x17, c: 0x17 });
  };
  P.def(0x9AE9, 'fire_place', r => {
    const ix = r.ix;
    let e, d;
    if (M[0x9693] & 1) {
      d = M[0x9706]; M[ix + 4] = d;
      e = ((M[0x9695] & 0x7F) + 0x30) & 255; M[ix + 3] = e;
    } else {
      e = M[0x9705]; M[ix + 3] = e;
      d = ((P.frames() & 0x7F) + 0x30) & 255; M[ix + 4] = d;
    }
    return place(ix, e, d);
  });
  P.def(0x9B0D, 'free_spot', r => {
    const ix = r.ix;
    const e = ((M[0x9695] & 0x7F) + 0x30) & 255; M[ix + 3] = e;
    const d = ((P.frames() & 0x7F) + 0x30) & 255; M[ix + 4] = d;
    return place(ix, e, d);
  });
  const addAHl = r => { const hl = (r.hl + (r.a & 255)) & 0xFFFF; return { hl, h: hl >> 8, l: hl & 255 }; };
  P.def(0x9B37, 'add_a_hl', addAHl);
  P.def(0xBB98, 'unused_add', addAHl);

  // reset_immortals ($AC6B): Sabre Man and the eleven creatures that never die back as at the start
  // (the 144 bytes at $AC77)
  P.def(0xAC6B, 'reset_immortals', () => { M.copyWithin(0x9702, 0xAC77, 0xAC77 + 0x90); return {}; });
  // new_life ($B1B7): the waits for the first creature, the fire and his coming in; the orchid's
  // effect gone; a life used
  P.def(0xB1B7, 'new_life', () => {
    M[0x96B1] = 0x10; M[0x96B4] = 0x80; M[0x96B5] = 0x80; M[0x96B0] = 0;
    M[0x96BD] = (M[0x96BD] - 1) & 255;
    return P.print_lives({});
  });
  // new_game ($B1D4): both players set up, the first to play; one player has no second's lives
  P.def(0xB1D4, 'new_game', () => {
    P.reset_player({});
    P.swap_players({});
    P.reset_player({});
    M[0x969E] = 0;
    P.clear_play_colours({});
    P.clear_play_pixels({});
    if (!(M[0x9692] & 1)) M[0x96E0] = 0;
    return P.start_life({});
  });
  // start_life ($B1F1): a life begins in Sabre Man's room
  P.def(0xB1F1, 'start_life', () => {
    P.new_life({});
    const ix = 0x9702;
    P.mark_visited({ ix });
    P.orchid_setup({ ix });
    P.room_objects({ ix });
    P.draw_room({ ix });
    return { ix };
  });
  // next_player ($B205): the other player's turn
  P.def(0xB205, 'next_player', r => {
    const ix = r.ix;
    P.swap_players({});
    P.clear_play_colours({});
    P.clear_play_pixels({});
    M[ix] = (M[ix] & 7) | 0x10;
    M[ix + 5] = 0x47;
    return P.start_life({});
  });
  // reset_player ($B21E): five lives, three creatures at once, the creatures, the amulet and the
  // objects placed afresh
  P.def(0xB21E, 'reset_player', () => {
    M[0x96BD] = 5; M[0x96BE] = 3; M[0x96BC] = 0;
    P.reset_immortals({});
    P.place_amulet({});
    return P.place_objects({});
  });
  // swap_players ($B235): the current player flipped, and the two players' variables, objects and
  // slots exchanged
  const swap = (hl, de, n) => { for (; n; n--, hl++, de++) { const a = M[de]; M[de] = M[hl]; M[hl] = a; } };
  P.def(0xB25D, 'swap_bytes', r => { swap(r.hl, r.de, r.bc || 0x10000); return {}; });
  P.def(0xB235, 'swap_players', () => {
    M[0x969E] = (~M[0x969E]) & 255;
    swap(0x96BC, 0x96DF, 0x23);
    swap(0xDDEC, 0xDFEC, 0x200);
    swap(0x9702, 0x982E, 0x12C);
    return {};
  });

  // delay ($A1FF): HL then B - 1 more runs of 65,536 turns of a counting loop, 26 T-states a turn
  P.def(0xA1FF, 'delay', function* (r) {
    const b = (r.b & 255) || 256, n1 = (r.hl & 0xFFFF) || 0x10000;
    let t = 0;
    for (let i = 0; i < b; i++) t += ((i ? 0x10000 : n1) - 1) * 26 + 21 + (i < b - 1 ? 13 : 8);
    yield { tstates: t };
    return { b: 0, hl: 0 };
  });

  // amulet_screen ($A207): the amulet's four pieces, those found in colour (the second colours of
  // their graphics), the message, the tune, a wait and a pause; then the room again
  P.def(0xA207, 'amulet_screen', function* (r) {
    const ix = r.ix;
    P.clear_play_colours({});
    P.clear_play_pixels({});
    let c = M[ix + 0x0B], hl = 0xC374;
    for (;;) {
      const de = P.w(hl);
      if (!de) break;
      hl += 2;
      if (c & 1) M[0x96B2] = 1;
      c >>= 1;
      const at = P.w(hl);
      hl += 2;
      P.draw_graphic({ de, l: at & 255, h: at >> 8 });
    }
    P.amulet_message({ ix });
    const t = yield* P.play_tune({ de: 0xBD33 });
    yield* P.delay({ b: 8, hl: 0 });
    yield* P.pause({ d: t.d });
    P.clear_play_colours({});
    P.clear_play_pixels({});
    P.draw_room({ ix });
    P.draw_sprite({ ix });
    return {};
  });
  // end_screen ($9F6A): the cave's picture and the message, the title tune, a pause; the player's
  // lives taken to none, and his game over ($AA27)
  P.def(0x9F6A, 'end_screen', function* (r) {
    P.clear_play_colours({});
    P.clear_play_pixels({});
    P.draw_graphics({ hl: 0xC386 });
    P.print_list({ de: 0x9F91, b: 6 });
    const t = yield* P.play_tune({ de: 0xBC67 });
    yield* P.pause({ d: t.d });
    M[0x96BD] = 0;
    P.print_lives({});
    return yield* P.life_lost({ ix: r.ix });
  });

  // The code no instruction reaches: same_position_spare ($AAF7), unused_redraw ($B16A) and
  // unused_multiply ($BC5A), ported as they would run
  P.def(0xAAF7, 'same_position_spare', r => ({ zf: (r.e & 255) === M[r.ix + 3] || (r.d & 255) === M[r.ix + 4] }));
  P.def(0xB16A, 'unused_redraw', r => {
    if (M[0x96AB] === M[0x9703]) P.erase_sprite({});
    if (M[0x9703] !== M[r.ix + 1]) return {};
    P.draw_sprite({ ix: r.ix });
    return P.remember_sprite({ ix: r.ix });
  });
  P.def(0xADBE, 'spare_ret', () => ({}));
  P.def(0xBC5A, 'unused_multiply', r => { const hl = ((r.a & 255) * (r.de & 0xFFFF)) & 0xFFFF; return { hl, h: hl >> 8, l: hl & 255 }; });
};
})(typeof window !== 'undefined' ? window : globalThis);
