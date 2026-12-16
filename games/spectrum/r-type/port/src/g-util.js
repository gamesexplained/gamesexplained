// The small routines everything uses ($C07F-$C0F8, $C1E0-$C2D5, $C3D1-$C49A, $FDA5-$FE02,
// $A46B-$A5F6, $91E6, $8FCB): fills and waits, printing, the character map, the score and the
// panel, the explosions and what a hit on an alien does.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G.util = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  // LDIR and LDDR as the processor does them, byte by byte (a count of 0 is 65,536)
  P.ldir = (hl, de, bc) => { let n = bc || 0x10000; while (n--) { P.wr(de, P.rd(hl)); hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; } return { hl, de }; };
  P.lddr = (hl, de, bc) => { let n = bc || 0x10000; while (n--) { P.wr(de, P.rd(hl)); hl = (hl - 1) & 0xFFFF; de = (de - 1) & 0xFFFF; } return { hl, de }; };

  // ---- fills and waits
  // fill_zero ($FDEF) and fill_bytes ($FDF0): n bytes from a with 0 or v (LD (HL),A then LDIR)
  P.def(0xFDEF, 'fill_zero', (hl, bc) => P.fill_bytes(hl, bc, 0));
  // (both return where LDIR left hl and de)
  P.def(0xFDF0, 'fill_bytes', (hl, bc, a) => {
    P.wr(hl, a);
    P.count('fill_bytes:byte', bc);
    return P.ldir(hl, (hl & 0xFF00) | ((hl + 1) & 255), (bc - 1) & 0xFFFF);
  });
  // clear_screen ($FDF8): the screen's pixels
  P.def(0xFDF8, 'clear_screen', () => P.fill_zero(0x4000, 0x1800));
  // wait_frames ($FDEB): B HALTs (0 is 256); wait_256 ($FDE9)
  P.def(0xFDEB, 'wait_frames', function* (b) { let n = b || 256; while (n--) yield { halt: true, at: 0xFDEC }; });
  P.def(0xFDE9, 'wait_256', function* () { yield* P.wait_frames(0); });

  // ---- printing
  // print_text ($C084, single height), print_tall ($C081, each line twice), print_tall_22 ($C07F,
  // row 22): the string at hl, ended by the character with bit 7 set, from row b, column c, in the
  // font at $7AE8 (8 bytes a character from code $21, a space drawn as code $5B). Returns the
  // string's end and the column after it.
  const print = (hl, b, c, tall) => {
    M[0x7A94] = tall ? 0 : 1;
    for (;;) {
      let a = (M[hl] & 0x7F) - 0x20;
      if (!(a & 255)) a = 0x3B;
      let src = ((a & 255) * 8 + 0x7AE8) & 0xFFFF;
      let d = ((b & 0xF8) + 0x40) & 255, e = (((b & 7) << 5) + c) & 255;
      if (!tall) {
        for (let k = 0; k < 8; k++) { M[d << 8 | e] = M[src++]; d = (d + 1) & 255; }
      } else {
        for (let k = 0; k < 4; k++) { M[d << 8 | e] = M[src]; d++; M[d << 8 | e] = M[src]; d++; src++; }
        d -= 8; e += 0x20; if (e > 255) { e &= 255; d += 8; }
        for (let k = 0; k < 4; k++) { M[d << 8 | e] = M[src]; d++; M[d << 8 | e] = M[src]; d++; src++; }
      }
      P.count('print:char');
      c = (c + 1) & 255;
      const end = M[hl] & 0x80;
      hl = (hl + 1) & 0xFFFF;
      if (end) return { hl, b, c };
    }
  };
  P.def(0xC084, 'print_text', (hl, b, c) => print(hl, b, c, false));
  P.def(0xC081, 'print_tall', (hl, b, c) => print(hl, b, c, true));
  P.def(0xC07F, 'print_tall_22', (hl, c) => print(hl, 0x16, c, true));
  // clear_message_rows ($C2C5): 32 spaces ($718E) at row 22, double height
  P.def(0xC2C5, 'clear_message_rows', () => { let c = 0; for (let k = 0; k < 0x20; k++) c = P.print_tall(0x718E, 0x16, c).c; });

  // ---- the character map
  // map_cell ($C0E4): the byte of the map for row b, column c (the map's page is the operand at
  // $C0EB: $7E, or $78 for the attribute buffer while clear_map_block borrows it). Returns it with
  // its address, carry when it is below $FA and zero when it is $FA.
  P.def(0xC0E4, 'map_cell', (b, c) => {
    const d = (((b >> 3) & 3) + M[0xC0EB]) & 255, e = (((b & 7) << 5) + c) & 255;
    const a = M[d << 8 | e];
    return { a, de: d << 8 | e, c: a < 0xFA, z: a === 0xFA };
  });
  // clear_map_block ($C20B): a block l wide and h high from row b, column c of the map (the byte
  // at $C214, 0 here, is what it writes)
  P.def(0xC20B, 'clear_map_block', (b, c, hl) => {
    let de = P.map_cell(b, c).de, h = hl >> 8, l = hl & 255;
    for (;;) {
      let a = de;
      for (let k = 0; k < l; k++) { M[a] = M[0xC214]; a = (a & 0xFF00) | ((a + 1) & 255); }
      if (!--h) return;
      de = (de & 0xFF00 | (de & 255)) + 0x20 & 0xFFFF;
    }
  });
  // colour_block ($C3F9): clear_map_block's work on the attribute buffer at $7800: a block l wide
  // and h high from row b, column c set to the colour a (the byte at $C214 set to a and map_cell's
  // page to $78, then put back to 0 and $7E)
  P.def(0xC3F9, 'colour_block', (b, c, hl, a) => {
    M[0xC214] = a; M[0xC0EB] = 0x78;
    P.clear_map_block(b, c, hl);
    M[0xC214] = 0; M[0xC0EB] = 0x7E;
  });
  // draw_to_screen ($C3E5) and draw_to_back ($C3EE): where the sprite drawers draw (the operand at
  // $8EBF, $40 the screen or $60 the back screen) and the test of the next character ($8F10, RET C
  // or RET NC)
  P.def(0xC3E5, 'draw_to_screen', () => { M[0x8EBF] = 0x40; M[0x8F10] = 0xD8; });
  P.def(0xC3EE, 'draw_to_back', () => { M[0x8EBF] = 0x60; M[0x8F10] = 0xD0; });

  // ---- moves and tables
  // move_by_step ($C3D1): bits 0-3 of a move b up, b down, c left, c right
  P.def(0xC3D1, 'move_by_step', (a, b, c) => {
    if (a & 1) b = (b - 1) & 255;
    if (a & 2) b = (b + 1) & 255;
    if (a & 4) c = (c - 1) & 255;
    if (a & 8) c = (c + 1) & 255;
    return { b, c };
  });
  // table_word ($91E6): word a of the table at hl
  P.def(0x91E6, 'table_word', (a, hl) => w((hl + ((a * 2) & 255)) & 0xFFFF));
  // alien_slot_full ($8FCB): the record of alien slot a (1 up) at $8500 + 9(a - 1); zero when the
  // low six bits of its first byte are all set
  P.def(0x8FCB, 'alien_slot_full', a => {
    const l = (((a & 0x7F) - 1) & 255) * 9 & 255;
    const hl = 0x8500 | ((l + 1) & 255);
    return { hl, z: (M[hl] & 0x3F) === 0x3F, a: M[hl] & 0x3F };
  });
  // random_byte ($C05D): the low five bits of the next byte along memory from the pointer at
  // $7ACD that has any (the pointer starts at $0000 and is set back there when a boss is
  // destroyed, so the numbers come from the ROM's bytes from $0000 on; a dying boss's explosions
  // take thousands of them, and nothing stops the walk at the ROM's end)
  P.def(0xC05D, 'random_byte', () => {
    for (;;) {
      const hl = (w(0x7ACD) + 1) & 0xFFFF;
      setw(0x7ACD, hl);
      const a = P.readAt(hl) & 0x1F;
      if (a) return a;
    }
  });

  // ---- hits
  // clear_hit_records ($C06A): the hit count, the egg count and the 15 bytes of hits from $7AD8
  P.def(0xC06A, 'clear_hit_records', () => { M[0x7A95] = 0; M[0x71E0] = 0; P.fill_zero(0x7AD8, 0x0F); });
  // own_colours ($C07A): sprites in their own colours again
  P.def(0xC07A, 'own_colours', () => { M[0x8EB1] = 0; });
  // hits_shot ($A46B, an egg not counted) and hits_alien ($A470): carry when the map value a is an
  // alien that can be hurt (its slot not full); no carry for background, nothing, the flashing $9C
  // and full slots
  const hitTest = (a, top) => {
    if (a >= top) return { c: false, z: a === top };
    if (a < 0x80) return { c: true, z: false };
    if (a === 0x9C) return { c: false, z: true };
    const s = P.alien_slot_full(a);
    return s.z ? { c: false, z: false } : { c: true, z: false };
  };
  P.def(0xA46B, 'hits_shot', a => hitTest(a, 0xFB));
  P.def(0xA470, 'hits_alien', a => hitTest(a, 0xFA));
  // table_83ef ($A486): the byte at $83EF + ($83F1), the add kept to the page
  P.def(0xA486, 'table_83ef', () => M[0x8300 | ((0xEF + M[0x83F1]) & 255)]);

  // ---- the score and the panel
  // add_score ($C23F): d added to digit e of the score from the right (1 the units), with carries;
  // notes the change in score_changed ($7A99)
  P.def(0xC23F, 'add_score', (d, e) => {
    if (!e) return;
    M[0x7A99] = e;
    let hl = 0x71C9 + (((e ^ 7) - 1) & 255), a = d;
    for (;;) {
      a = (a + M[hl]) & 255; M[hl] = a;
      if (a < 0x3A) return;
      M[hl] = (a - 10) & 255; hl--; a = 1;
    }
  });
  // draw_lives ($9234): a ship symbols leftwards from column c, one a column, then a space after the
  // last (the end character), which wipes a symbol left from before
  P.def(0x9234, 'draw_lives', (a, b, c) => {
    while (a) { c = P.print_text(0x718D, b, c).c; c = (c - 2) & 255; a = (a - 1) & 255; }
    P.print_text(0x718E, b, c);
  });
  // draw_panel ($C44B): the panel's colours, BEAM, the beam meter, HI SCORE, the high score, the
  // lives and the score
  P.def(0xC44B, 'draw_panel', () => {
    // the second fill goes on from where the first one's source pointer stopped, $5A9F
    P.fill_bytes(P.fill_bytes(0x5A80, 0x20, 0x45).hl, 0x08, 0x44);
    P.fill_bytes(0x5AE0, 0x20, 0x43);
    let r = P.print_text(0x7188, 0x14, 0x05);
    r = P.print_text(0x83F3, r.b, r.c);
    P.print_text(0x7AF6, r.b, r.c);
    r = P.print_text(0x7180, 0x17, 0x08);
    P.print_text(0x7CE1, r.b, r.c);
    P.draw_lives(M[0x7AA0], 0x15, 0x1E);
    P.show_score();
  });
  // check_extra_life ($FDA5) and show_score ($FDAA): prints the score at row 21, column 1, then
  // gives a life at 50,000 and at every 100,000 after: lives_given ($7A8C) counts them against the
  // score's hundred-thousands digit
  P.def(0xFDA5, 'check_extra_life', () => { if (M[0x7A99]) P.show_score(); });
  P.def(0xFDAA, 'show_score', () => {
    P.print_text(0x71C9, 0x15, 0x01);
    M[0x7A99] = 0;
    const hl = 0x7A8C;
    let give = false;
    if (M[0x71CA] === 0x35 && !M[hl]) give = true;
    else if (M[hl] && ((M[0x71C9] - 0x30) & 255) === M[hl]) give = true;
    if (!give) return;
    M[hl]++; M[0x7AA0]++;
    P.draw_panel();
    P.play_effect(0x0E83);
  });
  // ---- explosions
  // explosion_slot ($A5A5): the first free record of the 20 at $5FC1 (three bytes: frame and
  // timer, column, row); zero when one is free
  P.def(0xA5A5, 'explosion_slot', () => {
    // with none free it says so by DEC A on the last record's first byte, so a last record at 1
    // reads as free, and the caller writes past the table at $5FFD
    let hl = 0x5FC1;
    for (let b = 0x14; b; b--) { if (!M[hl]) return { hl, z: true }; hl += 3; }
    return { hl, z: M[0x5FFA] === 1 };
  });
  // run_explosions ($C40E): each explosion's timer counts down; its frame (from the table at
  // $75DD by kind and time) is drawn at its place with engine sprites
  P.def(0xC40E, 'run_explosions', () => {
    let hl = 0x5FC1;
    for (let b = 0x14; b; b--, hl += 3) {
      if (!M[hl]) continue;
      M[hl] = (M[hl] - 1) & 255;
      const t = M[hl] & 0x0F;
      if (t === 0x0F) { M[hl] = 0; continue; }
      const kind = (((M[hl] & 0xF0) >> 1) - 8) & 255;
      const f = M[(0x75DD & 0xFF00) | (((0x75DD & 255) + kind + t) & 255)];
      if (!f) continue;
      const r = P.engine_sprite(f);
      P.draw_sprite(M[hl + 2], M[hl + 1], r.de, r.hl);
    }
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
