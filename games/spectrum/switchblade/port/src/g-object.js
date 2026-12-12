// The objects: the main loop's nine slots, the scheduler that picks which object moves, and the
// code each object runs when it moves ($8DFE-$8F3A, $8F3B-$9559, $9A4B-$9EBA). An object is a page
// of its own ($5D Hiro, $5E-$65 the rest, $66 a message or a thrown weapon; $60 also holds what a
// Medusa-type makes); its bytes are named in the listing's comments. Most of the movement code is one tangle of jumps
// between handlers that share their ends, and it is ported here as it is: one generator, run, that
// is entered at an address and goes on from case to case as the game's code goes from address to
// address; a JP or JR is a change of pc, a CALL a call of a function of P, a RET a return.
//
// The game drops return addresses in a few places (a POP of what a CALL pushed), so that a RET
// goes back further than its own caller. A function of P that does so returns r.skip, the number
// of its callers that are to return at once without going on; a caller that sees it counts it
// down and returns.
(function (root) {
'use strict';
(root.SBGroups = root.SBGroups || {}).object = P => {
  const M = P.M;
  const neg = v => (-v) & 255;
  const sx = v => (v & 0x80 ? v - 256 : v);
  const IB = a => P.irqByte(a);
  const ST = (a, v) => P.store(a, v);
  const at = r => (r.h << 8) | r.l;
  const iy = r => r.iy;

  // main_loop ($8DFE): each pass, the stack reset, then each of the nine slots from $5D whose
  // status (byte $02) has bit 0 set is run (run_object); then the game over flag ($6652 bit 7)
  // ends the game, the pause flag ($664C bit 7) pauses, a message waiting at $79FF is shown
  // (show_message), and the panel's two routines in bank 0 at $FF01 and $FF64 run.
  // (and the waits' loops outside it, g-title.js)
  P.CHECKPOINTS = [0x8DFE, 0x8E08, 0x8E19, 0x8E20, 0x8E23, 0x8E26, 0x6A88, 0xA766, 0xA894, 0x66C0, 0x66EA];
  P.HALTS = [0x66A7, 0x8328];
  P.def(0x8DFE, 'main_loop', function* () {
    for (;;) {
      yield { cp: 0x8DFE };
      let h = 0x5D;
      for (let b = 9; b; b--, h++) {
        yield { cp: 0x8E08 };
        if (M[h << 8 | 2] & 1) yield* P.run_object({ h, l: 2, b, c: 0 });
      }
      if (P.irqByte(0x6652) & 0x80) throw P.goto(0x5C45);
      // each flag read before the CALL that tests it, as the game reads it (the interrupt sets the
      // pause's when P is held)
      const paused = P.irqByte(0x664C) & 0x80;
      yield { cp: 0x8E19 };
      if (paused) yield* P.pause({});
      const message = M[0x79FF];
      yield { cp: 0x8E20 };
      if (message) yield* P.show_message({ a: message });
      yield { cp: 0x8E23 };
      P.panel_weapon({});
      yield { cp: 0x8E26 };
      P.panel_meters({});
    }
  });

  // run_object ($8E2B): the scheduler (object_step) moves the object due, which may be another
  // than the slot's; then, if that object asked to be redrawn (bit 0 of its $20), its box and the
  // window round it (object_box) and, unless it is the big picture (big_object), the window is
  // rebuilt in the buffer when it is in view: the back of the map's cells (draw_row_back), the
  // objects behind (draw_objects_de, with $A0 and $01), the front (draw_row_front), the objects in
  // front when any has bit 7 of its status (draw_objects), and the window copied to the screen
  // (draw_at_732a). An object still being drawn as dead ($00 from $A8 to $C7) is not.
  P.def(0x8E2B, 'run_object', function* (r) {
    const keep = { h: r.h, l: r.l, b: r.b, c: r.c };
    const s = yield* P.object_step({ h: r.h, l: r.l });
    const y = s.iy;
    if (!(M[y + 0x20] & 1)) return keep;
    M[y + 0x20] &= 0xFE;
    P.object_box({ iy: y });
    if (M[y + 0x1C] === 0x25) { yield* P.big_object({ iy: y }); return keep; }
    if (P.alive_bits_a({ a: M[0x69DD] }).zf) return keep;
    const t = M[y];
    if (t >= 0xA8 && t < 0xC8) return keep;
    P.draw_rows({ bc: 0x898C });
    const c = P.draw_objects_de({ d: 0xA0, e: 0x01, iy: y }).c;
    P.draw_rows({ bc: 0x8943 });
    if (c & 0x80) P.draw_objects({ iy: y });
    P.draw_at_732a({});
    return keep;
  });

  // hiro_free ($8E77): Z when Hiro is neither climbing nor being hurt (bits 1 and 3 of $5D02) and
  // none of his counters at $30-$38 is running (obj_busy): what the interrupt asks before letting a
  // move go. hiro_busy_31 ($8E81) is the same test of $31-$38 alone, which nothing calls.
  P.def(0x8E77, 'hiro_free', r => {
    if (M[0x5D02] & 0x0A) return { zf: false, a: M[0x5D02] & 0x0A };
    return P.obj_busy({ h: 0x5D });
  });
  P.def(0x8E81, 'hiro_busy_31', () => counters(0x5D, 0x31, 8));
  // obj_busy ($8E89): NZ when any of the object's counters $30-$38 is running.
  P.def(0x8E89, 'obj_busy', r => counters(r.h, 0x30, 9));
  const counters = (h, l, b) => {
    for (; b; b--, l++) if (M[h << 8 | l]) return { zf: false, a: M[h << 8 | l], h, l, b };
    return { zf: true, a: 0, h, l, b: 0 };
  };

  // door_blocks ($8F01): in a room with a door (door_flag) that is shut (bit 0 of its byte at
  // $76D8 on), Hiro facing it (bit 7 of $5D1B against bit 0 of its byte at $76E4 on) stops (D 0)
  // at the door's column (its byte at $76DE on).
  P.def(0x8F01, 'door_blocks', r => {
    const f = P.door_flag({});
    if (f.skip) return { d: r.d, e: r.e, skip: 0 };
    let hl = f.hl;
    if (!(M[hl] & 1)) return { d: r.d, e: r.e };
    const c = M[hl + 6];
    const side = M[hl + 12] & 1;
    const left = M[0x5D1B] & 0x80;
    if (side ? left : !left) return { d: r.d, e: r.e };
    return { d: M[0x5D01] === c ? 0 : r.d, e: r.e };
  });
  // door_clear ($8F22): the door of this room (door_flag) taken away.
  P.def(0x8F22, 'door_clear', () => {
    const f = P.door_flag({});
    if (f.skip) return {};
    M[f.hl] = 0;
    return {};
  });
  // door_flag ($8F28): the room ($6BDD) looked for among the six rooms with doors at $76D2; HL its
  // byte at $76D8 on. A room with none returns from the caller too.
  P.def(0x8F28, 'door_flag', () => {
    const a = M[0x6BDD];
    for (let k = 0; k < 6; k++) if (M[0x76D2 + k] === a) return { hl: 0x76D8 + k };
    return { skip: 1 };
  });

  // object_box ($8F3B): the window round the object (object_window), then its box in the map's
  // cells: columns from its $01 ($2A, $2B, and $2E the count) and rows from its $00 ($2C, $2D, $2F
  // the count); bits 4-7 of $20 say which ends were cut at the map's edge (span_x, span_y). The
  // buffer starts at $5D4A, or $5D42 when the window starts on an odd row ($74BA).
  P.def(0x8F3B, 'object_box', r => {
    const y = r.iy, h = y >> 8;
    P.object_window({ iy: y });
    let s = P.span_x({ a: M[y + 1], d: 0, e: 0, h });
    M[y + 0x2E] = s.a; M[y + 0x2A] = s.c; M[y + 0x2B] = s.b;
    s = P.span_y({ a: M[y], l: M[y], e: s.e, h });
    M[y + 0x2F] = s.a; M[y + 0x2C] = s.c; M[y + 0x2D] = s.b;
    M[y + 0x20] = (M[y + 0x20] & 0x0F) | s.e;
    const cf = M[0x732C] & 1, de = cf ? 0x5D42 : 0x5D4A;
    P.setw(0x74BA, de);
    return { h, l: 0x20, a: M[y + 0x20], de, cf };
  });
  // object_window ($8F75): the window to rebuild round the object, from where it was drawn to
  // where it is (its last step, $21 and $22, included): columns ($732A, $732B; $8C76 the count),
  // rows ($732C, $732D; $8D27 eight lines each; $8B15 the top line), the map's cell it starts in
  // ($A56E, from the cell table at $7000) and the cells down ($69DE); $69DD the ends cut.
  P.def(0x8F75, 'object_window', r => {
    const y = r.iy, h = y >> 8;
    const d = M[y + 0x22];
    let a = d & 0x80 ? 0 : neg(d);
    a = (a + M[y + 1]) & 255;
    let s = P.span_x({ a, d, e: 0, h });
    M[0x8C76] = s.a;
    M[0x732A] = s.c; M[0x732B] = s.b;
    const bc1 = s.b << 8 | s.c;
    const l = (neg(M[y + 0x21]) + M[y]) & 255;
    let t = l & 0xF8;
    if (t >= 0xC8) t = 0;
    M[0x8B15] = t;
    s = P.span_y({ a: l, l, e: s.e, h });
    M[0x8D27] = (s.a * 8) & 255;
    M[0x732C] = s.c; M[0x732D] = s.b;
    M[0x69DD] = s.e;
    const base = M[0x7000 + (s.c >> 1)];
    const e = (((bc1 & 255) >> 2) + base) & 255;
    const dd = (((bc1 >> 8) >> 2) + base) & 255;
    M[0xA56E] = e; M[0xA56F] = dd;
    M[0x69DE] = (((s.b >> 1) + 1) - (s.c >> 1)) & 255;
    return { h };
  });
  // span_x ($8FDD): a box's columns in 3-pixel steps from the pixel A and the frame's width ($15,
  // and the step D): C the first (bit 7 of E set when past the map's 79th), B the last (bit 6 when
  // past it), A the count.
  P.def(0x8FDD, 'span_x', r => {
    const o = r.h << 8;
    let e = r.e;
    const l = r.a;
    let a = l >> 1;
    if (a >= 0x4F) { e |= 0x80; a = 0; }
    const c = a;
    a = r.d & 0x80 ? neg(r.d) : r.d;
    a = (((a + l) & 255) + M[o + 0x15]) & 255;
    a = ((a >> 1) - 1) & 255;
    if (a >= 0x50) { e |= 0x40; a = 0x4F; }
    return { b: a, c, a: (a + 1 - c) & 255, e, l: 0x15 };
  });
  // span_y ($9000): the same for rows of eight lines from the line A and the frame's height ($16):
  // C the first (bit 5 of E past row 20), B the last (bit 4 past row 21), A the count.
  P.def(0x9000, 'span_y', r => {
    const o = r.h << 8;
    let e = r.e;
    let a = (r.a >> 3) & 0x1F;
    if (a >= 0x15) { e |= 0x20; a = 0; }
    const c = a;
    a = ((((r.l + M[o + 0x16]) & 255) - 1) & 255) >> 3;
    if (a >= 0x16) { e |= 0x10; a = 0x15; }
    return { b: a, c, a: (a + 1 - c) & 255, e, l: 0x16 };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
