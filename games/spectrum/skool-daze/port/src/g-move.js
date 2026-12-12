// Skool Daze's port, the group "move" ($6000-$6A81): the screen scrolled and drawn, the random
// number routine, the characters moved by their command lists (walking, the stairs, the routes of
// a GOTO), Eric's moves by the keys, the lesson change and the bell, the redraw of marked cells,
// wandering and being knocked down. The conventions are core.js's.
//
// Every routine takes the registers it is given and returns the whole set as it leaves them (the
// registers it does not touch as they came), the flags as zf, cf, sf and pf where a caller reads
// them. Three routines here drop a return address (the game's POP of it, then RET):
// - walking_speed ($62B2) returns { up: true } when the character skips this move: move_character
//   then returns at once.
// - A routine that move_character or one of the jumps reaches through a character's buffer may
//   return { up: true } (it returned from its caller's caller): move_character returns at once, and
//   move_characters takes the up of its first two calls.
// - stand_up_first ($6CF0, another group) returns { up: true } when it stands a sitting character up
//   and drops goto_next_step's return; teacher_down_letter ($F955, another group) returns
//   { up: true } when it drops knocked_down's return (count 9, or count 18 with the letter shown).
(function (root) {
'use strict';
const G = root.SDGroups = root.SDGroups || {};
G.move = function (P) {
  const M = P.M;

  // ---- the registers ----
  const PAIRS = [['bc', 'b', 'c'], ['de', 'd', 'e'], ['hl', 'h', 'l']];
  const FLAGS = [['zf', 0x40], ['cf', 0x01], ['sf', 0x80], ['pf', 0x04]];
  // a copy of r with the pairs split into bytes and F into zf, cf, sf, pf
  function norm(r) {
    const o = {};
    if (!r) return o;
    for (const k of Object.keys(r)) o[k] = r[k];
    for (const [p, hi, lo] of PAIRS) {
      if (o[p] !== undefined) { if (o[hi] === undefined) o[hi] = (o[p] >> 8) & 255; if (o[lo] === undefined) o[lo] = o[p] & 255; delete o[p]; }
    }
    if (o.f !== undefined) { for (const [k, bit] of FLAGS) if (o[k] === undefined) o[k] = !!(o.f & bit); delete o.f; }
    delete o.up;
    return o;
  }
  // the registers R with some changed (a copy, to give to another routine)
  const regs = (R, x) => Object.assign({}, R, x);
  // the registers after a CALL of a routine that returned x (an up it gave is spent)
  const after = (R, x) => Object.assign({}, R, norm(x));
  // the registers after a JP to a routine that returned x: its up is this routine's
  const tail = (R, x) => { const o = Object.assign({}, R, norm(x)); if (x && x.up) o.up = true; return o; };
  const wrd = R => (R.h << 8) | R.l;

  // ---- the flags ----
  const par = v => { v ^= v >> 4; v ^= v >> 2; v ^= v >> 1; return !(v & 1); };
  // CP n (or SUB n) with A = a
  const cpF = (a, n) => { const r = (a - n) & 255; return { zf: r === 0, cf: a < n, sf: !!(r & 0x80), pf: !!((a ^ n) & (a ^ r) & 0x80) }; };
  // AND, OR, XOR giving v
  const logF = v => ({ zf: !v, cf: false, sf: !!(v & 0x80), pf: par(v) });
  // INC, DEC giving v (the carry kept)
  const incF = v => ({ zf: !v, sf: !!(v & 0x80), pf: v === 0x80 });
  const decF = v => ({ zf: !v, sf: !!(v & 0x80), pf: v === 0x7F });
  // BIT n of v (the carry kept)
  const bitF = (v, n) => { const z = !(v & (1 << n)); return { zf: z, pf: z, sf: n === 7 && !z }; };
  const count = (k, n) => { P.N[k] = (P.N[k] || 0) + n; };

  // ---- the variables ----
  const VIEW = 0x7F00, CELL = 0x7F01, NEXT_CHAR = 0x7FFD, RNG = 0x7FFE, KEY_CODE = 0x7FFC, ERIC_FLAGS = 0x7FFB,
    LESSON_CLOCK = 0x7FF7, LESSON = 0x7FF9, DESCRIPTOR = 0x7FF4, SIGNALS = 0x7FC8, MOVE_TIMER = 0x7FE8;

  // ================= the screen =================

  // The 21 rows of the play area, each pixel line and the attributes, moved one byte right (dir 1,
  // LDDR) or left (dir -1, LDIR).
  function shiftPlayArea(dir) {
    for (let row = 0; row < 21; row++) {
      const base = 0x4000 | ((row & 0x18) << 8) | ((row & 7) << 5);
      for (let line = 0; line < 8; line++) {
        const a = base + (line << 8);
        if (dir > 0) M.copyWithin(a + 1, a, a + 31); else M.copyWithin(a, a + 1, a + 32);
      }
      const at = 0x5800 + row * 32;
      if (dir > 0) M.copyWithin(at + 1, at, at + 31); else M.copyWithin(at, at + 1, at + 32);
    }
  }

  // scroll_right ($6000): the view one column to the left, everything on screen one cell right;
  // $7F00 down by one and the new left column drawn ($605E). Returns draw_column's registers (C $1F).
  P.def(0x6000, 'scroll_right', r => {
    const R = norm(r);
    shiftPlayArea(1);
    const a = (M[VIEW] - 1) & 255;
    M[VIEW] = a;
    return tail(R, P.draw_column(regs(R, { a, b: 0, c: 0x1F, d: 0x58, e: 0xBF, h: 0x58, l: 0xBE })));
  });

  // draw_column ($605E): column A of the skool drawn down the 21 rows ($610B for each cell), with
  // each cell's attribute from offset column+$80 of the row's page. Returns A (the last attribute),
  // B 0, C kept, D $AD, E the column, HL the last attribute's address.
  P.def(0x605E, 'draw_column', r => {
    const R = norm(r);
    let e = R.a, d = 0x98, a = R.a, h = R.h, l = R.l;
    for (let b = 0x15; b; b--) {
      const x = norm(P.draw_cell(regs(R, { a, b, d, e, h, l })));
      h = ((((x.h >> 3) | (x.h << 5)) & 255) + 0x4F) & 255;
      l = x.l;
      a = M[(d << 8) | (e | 0x80)];
      e &= 0x7F;
      M[(h << 8) | l] = a;
      d = (d + 1) & 255;
    }
    return regs(R, { a, b: 0, d, e, h, l, zf: !d, sf: !!(d & 0x80), pf: d === 0x80 });
  });

  // scroll_left ($609B): the view one column to the right, everything on screen one cell left;
  // $7F00 up by one and the new right column (view + 31) drawn ($605E).
  P.def(0x609B, 'scroll_left', r => {
    const R = norm(r);
    shiftPlayArea(-1);
    const v = (M[VIEW] + 1) & 255;
    M[VIEW] = v;
    return tail(R, P.draw_column(regs(R, { a: (v + 0x1F) & 255, b: 0, c: 0x1F, d: 0x58, e: 0xA0, h: 0x58, l: 0xA1 })));
  });

  // draw_cell ($610B): the cell at row D (page $98-$AC), skool column E built in $7F01-$7F08 (the
  // skool tile, or blank where $611B holds XOR A, with every character's sprite over it ORed in
  // through its mask; sprite_bank gives the graphics' page) and copied to the screen. Returns A
  // the cell's last line, B 0, C (row & 7) << 5, DE $7F09, HL the screen address 8 lines down.
  P.def(0x610B, 'draw_cell', r => {
    const R = norm(r);
    const d = R.d, e = R.e;
    const gh = 0x80 | ((e & 0x60) >> 2);
    const tile = M[(d << 8) | e];
    // LD A,(HL) ($7E) or XOR A ($AF), written there by the cast's screen
    const op = M[0x611B];
    if (op !== 0x7E && op !== 0xAF) throw new Error('draw_cell: $611B holds ' + op);
    for (let i = 0; i < 8; i++) M[CELL + i] = op === 0x7E ? M[((gh + i) << 8) | tile] : 0;
    let c = R.c;
    // the alternate set as the sprites leave it
    let hl_ = R.hl_, de_ = R.de_, bc_ = R.bc_;
    for (let k = 0; k < 0x15; k++) {
      const pg = 0x98 + k;
      const col = M[(pg << 8) | 0x62];
      if (e < col || e - col >= 3) continue;
      c = (e - col) * 4;
      const row = M[(pg << 8) | 0x61];
      if (d < row || d - row >= 4) continue;
      const hp = (d - row + c + 0xAD) & 255;
      const state = M[(pg << 8) | 0x60];
      const t = M[(hp << 8) | state];
      hl_ = (hp << 8) | state;
      if (!t) continue;
      // in the alternate set: HL the sprite table, H' the character's page
      const s = norm(P.sprite_bank({ a: t, h: hp, l: state, b: (bc_ >> 8) & 255, c: bc_ & 255, d: (de_ >> 8) & 255, e: de_ & 255,
        hl_: (pg << 8) | 0x60, de_: (d << 8) | e, bc_: ((0x15 - k) << 8) | c, ix: R.ix, iy: R.iy }));
      const bank = s.h;
      for (let i = 0; i < 8; i++) {
        let v = M[CELL + i] | M[(((bank + 2 * i) & 255) << 8) | s.l];
        v &= M[(((bank + 2 * i + 1) & 255) << 8) | s.l];
        M[CELL + i] = v;
      }
      hl_ = (((bank + 16) & 255) << 8) | s.l;
      de_ = (CELL + 8) & 0xFFFF;
      bc_ = (s.c !== undefined ? s.c : bc_ & 255);
    }
    c = (d & 7) << 5;
    const l = (e - M[VIEW] + c) & 255;
    let h = (((d - 0x98) & 0x18) + 0x40) & 255;
    let a = 0;
    for (let i = 0; i < 8; i++) { a = M[CELL + i]; M[(h << 8) | l] = a; h = (h + 1) & 255; }
    return regs(R, { a, b: 0, c, d: 0x7F, e: 0x09, h, l, hl_, de_, bc_, zf: false, cf: false, sf: false, pf: false });
  });

  // ================= the command lists =================

  // next_command_byte ($618C): the next byte of the command list of the character in page H, from
  // the pointer at offsets $75-$76, which goes on by one. Returns A; HL kept.
  P.def(0x618C, 'next_command_byte', r => {
    const R = norm(r);
    const p = R.h << 8;
    const lo = M[p | 0x75];
    const nlo = (lo + 1) & 255;
    M[p | 0x75] = nlo;
    let hi, fl;
    if (nlo) { hi = M[p | 0x76]; fl = incF(0x76); } else {
      const nh = (M[p | 0x76] + 1) & 255;
      M[p | 0x76] = nh;
      hi = (nh - 1) & 255;
      fl = decF(hi);
    }
    return regs(R, Object.assign({ a: M[(hi << 8) | lo] }, fl));
  });

  // random ($61A1): FRAMES' low byte XOR the byte at the pointer $7FFE, which moves on by $0101 (INC
  // HL, INC H). Returns A and the XOR's flags; HL kept.
  P.def(0x61A1, 'random', r => {
    const R = norm(r);
    const p = (P.w(RNG) + 0x101) & 0xFFFF;
    const a = P.irqByte(0x5C78) ^ P.readAt(p);
    P.setw(RNG, p);
    return regs(R, Object.assign({ a }, logF(a)));
  });

  // ================= the characters' sprites and the redraw map =================

  // set_character_state ($61B0): the character in page H put in animatory state A at row D, column
  // E (offsets $60-$62), and the cells of its sprite marked ($61B8). Returns mark_sprite_cells'
  // registers (L $62).
  P.def(0x61B0, 'set_character_state', r => {
    const R = norm(r);
    const p = R.h << 8;
    M[p | 0x60] = R.a; M[p | 0x61] = R.d; M[p | 0x62] = R.e;
    return tail(R, P.mark_sprite_cells(regs(R, { b: R.a, l: 0x62 })));
  });

  // mark_sprite_cells ($61B8): the cells under the sprite of state B at row D, column E marked in the
  // redraw map ($7F0C, a bit for each of the view's 32 columns, 4 bytes a row), a column of the
  // sprite at a time ($6980) with the bit written into the SET at $6988; a sprite more than 2
  // columns left or 31 right of the view's left edge is not marked. HL kept; returns A, B, D, E and
  // the flags as the code leaves them.
  P.def(0x61B8, 'mark_sprite_cells', r => {
    const R = norm(r);
    const b = R.b, d = R.d, e = R.e;
    const v = M[VIEW];
    const a1 = (v - 3) & 255;
    if (v >= 3 && a1 >= e) return regs(R, Object.assign({ a: a1 }, cpF(a1, e)));
    const a2 = (a1 + 0x22) & 255;
    if (a2 < e) return regs(R, Object.assign({ a: a2 }, cpF(a2, e)));
    let x = (e - v) & 255;
    let pg = 0xAD;
    if (x & 0x80) {
      pg = 0xB1; x = (x + 1) & 255;
      if (x & 0x80) { x = (x + 1) & 255; pg = 0xB5; }
    }
    const x8 = ((x << 3) | (x >> 5)) & 255;
    M[0x6988] = ((x8 & 0x38) + 0xC6) & 255;
    let l = (((d - 0x95) * 4) + ((((x8 << 2) | (x8 >> 6)) & 255) & 3)) & 255;
    let D = pg;
    for (;;) {
      const m = norm(P.mark_sprite_column(regs(R, { b, d: D, e: b, h: 0x7F, l })));
      D = m.d;
      if (!m.zf) return regs(R, { a: m.a, b: m.b, d: D, e: b, zf: m.zf, cf: m.cf, sf: m.sf, pf: m.pf });
      l = (m.a - 0x10) & 255;
      const op = M[0x6988] + 8;
      M[0x6988] = op & 255;
      if (op > 255) {
        l = (l + 1) & 255;
        if (!(l & 3)) return regs(R, { a: 0xC6, b: m.b, d: D, e: b, zf: true, cf: false, sf: false, pf: true });
        M[0x6988] = 0xC6;
      }
    }
  });

  // update_character ($6214): the cells of the character in page H marked where it stands ($61B8);
  // returns its animatory state in A, row in D, column in E, L $62 (and B and the carry as $61B8
  // leaves them).
  P.def(0x6214, 'update_character', r => {
    const R = norm(r);
    const p = R.h << 8;
    const x = after(R, P.mark_sprite_cells(regs(R, { b: M[p | 0x60], d: M[p | 0x61], e: M[p | 0x62], l: 0x62 })));
    // the flags of the last INC L
    return regs(x, { a: M[p | 0x60], d: M[p | 0x61], e: M[p | 0x62], h: R.h, l: 0x62, zf: false, sf: false, pf: false });
  });

  // mark_sprite_column ($6980): one column of a sprite, its four tiles at pages D to D+3, offset E
  // (the state): for each tile not 0 the SET at $6987-$6988 (its bit written there by $61B8) on the
  // map byte at HL, HL going down a row (4 bytes) each time. Returns A and L the map 4 rows down,
  // B 0, D 4 pages on, and Z while D has not passed the sprite's last column ($B9).
  P.def(0x6980, 'mark_sprite_column', r => {
    const R = norm(r);
    let d = R.d, l = R.l, a = R.a, cf = false;
    const e = R.e, h = R.h;
    const op = M[0x6988];
    for (let b = 4; b; b--) {
      const t = M[(d << 8) | e];
      d = (d + 1) & 255;
      if (t) {
        const at = (h << 8) | l;
        if ((op & 0xC7) === 0xC6) M[at] |= 1 << ((op >> 3) & 7);
        else if ((op & 0xC7) === 0x86) M[at] &= ~(1 << ((op >> 3) & 7));
        else throw new Error('mark_sprite_column: $6988 holds ' + op);
      }
      cf = 4 + l > 255;
      a = (4 + l) & 255;
      l = a;
    }
    return regs(R, Object.assign({ a, b: 0, d, l, cf }, bitF(d, 3)));
  });

  // redraw_marked ($6992): every cell marked in the redraw map $7F0C-$7F5F drawn ($610B) and its
  // mark cleared, a byte (8 columns) at a time, row by row. Returns A, D, E as the last cell left
  // them, B 0, HL $7F60, NZ and NC.
  P.def(0x6992, 'redraw_marked', r => {
    const R = norm(r);
    let a = R.a, d = R.d, e = R.e, turns = 0;
    for (let l = 0x0C, b = 0x54; b; b--, l++) {
      a = M[0x7F00 | l];
      if (!a) continue;
      d = (((l & 0x7C) >> 2) + 0x95) & 255;
      a = (M[VIEW] + ((l & 3) << 3)) & 255;
      e = (a - 1) & 255;
      for (;;) {
        e = (e + 1) & 255;
        turns++;
        const v = M[0x7F00 | l];
        M[0x7F00 | l] = v >> 1;
        if (v & 1) {
          a = norm(P.draw_cell(regs(R, { a, b, d, e, h: 0x7F, l }))).a;
          continue;
        }
        if (!(v >> 1)) break;
      }
    }
    count('redraw_marked', turns);
    // the flags of the last INC L (the carry clear)
    return regs(R, { a, b: 0, d, e, h: 0x7F, l: 0x60, zf: false, cf: false, sf: false, pf: false });
  });

  // ================= moving the characters =================

  // move_characters ($6226): three characters moved ($6235), each the one after the page at $7FFD.
  P.def(0x6226, 'move_characters', r => {
    let R = norm(r);
    for (let i = 0; i < 2; i++) {
      const x = P.move_character(regs(R, { a: M[NEXT_CHAR] }));
      R = after(R, x);
      if (x && x.up) return R;
    }
    return tail(R, P.move_character(regs(R, { a: M[NEXT_CHAR] })));
  });

  // move_character ($6235): the character after page A ($98-$AB, round again after $AB) moved one
  // step: its walking speed ($62B2, which may skip the move), then its interrupting routine at
  // $6F-$70 if any, else its per-move routine at $7C-$7D followed by $6254.
  P.def(0x6235, 'move_character', r => {
    let R = norm(r);
    let a = R.a === 0xAB ? 0x97 : R.a;
    a = (a + 1) & 255;
    M[NEXT_CHAR] = a;
    R = regs(R, Object.assign({ a, h: a }, incF(a)));
    const w = P.walking_speed(regs(R));
    R = after(R, w);
    if (w && w.up) return R;
    const p = a << 8;
    const hi = M[p | 0x70];
    if (hi) return P.jump_to_hl_routine(regs(R, Object.assign({ a: hi, l: 0x70 }, logF(hi))));
    R = regs(R, Object.assign({ a: 0, e: M[p | 0x7C], d: M[p | 0x7D], l: 0x7D, b: 0x62, c: 0x54 }, logF(0)));
    const x = P.jump((R.d << 8) | R.e, regs(R));
    R = after(R, x);
    if (x && x.up) return R;
    return P.move_character_continue(R);
  });

  // move_character_continue ($6254): the rest of a move, where the per-move routine returns to: the
  // subcommand at $69-$6A, else an interrupting routine asked for at $79 (made $70's), else the
  // command list restarted when bit 0 of $7A asks and bit 1 allows, else the current command at
  // $63-$64, else the next command from the list (the per-move routine back to $629F).
  P.def(0x6254, 'move_character_continue', r => {
    let R = norm(r);
    const p = R.h << 8;
    let a = M[p | 0x6A];
    if (a) return P.jump_to_hl_routine(regs(R, Object.assign({ a, l: 0x6A }, logF(a))));
    a = M[p | 0x79];
    if (a) {
      M[p | 0x79] = 0;
      M[p | 0x70] = a;
      return P.jump_to_hl_routine(regs(R, Object.assign({ a, l: 0x70 }, logF(a))));
    }
    const f = M[p | 0x7A];
    if ((f & 1) && !(f & 2)) {
      M[p | 0x7A] = f & 0xFE;
      M[p | 0x75] = M[p | 0x77];
      M[p | 0x76] = M[p | 0x78];
      const bc = (((R.b << 8) | R.c) - 2) & 0xFFFF;
      R = regs(R, { a: ((f >> 2) | (f << 6)) & 255, b: bc >> 8, c: bc & 255, d: R.h, e: 0x77 });
    } else {
      a = M[p | 0x64];
      if (a) return P.jump_to_hl_routine(regs(R, Object.assign({ a, l: 0x64 }, logF(a))));
      R = regs(R, { a });
    }
    M[p | 0x7C] = 0x9F;
    M[p | 0x7D] = 0x62;
    return P.move_character_continue_628A(regs(R, { l: 0x7D }));
  });

  // move_character_continue_628A ($628A): the next command read from the list of the character in
  // page H (its address to $63-$64) and run ($629C). Also a command's end that has set a per-move
  // routine ($7C69).
  P.def(0x628A, 'move_character_continue_628A', r => {
    let R = norm(r);
    const p = R.h << 8;
    R = after(R, P.next_command_byte(regs(R, { l: 0x63 })));
    M[p | 0x63] = R.a;
    R = regs(R, { c: R.a, l: 0x64 });
    R = after(R, P.next_command_byte(regs(R)));
    M[p | 0x64] = R.a;
    return P.jump_to_hl_routine_629C(regs(R, { b: R.a }));
  });

  // jump_to_hl_routine ($6299): a jump to the routine whose address is at offsets L-1 and L (A the
  // high byte) of the character's page, with HL page:$7A, BC the address.
  P.def(0x6299, 'jump_to_hl_routine', r => {
    const R = norm(r);
    const l = (R.l - 1) & 255;
    return P.jump_to_hl_routine_629C(regs(R, { b: R.a, l, c: M[(R.h << 8) | l] }));
  });
  // jump_to_hl_routine_629C ($629C): the jump to BC with L $7A.
  P.def(0x629C, 'jump_to_hl_routine_629C', r => {
    const R = regs(norm(r), { l: 0x7A });
    return tail(R, P.jump((R.b << 8) | R.c, regs(R)));
  });

  // do_nothing ($629F): RET.
  P.def(0x629F, 'do_nothing', r => ({}));

  // end_interrupt ($62A0), end_subcommand ($62A4), end_command ($62A8): the routine's high byte at
  // $70, $6A or $64 of the character at $7FFD made 0, and the move goes on at $6254.
  P.def(0x62A0, 'end_interrupt', r => P.end_command_62AA(regs(norm(r), { l: 0x70 })));
  P.def(0x62A4, 'end_subcommand', r => P.end_command_62AA(regs(norm(r), { l: 0x6A })));
  P.def(0x62A8, 'end_command', r => P.end_command_62AA(regs(norm(r), { l: 0x64 })));
  // end_command_62AA ($62AA): offset L of the character at $7FFD made 0, then $6254.
  P.def(0x62AA, 'end_command_62AA', r => {
    const R = norm(r);
    const h = M[NEXT_CHAR];
    M[(h << 8) | R.l] = 0;
    return P.move_character_continue(regs(R, { a: h, h }));
  });

  // walking_speed ($62B2): the count at $7B down by one; at 0 a new speed ($62C0). On odd counts a
  // slow walker (bit 7 of $7A) skips the move: { up: true }, HL $6243 (the return address it drops).
  P.def(0x62B2, 'walking_speed', r => {
    const R = norm(r);
    const p = R.h << 8;
    const v = (M[p | 0x7B] - 1) & 255;
    M[p | 0x7B] = v;
    if (!v) return tail(R, P.new_walking_speed(regs(R, Object.assign({ l: 0x7B }, decF(v)))));
    if (!(v & 1)) return regs(R, Object.assign({ l: 0x7B }, bitF(v, 0)));
    const f = M[p | 0x7A];
    if (!(f & 0x80)) return regs(R, Object.assign({ l: 0x7A }, bitF(f, 7)));
    return regs(R, Object.assign({ up: true, h: 0x62, l: 0x43 }, bitF(f, 7)));
  });

  // new_walking_speed ($62C0): the count at $7B becomes ((random AND $3D) + 4) / 2 and bit 7 of $7A
  // (walk slowly) a random bit, then cleared for bit 5 (always fast) and set for bits 4 or 6 ($6317).
  P.def(0x62C0, 'new_walking_speed', r => {
    let R = norm(r);
    const p = R.h << 8;
    R = after(R, P.random(regs(R)));
    const x = (R.a & 0x3D) + 4;
    M[p | 0x7B] = x >> 1;
    const v = (M[p | 0x7A] & 0x7F) | ((x & 1) << 7);
    M[p | 0x7A] = v;
    if (v & 0x20) M[p | 0x7A] = v & 0x7F;
    return tail(R, P.slow_walker_check(regs(R, Object.assign({ a: v, l: 0x7A }, bitF(v, 5)))));
  });

  // cmd_walk_until_signal ($62D7): command, one parameter (a signal): bits 5 and 6 of $7A cleared,
  // the signal to $65, the command's address made $62E5, and on into it.
  P.def(0x62D7, 'cmd_walk_until_signal', r => {
    let R = norm(r);
    const at = wrd(R);
    const v = M[at] & 0x9F;
    M[at] = v;
    R = after(regs(R, Object.assign({ a: v }, logF(v))), P.next_command_byte(regs(R, { a: v })));
    const p = R.h << 8;
    M[p | 0x65] = R.a;
    M[p | 0x63] = 0xE5;
    return tail(R, P.walk_until_signal(regs(R, { l: 0x63 })));
  });

  // walk_until_signal ($62E5): when signal $65 is raised ($631E), back to the column at $66 and the
  // command ends; until then a walk ($633C, 30 steps) to a random column up to 7 left of it.
  P.def(0x62E5, 'walk_until_signal', r => {
    let R = norm(r);
    const p = R.h << 8;
    R = after(R, P.test_signal(regs(R, { a: M[p | 0x65], l: 0x65 })));
    let a;
    if (!R.zf) {
      a = M[p | 0x66];
      const fl = cpF(a, M[p | 0x62]);
      if (a === M[p | 0x62]) {
        const z = bitF(M[p | 0x60], 0);
        if (z.zf) return tail(R, P.end_command(regs(R, Object.assign({ a, l: 0x60 }, z))));
      }
      R = regs(R, fl);
    } else {
      const l = (R.l + 1) & 255;
      R = after(R, P.random(regs(R, { l })));
      a = (((R.a & 7) - 7) + M[p | R.l]) & 255;
    }
    M[p | 0x6B] = a;
    M[p | 0x6C] = 0x1E;
    M[p | 0x69] = 0x3C;
    M[p | 0x6A] = 0x63;
    return tail(R, P.sub_walk_to(regs(R, { a, b: 0x63, c: 0x3C, l: 0x6B })));
  });

  // slow_walker_check ($6317): bit 7 of (HL) set when A has bit 4 or 6. Returns A AND $50.
  P.def(0x6317, 'slow_walker_check', r => {
    const R = norm(r);
    const a = R.a & 0x50;
    if (a) M[wrd(R)] |= 0x80;
    return regs(R, Object.assign({ a }, logF(a)));
  });

  // test_signal ($631E): NZ when signal A is raised, bit A AND 7 of $7FC8 + A / 8: the address and
  // the bit written into the LD A,(nn) at $6334 and the BIT at $6337, then run. Returns A the byte.
  P.def(0x631E, 'test_signal', r => {
    const R = norm(r);
    const s = R.a;
    M[0x6335] = (((s & 0xF8) >> 3) + 0xC8) & 255;
    M[0x6338] = (((s & 7) << 3) + 0x47) & 255;
    const a = M[M[0x6335] | (M[0x6336] << 8)];
    const op = M[0x6338];
    if ((op & 0xC7) !== 0x47) throw new Error('test_signal: $6338 holds ' + op);
    return regs(R, Object.assign({ a, cf: false }, bitF(a, (op >> 3) & 7)));
  });

  // sub_walk_to ($633C): subcommand, a step towards the column at $6B, out of the budget at $6C (at
  // 0 it ends); at the column with the feet together it ends; otherwise a turn to face it, or half
  // a step ($635A's two halves).
  P.def(0x633C, 'sub_walk_to', r => {
    let R = norm(r);
    const p = R.h << 8;
    const n = (M[p | 0x6C] - 1) & 255;
    M[p | 0x6C] = n;
    if (!n) return tail(R, P.end_subcommand(regs(R, Object.assign({ l: 0x6C }, decF(n)))));
    const t = M[p | 0x6B];
    if (t === M[p | 0x62]) {
      const z = bitF(M[p | 0x60], 0);
      if (z.zf) return tail(R, P.end_subcommand(regs(R, Object.assign({ a: t, l: 0x60 }, z))));
    }
    R = after(R, P.update_character(regs(R, { a: t })));
    const c = R.a;
    const t2 = M[p | 0x6B];
    R = regs(R, { c, l: 0x6B });
    if (t2 === R.e) return tail(R, P.sub_walk_to_635A(regs(R)));
    if (t2 > R.e) {
      // facing left: turn right; facing right: a half step right
      if (!(c & 0x80)) return tail(R, P.set_character_state(regs(R, { a: c | 0x80 })));
      return tail(R, stepRight(R));
    }
    if (c & 0x80) return tail(R, P.set_character_state(regs(R, { a: c & 0x7F })));
    return tail(R, stepLeft(R));
  });
  // $6369 and $637F: half a step left or right, A the state, C the state it started from: the odd
  // frame (a leg out) where it stands, the even one a column on, the frame kept within its four.
  function step(R, dir) {
    let a = (R.a + 1) & 255;
    if (a & 1) return P.set_character_state(regs(R, Object.assign({ a }, bitF(a, 0))));
    const e = (R.e + dir) & 255;
    const b = a & 3;
    a = ((R.c & 0xFC) + b) & 255;
    return tail(regs(R, { b, e }), P.set_character_state(regs(R, { a, b, e })));
  }
  const stepLeft = R => step(R, -1), stepRight = R => step(R, 1);
  // sub_walk_to_635A ($635A): half a step in the direction faced (bit 7 of A), A and C the state, D
  // and E the place; also where a boy looking for a seat walks on ($6C82).
  P.def(0x635A, 'sub_walk_to_635A', r => {
    const R = norm(r);
    return tail(R, (R.a & 0x80) ? stepRight(R) : stepLeft(R));
  });

  // sub_climb_up ($638C) and sub_climb_down ($6390): subcommand, a half step up or down a staircase
  // in the direction faced (B -1 or +1), out of the count at $6B (at 0 it ends): the odd frame
  // raises the leg (a row up when climbing up), the even frame moves a column on (and a row down
  // when climbing down).
  P.def(0x638C, 'sub_climb_up', r => P.sub_climb_down_6392(regs(norm(r), { b: 0xFF })));
  P.def(0x6390, 'sub_climb_down', r => P.sub_climb_down_6392(regs(norm(r), { b: 0x01 })));
  P.def(0x6392, 'sub_climb_down_6392', r => {
    let R = norm(r);
    const p = R.h << 8;
    const n = (M[p | 0x6B] - 1) & 255;
    M[p | 0x6B] = n;
    if (!n) return tail(R, P.end_subcommand(regs(R, Object.assign({ l: 0x6B }, decF(n)))));
    const b0 = R.b, c0 = R.c;
    R = after(R, P.update_character(regs(R, { l: 0x6B })));
    R = regs(R, { b: b0, c: c0 });
    const c = R.a;
    let a = (c + 1) & 255, d = R.d, e = R.e;
    if (a & 1) d = (d - 1) & 255;
    else {
      e = ((a & 0x80) ? e : (e - 2) & 255) + 1 & 255;
      a = (c + 1) & 255;
      if (!(a & 2)) a = (a - 4) & 255;
    }
    const b = (b0 + 1) & 255;
    if (b) d = (d + 1) & 255;
    return tail(R, P.set_character_state(regs(R, { a, b, c, d, e })));
  });

  // ================= GOTO: the routes between the floors =================
  // The floors are rows $9B (top), $A2 (middle) and $A9 (bottom); the top floor's wall is at
  // column $39 and the middle's at $26. The stairs down from the top and middle floors start at
  // columns $0C (left) and $4D (right); those up from the middle and bottom at $13 and $46.

  // cmd_goto ($63BE): command, two parameters (row and column of the destination, to $65 and $66):
  // bits 5 and 6 of (HL) cleared, then $63CD.
  P.def(0x63BE, 'cmd_goto', r => {
    let R = norm(r);
    const at = wrd(R);
    const v = M[at] & 0x9F;
    M[at] = v;
    const p = R.h << 8;
    R = after(R, P.next_command_byte(regs(R, Object.assign({ a: v, l: 0x65 }, logF(v)))));
    M[p | 0x65] = R.a;
    R = after(R, P.next_command_byte(regs(R, { l: 0x66 })));
    M[p | 0x66] = R.a;
    return tail(R, P.goto_next_step(regs(R)));
  });

  // goto_next_step ($63CD): stand_up_first (the command's address made $63D1; a character sitting
  // or lying is stood up and the move ends there: its up), then $63D1.
  P.def(0x63CD, 'goto_next_step', r => {
    let R = norm(r);
    const s = P.stand_up_first(regs(R));
    R = after(R, s);
    if (s && s.up) return R;
    return tail(R, P.goto_next_step_63D1(regs(R)));
  });

  // goto_next_step_63D1 ($63D1): each move of a GOTO: the next walk, turn or climb towards the
  // destination at $65-$66 started as a subcommand, or the command ended there.
  P.def(0x63D1, 'goto_next_step_63D1', r => {
    const R = norm(r);
    const p = R.h << 8;
    const d = M[p | 0x61], e = M[p | 0x62], dr = M[p | 0x65];
    const S = regs(R, Object.assign({ a: d, b: 0x63, c: 0x3C, d, e, l: 0x65 }, cpF(d, dr)));
    if (d === dr) return P.goto_route_same_floor(S);
    if (d === 0x9B) return P.goto_route_top(regs(S, cpF(d, 0x9B)));
    if (d === 0xA9) return P.goto_route_top_6464(regs(S, cpF(d, 0xA9)));
    // on the middle floor, the destination at the bottom: the stairs down on this side of the wall
    if (dr === 0xA9) return P.goto_next_step_63F1(regs(S, Object.assign({ a: 0x26 }, cpF(dr, 0xA9))));
    // on the middle floor, the destination on the top floor
    const dc = M[p | 0x66];
    if (0x26 >= e) {
      // left of the middle floor's wall: down at $0C to reach the top's right part, else up at $13
      if (0x39 < dc) return P.goto_next_step_63F8(regs(S, Object.assign({ a: 0x0C, l: 0x66 }, cpF(0x39, dc))));
      return upStairs(regs(S, { l: 0x66 }), 0x13);
    }
    // right of the wall: down at $4D to reach the top's left part, else up at $46
    if (dc <= 0x39) return P.goto_next_step_63F6(regs(S, Object.assign({ a: 0x46, l: 0x66 }, cpF(0x39, dc))));
    return upStairs(regs(S, { l: 0x66 }), 0x46);
  });
  // $6432 and $6448: to the foot of the stairs up at column s ($13 faces left, $46 right): walk there,
  // finish the step, turn, or climb ($638C).
  function upStairs(R, s) {
    const p = R.h << 8;
    if (s !== R.e) return P.goto_next_step_641B(regs(R, Object.assign({ a: s }, cpF(s, R.e))));
    const st = M[p | 0x60];
    if (st & 1) return P.goto_next_step_641B(regs(R, Object.assign({ a: s, l: 0x60 }, bitF(st, 0))));
    const right = !!(st & 0x80);
    if (s < 0x30 ? right : !right) return P.goto_next_step_640F(regs(R, Object.assign({ a: s, l: 0x60 }, bitF(st, 7))));
    return P.goto_next_step_6419(regs(R, Object.assign({ a: s, c: 0x8C, l: 0x60 }, bitF(st, 7))));
  }

  // goto_next_step_63F1 ($63F1): the stairs down on the character's side of the wall at column A:
  // $0C left of it (or at it), $4D right ($63F8).
  P.def(0x63F1, 'goto_next_step_63F1', r => {
    const R = norm(r);
    const fl = cpF(R.a, R.e);
    if (R.a >= R.e) return P.goto_next_step_63F8(regs(R, Object.assign({}, fl, { a: 0x0C })));
    return P.goto_next_step_63F6(regs(R, fl));
  });
  // goto_next_step_63F6 ($63F6): the stairs down at $4D ($63F8).
  P.def(0x63F6, 'goto_next_step_63F6', r => P.goto_next_step_63F8(regs(norm(r), { a: 0x4D })));
  // goto_next_step_63F8 ($63F8): to the top of the stairs down at column A ($0C faces right, $4D
  // left): walk there, finish the step, turn, or climb down ($6390, 15 moves).
  P.def(0x63F8, 'goto_next_step_63F8', r => {
    const R = norm(r);
    const p = R.h << 8, a = R.a;
    if (a !== R.e) return P.goto_next_step_641B(regs(R, cpF(a, R.e)));
    const st = M[p | 0x60];
    const S = regs(R, Object.assign({ l: 0x60 }, bitF(st, 0)));
    if (st & 1) return P.goto_next_step_641B(S);
    const right = !!(st & 0x80);
    if (a < 0x30 ? !right : right) return P.goto_next_step_640F(regs(S, bitF(st, 7)));
    return P.goto_next_step_6419(regs(S, Object.assign({ c: 0x90 }, bitF(st, 7))));
  });
  // goto_next_step_640F ($640F): the character turned round where it stands.
  P.def(0x640F, 'goto_next_step_640F', r => {
    let R = norm(r);
    R = after(R, P.update_character(regs(R)));
    const a = R.a ^ 0x80;
    return tail(R, P.set_character_state(regs(R, Object.assign({ a }, logF(a)))));
  });
  // goto_next_step_6419 ($6419): the climb at BC ($638C or $6390) started with a count of 15.
  P.def(0x6419, 'goto_next_step_6419', r => P.goto_next_step_641B(regs(norm(r), { a: 0x0F })));
  // goto_next_step_641B ($641B): the subcommand at BC put at $69-$6A with A at $6B (the column to
  // walk to, or the climb's count) and a budget of 9 at $6C, and run now.
  P.def(0x641B, 'goto_next_step_641B', r => {
    const R = norm(r);
    const p = R.h << 8;
    M[p | 0x69] = R.c; M[p | 0x6A] = R.b; M[p | 0x6B] = R.a; M[p | 0x6C] = 9;
    const S = regs(R, { l: 0x6C });
    return tail(S, P.jump((R.b << 8) | R.c, regs(S)));
  });

  // goto_route_top ($645F): on the top floor, the stairs down on this side of its wall ($39).
  P.def(0x645F, 'goto_route_top', r => P.goto_next_step_63F1(regs(norm(r), { a: 0x39 })));
  // goto_route_top_6464 ($6464): on the bottom floor, the stairs up on the side of the wall ($26 for
  // the middle floor, $39 for the top) the destination is on: $13 left, $46 right.
  P.def(0x6464, 'goto_route_top_6464', r => {
    const R = norm(r);
    const p = R.h << 8;
    const dr = M[p | R.l];
    const w = dr === 0xA2 ? 0x26 : 0x39;
    const l = (R.l + 1) & 255;
    const dc = M[p | l];
    const s = w < dc ? 0x46 : 0x13;
    return upStairs(regs(R, Object.assign({ l }, cpF(w, dc))), s);
  });

  // goto_route_same_floor ($6496): on the destination's floor: at its column the command ends once
  // the feet are together; on the bottom floor, or on the same side of the floor's wall, a walk
  // straight there; otherwise the stairs down on this side ($63F6, $63F8).
  P.def(0x6496, 'goto_route_same_floor', r => {
    const R = norm(r);
    const p = R.h << 8;
    const l = (R.l + 1) & 255;
    const dc = M[p | l], d = R.d, e = R.e;
    const S = regs(R, { l });
    if (e === dc) {
      const st = M[p | 0x60];
      const z = bitF(st, 0);
      if (z.zf) return tail(S, P.end_command(regs(S, Object.assign({ a: e, l: 0x60 }, z))));
      return P.goto_next_step_641B(regs(S, Object.assign({ a: e, l: 0x60 }, z)));
    }
    if (d === 0xA9) return P.goto_next_step_641B(regs(S, Object.assign({ a: dc }, cpF(d, 0xA9))));
    const w = d === 0x9B ? 0x39 : 0x26;
    if (w < e) {
      if (w < dc) return P.goto_next_step_641B(regs(S, Object.assign({ a: dc }, cpF(w, dc))));
      return P.goto_next_step_63F6(regs(S, Object.assign({ a: dc }, cpF(w, dc))));
    }
    if (w >= dc) return P.goto_next_step_641B(regs(S, Object.assign({ a: dc }, cpF(w, dc))));
    return P.goto_next_step_63F8(regs(S, Object.assign({ a: 0x0C }, cpF(w, dc))));
  });

  // ================= the view and Eric's moves =================

  // scroll_right_8 ($64D2), scroll_left_8 ($64DC): eight scrolls of the view; B 0, C kept.
  function scroll8(name, r) {
    let R = norm(r);
    const c = R.c;
    for (let b = 8; b; b--) R = regs(after(R, P[name](regs(R, { b }))), { b, c });
    return regs(R, { b: 0 });
  }
  P.def(0x64D2, 'scroll_right_8', r => scroll8('scroll_right', r));
  P.def(0x64DC, 'scroll_left_8', r => scroll8('scroll_left', r));

  // eric_finish_move ($6500): the second half of Eric's move: the delay $7FE9 to $7FE8 ($7FE9 0),
  // Eric to the state and place at $AC63-$AC65, the marked cells drawn, a click; then the view
  // scrolled 8 columns when Eric faces right 22 columns into it (unless it is at 64), or left 9
  // ($6533).
  P.def(0x6500, 'eric_finish_move', r => {
    let R = norm(r);
    const a = M[MOVE_TIMER + 1];
    M[MOVE_TIMER + 1] = 0;
    M[MOVE_TIMER] = a;
    R = after(regs(R, { a, h: 0xAC, l: 0x63 }), P.update_character(regs(R, { a, h: 0xAC, l: 0x63 })));
    R = regs(R, { a: M[0xAC63], d: M[0xAC64], e: M[0xAC65], l: 0x65 });
    R = after(R, P.set_character_state(regs(R)));
    R = after(R, P.redraw_marked(regs(R)));
    R = after(R, P.click(regs(R)));
    const v = M[VIEW];
    const st = M[0xAC60];
    R = regs(R, Object.assign({ a: v, h: 0xAC, l: 0x62 }, bitF(st, 7)));
    if (!(st & 0x80)) return tail(R, P.eric_scroll_check(regs(R)));
    if (v === 0x40) return regs(R, cpF(v, 0x40));
    const x = (v - M[0xAC62]) & 255;
    R = regs(R, Object.assign({ a: x }, cpF(x, 0xEA)));
    if (x !== 0xEA) return R;
    return tail(R, P.scroll_left_8(regs(R)));
  });

  // eric_scroll_check ($6533): A the view's column, HL Eric's column: the view scrolled 8 columns
  // left ($64D2) when Eric stands 9 columns into it, unless it is at 0.
  P.def(0x6533, 'eric_scroll_check', r => {
    const R = norm(r);
    const a = R.a;
    if (!a) return regs(R, Object.assign({ a }, logF(a)));
    const x = (a - M[wrd(R)]) & 255;
    const S = regs(R, Object.assign({ a: x }, cpF(x, 0xF7)));
    if (x !== 0xF7) return S;
    return tail(S, P.scroll_right_8(regs(S)));
  });

  // eric_start_move ($653C): the state, row and column Eric's move ends in (B, D, E) to
  // $AC63-$AC65, Eric drawn now in state A at row H, column L ($61B0), the timers $7FE8 and $7FE9
  // made 4 (9 when bit 5 of the key code at $7FFC is set), and a click.
  P.def(0x653C, 'eric_start_move', r => {
    let R = norm(r);
    const a0 = R.a, h0 = R.h, l0 = R.l;
    const f0 = { zf: R.zf, cf: R.cf, sf: R.sf, pf: R.pf };
    M[0xAC63] = R.b; M[0xAC64] = R.d; M[0xAC65] = R.e;
    R = after(regs(R, { h: 0xAC, l: 0x65 }), P.update_character(regs(R, { h: 0xAC, l: 0x65 })));
    R = after(R, P.set_character_state(regs(R, Object.assign({}, f0, { a: a0, d: h0, e: l0 }))));
    const k = M[KEY_CODE];
    const t = (k & 0x20) ? 9 : 4;
    M[MOVE_TIMER] = t; M[MOVE_TIMER + 1] = t;
    R = regs(R, Object.assign({ a: k, h: t, l: t }, bitF(k, 5)));
    return tail(R, P.click(regs(R)));
  });

  // eric_busy ($6564): A Eric's status $7FFB, NZ when bit 7 (sitting) is set.
  P.def(0x6564, 'eric_busy', r => {
    const a = M[ERIC_FLAGS];
    return regs(norm(r), Object.assign({ a }, bitF(a, 7)));
  });

  // eric_turn_round ($656A): Eric turned round where he stands, a click, the delay $7FE8 at 5.
  P.def(0x656A, 'eric_turn_round', r => {
    let R = regs(norm(r), { h: 0xAC });
    R = after(R, P.update_character(regs(R)));
    const a = R.a ^ 0x80;
    R = after(R, P.set_character_state(regs(R, Object.assign({ a }, logF(a)))));
    R = after(R, P.click(regs(R)));
    M[MOVE_TIMER] = 5;
    return regs(R, { h: 0x7F, l: 0xE8 });
  });

  // The keys' routines are entered from the main loop's table at $6800 with A the key code, B
  // Eric's state, D his row, E his column ($AC60-$AC62), HL $AC62.

  // $65D3: a walk in the direction faced (key_left or key_right).
  const walkOn = R => tail(R, (R.b & 0x80) ? P.key_right(regs(R, bitF(R.b, 7))) : P.key_left(regs(R, bitF(R.b, 7))));

  // key_down ($657F): key A. At the top of the stairs down (the middle or top floor at $0C facing
  // right, $4D facing left) or on the stairs, a step down them (turning first on the stairs when
  // facing up them); elsewhere on a floor a walk as for O or P. With bit 6 of Eric's status set it
  // always walks right: its JR NZ lands on the second byte of $65D3's BIT 7,B, which is LD A,B.
  P.def(0x657F, 'key_down', r => {
    let R = norm(r);
    R = after(R, P.eric_busy(regs(R)));
    if (!R.zf) return R;
    const z6 = bitF(R.a, 6);
    if (!z6.zf) return tail(R, P.key_right(regs(R, Object.assign({ a: R.b }, z6))));
    const d = R.d, e = R.e, b = R.b;
    R = regs(R, Object.assign({ a: d }, z6));
    if (d === 0xA9) return walkOn(regs(R, cpF(d, 0xA9)));
    if (d === 0xA2 || d === 0x9B) {
      R = regs(R, Object.assign({ a: e }, cpF(e, 0x0C)));
      if (e === 0x0C) {
        if (!(b & 0x80)) return tail(R, P.key_left(regs(R, bitF(b, 7))));
        return stepDown(R);
      }
      if (e === 0x4D && !(b & 0x80)) return stepDown(R);
      return walkOn(regs(R, cpF(e, 0x4D)));
    }
    R = regs(R, Object.assign({ a: e }, cpF(e, 0x30), bitF(b, 7)));
    if (e < 0x30 ? !(b & 0x80) : (b & 0x80)) return tail(R, P.eric_turn_round(regs(R)));
    return stepDown(R);
  });
  // $65A3: a step down the stairs, from row D, column E (A = E): to the right on the left half of
  // the skool, to the left on the right half.
  function stepDown(R) {
    const h = R.d, l = R.e, a0 = R.a;
    const d = (R.d + 1) & 255;
    let e = (R.e - 1) & 255, b = 0x02;
    if (a0 < 0x30) { b = 0x82; e = (e + 2) & 255; }
    let a = b;
    if (l & 1) { b = (b - 2) & 255; a = (a + 2) & 255; }
    a = (a - 1) & 255;
    return tail(R, P.eric_start_move(regs(R, { a, b, d, e, h, l })));
  }

  // key_up ($65E4): key Q. At the foot of the stairs up (the middle or bottom floor at $13 facing
  // left, $46 facing right) or on the stairs, a step up them (turning first on the stairs when
  // facing down them); elsewhere a walk as for O or P.
  P.def(0x65E4, 'key_up', r => {
    let R = norm(r);
    R = after(R, P.eric_busy(regs(R)));
    if (!R.zf) return R;
    const z6 = bitF(R.a, 6);
    if (!z6.zf) return walkOn(R);
    const d = R.d, e = R.e, b = R.b;
    R = regs(R, Object.assign({ a: d }, cpF(d, 0x9B)));
    if (d === 0x9B) return walkOn(R);
    if (d === 0xA2 || d === 0xA9) {
      R = regs(R, Object.assign({ a: e }, cpF(e, 0x13)));
      if (e === 0x13) {
        if (b & 0x80) return tail(R, P.key_right(regs(R, bitF(b, 7))));
        return stepUp(R);
      }
      if (e === 0x46 && (b & 0x80)) return stepUp(R);
      return walkOn(regs(R, cpF(e, 0x46)));
    }
    R = regs(R, Object.assign({ a: e }, cpF(e, 0x30), bitF(b, 7)));
    if (e < 0x30 ? (b & 0x80) : !(b & 0x80)) return tail(R, P.eric_turn_round(regs(R)));
    return stepUp(R);
  });
  // $6608: a step up the stairs, from row D, column E (A = E): to the left on the left half of the
  // skool, to the right on the right half.
  function stepUp(R) {
    const d = (R.d - 1) & 255, h = d, l = R.e, a0 = R.a;
    let e = (R.e - 1) & 255, b = 0x02;
    if (a0 >= 0x30) { b = 0x82; e = (e + 2) & 255; }
    let a = b;
    if (l & 1) b = (b - 2) & 255;
    a = (a + 1) & 255;
    return tail(R, P.eric_start_move(regs(R, { a, b, d, e, h, l })));
  }

  // on_a_floor ($6648): A = D, then row_is_floor.
  P.def(0x6648, 'on_a_floor', r => { const R = norm(r); return tail(R, P.row_is_floor(regs(R, { a: R.d }))); });
  // row_is_floor ($6649): Z when row A is $9B, $A2 or $A9.
  P.def(0x6649, 'row_is_floor', r => {
    const R = norm(r);
    const a = R.a;
    const n = a === 0x9B ? 0x9B : a === 0xA2 ? 0xA2 : 0xA9;
    return regs(R, cpF(a, n));
  });

  // key_left ($6652): key O. Off a floor (on the stairs) as key A on the right half, key Q on the
  // left; facing right, a turn; otherwise a step left unless at column 0 or the wall ($3A on the
  // top floor, $27 on the middle).
  P.def(0x6652, 'key_left', r => {
    let R = norm(r);
    R = after(R, P.eric_busy(regs(R)));
    if (!R.zf) return R;
    R = after(R, P.on_a_floor(regs(R)));
    const e = R.e, b = R.b, d = R.d;
    R = regs(R, { a: e });
    if (!R.zf) {
      R = regs(R, cpF(e, 0x30));
      return tail(R, e >= 0x30 ? P.key_down(regs(R)) : P.key_up(regs(R)));
    }
    if (b & 0x80) return tail(R, P.eric_turn_round(regs(R, bitF(b, 7))));
    if (!e) return regs(R, logF(e));
    if (d !== 0xA9) {
      const w = d === 0x9B ? 0x3A : 0x27;
      if (w === e) return regs(R, Object.assign({ a: w }, cpF(w, e)));
    }
    return P.key_left_667E(regs(R, { a: 0x01, l: e, e: (e - 1) & 255 }));
  });
  // key_left_667E ($667E): a step along the floor, A the first frame (1, or $81 facing right), L
  // the column it starts from, E the one it ends in: the intermediate state A (3 or $83 from an odd
  // column) and the final one B (eric_start_move).
  P.def(0x667E, 'key_left_667E', r => {
    const R = norm(r);
    const c = R.a;
    let a = c, b = (c + 1) & 255;
    if (R.l & 1) { b = (b - 2) & 255; a = (a + 2) & 255; }
    return tail(R, P.eric_start_move(regs(R, { a, b, c, h: R.d })));
  });

  // key_right ($66AA): key P. Off a floor as key Q on the right half, key A on the left; facing
  // left, a turn; otherwise a step right unless at column $5D or the wall ($38 on the top floor,
  // $25 and the end $4E on the middle).
  P.def(0x66AA, 'key_right', r => {
    let R = norm(r);
    R = after(R, P.eric_busy(regs(R)));
    if (!R.zf) return R;
    R = after(R, P.on_a_floor(regs(R)));
    const e = R.e, b = R.b, d = R.d;
    R = regs(R, { a: e });
    if (!R.zf) {
      R = regs(R, cpF(e, 0x30));
      return tail(R, e >= 0x30 ? P.key_up(regs(R)) : P.key_down(regs(R)));
    }
    if (!(b & 0x80)) return tail(R, P.eric_turn_round(regs(R, bitF(b, 7))));
    if (e === 0x5D) return regs(R, cpF(e, 0x5D));
    if (d !== 0xA9) {
      let w;
      if (d === 0xA2) {
        if (e === 0x4E) return regs(R, cpF(e, 0x4E));
        w = 0x25;
      } else w = 0x38;
      if (w === e) return regs(R, Object.assign({ a: w }, cpF(w, e)));
    }
    return P.key_left_667E(regs(R, { a: 0x81, l: e, e: (e + 1) & 255 }));
  });

  // ================= the lessons =================

  // next_lesson ($66E6): the lesson clock $7FF7 back to $1500, the lesson number $7FF9 on by one
  // (64 back to 0), its id from the timetable (lesson_id, D $FE), the bell ($6752) for an id below
  // $FE, the signals $7FC8-$7FDB cleared, the lesson's descriptor ($AC00 + id) to $7FF4 and its box
  // printed, and all 20 characters given their command lists ($671B).
  P.def(0x66E6, 'next_lesson', r => {
    let R = norm(r);
    P.setw(LESSON_CLOCK, 0x1500);
    let a = (M[LESSON] + 1) & 255;
    M[LESSON] = a;
    let fl = cpF(a, 0x40);
    if (a === 0x40) { a = 0; M[LESSON] = 0; fl = logF(0); }
    R = after(R, P.lesson_id(regs(R, Object.assign({ a, e: a, h: 0x7F, l: 0xF9 }, fl))));
    const id = R.a;
    const f1 = cpF(id, R.d);
    if (f1.cf) R = after(R, P.ring_bell(regs(R, f1)));
    for (let i = 0; i < 0x14; i++) M[SIGNALS + i] = 0;
    const desc = M[0xAC00 | id];
    M[DESCRIPTOR] = desc;
    R = regs(R, Object.assign({ a: desc, b: 0, d: 0xAC, e: id, h: 0x7F, l: 0xDC }, f1));
    R = after(R, P.print_lesson_box(regs(R)));
    return tail(R, P.set_command_lists(regs(R, { b: 0x14, d: 0xAC, e: id, h: 0x98 })));
  });

  // set_command_lists ($671B): B characters from page H given the command list for lesson id E:
  // bit 0 of $7A set (restart at the next move) and $77-$78 the word at $FE00 + the byte at
  // (page, E). Returns A the last list's high byte, B 0, D the last page, H the page after, L $78,
  // HL' $FE00 + the last index + 1.
  P.def(0x671B, 'set_command_lists', r => {
    const R = norm(r);
    let h = R.h, b = R.b, d = R.d, a = R.a, la = (R.hl_ !== undefined ? R.hl_ : 0) & 255, turns = 0;
    const e = R.e;
    do {
      d = h;
      M[(h << 8) | 0x7A] |= 1;
      la = M[(d << 8) | e];
      M[(h << 8) | 0x77] = M[0xFE00 | la];
      la = (la + 1) & 255;
      a = M[0xFE00 | la];
      M[(h << 8) | 0x78] = a;
      h = (h + 1) & 255;
      b = (b - 1) & 255;
      turns++;
    } while (b);
    count('set_command_lists', turns);
    return regs(R, { a, b: 0, d, h, l: 0x78, hl_: 0xFE00 | la });
  });

  // ring_bell ($6752): the bell, with the interrupts off: the speaker toggled $11xx times (L as
  // entered, $F9 from next_lesson), 1718 T-states apart, the border blue (1).
  P.def(0x6752, 'ring_bell', r => {
    const R = norm(r);
    const n = (0x11 << 8) | R.l;
    let d = 0x11;
    P.T = 4 + 7 + 4;
    for (let i = 0; i < n; i++) {
      P.T += 4 + 11;
      P.io.out(0xFE, d, P.T);
      d ^= 0x10;
      P.T += 7 + 4 + 7 + (13 * 0x7F + 8) + 6 + 4 + 4 + (i < n - 1 ? 12 : 7);
    }
    P.T += 4 + 10;
    return regs(R, { a: 0, b: 0, d, h: 0, l: 0, zf: true, cf: false, sf: false, pf: true });
  });

  // ================= wandering and knocking down =================

  // pick_wander_place ($69D2): one of the four places at $69CA at random to the destination $65-$66
  // of the character in page H. Returns A the row, D the column, E $CB + 2 * the choice, L $66.
  P.def(0x69D2, 'pick_wander_place', r => {
    let R = norm(r);
    R = after(R, P.random(regs(R)));
    const at = 0x69CA + (R.a & 0x06);
    const a = M[at], d = M[at + 1];
    const p = R.h << 8;
    M[p | 0x65] = a;
    M[p | 0x66] = d;
    return regs(R, { a, d, e: (at + 1) & 255, l: 0x66 });
  });

  // cmd_goto_random ($69E7): command, no parameters: bits 5 and 6 of (HL) cleared, then $69EB.
  P.def(0x69E7, 'cmd_goto_random', r => {
    const R = norm(r);
    const at = wrd(R);
    const v = M[at] & 0x9F;
    M[at] = v;
    return P.cmd_goto_random_69EB(regs(R, Object.assign({ a: v }, logF(v))));
  });
  // cmd_goto_random_69EB ($69EB): a wander place to $65-$66, the command's address made $63xx, and
  // the GOTO's steps ($63CD).
  P.def(0x69EB, 'cmd_goto_random_69EB', r => {
    let R = norm(r);
    R = after(R, P.pick_wander_place(regs(R)));
    M[(R.h << 8) | 0x64] = 0x63;
    return tail(R, P.goto_next_step(regs(R, { l: 0x64 })));
  });

  // stamp_on_fallen ($69F6): per-move routine of a boy on floor duty: on a floor, each character in
  // pages $A3-$AC standing at his place and not busy (no interrupting routine) is knocked down
  // ($6A46 for 20 moves); Eric instead gets bit 4 of $7FFB and the search ends. Returns HL page:$62.
  P.def(0x69F6, 'stamp_on_fallen', r => {
    let R = norm(r);
    const h = R.h, p = h << 8;
    R = regs(R, { a: M[p | 0x61], l: 0x61 });
    const f = P.row_is_floor(regs(R));
    R = after(R, f);
    if (!R.zf) return R;
    let o = 0xA3, a = R.a, turns = 0;
    for (let b = 0x0A; b; b--) {
      turns++;
      a = M[p | 0x62];
      if (a === M[(o << 8) | 0x62]) {
        a = M[p | 0x61];
        if (a === M[(o << 8) | 0x61]) {
          a = M[(o << 8) | 0x70];
          if (!a) {
            a = o;
            if (o === 0xAC) {
              M[ERIC_FLAGS] |= 0x10;
              count('stamp_on_fallen', turns);
              return regs(R, Object.assign({ a, b, d: 0x7F, e: 0xFB, h, l: 0x62 }, cpF(a, 0xAC)));
            }
            M[(o << 8) | 0x6F] = 0x46;
            M[(o << 8) | 0x70] = 0x6A;
            M[(o << 8) | 0x71] = 0x14;
          }
        }
      }
      o = (o + 1) & 255;
    }
    count('stamp_on_fallen', turns);
    return regs(R, { a, b: 0, d: o, e: 0x62, h, l: 0x62 });
  });

  // teacher_knocked_blame ($6A3C): for a teacher (page $A3-$A6) knocked down, blame_a_boy ($78AA).
  // Returns A = H.
  P.def(0x6A3C, 'teacher_knocked_blame', r => {
    const R = norm(r);
    const a = R.h;
    if (a < 0xA3) return regs(R, Object.assign({ a }, cpF(a, 0xA3)));
    const S = regs(R, Object.assign({ a }, cpF(a, 0xA7)));
    if (a >= 0xA7) return S;
    return tail(S, P.blame_a_boy(regs(S)));
  });

  // knocked_down ($6A46): interrupting routine of a character knocked down: the count at $71 down by
  // one (at 0 the routine ends); at 19 the state kept at $72 and the character laid down (state
  // bits 0-2 at 7); otherwise teacher_down_letter (a teacher's letter at 18, the blame at 9); at 1
  // the character back in the state kept at $72.
  P.def(0x6A46, 'knocked_down', r => {
    let R = norm(r);
    const p = R.h << 8;
    const n = (M[p | 0x71] - 1) & 255;
    M[p | 0x71] = n;
    R = regs(R, Object.assign({ l: 0x71 }, decF(n)));
    if (!n) return tail(R, P.end_interrupt(regs(R)));
    if (n === 0x13) {
      R = after(R, P.update_character(regs(R, { a: n })));
      M[p | 0x72] = R.a;
      const a = ((R.a & 0xF8) + 7) & 255;
      return tail(R, P.set_character_state(regs(R, { a, l: 0x72 })));
    }
    const t = P.teacher_down_letter(regs(R, Object.assign({ a: n }, cpF(n, 0x13))));
    R = after(R, t);
    if (t && t.up) return R;
    const a = (R.a - 1) & 255;
    R = regs(R, Object.assign({ a }, decF(a)));
    if (a) return R;
    const l = (R.l + 1) & 255;
    const s = M[(R.h << 8) | l];
    const fl = incF(l);
    R = after(regs(R, { a: s, l }), P.update_character(regs(R, Object.assign({ a: s, l }, fl))));
    return tail(R, P.set_character_state(regs(R, Object.assign({ a: s }, fl))));
  });

  // cmd_floor_duty ($6A6E): command, no parameters: bit 5 of (HL) set (always fast) and bits 6-7
  // cleared, the per-move routine made $69F6, then a wander place ($69EB).
  P.def(0x6A6E, 'cmd_floor_duty', r => {
    const R = norm(r);
    const at = wrd(R);
    const v = ((M[at] & 0x1F) + 0x20) & 255;
    M[at] = v;
    M[(R.h << 8) | 0x7C] = 0xF6;
    M[(R.h << 8) | 0x7D] = 0x69;
    return P.cmd_goto_random_69EB(regs(R, Object.assign({ a: v, l: 0x7D }, logF(v))));
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
