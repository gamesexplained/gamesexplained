// The rooms ($955A-$95F8, $9F34-$A651, $5FC0-$5FF8, $70EF, $72DE): Hiro crossing a room's edge,
// the room numbers on the map, the builder that lays a room's cells into the map pages from its
// data, the room's areas (lit as Hiro walks into them), the things lying in it and the creatures
// that wake in its lit areas, and the random numbers. The builder is ported as the movement code
// is (g-object.js's header): build(pc, r) runs the game's code from pc on, case by case, with the
// stack the code keeps as a list of its own.
//
// The map pages, a byte for each of a room's 220 cells (20 across, 11 down): $6700 the floor (1
// solid) and the room's areas (bits 2-7), $6800-$6B00 the four layers of tiles, $6C00 the colours.
(function (root) {
'use strict';
(root.SBGroups = root.SBGroups || {}).room = P => {
  const M = P.M;
  const neg = v => (-v) & 255;
  const rlca = a => ((a << 1) | (a >> 7)) & 255;
  const ST = (a, v) => P.store(a, v & 255);
  const IB = a => P.irqByte(a);
  const BC = r => (r.b << 8) | r.c;
  const HL = r => (r.h << 8) | r.l;
  const setBC = (r, v) => { r.b = (v >> 8) & 255; r.c = v & 255; };
  const incBC = r => setBC(r, BC(r) + 1);
  const decBC = r => setBC(r, BC(r) - 1);

  // room_edge ($955A): Hiro at an edge of the room (his pixel less his frame's offset, $3D) goes
  // to the next room: line $A0 down a row of the map ($69DF, to line $F0), line $EC up (to $9C)
  // unless he is neither climbing nor clear of the floor (bit 5 of $20); pixel $9E right a column
  // ($69E0, to $FC), $FA left (to $9C), at the line $9B59 left at $95B4. The room is saved
  // (save_room_bits) and the next entered (enter_room). Otherwise the cell ahead of him: when it
  // is in an area not yet lit (area_visible), the room is drawn again for it (hide_cells) and its
  // creatures woken (spawn_area).
  P.def(0x955A, 'room_edge', r => {
    const o = r.h << 8;
    r.c = neg(M[o + 0x3D]);
    r.h = 0x69; r.l = 0xDF;
    let moved = false;
    if ((M[0x5D02] & 8) || !(M[0x5D20] & 0x20)) {
      r.a = M[0x5D00];
      r.e = 0xF0;
      if (r.a === 0xA0) { M[0x69DF] = (M[0x69DF] + 1) & 255; moved = true; } else {
        r.e = 0x9C;
        if (r.a === 0xEC) { M[0x69DF] = (M[0x69DF] - 1) & 255; moved = true; }
      }
      if (moved) { r.a = r.e; M[0x5D00] = r.e; }
    }
    if (!moved) {
      r.l = 0xE0;
      r.a = (M[0x5D01] + r.c) & 255;
      r.e = 0xFC;
      if (r.a === 0x9E) { M[0x69E0] = (M[0x69E0] + 1) & 255; moved = true; } else {
        r.e = 0x9C;
        if (r.a === 0xFA) { M[0x69E0] = (M[0x69E0] - 1) & 255; moved = true; }
      }
      if (!moved) {
        P.object_window({ iy: 0x5D00 });
        const s = P.area_visible({});
        if (!s.zf) return { a: s.d, d: s.d, h: 0x67, zf: false };
        P.hide_cells({ a: s.d });
        return P.spawn_area({ a: s.d, h: 0x67 });
      }
      M[0x5D01] = r.e;
      r.a = M[0x95B4]; M[0x5D00] = r.a;
    }
    if (M[0x6BDD] === 0x7B) P.final_room_out({});
    P.save_room_bits({});
    return P.enter_room({ iy: 0x5D00 });
  });
  // enter_room ($95C3): the room above ($6BDC; 0 at the map's top) and this one ($6BDD) found on
  // the map (room_number), in the final room strings moved out to blank the big picture's margins
  // (final_room_in), the room built (build_room), its areas, things and creatures read
  // (room_objects), the cells of its unlit areas hidden (hide_unseen), the creatures of its lit
  // areas woken (spawn_seen) and the shield made again when it was up ($6651).
  P.def(0x95C3, 'enter_room', r => {
    let a = M[0x69DF];
    if (a) a = P.room_number({ a: a - 1, b: 0 }).a;
    M[0x6BDC] = a;
    M[0x6BDD] = P.room_number({ a: M[0x69DF], b: 0 }).a;
    if (M[0x6BDD] === 0x7B) P.final_room_in({});
    const s = P.build_room({});
    let h = P.room_objects(Object.assign({}, s, { iy: r.iy })).h;
    P.hide_unseen({});
    h = P.spawn_seen({ h }).h;
    if (IB(0x6651)) h = P.shield_again({}).h;
    return { a: s.a, h, zf: s.zf };
  });
  // room_number ($95F9): the room at row A of the map and column $69E0: row A's columns are a
  // list from $7048 + the byte at $70DB + A, of the length at $70C7 + A; the room is its place
  // in the whole list ($7048 on) counted from 1, or 0 when the column is not in the row.
  P.def(0x95F9, 'room_number', r => {
    let l = (r.a + 0xC7) & 255;
    let n = (r.b << 8) | M[0x7000 | l];
    l = (l + 0x14) & 255;
    let hl = 0x7000 | ((M[0x7000 | l] + 0x48) & 255);
    const want = M[0x69E0];
    if (!n) n = 0x10000;
    while (n--) {
      const v = M[hl];
      hl = (hl + 1) & 0xFFFF;
      if (v === want) return { a: ((hl & 255) - 0x48) & 255, zf: false };
    }
    return { a: 0, zf: true };
  });
  // set_tune ($5FC0): tune A asked for ($8452); in the final room ($7B) Hiro is put back in the
  // room before it and the strings final_room_in moved put back (final_room_out).
  P.def(0x5FC0, 'set_tune', r => {
    ST(0x8452, r.a);
    if (M[0x6BDD] !== 0x7B) return { zf: false };
    M[0x6BDD] = 0x7A;
    return P.final_room_out({});
  });
  // final_room_in ($5FD4): blank lines round the big creature's picture: the panel's Fireblade
  // strings (96 bytes from $7F1D) moved to $6E00 and the strings from $80EB (144 bytes) to $6D00,
  // over the rooms' bits there, each place they came from cleared;
  // final_room_out ($5FCB) moves them back (the EX DE,HL written at $5FEE and $5FF7 swapping the
  // ends) and sets $878F to $FF.
  P.def(0x5FCB, 'final_room_out', () => { M[0x878F] = 0xFF; return moveFinal(0xEB); });
  P.def(0x5FD4, 'final_room_in', () => moveFinal(0));
  const moveFinal = op => {
    M[0x5FEE] = op; M[0x5FF7] = op;
    P.final_move({ hl: 0x7F1D, de: 0x6E00, b: 0x60 });
    return P.final_move({ hl: 0x80EB, de: 0x6D00, b: 0x90 });
  };
  P.def(0x5FEE, 'final_move', r => {
    let hl = r.hl, de = r.de;
    const op = x => {
      if (x === 0xEB) { const t = hl; hl = de; de = t; } else if (x !== 0) throw new Error('final_move: opcode $' + x.toString(16));
    };
    op(M[0x5FEE]);
    for (let b = r.b || 256; b; b--) { M[de] = M[hl]; M[hl] = 0; hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; }
    op(M[0x5FF7]);
    return { hl, de, b: 0 };
  });
  // clear_cells ($70EF): B cells from C cleared in all six map pages ($6700-$6C00).
  P.def(0x70EF, 'clear_cells', r => {
    let l = r.c;
    for (let b = r.b || 256; b; b--, l = (l + 1) & 255) for (let h = 0x67; h <= 0x6C; h++) M[h << 8 | l] = 0;
    return { a: 0, b: 0, h: 0x6C, l };
  });
  // room_data ($A3C9): the data of room A (the word at $7100 + 2A) in BC.
  P.def(0xA3C9, 'room_data', r => {
    const l = rlca(r.a);
    return Object.assign(r, { a: l, b: M[0x7100 | ((l + 1) & 255)], c: M[0x7100 | l], h: 0x71, l: (l + 1) & 255 });
  });

  // build_room ($9F34): the room above built first, its builder stopped at its ladders ($6AEB
  // $FF), and its bottom row of each layer copied to this room's top row (cells $C8-$DB to
  // $EC-$FF), so a ladder going up shows; with none above, the top row cleared. Then this room.
  P.def(0x9F34, 'build_room', () => {
    const r = { a: 0, b: 0, c: 0, d: 0, e: 0, h: 0, l: 0, ix: 0 };
    if (!M[0x6BDC]) P.clear_cells({ b: 0x14, c: 0xEC });
    else {
      P.room_data(Object.assign(r, { a: M[0x6BDC] }));
      r.a = 0xFF;
      build(0x9F63, r);
      for (let h = 0x68; h < 0x6C; h++) for (let k = 0; k < 20; k++) M[h << 8 | (0xEC + k)] = M[h << 8 | (0xC8 + k)];
    }
    P.room_data(Object.assign(r, { a: M[0x6BDD] }));
    r.a = 0;
    return build(0x9F63, r);
  });

  // the builder, from pc on
  function build(pc, r) {
    const stk = [];
    const push = v => stk.push(v), pop = () => stk.pop();
    let t;
    for (;;) {
      switch (pc) {
        // build_from ($9F63): $6AEB from A, the room's 220 cells cleared, then its walls: a byte of
        // three counts (bits 0-2, 3-5, 6-7), each a count of shapes; a shape is a byte (its pattern
        // by the low four bits, from $7300; its count of steps the top four) and a start cell.
        // Each step lays a block on layer $6800 (1; or 2 and 3, a wide one, when the step's bit 7
        // is set), solid, and moves on by its low six bits; bit 6 ends the pattern, which starts
        // again. The shapes of the second and third counts start one and two steps into their
        // patterns.
        case 0x9F63:
          M[0x6AEB] = r.a;
          push(BC(r)); P.clear_cells({ b: 0xDC, c: 0 }); setBC(r, pop());
          r.e = 2; r.a = M[BC(r)]; push(r.a); incBC(r);
          r.a &= 7;
          if (!r.a) { pc = 0x9FC4; continue; }
          r.e = 3;
        // falls through
        case 0x9F78: {
          push(r.a); push(r.d << 8 | r.e);
          r.l = M[0x7300 | (M[BC(r)] & 0x0F)];
          M[0x6BDE] = (r.l - 1) & 255;
          r.l = (((3 - r.e) & 255) + r.l) & 255;
          P.high_nibble(r);
          incBC(r); r.a = M[BC(r)]; push(BC(r));
          r.b = r.e; r.e = r.l; r.d = 0x73;
          r.l = r.a; r.h = 0x68;
          do {
            t = M[r.d << 8 | r.e];
            r.a = 1;
            if (t & 0x80) { r.a = 2; P.lay_a(r); r.l = (r.l + 1) & 255; r.a = 3; }
            P.lay_a(r);
            r.l = (r.l + (M[r.d << 8 | r.e] & 0x3F)) & 255;
            if (M[r.d << 8 | r.e] & 0x40) r.e = M[0x6BDE];
            r.e = (r.e + 1) & 255;
            r.b = (r.b - 1) & 255;
          } while (r.b);
          setBC(r, pop()); incBC(r);
          t = pop(); r.d = t >> 8; r.e = t & 255;
          r.a = (pop() - 1) & 255;
          if (r.a) { pc = 0x9F78; continue; }
          r.e = (r.e - 1) & 255;
          if (!r.e) { pc = 0x9FD6; continue; }
          r.a = 1;
          if (r.a === r.e) { pc = 0x9FCF; continue; }
        }
        // falls through
        case 0x9FC4:
          r.a = (stk[stk.length - 1] >> 3) & 7;
          if (r.a) { pc = 0x9F78; continue; }
          r.e = 1;
        // falls through
        case 0x9FCF:
          r.a = rlca(rlca(pop())) & 3;
          if (r.a) { pc = 0x9F78; continue; }
        // falls through
        // blocks ($9FD6): then the room's blocks: a byte of kind (low four bits) and count (top
        // four), its runs after it, each run laid by the kind's routine (the table at $73C7). The
        // count is the number of runs ($6AE9 one more), for the ladders (kind $0D) the top bit's
        // low bit + 1 (bits 5-7 the ladder's kind). Kind $0F ends the room; the room above stops
        // at its first block of kind $0D up.
        case 0x9FD6:
          r.a = M[BC(r)] & 0x0F; M[0x6AEA] = r.a;
          if (r.a === 0x0D) { r.h = 2; r.l = 1; } else { r.h = 1; r.l = 0x0F; }
          P.high_nibble(r);
          r.a = ((r.a & r.l) + r.h) & 255; M[0x6AE9] = r.a;
        // falls through
        case 0x9FEE:
          incBC(r);
        // falls through
        case 0x9FEF:
          r.h = 0x6A; r.l = 0xE9;
          t = (M[0x6AE9] - 1) & 255; M[0x6AE9] = t;
          if (!t) { pc = 0x9FD6; continue; }
          r.l = 0xEA; r.a = M[0x6AEA];
          if (r.a >= 0x0D) { r.l = 0xEB; if (M[0x6AEB] & 0x80) { r.zf = false; return r; } }
          r.d = r.a; r.a = rlca(r.a);
          r.h = 0x73; r.l = 0xC7;
        // falls through
        case 0xA00F:
          r.l = (r.a + r.l) & 255;
          r.a = M[r.h << 8 | r.l];
          r.h = M[r.h << 8 | ((r.l + 1) & 255)]; r.l = r.a;
          pc = HL(r);
          continue;
        // more_shapes ($A006), kind 11: one of six routines by the run's top four bits (the table
        // at $75EF)
        case 0xA006:
          r.h = 0x75; r.l = 0xEF;
          r.a = (M[BC(r)] >> 3) & 0x1E;
          pc = 0xA00F; continue;
        // layer_patterns ($A016), kinds 0-3: as many runs as the count, each a cell and a pattern
        // (from $7300, lay_pattern) laid on layer $6800 + the kind
        case 0xA016:
          r.h = (0x68 + r.d) & 255; r.a = r.e;
          do {
            push(r.a);
            r.l = M[BC(r)]; incBC(r); r.d = 0x73; r.e = M[BC(r)];
            P.lay_pattern(r);
            incBC(r); r.a = M[BC(r)];
            r.a = (pop() - 1) & 255;
          } while (r.a);
          pc = 0x9FD6; continue;
        // rubble ($A039), kind 4: the surface, an open sky over rubble. The top six rows coloured $20, rows 0-3
        // of layer $6800 tiles $33-$36, row 4 the 20 bytes at $74F5 + the room, a $37 and a $43
        // set in it by the room's number, row 5 rubble ($3B + 1-3), and a row of rubble on layer
        // $6B00 below ($80 + 1-3), solid and coloured. The rubble's pieces are the ROM's bytes from
        // $101 less the room's number on (rubble_pick). The final room has only 14 of the last row,
        // from cell $C8, from its own data.
        case 0xA039:
          push(BC(r));
          M[0x6BE3] = 0x20; r.e = 0x0E; r.l = 0xC8;
          if (M[0x6BDD] !== 0x7B) {
            for (let l = 0; l < 0x78; l++) M[0x6C00 | l] = 0x20;
            r.h = 0x6C; r.l = 0x78; r.b = 0;
            let de = 0x6800; r.a = 0x33;
            for (r.c = 4; r.c; r.c--) { for (let b = 0x14; b; b--) { M[de] = r.a; de++; } r.a = (r.a + 1) & 255; }
            let hl = 0x7400 | ((0xF5 + M[0x6BDD]) & 255);
            for (let k = 0; k < 0x14; k++) { M[de] = M[hl]; de++; hl = (hl + 1) & 0xFFFF; }
            r.b = 0; r.c = neg(M[0x6BDD]);
            r.h = de >> 8;
            r.l = (9 + r.c) & 255; M[HL(r)] = 0x37;
            r.a = r.c;
            if (r.a < 0xFC) { r.l = (r.a + 0x54) & 255; M[HL(r)] = 0x43; }
            r.d = r.h; r.e = r.l;
            r.h = de >> 8; r.l = de & 255;
            r.e = 0x14;
            do {
              P.rubble_pick(r); r.a = (r.a + 0x3B) & 255; M[HL(r)] = r.a;
              r.l = (r.l + 1) & 255; if (!r.l) r.h = (r.h + 1) & 255;
              r.e = (r.e - 1) & 255;
            } while (r.e);
            r.e = 0x14;
          }
          r.h = 0x6B;
          do {
            P.rubble_pick(r); r.a = (r.a + 0x80) & 255;
            P.lay_solid(r);
            r.l = (r.l + 1) & 255; if (!r.l) r.h = (r.h + 1) & 255;
            r.e = (r.e - 1) & 255;
          } while (r.e);
          M[0x6BE3] = 0;
          setBC(r, pop());
          pc = 0x9FEF; continue;
        // the walls and beams, kinds 5-10 and 12: each run a byte (its top four bits the entry, of
        // six bytes, in the kind's table; its low four the length, 16 for 0) and a cell. The
        // entry's first byte is the layer (bit 7: its pieces solid and coloured from $6BE3), then
        // its pieces: +1 alone, +2 the start, +3 and +4 by turns in the middle, +5 the end; in the
        // middle, a cell already solid on layer $6800 (1-$1A) is passed over and the next piece
        // laid after it is +1. Kinds 5 and 10 run across, 6 and 9 down; 7, 8 (layers $6900,
        // $6A00, table $7571) and 12 ($6800, table $7496) across for the entries before $A7 and
        // $DE in their tables, down from there. Only the runs across make their middle solid.
        case 0xA0B9: r.h = 0x75; r.l = 0xAD; r.cf = true; pc = 0xA0CD; continue;
        case 0xA0BE: r.h = 0x75; r.l = 0x11; r.cf = true; pc = 0xA0CD; continue;
        case 0xA0C4: r.h = 0x74; r.l = 0x00; r.cf = false; pc = 0xA0CD; continue;
        case 0xA0C9: r.h = 0x74; r.l = 0x36; r.cf = false;
        // falls through
        case 0xA0CD:
          P.walls_entry(r);
          r.h = M[r.ix] & 0x7F;
          pc = 0xA109; continue;
        case 0xA0D2: r.a = 0x69; pc = 0xA0D8; continue;
        case 0xA0D6: r.a = 0x6A;
        // falls through
        case 0xA0D8:
          r.h = 0x75; r.l = 0x71; P.walls_entry(r);
          r.cf = r.a < 0xA7; pc = 0xA109; continue;
        case 0xA0E2:
          r.a = 0x68; r.h = 0x74; r.l = 0x96; P.walls_entry(r);
          r.cf = r.a < 0xDE;
        // falls through
        case 0xA109: {
          r.a = r.cf ? 1 : 0x14;
          M[0x6BDF] = r.a;
          P.len_cell(r);
          r.e = (r.e - 1) & 255;
          if (!r.e) { r.d = M[(r.ix + 1) & 0xFFFF]; P.lay_piece(r); pc = 0x9FEE; continue; }
          r.d = M[(r.ix + 2) & 0xFFFF]; P.lay_piece(r);
          M[0xA125] = 3;
          let done = false;
          while (!done) {
            r.d = M[(r.ix + M[0xA125]) & 0xFFFF];
            r.l = (M[0x6BDF] + r.l) & 255;
            r.e = (r.e - 1) & 255;
            if (!r.e) { r.d = M[(r.ix + 5) & 0xFFFF]; break; }
            for (;;) {
              if (((M[0x6800 | r.l] - 1) & 255) >= 0x1A) break;
              r.d = M[(r.ix + 1) & 0xFFFF];
              r.l = (M[0x6BDF] + r.l) & 255;
              r.e = (r.e - 1) & 255;
              if (!r.e) { done = true; break; }
            }
            if (done) break;
            P.lay_run(r);
            M[0xA125] ^= 7;
          }
          P.lay_run(r);
          pc = 0x9FEE; continue;
        }
        // edge_tiles ($A164): a run across on layer $6B00 of $77, or $76 where a $75 was
        case 0xA164:
          P.len_cell(r); r.h = 0x6B;
          for (;;) {
            r.d = M[HL(r)] === 0x75 ? 0x76 : 0x77;
            M[HL(r)] = r.d;
            r.e = (r.e - 1) & 255;
            if (!r.e) break;
            r.l = (r.l + 1) & 255;
          }
          pc = 0x9FEE; continue;
        // pillar ($A179): a column two cells wide down layer $6800, $2D and $2E, solid at its top
        case 0xA179:
          r.d = 0x2D; r.h = 0x68; P.count_cell(r);
          P.lay_d(r); r.l = (r.l + 1) & 255; r.d = (r.d + 1) & 255; P.lay_d(r);
          for (;;) {
            r.l = (0x13 + r.l) & 255; r.d = (r.d - 1) & 255;
            r.e = (r.e - 1) & 255;
            if (!r.e) break;
            M[HL(r)] = r.d; r.l = (r.l + 1) & 255; r.d = (r.d + 1) & 255; M[HL(r)] = r.d;
          }
          pc = 0x9FEE; continue;
        // ladder_pair ($A197): a column two cells wide down layer $6B00, $31 and $32, coloured
        // $10, solid at its top; ladder_wide ($A1C5) the same two longer, its top a $30 and the
        // $31 below it a cell to the right
        case 0xA197:
          M[0x6BE3] = 0x10; r.d = 0x31; r.h = 0x6B; P.count_cell(r);
          P.lay_solid_d(r); r.l = (r.l + 1) & 255; r.d = (r.d + 1) & 255; P.lay_solid_d(r);
          r.l = (0x13 + r.l) & 255; r.d = (r.d - 1) & 255;
          pc = 0xA1B0; continue;
        case 0xA1C5:
          M[0x6BE3] = 0x10; r.h = 0x6B; P.count_cell(r);
          r.e = (r.e + 2) & 255;
          r.d = 0x30; P.lay_solid_d(r);
          r.l = (r.l + 0x15) & 255; r.d = 0x31; P.lay_solid_d(r);
          r.l = (r.l - 1) & 255;
        // falls through
        case 0xA1B0:
          for (;;) {
            r.e = (r.e - 1) & 255;
            if (!r.e) break;
            P.lay_colour_d(r); r.l = (r.l + 1) & 255; r.d = (r.d + 1) & 255; P.lay_colour_d(r);
            r.l = (0x13 + r.l) & 255; r.d = (r.d - 1) & 255;
          }
          M[0x6BE3] = 0;
          pc = 0x9FEE; continue;
        // floor_on ($A1E2) and floor_off ($A1E6): the run's cell made solid or open
        case 0xA1E2: r.d = 1; pc = 0xA1E8; continue;
        case 0xA1E6: r.d = 0;
        // falls through
        case 0xA1E8:
          r.h = 0x67; incBC(r); r.l = M[BC(r)]; M[HL(r)] = r.d;
          pc = 0x9FEE; continue;
        // ladders ($A1F1), kind $0D: the ladder's kind ($6BE0) from the block's top three bits,
        // then a ladder (ladder_at) from each of its one or two cells
        case 0xA1F1:
          decBC(r);
          r.a = rlca(rlca(rlca(M[BC(r)] & 0xE0)));
          M[0x6BE0] = r.a;
          r.a = M[0x6AE9];
          do {
            incBC(r);
            push(r.a); push(BC(r));
            P.ladder_at(r);
            setBC(r, pop());
            r.a = (pop() - 1) & 255;
          } while (r.a);
          incBC(r);
          pc = 0x9FD6; continue;
        // fence ($A357), kind 14: a run across layer $6B00, solid: each cell's piece is the
        // table's +1 where the cell held its +2 or +3, else its +0 (the table at $73BD for runs
        // whose top four bits are 2, $73C1 for the rest); each cell's colour's low four bits 7,
        // the first's 6 unless they were 0 at a row's start or neither 0 nor 2. Past its end,
        // unless that is a row's start or a solid cell (solid_or_listed), the cell's colour's top
        // bits 8 (when its low bits are 0 or 1) or 5, and layer $6900 $65.
        case 0xA357:
          P.len_cell(r);
          push(BC(r));
          decBC(r);
          r.ix = (M[BC(r)] & 0xF0) === 0x20 ? 0x73BD : 0x73C1;
          r.c = 6; r.h = 0x6C;
          r.a = M[HL(r)] & 0x0F;
          if (r.a !== 2) {
            if (r.a) r.c = 7;
            else { P.row_start(r); if (r.zf) r.c = 7; }
          }
          do {
            r.h = 0x6B; r.a = M[HL(r)];
            r.d = M[r.ix + 1];
            if (r.a !== M[r.ix + 2] && r.a !== M[r.ix + 3]) r.d = M[r.ix];
            P.lay_d(r);
            r.h = 0x6C; r.a = (M[HL(r)] & 0xF0) | r.c; M[HL(r)] = r.a;
            r.c = 7; r.l = (r.l + 1) & 255;
            r.e = (r.e - 1) & 255;
          } while (r.e);
          P.row_start(r);
          if (!r.zf) {
            P.solid_or_listed(r);
            if (!r.cf) {
              r.h = 0x6C; r.a = M[HL(r)] & 0x0F;
              r.c = (r.a === 0 || r.a === 1) ? 8 : 5;
              r.a = (M[HL(r)] & 0x0F) | r.c; M[HL(r)] = r.a;
              r.h = 0x69; M[HL(r)] = 0x65;
            }
          }
          setBC(r, pop());
          pc = 0x9FEE; continue;
        // room_patch ($72DE), kind 15, the room's end: room 1's colours from $6C78 (ten cells) $20,
        // room 8's at $6C5A, $6C5B, $6C6E and $6C6F 0
        case 0x72DE:
          r.a = M[0x6BDD];
          if (r.a === 1) { for (let k = 0; k < 10; k++) M[0x6C78 + k] = 0x20; r.zf = true; return r; }
          if (r.a !== 8) { r.zf = false; return r; }
          M[0x6C5A] = 0; M[0x6C5B] = 0; M[0x6C6E] = 0; M[0x6C6F] = 0;
          r.zf = true; return r;
        default:
          throw new Error('Switchblade port: no builder code at $' + pc.toString(16));
      }
    }
  }
  [[0x9F63, 'build_from'], [0x9FD6, 'blocks'], [0x9FEE, 'blocks_next'], [0x9FEF, 'blocks_count'],
    [0xA006, 'more_shapes'], [0xA016, 'layer_patterns'], [0xA039, 'rubble'], [0xA0B9, 'walls_5'],
    [0xA0BE, 'walls_10'], [0xA0C4, 'walls_6'], [0xA0C9, 'walls_9'], [0xA0D2, 'walls_7'],
    [0xA0D6, 'walls_8'], [0xA0E2, 'walls_12'], [0xA164, 'edge_tiles'], [0xA179, 'pillar'],
    [0xA197, 'ladder_pair'], [0xA1C5, 'ladder_wide'], [0xA1E2, 'floor_on'], [0xA1E6, 'floor_off'],
    [0xA1F1, 'ladders'], [0xA357, 'fence'], [0x72DE, 'room_patch']]
    .forEach(([a, n]) => P.def(a, n, r => build(a, r)));

  // lay_pattern ($A02E): the pattern at DE laid from HL: a tile, then a step, until a step with
  // bit 7.
  P.def(0xA02E, 'lay_pattern', r => {
    for (;;) {
      r.a = M[r.d << 8 | r.e]; M[HL(r)] = r.a; r.e = (r.e + 1) & 255;
      r.a = M[r.d << 8 | r.e];
      if (r.a & 0x80) return r;
      r.l = (r.l + r.a) & 255; r.e = (r.e + 1) & 255;
    }
  });
  // rubble_pick ($A0AD): the next byte from BC on, its low two bits (1 for 0), passed over while
  // it is the same as the last (D).
  P.def(0xA0AD, 'rubble_pick', r => {
    for (;;) {
      incBC(r);
      r.a = M[BC(r)] & 3;
      if (!r.a) r.a = 1;
      if (r.a !== r.d) { r.d = r.a; return r; }
    }
  });
  // walls_entry ($A0EE): IX the entry of the table at HL picked by the run's top four bits (six
  // bytes each, mul8); DE the table, H the A it was called with, A IX's low byte, the carry
  // kept.
  P.def(0xA0EE, 'walls_entry', r => {
    const a = r.a, cf = r.cf, table = HL(r);
    P.high_nibble(r);
    const hl = (table + P.mul8({ h: 6, e: r.e }).hl) & 0xFFFF;
    r.ix = hl; r.d = table >> 8; r.e = table & 255;
    r.h = a; r.l = hl & 255; r.a = r.l; r.cf = cf;
    return r;
  });
  // len_cell ($A3D1): E the low four bits of the byte at BC (16 for 0), BC on a byte and L the
  // cell there; count_cell ($A3D5) the same with 0 for 0.
  const cellOf = r => {
    r.a = M[BC(r)] & 0x0F;
    if (r.a) r.e = r.a;
    incBC(r); r.a = M[BC(r)]; r.l = r.a;
    return r;
  };
  P.def(0xA3D1, 'len_cell', r => { r.e = 0x10; return cellOf(r); });
  P.def(0xA3D5, 'count_cell', r => { r.e = 0; return cellOf(r); });
  // high_nibble ($A3E1): E and A the top four bits of the byte at BC.
  P.def(0xA3E1, 'high_nibble', r => { r.a = (M[BC(r)] >> 4) & 0x0F; r.e = r.a; return r; });
  // row_start ($A3EA): Z when cell L starts one of rows 1-12 (B the rows left to try).
  P.def(0xA3EA, 'row_start', r => {
    r.a = r.l;
    for (r.b = 0x0C; r.b; r.b--) { r.a = (r.a - 0x14) & 255; if (!r.a) { r.zf = true; return r; } }
    r.zf = false; return r;
  });
  // lay_solid_d ($A3F3) and lay_solid ($A3F4): D or A at HL, the cell made solid ($6700 1) and
  // coloured from $6BE3 (solid_colour, $A3F5); lay_colour_d ($A402): D at HL, coloured only;
  // lay_d ($A407) and lay_a ($A408): D or A at HL and the cell solid.
  P.def(0xA3F3, 'lay_solid_d', r => { r.a = r.d; return P.lay_solid(r); });
  P.def(0xA3F4, 'lay_solid', r => { M[HL(r)] = r.a; return P.solid_colour(r); });
  P.def(0xA3F5, 'solid_colour', r => { M[0x6700 | r.l] = 1; r.a = M[0x6BE3]; M[0x6C00 | r.l] = r.a; return r; });
  P.def(0xA402, 'lay_colour_d', r => { r.a = r.d; M[HL(r)] = r.a; r.a = M[0x6BE3]; M[0x6C00 | r.l] = r.a; return r; });
  P.def(0xA407, 'lay_d', r => { r.a = r.d; return P.lay_a(r); });
  P.def(0xA408, 'lay_a', r => { M[HL(r)] = r.a; M[0x6700 | r.l] = 1; return r; });
  // lay_run ($A410): D at HL, and on a run across ($6BDF odd) lay_piece's solid too; lay_piece
  // ($A416): D at HL, solid and coloured when the entry's first byte has bit 7.
  P.def(0xA410, 'lay_run', r => {
    M[HL(r)] = r.d;
    r.a = M[0x6BDF];
    r.cf = !!(r.a & 1); r.a = (r.a >> 1) & 255;
    if (!r.cf) return r;
    return P.lay_piece(r);
  });
  P.def(0xA416, 'lay_piece', r => {
    M[HL(r)] = r.d;
    if (!(M[r.ix] & 0x80)) { r.zf = true; return r; }
    return P.solid_colour(r);
  });

  // ladder_at ($A20D): a ladder from the cell at BC ($6BE1) down layer $6800, row by row: in each
  // row the cells either side of it are walked (left to the first wall, a $FF or the row's start,
  // then ladder_row rightwards), their pieces fitted to the ladder; down while the cell below is
  // open (0 or $1F up). A $FF in its way is cleared, with the cells after it to $6BE2.
  P.def(0xA20D, 'ladder_at', r => {
    r.a = M[BC(r)]; r.l = r.a; M[0x6BE1] = r.a; r.h = 0x68;
    let pc = 0xA23F;
    for (;;) {
      switch (pc) {
        case 0xA216: M[HL(r)] = 0;
        // falls through
        case 0xA218:
          r.l = (r.l + 1) & 255;
          P.ladder_row(r);
          r.a = (M[0x6BE1] + 0x14) & 255; M[0x6BE1] = r.a;
          if (r.a >= 0xDC) { r.cf = false; return r; }
          r.l = r.a; r.a = M[HL(r)];
          if (r.a === 0xFF) {
            for (;;) {
              r.a = M[0x6BE2]; M[HL(r)] = 0; r.l = (r.l + 1) & 255;
              if (r.a === r.l) { r.zf = true; return r; }
              r.a = (M[HL(r)] + 1) & 255;
              if (r.a) { r.zf = false; return r; }
            }
          }
          if (r.a && r.a < 0x1F) { r.cf = true; return r; }
        // falls through
        case 0xA23F:
          r.l = (r.l - 1) & 255;
          r.a = M[HL(r)];
          if (r.a === 0xFF) { pc = 0xA216; continue; }
          P.row_start(r);
          r.a = M[HL(r)];
          if (!r.zf) {
            if (!r.a || r.a >= 0x1F) { pc = 0xA23F; continue; }
            pc = 0xA218; continue;
          }
          if (r.a) { pc = 0xA218; continue; }
          P.solid_or_listed(r);
          if (!r.cf) P.ladder_top(r);
          pc = 0xA218; continue;
        default: throw new Error('ladder_at: $' + pc.toString(16));
      }
    }
  });
  // ladder_row ($A265): along the row from L to the row's end: a wall (1-$18) stops it; a $FF is
  // cleared and stops it ($6BE2 the cell below); an open cell or one of $19 up fits to the ladder
  // (ladder_side), a solid one (solid_or_listed) with one of the three pieces at $72B4 above it
  // turns the pieces of $72D8 there one back.
  P.def(0xA265, 'ladder_row', r => {
    for (;;) {
      r.a = M[HL(r)];
      if (r.a) {
        if (r.a === 0xFF) { r.a = 0; M[HL(r)] = 0; r.a = (r.l + 0x14) & 255; M[0x6BE2] = r.a; return r; }
        if (r.a < 0x19) { r.cf = true; return r; }
      }
      P.solid_or_listed(r);
      if (r.cf) {
        r.b = 3; r.d = 0x72; r.e = 0xB4;
        P.solid_above(r);
        if (r.cf) {
          let de = 0x72D8;
          for (r.b = 3; r.b; r.b--) {
            const h = M[de++]; r.a = M[de++];
            if (r.a === M[h << 8 | r.l]) M[h << 8 | r.l] = (M[h << 8 | r.l] - 1) & 255;
          }
          r.d = de >> 8; r.e = de & 255;
        }
      } else P.ladder_side(r);
      r.l = (r.l + 1) & 255;
      P.row_start(r);
      if (!r.zf) continue;
      r.l = (r.l - 1) & 255;
      return r;
    }
  });
  // ladder_top ($A2AB): at a row's start, C 3 when the cell above is solid or one of the 33
  // pieces at $7292 (solid_above), else 0; ladder_side ($A2B5): C the cells to the left, above
  // and above-left that are (neighbours). Then ladder_piece ($A2B8): an empty cell gets the
  // ladder's piece, $1A + its kind, after edge_colour; a $2E becomes $2F by a cell to its left
  // only; others with any of C get edge_colour.
  P.def(0xA2AB, 'ladder_top', r => {
    r.b = 0x21; r.d = 0x72; r.e = 0x92;
    P.solid_above(r);
    return P.ladder_piece(r);
  });
  P.def(0xA2B5, 'ladder_side', r => { P.neighbours(r); return P.ladder_piece(r); });
  P.def(0xA2B8, 'ladder_piece', r => {
    r.a = M[HL(r)];
    if (!r.a) {
      P.edge_colour(r);
      r.a = (M[0x6BE0] + 0x1A) & 255; M[HL(r)] = r.a;
      return r;
    }
    if (!r.c) { r.a = 0; r.zf = true; return r; }
    r.a = M[HL(r)];
    if (r.a !== 0x2E) return P.edge_colour(r);
    r.a = r.c;
    if (r.a < 4 || r.a >= 6) return r;
    M[HL(r)] = (M[HL(r)] + 1) & 255;
    return r;
  });
  // edge_colour ($A2CD): by C, the cells round: 4 (wall to the left only) puts $65 on layer $6900
  // when it is empty, 2 (above only) $66 (back_piece, $A2EC); the colour's low four bits C, less
  // one from 5 up.
  P.def(0xA2CD, 'edge_colour', r => {
    r.a = r.c;
    if (r.a === 4) { r.b = 0x65; P.back_piece(r); }
    if (r.a === 2) { r.b = 0x66; P.back_piece(r); }
    if (r.a >= 5) r.a = (r.a - 1) & 255;
    r.b = r.a;
    r.h = 0x6C; r.a = (M[HL(r)] & 0xF0) | r.b; M[HL(r)] = r.a;
    r.h = 0x68;
    return r;
  });
  P.def(0xA2EC, 'back_piece', r => {
    const a = (r.h + 1) << 8 | r.l;
    if (!M[a]) M[a] = r.b;
    return r;
  });
  // neighbours ($A300): C three bits, the cell to the left (4), above (2) and above-left (1)
  // each solid or one of the 33 pieces at $7292 (cell_listed); all three counts as 6.
  P.def(0xA300, 'neighbours', r => {
    r.b = 0x21; r.d = 0x72; r.e = 0x92; r.c = 0;
    const l = r.l;
    r.l = (r.l - 1) & 255; P.cell_listed(r);
    r.l = (r.l + 0xED) & 255; P.cell_listed(r);
    r.l = (r.l - 1) & 255; P.cell_listed(r);
    r.l = l; r.h = 0x68;
    r.a = 7;
    r.zf = r.c === 7;
    if (r.zf) r.c = 6;
    return r;
  });
  // solid_above ($A320): carry, and C 3, when the cell above is solid or one of B pieces from DE
  // (cell_listed); else C 0.
  P.def(0xA320, 'solid_above', r => {
    const l = r.l;
    r.l = (r.l - 0x14) & 255; P.cell_listed(r);
    r.l = l;
    r.c = r.cf ? 3 : 0;
    return r;
  });
  // solid_or_listed ($A32F): cell_listed with the 34 pieces at $7294. cell_listed ($A334): carry
  // when cell L of layer $6800 is solid (1-$19) or one of the B pairs at DE (a page and a tile)
  // is at cell L; the carry also shifted into C.
  P.def(0xA32F, 'solid_or_listed', r => { r.b = 0x22; r.d = 0x72; r.e = 0x94; return P.cell_listed(r); });
  P.def(0xA334, 'cell_listed', r => {
    let cf = false;
    r.a = M[0x6800 | r.l];
    if (r.a && r.a < 0x1A) cf = true;
    else {
      let e = r.e;
      r.a = 0;
      for (let b = r.b || 256; b; b--) {
        const h = M[r.d << 8 | e]; e = (e + 1) & 255;
        const v = M[r.d << 8 | e];
        if (v === M[h << 8 | r.l]) { r.a = v; cf = true; break; }
        e = (e + 1) & 255;
      }
    }
    r.c = ((r.c << 1) | (cf ? 1 : 0)) & 255;
    r.cf = cf;
    return r;
  });

  // room_objects ($A41E): what the room's data holds after its blocks. First its areas: each a
  // byte (bits 4-6 a count of rectangles, two cells each; bits 0-2 a count of single cells; bit
  // 3 the last area), their places kept from $6AE1 and their count at $6AE0; a room with none has
  // one, at $75FB. Then a byte of counts: the creatures (top four bits, $6ADD) and the things
  // lying in the room (low four, $6ADC), two bytes each, copied to $5B01 on (things first; the
  // creatures' list at $6ADE). The objects' slots $5E-$66 freed, the room's woken creatures
  // forgotten ($68DC-$68EB), the window round Hiro taken (object_window), the area bits marked
  // (area_bits), and each thing not yet taken (its bit in $6DFE, from the top) laid: its kind's
  // tile and layer from the table at $7BD8 (bits 5-7), at its cell, which is marked as holding a
  // thing (bit 1 of $6700) unless the tile is $8C.
  P.def(0xA41E, 'room_objects', r => {
    let bc = BC(r), d = 1, l = 0xE1;
    if (!M[bc]) { M[0x6AE1] = 0xFB; M[0x6AE2] = 0x75; bc = (bc + 1) & 0xFFFF; } else {
      for (;;) {
        M[0x6A00 | l] = bc & 255; l = (l + 1) & 255;
        M[0x6A00 | l] = bc >> 8; l = (l + 1) & 255;
        const v = M[bc];
        bc = (bc + ((v & 0x70) >> 3) + 1 + (v & 7)) & 0xFFFF;
        if (v & 8) break;
        d++;
      }
    }
    M[0x6AE0] = d;
    const creatures = M[bc] >> 4, things = M[bc] & 0x0F;
    bc = (bc + 1) & 0xFFFF;
    M[0x6ADC] = things; M[0x6ADD] = creatures;
    let de = 0x5B01;
    for (let k = 0; k < 2 * things; k++) { M[de++] = M[bc]; bc = (bc + 1) & 0xFFFF; }
    P.setw(0x6ADE, de);
    for (let k = 0; k < 2 * creatures; k++) { M[de++] = M[bc]; bc = (bc + 1) & 0xFFFF; }
    M[0x9A59] = 0;
    for (let h = 0x5E; h <= 0x66; h++) M[h << 8 | 2] = 0;
    for (let a = 0x68DC; a < 0x68EC; a++) M[a] = 0;
    P.object_window({ iy: r.iy });
    P.area_bits({});
    const n = M[0x6ADC];
    if (!n) return { a: 0, h: 0x67, zf: true };
    let hl = 0x5B01;
    for (let b = n; b; b--) {
      let c = M[0x6DFE], cf = 0;
      for (let k = (n - b + 1) & 255; k; k--) { const out = c >> 7; c = ((c << 1) | cf) & 255; cf = out; }
      const a = M[hl]; hl++;
      const cell = M[hl];
      if (!cf) {
        const t = 0x7B00 | ((0xD8 + ((a & 0xE0) >> 4)) & 255);
        const tile = M[t], page = M[0x7B00 | ((t + 1) & 255)];
        M[page << 8 | cell] = tile;
        if (tile !== 0x8C) M[0x6700 | cell] |= 2;
      }
      hl++;
    }
    return { b: 0, h: hl >> 8 };
  });
  // area_bits ($A4D1): each of the room's areas (its bit from $80 down) marked in $6700 on its
  // open cells (0 or 1): its rectangles (a first and last cell, so many rows of so many cells)
  // and its single cells (which keep only their floor bits). Then the room's bits loaded
  // (load_room_bits).
  P.def(0xA4D1, 'area_bits', () => {
    let c = 1, ix = 0x6AE1;
    for (let b = M[0x6AE0] || 256; b; b--) {
      let hl = P.w(ix); ix += 2;
      c = ((c >> 1) | (c << 7)) & 255;
      const e = c, hdr = M[hl];
      let n = (hdr & 0x70) >> 4;
      if (n) {
        hl++;
        for (; n; n--) {
          const start = M[hl], diff = (M[hl + 1] - start) & 255;
          const w = diff % 20 + 1, rows = ((diff / 20) | 0) + 1;
          let row = start;
          for (let y = rows; y; y--) {
            let l = row;
            for (let x = w; x; x--) { const v = M[0x6700 | l]; if (v < 2) M[0x6700 | l] = v | e; l = (l + 1) & 255; }
            row = (row + 0x14) & 255;
          }
          hl += 2;
        }
        hl--;
      }
      for (let x = hdr & 7; x; x--) { hl++; const l = M[hl]; M[0x6700 | l] = (M[0x6700 | l] & 3) | c; }
    }
    return P.load_room_bits({});
  });
  // load_room_bits ($A548): the room's two words of bits from $6D00 and $6E00 + 2(room - 1) to
  // $6DFE (things taken, areas lit) and $6EFE (creatures gone); then area_visible.
  // save_room_bits ($A58A) puts them back.
  const roomBits = h => (h << 8) | rlca((M[0x6BDD] - 1) & 255);
  P.def(0xA548, 'load_room_bits', () => {
    for (const h of [0x6D, 0x6E]) { const a = roomBits(h); M[h << 8 | 0xFE] = M[a]; M[h << 8 | 0xFF] = M[(a + 1) & 0xFFFF]; }
    return P.area_visible({});
  });
  P.def(0xA58A, 'save_room_bits', () => {
    for (const h of [0x6D, 0x6E]) { const a = roomBits(h); M[a] = M[h << 8 | 0xFE]; M[(a + 1) & 0xFFFF] = M[h << 8 | 0xFF]; }
    return {};
  });
  // area_visible ($A569): the areas of the cell ahead of Hiro (a row below the window's first or
  // last column as he faces, $A56E and $A56F from object_window) in D; Z when none of them is
  // lit, and they are lit ($6DFF) now.
  P.def(0xA569, 'area_visible', () => {
    const c = M[0x6DFF];
    let l = M[0xA56E];
    if (!(M[0x5D1B] & 0x80)) l = M[0xA56F];
    l = (l + 0x14) & 255;
    const d = M[0x6700 | l] & 0xFC;
    if (d & c) return { a: d & c, c, d, h: 0x67, l, zf: false };
    M[0x6DFF] = d | c;
    return { a: 0, c, d, h: 0x67, l, zf: true };
  });
  // spawn_seen ($A59B) and spawn_area ($A59E): each of the room's creatures not yet gone (its bit
  // in $6EFE, from the top) that stands in the areas $6DFF (or A) is woken (spawn_creature).
  P.def(0xA59B, 'spawn_seen', r => P.spawn_area({ a: M[0x6DFF], h: r.h }));
  P.def(0xA59E, 'spawn_area', r => {
    const c = r.a;
    const n = M[0x6ADD];
    let h = r.h;
    if (!n) return { a: 0, h, zf: true };
    let ix = P.w(0x6ADE);
    let e = M[0x6EFE], d = M[0x6EFF], cf = 0;
    for (let b = n; b; b--) {
      const outD = d >> 7; d = ((d << 1) | cf) & 255;
      const outE = e >> 7; e = ((e << 1) | outD) & 255; cf = outE;
      if (!cf) { const s = P.spawn_creature({ b, c, ix }); cf = s.cf ? 1 : 0; h = s.h; }
      ix = (ix + 2) & 0xFFFF;
    }
    return { b: 0, h };
  });
  // spawn_creature ($A5BF): creature B (a kind and a cell at IX) woken when its cell is in the
  // areas C, it is not up already ($68DB + B), and a slot is free ($5E-$64, free_slot): made
  // there (spawn) at its cell's pixels, its place in the list at $29. Kinds below $20 are made
  // through the template at $65B8, which brings them in: the real template's handler at $65BF,
  // and $1F01 at $65C1 ($3F02 for kinds $20-$22). Kinds with bit 7, or of $20 up, wait first a
  // random time (random) of up to their $0D.
  P.def(0xA5BF, 'spawn_creature', r => {
    const cell = M[(r.ix + 1) & 0xFFFF];
    if (!(r.c & M[0x6700 | cell])) return { cf: false, zf: true, h: 0x67 };
    const up = 0x6800 | ((0xDB + r.b) & 255);
    if (M[up]) return { cf: false, zf: false, h: 0x68 };
    const s = P.free_slot({ b: 7, h: 0x5E, l: 2 });
    if (s.cf) return { cf: true, h: s.h };
    M[up] = r.b;
    const page = s.h;
    const px = P.cell_pixels_a({ a: cell });
    const kind = M[r.ix];
    const t = P.template_of({ a: kind });
    let de = t.de;
    if (t.a < 0x23) {
      const bc = (t.a < 0x20 ? 0x1F03 : 0x3F04) - 2;   // less the LDIs' two
      M[0x65BF] = M[t.de]; M[0x65C0] = M[(t.de + 1) & 0xFFFF];
      M[0x65C1] = bc & 255; M[0x65C2] = bc >> 8;
      de = 0x65B8;
    }
    const sp = P.spawn({ a: kind, b: px.d, c: px.e, h: page, l: 0, de });
    M[sp.d << 8 | 0x29] = r.b;
    if (!(kind & 0x80) && ((kind << 1) & 255) < 0x40) return { cf: true, h: page };
    const a = P.random({}).a;
    M[page << 8 | 0x28] = a & M[page << 8 | 0x0D];
    return { cf: false, h: page };
  });
  // random ($A632): fifteen turns of the generator at $8473 (which the interrupt also stirs):
  // the word plus itself byte-swapped, that times 32 plus 5 times the swap; A its low byte.
  P.def(0xA632, 'random', () => {
    let hl = 0, de = 0;
    for (let b = 15; b; b--) {
      const l = IB(0x8473), h = IB(0x8474);
      hl = ((h << 8 | l) + (l << 8 | h)) & 0xFFFF;
      const e = (IB(0x8474) + (hl & 255)) & 255;
      const d = (IB(0x8473) + (hl >> 8)) & 255;
      de = d << 8 | e;
      hl = (hl * 4 + de) & 0xFFFF;
      hl = (hl * 8 + de) & 0xFFFF;
      ST(0x8473, hl & 255); ST(0x8474, hl >> 8);
    }
    return { a: hl & 255, b: 0, h: hl >> 8, l: hl & 255, d: de >> 8, e: de & 255 };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
