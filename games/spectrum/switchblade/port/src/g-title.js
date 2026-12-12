// Around the game ($5C42-$5D4E, $65EE, $6682-$66F6, $6A7B-$6ACA, $A6EC-$A927, the panel at
// $FF01-$FFFE in bank 0): the start-up and its joystick menu, the title and the attract mode, the
// high score table and its name entry, a new game, the pause, the messages, and the panel's
// weapon bar, count of the Fireblade's pieces and two meters. P.program is the whole program, from the hand-over.
(function (root) {
'use strict';
(root.SBGroups = root.SBGroups || {}).title = P => {
  const M = P.M;
  const ST = (a, v) => P.store(a, v & 255);
  const IB = a => P.irqByte(a);
  const inc8 = a => (a & 0xFF00) | ((a + 1) & 255);

  // P.program: from the hand-over (the start-up, $5CFA), the title ($5C4D) or a pass's start (the
  // main loop, $8DFE, the default), for ever. The game's jumps to the title from the middle of
  // play (P.goto) start there afresh: $5C42 when Hiro's lives run out, $5C45 at the game over,
  // $5C4D when the pause is ended with fire held.
  P.program = function* (start) {
    let at = start || 0x8DFE;
    for (;;) {
      try {
        if (at === 0x5CFA) { yield* P.startup({}); at = 0x5C4D; }
        if (at !== 0x8DFE) yield* P.title_from(at);
        at = 0x8DFE;
        yield* P.main_loop({});
      } catch (e) {
        if (e && e.goto !== undefined) { at = e.goto; continue; }
        throw e;
      }
    }
  };
  // title_from: the title code from $5C42, $5C45 or $5C4D to the new game it starts
  P.title_from = function* (at) {
    if (at === 0x5C42) { yield* P.title_lost({}); return; }
    if (at === 0x5C45) { yield* P.title_over({}); return; }
    yield* P.title({});
  };

  // startup ($5CFA): the joystick menu (joystick_menu); the tails of the object pages ($82-$FF of
  // $5D-$66) from $6B5C; the table at $6F00 of the bits round each byte's (each byte with its
  // neighbours either side, inverted: a sprite's outline mask); the cell numbers of the rows'
  // starts at $7000; the 30 places of the name entry's letters at $700C (six across, five down);
  // the cells below the room ($DC-$FF) cleared. Then the title ($5C4D).
  P.def(0x5CFA, 'startup', function* () {
    const s = yield* P.joystick_menu({});
    const cf = s.cf ? 1 : 0;
    let hl = 0x6B5C;
    for (let d = 0x5D; d < 0x67; d++) for (let e = 0x82; e < 0x100; e++) M[d << 8 | e] = M[hl++];
    for (let a = 0; a < 256; a++) {
      let x = a | (((a << 1) | cf) & 255);
      x |= x >> 1;
      M[0x6F00 + a] = ~x & 255;
    }
    let a = 0;
    for (let l = 0; l < 0x0C; l++) { M[0x7000 | l] = a; a = (a + 0x14) & 255; }
    let l = 0x0C, e = 0x34;
    for (let c = 5; c; c--) {
      let d = 0x0E;
      for (let b = 6; b; b--) { d = (d + 4) & 255; M[0x7000 | l] = e; l++; M[0x7000 | l] = d; l++; }
      e = (e + 0x10) & 255;
    }
    P.clear_cells({ b: 0x24, c: 0xDC });
    return {};
  });
  // joystick_menu ($6A7B): the menu printed, then keys 1-4 read until one is held: the controls
  // it names (the 14 bytes from $6B0A + 14 x the choice) written into the code that reads them:
  // the fire bit's mask ($84CA, and $5C06, the start of a game's), the directions' mask and their
  // none ($850F, $8511), the first shift ($8513) and the four steps ($851A, $851E, $8522, $8526)
  // of read_direction, and the 18 bytes of read_controls ($8529).
  P.def(0x6A7B, 'joystick_menu', function* () {
    P.cls({ a: 0 });
    P.print_string_tall({ hl: 0x6ACB });
    let hl;
    for (;;) {
      yield { cp: 0x6A88 };
      let a = P.io.in(0xF7FE);
      hl = 0x6B0A;
      let found = false;
      for (let b = 4; b; b--) { const c = a & 1; a >>= 1; if (!c) { found = true; break; } hl += 14; }
      if (found) break;
    }
    M[0x84CA] = M[hl]; M[0x5C06] = M[hl]; hl++;
    M[0x850F] = M[hl]; M[0x8511] = M[hl]; hl++;
    for (const at of [0x8513, 0x851A, 0x851E, 0x8522, 0x8526]) { M[at] = M[hl]; hl++; }
    for (let k = 0; k < 18; k++) M[0x8529 + k] = M[hl + k];
    return { cf: false, hl: hl + 18, de: 0x853B, b: 0, c: 0 };
  });

  // title_lost ($5C42): Hiro's last life gone: the message (wait_title), then as title_over.
  // title_over ($5C45): the music stopped and the score put in the table if it is high enough
  // (hiscore); then the title ($5C4D): its music, the attract mode until fire (attract), then a
  // new game, in the place the cheat picks when a name in the table is SLOPPY (cheat_scan).
  P.def(0x5C42, 'title_lost', function* () { yield* P.wait_title({}); return yield* P.title_over({}); });
  P.def(0x5C45, 'title_over', function* () {
    P.set_tune({ a: 0xFF });
    yield* P.hiscore({});
    return yield* P.title({});
  });
  P.def(0x5C4D, 'title', function* () {
    P.set_tune({ a: 0x80 });
    yield* P.attract({});
    let hl = 0x8126;
    for (let b = 10; b; b--) {
      const s = P.cheat_scan({ hl, c: 0x0A });
      if (s.go) return yield* P.start_game({ bc: s.bc });
      hl = (s.hl + s.c + 0x0B) & 0xFFFF;
    }
    return yield* P.new_game({});
  });
  // cheat_scan ($5C68): the ten letters of the name at HL against SLOPPY at $8214; NZ at the
  // first that differs. When all match, keys 1-4 start the game in another place (row and column
  // of the map in BC: 1 row 6 column 13, 2 row 9 column 18, 3 row 15 column 14, 4 row 15 column
  // 20), none in the usual one: the game starts (go) from within it.
  P.def(0x5C68, 'cheat_scan', r => {
    let hl = r.hl, c = r.c, de = 0x8213;
    for (;;) {
      de++;
      const a = M[de], v = M[hl];
      hl = (hl + 1) & 0xFFFF; c = (c - 1) & 255;
      if (a !== v) return { hl, b: 0, c, zf: false };
      if (!c) break;
    }
    const k = P.io.in(0xF7FE);
    const at = [0x0D06, 0x1209, 0x0E0F, 0x140F];
    for (let i = 0; i < 4; i++) if (!(k >> i & 1)) return { go: true, bc: at[i] };
    return { go: true, bc: 0x0300 };
  });
  // new_game ($5C93): a game from row 0, column 3; start_game ($5C96) from the row and column in
  // BC (C the row, $69DF; B the column, $69E0): the sound driver set up, the rooms' bits cleared
  // ($6D00-$6EFF), the game's variables from their first values at $5C00 ($6642-$6679), the six
  // bytes at $76D8 set, Hiro made (type $24 at line 4, pixel $48, template $65CA, status 7), the
  // screen cleared, the start tune asked for, the first room entered, the panel printed and its
  // colours set (the cave's room 4 has its own), and the frame timers let run ($845F). The story
  // is shown first (intro).
  P.def(0x5C93, 'new_game', function* () { return yield* P.start_game({ bc: 0x0300 }); });
  P.def(0x5C96, 'start_game', function* (r) {
    M[0x69DF] = r.bc & 255; M[0x69E0] = r.bc >> 8;
    yield* P.intro({});
    M.fill(0, 0x6D00, 0x6F00);
    for (let k = 0; k < 0x38; k++) ST(0x6642 + k, M[0x5C00 + k]);
    for (let k = 0; k < 6; k++) M[0x76D8 + k] = 1;
    P.spawn({ a: 0x24, b: 0x48, c: 0x04, h: 0x5D, l: 0, de: 0x65CA });
    M[0x5D02] = 7;
    M[0x88AE] = 0;
    P.cls({ a: 0 });
    ST(0x8452, 2);
    P.enter_room({ iy: 0x5D00 });
    P.print_panel_texts({});
    const z = P.panel_attrs({}).zf;
    P.attrs_rows_1_22({ a: z ? 0x46 : 0x07 });
    M[0x845F] = 0;
    return {};
  });
  // attrs_white ($65EE): the bottom eight rows' colours ($59E0-$5AE0) white on black, bright.
  P.def(0x65EE, 'attrs_white', r => { M.fill(0x47, 0x59E0, 0x5AE1); return r; });

  // attract ($A73E): the attract mode, over and over until fire: the frame timers stopped
  // ($845F), the screen cleared to the next of the six colours at $66FA-$66FF, the sound choice
  // printed, and the first cast of fifteen made from $7600 (attract_cast); each pass (attract_pass)
  // moves one of them; after the second cast, the title pages (title_pages).
  P.def(0xA73E, 'attract', function* () {
    for (;;) {
      M[0x76D0] = 0xB6; M[0x76D1] = 0; M[0x845F] = 1;
      let hl = P.w(0xA74B);
      if ((hl & 255) === M[0xA74F]) hl = (hl & 0xFF00) | 0xFA;
      const a = M[hl]; hl = inc8(hl);
      P.setw(0xA74B, hl);
      P.cls({ a });
      P.print_sound_choice({});
      P.attract_cast({ hl: 0x7600, a: 0x0F });
      for (;;) {
        yield { cp: 0xA766 };
        const s = yield* P.attract_pass({});
        if (s.zf) return { zf: true };
        if (s.title) break;
      }
      const t = yield* P.title_pages({});
      if (t.zf) return { zf: true };
    }
  });
  // attract_pass ($A766): from the 4th of the cast on, fire ends it (title_music_toggle, where
  // left and right choose music or effects). The one whose turn it is ($76D0, its page from the
  // list at $76B6 on) moves by its step ($40, $41; move_add) for as long as its count at $3F
  // lasts, then the next (a sound, $76D1 counting the cast through); its window is cleared in the
  // buffer and drawn with the others (draw_objects_bc, draw_at_732a). The 26th turns the bottom
  // rows white (attrs_white), the 27th ends the attract mode for the title pages, the 15th brings
  // the second cast of eleven from $7669.
  P.def(0xA766, 'attract_pass', function* () {
    const l = M[0x76D0];
    if (l >= 0xB9 && P.title_music_toggle({}).zf) return { zf: true };
    const h = M[0x7600 | l];
    const o = h << 8;
    M[o + 0x3F] = (M[o + 0x3F] - 1) & 255;
    if (!M[o + 0x3F]) { ST(0x8454, 0x0B); M[0x76D0]++; M[0x76D1]++; }
    yield* P.move_add({ h, l: 0x41, d: M[o + 0x41], e: M[o + 0x40], iy: o });
    const box = P.object_box({ iy: o });
    let c = M[0x8C76];
    let hl = box.de;
    const a = (M[0x8D27] + (box.cf ? 8 : 0)) & 255;
    do {
      for (let b = a || 256, k = 0; b; b--, k++) M[(hl & 0xFF00) | ((hl + k) & 255)] = 0;
      hl = (hl + 0x100) & 0xFFFF;
      c = (c - 1) & 255;
    } while (c);
    P.draw_objects_bc({ b: M[0xA7B5], c: 0, d: 0xA0, e: 0x01, iy: o });
    P.draw_at_732a({});
    const n = M[0x76D1];
    if (n === 0x1A) P.attrs_white({});
    if (n === 0x1B) return { title: true, zf: false };
    if (n === 0x0F) { M[0x76D1] = 0x10; P.attract_cast({ hl: 0x7669, a: 0x0B }); }
    return { zf: false };
  });
  // attract_cast ($A7D7): A objects made in the slots from $5D (their count kept at $A7B5): each
  // from seven bytes at HL: line, pixel, type (also the template $65DC's frame set, $65ED), its
  // count and step ($3F-$41) and its $0A.
  P.def(0xA7D7, 'attract_cast', r => {
    M[0xA7B5] = r.a;
    let hl = r.hl, d = 0x5D;
    for (let b = r.a || 256; b; b--) {
      const c = M[hl]; hl = inc8(hl);
      const x = M[hl]; hl = inc8(hl);
      const a = M[hl]; M[0x65ED] = a; hl = inc8(hl);
      P.spawn({ a, b: x, c, h: d, l: 0, de: 0x65DC });
      for (let k = 0; k < 3; k++) { M[d << 8 | (0x3F + k)] = M[hl]; hl = (hl + 1) & 0xFFFF; }
      M[d << 8 | 0x0A] = M[hl]; hl = (hl + 1) & 0xFFFF;
      d++;
    }
    return { hl, d };
  });
  // title_pages ($A6EC): the title held for 40 turns of five frames (fire ends it, left and right
  // choose music or effects), then the high score table: its heading, the places 1 to 10 and the
  // names and scores, for another 40 turns. Z when fire ended it.
  P.def(0xA6EC, 'title_pages', function* () {
    for (let b = 0x28; b; b--) {
      P.title_music_toggle({});
      if ((yield* P.wait_fire_turns({ h: 1 })).zf) return { zf: true };
    }
    P.cls({ a: 0 });
    P.print_string({ hl: 0x80FB });
    let hl = 0x0214, d = 0x20, e = 0x31;
    for (;;) {
      M[0x8116] = e; M[0x8117] = d;
      M[0x810F] = hl & 255; M[0x8110] = hl >> 8;
      P.print_string({ hl: 0x810F });
      hl = (hl + 0x10) & 0xFFFF;
      if (d === 0x30) break;
      e++;
      if (e === 0x3A) { d = 0x30; e = 0x31; }
    }
    const s = P.print_string_tall({ hl: 0x8119 });
    P.print_string_tall({ hl: s.hl });
    return { zf: !!(yield* P.wait_fire({})).zf };
  });

  // hiscore ($A806): the score's eight digits ($665B) against the table's from the top: at the
  // first it is not below, the entries from there move down one (the last falls off), the score
  // goes in, and the name is taken (name_entry), its dashes made spaces.
  P.def(0xA806, 'hiscore', function* () {
    let c = 0xBD, hl = 0x8125;
    for (;;) {
      let de = 0x6663, cf = 0;
      M[0xA8C9] = 0;
      for (let b = 8; b; b--) { hl--; de--; const v = M[de] - M[hl] - cf; cf = v < 0 ? 1 : 0; }
      if (!cf) break;
      hl += 0x1D; c = (c - 0x15) & 255;
      if (c === 0xEB) return { zf: true };
    }
    const at = hl;
    for (let s = 0x81D9, d = 0x81EE, n = c; n; n--, s--, d--) M[d] = M[s];
    for (let k = 0; k < 8; k++) M[at + k] = M[0x665B + k];
    M[0x845F] = 1;
    P.cls({ a: 0 });
    yield* P.name_entry({});
    for (let a = 0x82CB; a >= 0x82C2; a--) if (M[a] === 0x2D) M[a] = 0x20;
    for (let k = 0; k < 10; k++) M[at + 9 + k] = M[0x82C2 + k];
    return {};
  });
  // name_entry ($A861): WELL DONE and the grid of letters printed; the cursor moved over the
  // grid (name_cursor) until fire takes the letter under it (letter_at): A-Z, !, a space, a rub
  // out (back one place) or END, which ends it. The name, ten places from $82C2, starts as dashes
  // and is printed with its place marked ($82CE) after each letter; $A8C9 is the place.
  P.def(0xA861, 'name_entry', function* () {
    for (let k = 0; k < 10; k++) M[0x82C2 + k] = 0x2D;
    M[0x5D00] = 0x04; M[0x5D01] = 0x05;
    M[0x82CD] = 0xA0; M[0x82CE] = 0x12;
    let s = P.print_string_tall({ hl: 0x822C });
    s = P.print_string({ hl: s.hl });
    P.print_string({ hl: s.hl });
    for (let l = 10; l; l--) yield* P.delay({});
    for (;;) {
      s = P.print_string_tall({ hl: 0x82BE });
      P.print_string({ hl: s.hl });
      for (;;) {
        yield { cp: 0xA894 };
        const rc = P.read_controls({});
        if (rc.zf) break;
        const rd = P.read_direction_a({ a: rc.a });
        if (rd.cf) yield* P.name_cursor({ d: rd.d, e: rd.e });
      }
      yield* P.delay_bc({ bc: 0x8000 });
      const a = P.letter_at({}).a;
      let c, e = 1, d = 0x0A;
      if (a < 0x1A) c = (a + 0x41) & 255;
      else if (a === 0x1A) c = 0x21;
      else if (a === 0x1B) c = 0x20;
      else if (a === 0x1C) { c = 0x2D; e = 0xFF; d = 0xFF; } else return { a };
      const pos = M[0xA8C9];
      M[0x8200 | ((0xC2 + pos) & 255)] = c;
      const n = (pos + e) & 255;
      if (n === d) continue;
      M[0xA8C9] = n;
      M[0x82CE] = (e * 2 + M[0x82CE]) & 255;
    }
  });
  // name_cursor ($A8E2): the cursor (row $5D00, 0-4; column $5D01, 0-5) moved by D across and E
  // down when it stays on the grid: the old mark rubbed out, the new one printed at the place the
  // table at $700C gives, and a pause (delay).
  P.def(0xA8E2, 'name_cursor', function* (r) {
    let a = (r.e + M[0x5D00]) & 255;
    if (a & 0x80 || a === 5) return {};
    const e = a;
    a = (r.d + M[0x5D01]) & 255;
    if (a & 0x80 || a === 6) return {};
    M[0x5D01] = a; M[0x5D00] = e;
    M[0x80EB] = M[0x82AE]; M[0x80EC] = M[0x82AF];
    P.print_string({ hl: 0x80EB });
    const l = (P.letter_at({}).a * 2 + 0x0C) & 255;
    M[0x82AE] = M[0x7000 | l]; M[0x82AF] = M[0x7000 | ((l + 1) & 255)];
    P.print_string({ hl: 0x82AE });
    return yield* P.delay({});
  });
  // letter_at ($A91B): the letter under the cursor, row x 6 + column.
  P.def(0xA91B, 'letter_at', () => {
    const hl = P.mul8({ h: M[0x5D00], e: 6 }).hl;
    return { a: (M[0x5D01] + (hl & 255)) & 255, hl, b: M[0x5D01], c: M[0x5D00] };
  });

  // pause ($6682): P held. Not at the game over ($6652): fire held as well ends the game (to the
  // title, $5C4D, after the message); else PAUSED (message 3) until P is pressed again, read
  // every five frames, and a short wait. The flag ($664C) cleared.
  P.def(0x6682, 'pause', function* () {
    if (!IB(0x6652)) {
      const fire = P.read_controls({}).zf;
      P.ei();
      if (fire) { yield* P.wait_title({}); throw P.goto(0x5C4D); }
      yield* P.message_start({ a: 3 });
      yield* P.run_message({});
      for (;;) {
        const p = P.io.in(0xDFFE) & 1;
        P.ei();
        for (let b = 5; b; b--) yield { halt: true, at: 0x66A7 };
        if (!p) break;
      }
      yield* P.delay_bc({ bc: 0x4000 });
    }
    ST(0x664C, 0);
    return { a: 0 };
  });
  // show_message ($66B6): message A shown (message_start), $79FF cleared, and the message object
  // ($66) run until it has gone (run_message, $66BD).
  P.def(0x66B6, 'show_message', function* (r) {
    yield* P.message_start({ a: r.a });
    M[0x79FF] = 0;
    return yield* P.run_message({});
  });
  P.def(0x66BD, 'run_message', function* () {
    do { yield { cp: 0x66C0 }; yield* P.run_object({ h: 0x66, l: 2, b: 0, c: 0 }); } while (M[0x6602] & 1);
    return { h: 0x66, l: 2 };
  });
  // message_start ($66C8): message A made: one showing already is ended first (kill_object,
  // run_message); the message's number less one at $7B63, the message object (type 0, template
  // $65A6) made in slot $66 at line $F0, pixel $48, status $81, and run until its $40 reaches 2;
  // then a pause (delay).
  P.def(0x66C8, 'message_start', function* (r) {
    if (M[0x6602] & 1) { P.kill_object({ h: 0x66, l: 2 }); yield* P.run_message({}); }
    M[0x7B63] = (r.a - 1) & 255;
    P.spawn({ a: 0, b: 0x48, c: 0xF0, h: 0x66, l: 0, de: 0x65A6 });
    M[0x6602] = 0x81;
    do { yield { cp: 0x66EA }; yield* P.run_object({ h: 0x66, l: 2, b: 0, c: 0 }); } while (M[0x6640] !== 2);
    return yield* P.delay({});
  });

  // panel_weapon ($FF01, bank 0): when the weapon's power ($6649) has changed, its bar redrawn:
  // sixteen bytes at $7F0D, empty ones first, then one for each point of power (wide from 9 up,
  // half width on even counts), printed (print_colour_string); out of power, the weapon goes back
  // to the fists (set_weapon from $5DF8). Then panel_fragments ($FF3C): when the count of the
  // Fireblade's pieces ($664E) has changed and is not 0, a sound and its six bytes from $7F17 printed at
  // $82D5.
  P.def(0xFF01, 'panel_weapon', () => {
    let a = M[0x6649];
    if (a !== M[0x664A]) {
      M[0x664A] = a;
      if (!a) { P.set_weapon({ hl: 0x5DF8 }); a = 0; }
      let hl = 0x7F0D;
      for (let n = (0x10 - a) & 255; n; n--) M[hl++] = 0;
      for (let n = a; n; n--) {
        let e = n >= 9 ? 0x0E : 0xE0;
        if (!(n & 1)) e >>= 1;
        M[hl++] = e;
      }
      P.print_colour_string({});
    }
    return P.panel_fragments({});
  }, false);
  P.def(0xFF3C, 'panel_fragments', () => {
    const a = M[0x664E];
    if (a === M[0x664F]) return { zf: true };
    M[0x664F] = a;
    if (!a) return { zf: true };
    ST(0x8454, 5);
    const hl = 0x7F17 + 6 * a;
    for (let k = 0; k < 6; k++) M[0x82D9 + k] = M[hl + k];
    return P.print_string({ hl: 0x82D5 });
  }, false);
  // panel_meters ($FF64): the combat meter ($6645, drawn at $51F8) and the energy ($6642, at
  // $51E0) redrawn when they have changed (meter_bar, $FF7C: the value kept; eight bytes of six
  // rows from the strip at $FFBB, full to the left, empty to the right, cut at the value / 4 with
  // the part byte for its last two bits from $FFB7 at $FFC2).
  P.def(0xFF64, 'panel_meters', () => {
    const a = IB(0x6645);
    if (a !== M[0x6646]) P.meter_bar({ a, hl: 0x6646, de: 0x51F8 });
    const b = M[0x6642];
    if (b === M[0x6643]) return { zf: true };
    return P.meter_bar({ a: b, hl: 0x6643, de: 0x51E0 });
  }, false);
  P.def(0xFF7C, 'meter_bar', r => {
    M[r.hl] = r.a;
    M[0xFFC2] = 0xFF;
    let c = 0xBB;
    const v = M[r.hl];
    if (v !== 0x20) {
      c = 0xC3;
      if (v) {
        M[0xFFC2] = M[0xFF00 | ((0xB7 + (v & 3)) & 255)];
        c = (0xC2 - (v >> 2)) & 255;
      }
    }
    let de = r.de;
    for (let b = 6; b; b--) {
      for (let k = 0; k < 8; k++) M[(de + k) & 0xFFFF] = M[(0xFF00 + c + k) & 0xFFFF];
      de = (de + 0x100) & 0xFFFF;
    }
    return { b: 0 };
  }, false);
  // panel_attrs ($FFEB): the panel's bottom row of colours from $FFCB; the room kept at $88AE;
  // Z in room 4.
  P.def(0xFFEB, 'panel_attrs', () => {
    for (let k = 0; k < 0x20; k++) M[0x5AE0 + k] = M[0xFFCB + k];
    M[0x88AE] = M[0x6BDD];
    return { a: M[0x6BDD], zf: M[0x6BDD] === 4 };
  }, false);
};
})(typeof window !== 'undefined' ? window : globalThis);
