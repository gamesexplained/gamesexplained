// The menu and the hall of fame ($B26B-$B303, $B3D5-$B472, $B5FC-$B754): the choices of players
// and controls, the idle wait that shows the hall of fame, and the entering of a high score's
// initials.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};

G.menu = function (P) {
  const M = P.M;
  const keys = row => (~P.in(row << 8 | 0xFE)) & 255;
  const look = row => { P.out(row << 8 | 0xFD, row); return keys(row); };

  // menu ($B3D5): the picture and the choices, the title tune (a key stops it), then each turn the
  // keys 1-5 (one or two players; keyboard, Kempston, cursor) and 6 (Interface 2), until 0 starts
  P.def(0xB3D5, 'menu', function* () {
    M[0x96B7] = 0xFF;
    P.clear_play_colours({});
    P.clear_play_pixels({});
    P.draw_graphics({ hl: 0x61C6 });
    P.print_menu({});
    yield* P.menu_highlight({});
    let skip = (yield* P.title_tune({ de: 0xBC67 })).stopped;
    for (;;) {
      let a;
      if (skip) {
        a = M[0x9692];
        skip = false;
      } else {
        yield { cp: 0xB3F2 };
        P.print_menu({});
        const e = look(0xF7);
        a = M[0x9692];
        if (e & 1) a &= ~1;
        if (e & 2) a |= 1;
        if (e & 4) a &= 0xF9;
        if (e & 8) a = (a & 0xF9) | 2;
        if (e & 0x10) a = (a & 0xF9) | 4;
      }
      // $B422: where the loop goes on when a key stopped the tune, a checkpoint of its own so that
      // the turn is timed from there
      yield { cp: 0xB422 };
      const e = look(0xEF);
      if (e & 0x10) a |= 6;
      M[0x9692] = a;
      if (e & 1) return {};
      yield* P.menu_highlight({});
    }
  });
  // menu_highlight ($B43E): the idle count ($B272), restarted when the choices change; the chosen
  // lines' colours flashing (bit 7)
  P.def(0xB43E, 'menu_highlight', function* () {
    const same = M[0x9692] === M[0x96B7];
    M[0x96B7] = M[0x9692];
    yield* P.attract_count({ zf: same });
    const c = M[0x9692];
    let hl = P.set_flash({ hl: 0xB498, a: c & 1, b: 2 }).hl;
    P.set_flash({ hl, a: P.rrc(c, 1) & 3, b: 4 });
    return {};
  });
  // set_flash ($B463): bit 7 set in the A-th of B colour bytes at HL, cleared in the others
  P.def(0xB463, 'set_flash', r => {
    let hl = r.hl & 0xFFFF;
    const a = r.a & 255, b = (r.b & 255) || 256;
    for (let i = 0; i < b; i++, hl++) M[hl] = i === a ? M[hl] | 0x80 : M[hl] & 0x7F;
    return { hl };
  });
  // attract_reset ($B26B) and attract_count ($B272): $300 turns of the menu with no change of
  // choice, then the hall of fame
  P.def(0xB26B, 'attract_reset', () => { P.setw(0x96B8, 0x0300); return {}; });
  P.def(0xB272, 'attract_count', function* (r) {
    if (!r.zf) return P.attract_reset({});
    const hl = (P.w(0x96B8) - 1) & 0xFFFF;
    P.setw(0x96B8, hl);
    if (hl) return {};
    return yield* P.hall_of_fame_wait({});
  });
  // hall_of_fame_wait ($B27E): the hall of fame, until a key or 12 x 65,536 turns of 70 T-states
  P.def(0xB27E, 'hall_of_fame_wait', function* () {
    P.hall_of_fame({});
    // the keys are read at every turn; they change only where the port yields, so a run of turns
    // with one look at the keys reads what each turn would
    const RUN = 64;
    wait: for (let b = 12; b; b--) {
      for (let hl = 0x10000; hl;) {
        P.out(0x00FD, 0);
        if (keys(0x00) & 0x1F) { yield { tstates: 4 + 11 + 11 + 4 + 7 + 12 }; break wait; }
        const n = Math.min(RUN, hl);
        hl -= n;
        yield { tstates: n * 70 - (hl ? 0 : 5) + (hl ? 0 : (b > 1 ? 13 : 8)) };
      }
    }
    P.clear_panel({});
    P.print_menu({});
    return P.attract_reset({});
  });
  // hall_of_fame ($B29F): the panel, its eight lines of text, and the six scores with initials
  P.def(0xB29F, 'hall_of_fame', () => {
    P.clear_panel({});
    P.printLines(0xB32E, 0xB336, 0xB346, 8);
    let de = 0xB304, at = 0x4868;
    for (let c = 6; c; c--) {
      let hl = P.scr(at & 255, at >> 8);
      ({ de, hl } = P.print_bcd({ de, hl, b: 3 }));
      hl = (hl & 0xFF00) | ((hl + 3) & 255);
      for (let b = 3; b; b--) { hl = P.putc(M[de], hl); de = (de + 1) & 0xFFFF; }
      at = (at + 0x1000) & 0xFFFF;
    }
    return {};
  });
  // clear_panel ($B2D8): the middle of the screen, 24 cells across and 16 rows, cleared
  P.def(0xB2D8, 'clear_panel', () => {
    for (let r = 0, hl = 0x58A4; r < 16; r++, hl += 0x20) for (let k = 0; k < 24; k++) M[(hl & 0xFF00) | ((hl + k) & 255)] = 0;
    for (let r = 0, hl = 0x40A4; r < 128; r++, hl = P.down(hl)) for (let k = 0; k < 24; k++) M[(hl & 0xFF00) | ((hl + k) & 255)] = 0;
    P.count('panel');
    return {};
  });

  // compare_scores ($B6B2): the three decimal bytes at DE against those at HL: carry when DE's are
  // lower, zero when the same
  const compare = (de, hl) => {
    for (let k = 0; k < 3; k++) {
      if (M[de + k] < M[hl + k]) return { cf: true, zf: false };
      if (M[de + k] !== M[hl + k]) return { cf: false, zf: false };
    }
    return { cf: false, zf: true };
  };
  P.def(0xB6B2, 'compare_scores', r => compare(r.de & 0xFFFF, r.hl & 0xFFFF));
  P.def(0xB6AB, 'back_a_row', r => ({ de: (r.de - 6) & 0xFFFF }));
  // enter_scores ($B5FC): each player's score offered to the hall of fame, the higher first
  P.def(0xB5FC, 'enter_scores', function* () {
    let hl = 0x9698, de = 0x969B;
    const k = compare(de, hl);
    M[0x96BA] = 0;
    let a = 0;
    if (!k.zf && !k.cf) { a = 0xFF; [hl, de] = [de, hl]; }
    M[0x969E] = a;
    yield* P.enter_score({ hl, de });
    M[0x969E] = (~M[0x969E]) & 255;
    return yield* P.enter_score({ hl: de, de: hl });
  });
  // enter_score ($B61E): the score at HL put into the table at $B304 where it belongs, those below
  // moved down; the high score shown, the panel, which player and which place, and the initials
  P.def(0xB61E, 'enter_score', function* (r) {
    const score = r.hl & 0xFFFF;
    let b = 6, de = 0xB322;
    while (compare(de, score).cf) { de -= 6; if (!--b) break; }
    if (b === 6) return {};
    let a = 6 - b;
    M[0x96BB] = a;
    let hl = 0xB322;
    de = 0xB328;
    for (; a; a--) {
      M.copyWithin(de, hl, hl + 6);
      de = hl;
      hl -= 6;
    }
    M.copyWithin(de, score, score + 3);
    de += 3;
    P.print_high({});
    if (!M[0x96BA]) {
      M[0x96BA] = 1;
      P.draw_graphics({ hl: 0x61C6 });
    }
    P.clear_panel({});
    M[0xB783] = M[0x969E] ? 0xB2 : 0xB1;
    const c = (0xFD + 3 * M[0x96BB]) & 255;
    M.copyWithin(0xB79C, 0xB6C5 + c, 0xB6C5 + c + 3);
    P.printLines(0xB755, 0xB75D, 0xB76D, 8);
    return yield* P.enter_initials({ de });
  });
  // enter_initials ($B6D7): three letters at screen address $506D, stepped back and forth through
  // the space and A to Z by left and right (each step a click and a wait), fire to take one
  const poll = 4 + 11 + 11 + 4 + 4 + 7 + 10 + 10 + 11 + 17 + 10 + 8 + 12 + 8 + 12 + 8 + 12;
  P.def(0xB6D7, 'enter_initials', function* (r) {
    let de = r.de & 0xFFFF, hl = 0x506D;
    for (let b = 3; b; b--) {
      let a = 0x20;
      for (;;) {
        const c = P.read_controls({}).c;
        if (c & 0x10) break;
        if (c & 1) {
          yield* P.initials_click({});
          a = (a - 1) & 255;
          if (a === 0x40) a = 0x20;
          if (a === 0x1F) a = 0x5A;
        } else if (c & 2) {
          yield* P.initials_click({});
          a = (a + 1) & 255;
          if (a === 0x5B) a = 0x20;
          if (a === 0x21) a = 0x41;
        } else { yield { tstates: poll }; continue; }
        P.putc(a, hl);
        yield { tstates: poll };
      }
      while (P.read_controls({}).c & 0x10) yield { tstates: poll };
      M[de] = a; de = (de + 1) & 0xFFFF;
      hl = P.putc(a, hl);
      hl = (hl & 0xFF00) | ((hl + 1) & 255);
      P.tone_high({});
      yield { tstates: 0xFFFF * 26 + 21 + 100 };
    }
    return yield* P.delay({ b: 1, hl: 0 });
  });
  // initials_click ($B743): a wait of 32,768 turns and a click
  P.def(0xB743, 'initials_click', function* () {
    yield* P.delay({ b: 1, hl: 0x8000 });
    P.tone_short({});
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
