// Skool Daze's port, the actors group ($6A82-$7431): Eric's status and being knocked down, the
// score and the panel, walkabouts and signals, sitting on chairs, the pellets and the shields, what
// teachers see, Angelface's punches, Boy Wander's catapult, marking cells for redraw, messages
// written on blackboards and wiped from them, and the speech bubbles.
//
// Conventions of this group, besides core.js's:
// - A routine that drops its return address (a POP of it, then RET) returns { up: true, ... }:
//   its caller's caller is where it returns. stand_up_first (to goto_next_step's caller),
//   start_firing, boywander_fire_check and angelface_punch_check (each a character's per-move
//   routine, to move_character's caller: the move ends) do.
// - eric_status runs Eric's handlers as the game does with $6AD7 (carry_and_return) pushed: each
//   handler's return comes back through carry_and_return, which sets the carry.
// - The places entered in the middle of a routine are routines of their own, named by their
//   routine and address: cmd_set_signal_6B5A, find_sitter_6BBD, at_chair_6BF1, pellet_flight_6D24,
//   pellet_flight_6D78, pellet_shield_test_6DE2 (jump_reach's jump), wipe_board_steps_71F7 and
//   sub_write_on_board_7291 (the next steps of two subcommands, kept in a character's buffer).
// - Self-modified instructions: the SET or RES of cmd_set_signal ($6B73), the two SETs of
//   mark_cell_redraw ($70BA, $70CE) and the RES of draw_board_char ($71AF) are written into M and
//   read back from M when they run (cbOnHL).
(function (root) {
'use strict';
const G = root.SDGroups = root.SDGroups || {};
G.actors = function (P) {
  const M = P.M;
  const PAIR = { b: ['bc', 8], c: ['bc', 0], d: ['de', 8], e: ['de', 0], h: ['hl', 8], l: ['hl', 0] };
  const FLAG = { zf: 0x40, cf: 0x01, sf: 0x80, pf: 0x04 };
  // a register of r (a pair, when given, before its halves: core.js), or keep when r has neither
  const rv = (r, k, keep) => {
    const p = PAIR[k];
    if (p && r[p[0]] !== undefined) return (r[p[0]] >> p[1]) & 255;
    return r[k] === undefined ? keep : r[k] & 255;
  };
  const rg = (r, k) => rv(r, k, 0);
  const flag = (r, k) => (r[k] !== undefined ? !!r[k] : !!((r.f || 0) & FLAG[k]));
  // res with some registers set afresh: a pair of res that holds one of them is split first
  const put = (res, x) => {
    const o = Object.assign({}, res);
    for (const k of Object.keys(x)) {
      const p = PAIR[k];
      if (!p || o[p[0]] === undefined) continue;
      const [hi, lo] = p[0] === 'bc' ? ['b', 'c'] : p[0] === 'de' ? ['d', 'e'] : ['h', 'l'];
      if (o[hi] === undefined) o[hi] = (o[p[0]] >> 8) & 255;
      if (o[lo] === undefined) o[lo] = o[p[0]] & 255;
      delete o[p[0]];
    }
    return Object.assign(o, x);
  };
  const rlc = x => ((x << 1) | (x >> 7)) & 255;
  const rrc = x => ((x >> 1) | (x << 7)) & 255;
  const count = (name, n) => { P.N[name] = (P.N[name] || 0) + n; };
  // a CB-prefixed bit instruction on (HL) whose second byte the game writes into its own code
  const cbOnHL = (op, a) => {
    if ((op & 7) !== 6) throw new Error('self-modified bit instruction $CB $' + op.toString(16) + ' is not on (HL)');
    const bit = 1 << ((op >> 3) & 7);
    switch (op >> 6) {
      case 1: return !(M[a] & bit);
      case 2: M[a] &= ~bit; return undefined;
      case 3: M[a] |= bit; return undefined;
      default: throw new Error('self-modified $CB $' + op.toString(16) + ' is a shift');
    }
  };
  // the animatory state, row and column update_character gives (it marks the old place first)
  const upd = h => { const u = P.update_character({ h }); return { u, a: rg(u, 'a'), d: rg(u, 'd'), e: rg(u, 'e') }; };

  // cmd_join_floor_duty ($6A82): command; when the first little boy has the per-move routine
  // $69F6 (high byte $69 at $987D), takes it and his command and destination, and goes on as
  // goto_next_step. Entered with H the character, L $7A.
  P.def(0x6A82, 'cmd_join_floor_duty', r => {
    const h = rg(r, 'h'), l = rg(r, 'l'), p = h << 8;
    M[p | l] = ((M[p | l] & 0x1F) + 0x20) & 255;
    const a = M[0x987D];
    if (a !== 0x69) return { a, d: 0x98, e: 0x7D, zf: false, cf: a < 0x69 };
    M[p | 0x7D] = a;
    M[p | 0x7C] = 0xF6;
    for (let i = 0; i < 4; i++) M[p | (0x63 + i)] = M[0x9863 + i];
    return P.goto_next_step({ a, b: 0, c: 0, d: 0x98, e: 0x67, h, l: 0x67 });
  });

  // eric_knocked_down ($6AA7): Eric's handler while knocked down (bit 4 of $7FFB): the first time
  // lies him down for 40 moves; then counts $7FF5 down (the sound at the first count) and at 0
  // leaves him sitting ($7FFB at $80).
  P.def(0x6AA7, 'eric_knocked_down', r => {
    const a = M[0x7FF5];
    if (a) {
      const n = (a - 1) & 255;
      M[0x7FF5] = n;
      if (n) return P.knocked_sound({ a, h: 0x7F, l: 0xF5 });
      M[0x7FFB] = 0x80;
      return { a, h: 0x7F, l: 0xFB };
    }
    M[0x7FF5] = 0x28;
    M[0x7FE9] = 0;
    M[0x7FFB] = 0x90;
    const s = upd(0xAC);
    let st = s.a;
    if (st !== 5) st = ((st & 0x80) + 6) & 255;
    st = (st + 1) & 255;
    const f = P.floor_nearest({ a: s.d, b: st, d: s.d, e: s.e, h: 0xAC });
    return P.set_character_state({ a: st, b: st, d: rv(f, 'd', s.d), e: s.e, h: 0xAC });
  });

  // carry_and_return ($6AD7): SCF, RET: where Eric's handlers return to (eric_status pushes it).
  P.def(0x6AD7, 'carry_and_return', r => ({ cf: true }));

  // eric_status ($6AD9): called by the main loop, which reads the carry (Eric busy). After
  // eric_misbehaving, Eric's status $7FFB bits 0-4 pick his handler, which returns through
  // carry_and_return.
  P.def(0x6AD9, 'eric_status', r => {
    P.eric_misbehaving({});
    let a = M[0x7FFB] & 0x1F;
    if (!a) return { a: 0, zf: true, cf: false };
    const h = 0x6A, l = 0xD7;
    let res;
    if (a & 8) res = P.wait_for_u({ a, h, l });
    else if (a >= 0x10) res = P.eric_knocked_down({ a, h, l });
    else if (--a === 0) res = P.eric_firing({ a, h, l });
    else if (--a === 0) res = P.eric_hitting({ a, h, l });
    else res = P.eric_jumping({ a: a & 255, h, l });
    return P.carry_and_return(res || {});
  });

  // add_one_point ($6AFB): adds 1 to the score.
  P.def(0x6AFB, 'add_one_point', r => P.add_score({ a: 1 }));

  // add_score ($6AFD): adds A to the score at $7FC4 and prints it at $51BC.
  P.def(0x6AFD, 'add_score', r => {
    const hl = (P.w(0x7FC4) + rg(r, 'a')) & 0xFFFF;
    P.setw(0x7FC4, hl);
    return P.print_number({ a: hl >> 8, d: 0x51, e: 0xBC, h: hl >> 8, l: hl & 255 });
  });

  // draw_panel ($6B0E): the panel's attributes at $12, the logo and the labels ($7519), and the
  // high score when it is not 0.
  P.def(0x6B0E, 'draw_panel', r => {
    M.fill(0x12, 0x5AA0, 0x5B00);
    P.draw_box({ d: 0x5A, e: 0xA0, h: 0xEF, l: 0x00 });
    P.draw_box({ d: 0x5A, e: 0xB8, h: 0xEE, l: 0x00 });
    const hs = P.w(0x7FC2);
    const a = (hs >> 8) | (hs & 255);
    if (!a) return { a, zf: true, h: 0, l: 0 };
    return P.print_number({ a, d: 0x51, e: 0xFC, h: hs >> 8, l: hs & 255 });
  });

  // walkabout_next ($6B32): the later moves of WALKABOUT: counts offset $67 down, ending the
  // command at 0, otherwise walks on as walk_until_signal. Entered with H the character.
  P.def(0x6B32, 'walkabout_next', r => {
    const h = rg(r, 'h'), q = h << 8 | 0x67;
    M[q] = (M[q] - 1) & 255;
    if (!M[q]) return P.end_command({ h, l: 0x67 });
    return P.walk_until_signal({ h, l: 0x67 });
  });

  // cmd_walkabout ($6B3D): command (a count and a signal); the command's address becomes $6B32.
  P.def(0x6B3D, 'cmd_walkabout', r => {
    const h = rg(r, 'h'), l = rg(r, 'l'), p = h << 8;
    M[p | l] &= 0x9F;
    M[p | 0x63] = 0x32;
    let a = rg(P.next_command_byte({ h, l: 0x67 }), 'a');
    M[p | 0x67] = a;
    a = rg(P.next_command_byte({ h, l: 0x65 }), 'a');
    M[p | 0x65] = a;
    return P.walk_until_signal({ a, h, l: 0x65 });
  });

  // cmd_unset_signal ($6B54): command (a signal): lowers it (RES, $86, into $6B73).
  P.def(0x6B54, 'cmd_unset_signal', r => P.cmd_set_signal_6B5A({ b: 0x86, h: rg(r, 'h'), l: rg(r, 'l') }));
  // cmd_set_signal ($6B58): command (a signal): raises it (SET, $C6, into $6B73).
  P.def(0x6B58, 'cmd_set_signal', r => P.cmd_set_signal_6B5A({ b: 0xC6, h: rg(r, 'h'), l: rg(r, 'l') }));
  // cmd_set_signal_6B5A: the rest of both, B the opcode's base: bit n AND 7 of $7FC8 + n / 8,
  // through the instruction at $6B72, whose second byte it writes.
  P.def(0x6B5A, 'cmd_set_signal_6B5A', r => {
    const h = rg(r, 'h'), l = rg(r, 'l'), b = rg(r, 'b');
    const n = rg(P.next_command_byte({ b, h, l }), 'a');
    const c = rrc(rrc(rrc(n)));
    const e = ((c & 0x1F) + 0xC8) & 255;
    M[0x6B73] = ((rrc(rrc(c)) & 0x38) + b) & 255;
    cbOnHL(M[0x6B73], 0x7F00 | e);
    return P.end_command({ a: M[0x6B73], b, c, d: h, e: l, h, l });
  });

  // sit_on_chair ($6B7D): sits the character in page H on the chair where he stands, knocking off
  // whoever sits there (find_sitter).
  P.def(0x6B7D, 'sit_on_chair', r => {
    const h = rg(r, 'h');
    let f = P.find_sitter({ b: 0x0B, d: 0x98, h });
    if (flag(f, 'cf')) return f;
    f = P.find_sitter({ b: 3, d: 0xA7, h });
    if (flag(f, 'cf')) return f;
    f = P.find_sitter({ b: (rv(f, 'b', 0) + 1) & 255, d: 0xAC, h });
    if (flag(f, 'cf')) return f;
    return P.find_sitter_6BBD({ h });
  });

  // find_sitter ($6B97): of B characters from page D, the first sitting (state bits 0-3 at 5) at
  // the row and column of the character in page H: knocked off (Eric by bit 4 of $7FFB, a boy by
  // the interrupting routine $6C55) and the character sits, carry; or, when that one is busy, the
  // character takes his next frame, carry. NC when there is none, with B 0 and D the page after.
  P.def(0x6B97, 'find_sitter', r => {
    const h = rg(r, 'h'), me = h << 8;
    let b = rg(r, 'b'), d = rg(r, 'd'), n = 0, a;
    for (;;) {
      n++;
      const q = d << 8;
      a = M[q | 0x62];
      if (a === M[me | 0x62]) {
        a = M[q | 0x61];
        if (a === M[me | 0x61]) {
          a = M[q | 0x60] & 0x0F;
          if (a === 5) break;
        }
      }
      d = (d + 1) & 255;
      b = (b - 1) & 255;
      if (!b) { count('find_sitter', n); return { a, b, d, cf: false, zf: !a }; }
    }
    count('find_sitter', n);
    const q = d << 8;
    if (d === 0xAC) {
      M[0x7FFB] |= 0x10;
      return P.find_sitter_6BBD({ h });
    }
    if (M[q | 0x70]) {
      const res = P.set_character_state({ a: (M[me | 0x60] + 1) & 255, d: M[me | 0x61], e: M[me | 0x62], h });
      return put(res, { cf: true });
    }
    M[q | 0x70] = 0x6C;
    M[q | 0x6F] = 0x55;
    return P.find_sitter_6BBD({ h });
  });
  // find_sitter_6BBD: the character in page H sits where he stands (no interrupting routine).
  P.def(0x6BBD, 'find_sitter_6BBD', r => {
    const h = rg(r, 'h'), me = h << 8;
    M[me | 0x70] = 0;
    const res = P.set_character_state({ a: ((M[me | 0x60] & 0xF8) + 5) & 255, d: M[me | 0x61], e: M[me | 0x62], h });
    return put(res, { cf: true });
  });

  // at_chair ($6BF0): for a character in state A at row D, column E: Z at a chair (only facing
  // left); otherwise carry at the end of the row of chairs he walks along. A ends E or E + 1.
  const chair = (right, d, e) => {
    // $6C04: a compared with k: equal or below, a chair at an even column (Z); above, NC
    const ends = (a, k) => (a <= k ? { a, zf: !(a & 1), cf: false } : { a, zf: false, cf: false });
    if (!right) {
      if (d === 0x9B) {
        if (e >= 0x3A) {
          if (e < 0x40) return { a: e, zf: false, cf: true };
          return ends(e, 0x48);
        }
        if (e < 0x30) return { a: e, zf: false, cf: true };
        return ends(e, 0x38);
      }
      if (e < 0x27) {
        if (e < 0x1D) return { a: e, zf: false, cf: true };
        return ends((e + 1) & 255, 0x26);
      }
      if (e < 0x2B) return { a: e, zf: false, cf: true };
      if (e < 0x3C) return ends((e + 1) & 255, 0x36);
      return ends(e, 0x44);
    }
    // facing right: never a chair; carry from column $37 or $48 (top), $25 or $44 (below)
    const k = d === 0x9B ? (e >= 0x3A ? 0x48 : 0x37) : (e >= 0x27 ? 0x44 : 0x25);
    return { a: e, zf: false, cf: e >= k };
  };
  P.def(0x6BF0, 'at_chair', r => chair(!!(rg(r, 'a') & 0x80), rg(r, 'd'), rg(r, 'e')));
  // at_chair_6BF1: key_sit_stand's CALL into the BIT 7,A ($7F there is LD A,A): the facing is
  // the Z flag it brings.
  P.def(0x6BF1, 'at_chair_6BF1', r => chair(!flag(r, 'zf'), rg(r, 'd'), rg(r, 'e')));

  // knocked_off_chair ($6C55): interrupting routine of a boy knocked off his chair: four moves on
  // the floor ($6C64 next, state + 1).
  P.def(0x6C55, 'knocked_off_chair', r => {
    const h = rg(r, 'h'), p = h << 8;
    M[p | 0x71] = 4;
    M[p | 0x6F] = 0x64;
    const s = upd(h);
    return P.set_character_state({ a: (s.a + 1) & 255, d: s.d, e: s.e, h });
  });

  // knocked_off_chair_wait ($6C64): counts the four moves down, then stands the boy a column to
  // the left (Einstein where he is), seek_seat next.
  P.def(0x6C64, 'knocked_off_chair_wait', r => {
    const h = rg(r, 'h'), p = h << 8;
    M[p | 0x71] = (M[p | 0x71] - 1) & 255;
    if (M[p | 0x71]) return { h, l: 0x71, zf: false };
    M[p | 0x6F] = 0x7C;
    const s = upd(h);
    const a = s.a & 0xF8;
    const e = h === 0xA9 ? s.e : (s.e - 1) & 255;
    return P.set_character_state({ a, c: a, d: s.d, e, h });
  });

  // seek_seat ($6C7C): interrupting routine of a boy looking for a seat: mid-stride, the rest of
  // the step ($635A, in sub_walk_to); at a chair, sits (sit_on_chair); at the end of the row,
  // turns round; otherwise steps on.
  P.def(0x6C7C, 'seek_seat', r => {
    const h = rg(r, 'h');
    const s = upd(h);
    const c = s.a;
    if (c & 1) return P.jump(0x635A, { a: c, b: rv(s.u, 'b', c), c, d: s.d, e: s.e, h, l: 0x62, zf: false });
    const t = P.at_chair({ a: c, c, d: s.d, e: s.e, h, l: 0x62 });
    if (flag(t, 'zf')) return P.sit_on_chair({ a: rg(t, 'a'), c, d: s.d, e: s.e, h, l: 0x62 });
    let a = c;
    if (flag(t, 'cf')) a = ((a ^ 0x80) - 1) & 255;
    a = (a + 1) & 255;
    return P.set_character_state({ a, c, d: s.d, e: s.e, h });
  });

  // cmd_find_seat ($6CA0): command: ends itself and makes seek_seat the interrupting routine.
  P.def(0x6CA0, 'cmd_find_seat', r => {
    const h = rg(r, 'h'), p = h << 8;
    M[p | 0x64] = 0;
    M[p | 0x6F] = 0x7C;
    M[p | 0x70] = 0x6C;
    return P.seek_seat({ h, l: 0x70 });
  });

  // key_sit_stand ($6CAF): key S: Eric stands up or sits down (bit 7 of $7FFB): on the stairs
  // facing down them, at a classroom chair facing left on it, otherwise on the floor.
  P.def(0x6CAF, 'key_sit_stand', r => {
    const f = M[0x7FFB] ^ 0x80;
    M[0x7FFB] = f;
    const h = 0xAC;
    const s = upd(h);
    const { d, e } = s;
    if (!(f & 0x80)) return P.set_character_state({ a: s.a & 0x80, d, e, h });
    const b = s.a;
    if (!flag(P.on_a_floor({ a: b, b, d, e, h }), 'zf')) return P.set_character_state({ a: e < 0x30 ? 0x85 : 0x05, b, d, e, h });
    if (d !== 0xA9 && !(b & 0x80)) {
      const t = P.at_chair_6BF1({ a: d, b, d, e, h, zf: true });
      if (flag(t, 'zf')) return P.sit_on_chair({ a: rg(t, 'a'), b, d, e, h });
    }
    return P.set_character_state({ a: ((b & 0x80) + 6) & 255, b, d, e, h });
  });

  // stand_up_first ($6CF0): before a GOTO's step: offset $63 at $D1 (the command goes on at
  // $63D1 next time); a character sitting or lying (state bits 0-2 at 4 or more) stands up, and
  // the routine returns to its caller's caller ({ up: true }).
  P.def(0x6CF0, 'stand_up_first', r => {
    const h = rg(r, 'h'), p = h << 8;
    M[p | 0x63] = 0xD1;
    const a = M[p | 0x60] & 7;
    if (a < 4) return { a, l: 0x60, cf: true, zf: false };
    const s = upd(h);
    return put(P.set_character_state({ a: s.a & 0xF8, d: s.d, e: s.e, h }), { up: true });
  });

  // sprite_bank ($6D0A): H the first page of the sprite graphics for the character in page H'
  // ($C9 for the teachers $A3-$A6, $B9 else), L the tile number A.
  P.def(0x6D0A, 'sprite_bank', r => {
    const x = ((r.hl_ || 0) >> 8) & 255;
    const a = x >= 0xA3 && x < 0xA7 ? 0xC9 : 0xB9;
    return { a, h: a, l: rg(r, 'a') };
  });

  // pellet_flight ($6D1C): interrupting routine of a pellet in flight: a column a move for 13
  // moves, gone at the skool's edge or a wall; along a floor it may hit Eric or someone else,
  // elsewhere a shield.
  P.def(0x6D1C, 'pellet_flight', r => {
    const h = rg(r, 'h'), p = h << 8;
    const s = upd(h);
    M[p | 0x71] = (M[p | 0x71] - 1) & 255;
    if (!M[p | 0x71]) return P.pellet_flight_6D24({ h });
    const d = s.d;
    let e = (s.e + 1) & 255;
    if (!(s.a & 0x80)) e = (e - 2) & 255;
    if (e >= 0x60) return P.pellet_flight_6D24({ h });
    if (flag(P.row_is_floor({ a: d, d, e, h }), 'zf') && d !== 0xA9) {
      if ((d === 0x9B ? 0x39 : 0x26) === e) return P.pellet_flight_6D24({ h });
    }
    P.set_character_state({ a: M[p | 0x60], d, e, h });
    if (!flag(P.row_is_floor({ a: M[p | 0x61], h, l: 0x61 }), 'zf')) return P.pellet_shield_test({ h, l: 0x61 });
    if (M[p | 0x71] >= 8) return { h, l: 0x71 };
    if (M[0xAC62] !== M[p | 0x62] || M[0xAC61] !== M[p | 0x61]) return P.pellet_hit({ d: 0xAC, e: 0x62, h, l: 0x62 });
    M[0x7FFB] |= 0x10;
    return P.pellet_flight_6D78({ d: h, e: 0x62, h: 0x7F, l: 0xFB });
  });
  // pellet_flight_6D24: the pellet in page H gone (column $96) and its routine ended.
  P.def(0x6D24, 'pellet_flight_6D24', r => {
    const h = rg(r, 'h');
    M[h << 8 | 0x62] = 0x96;
    M[h << 8 | 0x70] = 0;
    return { h, l: 0x70 };
  });
  // pellet_flight_6D78: entered with the pellet's page in D (EX DE,HL): the pellet stops (offset
  // $71 at 1); a point when it hit Angelface (H $A8 then in D).
  P.def(0x6D78, 'pellet_flight_6D78', r => {
    const h = rg(r, 'd'), d = rg(r, 'h'), e = rg(r, 'l');
    M[h << 8 | 0x71] = 1;
    if (d === 0xA8) return P.add_one_point({ a: d, d, e, h, l: 0x71 });
    return { a: d, d, e, h, l: 0x71, zf: false };
  });

  // pellet_hit ($6D84): the pellet in page H against Einstein down to the teachers ($A9-$A3) at its
  // row and column: a free one is knocked down ($6A46, 20 moves) and the pellet stops; a teacher
  // lying down sends it up (pellet_rise).
  P.def(0x6D84, 'pellet_hit', r => {
    const h = rg(r, 'h'), p = h << 8;
    let l = rg(r, 'l'), e = rg(r, 'e'), d = 0xA9, b = 7, n = 0;
    for (;;) {
      n++;
      const q = d << 8;
      if (M[q | e] === M[p | l]) {
        const hit = M[q | ((e - 1) & 255)] === M[p | ((l - 1) & 255)];
        l = e;
        if (hit) {
          if (!M[q | 0x70]) {
            count('pellet_hit', n);
            M[q | 0x6F] = 0x46;
            M[q | 0x70] = 0x6A;
            M[q | 0x71] = 0x14;
            return P.pellet_flight_6D78({ d: h, e: l, h: d, l: 0x71 });
          }
          const a = M[q | 0x60] & 0x7F;
          if (a >= 0x48 && (a & 7) === 7) {
            count('pellet_hit', n);
            M[p | 0x6F] = 0xC6;
            M[p | 0x71] = 5;
            return { b, d, e, h, l: 0x71 };
          }
        }
      }
      d = (d - 1) & 255;
      b = (b - 1) & 255;
      if (!b) { count('pellet_hit', n); return { b, d, e, h, l }; }
    }
  });

  // pellet_rise ($6DC6): interrupting routine of a pellet bounced off a teacher's head: a row up a
  // move for up to 5 moves or to the top row, testing each place for a shield.
  P.def(0x6DC6, 'pellet_rise', r => {
    const h = rg(r, 'h'), p = h << 8;
    const s = upd(h);
    if (s.d === 0x98) return P.pellet_flight_6D24({ h });
    const d = (s.d - 1) & 255;
    M[p | 0x71] = (M[p | 0x71] - 1) & 255;
    if (!M[p | 0x71]) return P.pellet_flight_6D24({ h });
    P.set_character_state({ a: s.a, b: s.a, d, e: s.e, h });
    return P.pellet_shield_test({ h });
  });

  // pellet_shield_test ($6DDB): the cell at the pellet's row + 1, column + 1 tested for a shield;
  // a hit stops the pellet.
  P.def(0x6DDB, 'pellet_shield_test', r => {
    const h = rg(r, 'h'), p = h << 8;
    return P.pellet_shield_test_6DE2({ d: (M[p | 0x61] + 1) & 255, e: (M[p | 0x62] + 1) & 255, h, l: 0x62 });
  });
  // pellet_shield_test_6DE2: the test for row D, column E (jump_reach's way in too, H Eric):
  // offset $71 of page H at 1 when a shield is hit.
  P.def(0x6DE2, 'pellet_shield_test_6DE2', r => {
    const h = rg(r, 'h'), l = rg(r, 'l'), d = rg(r, 'd'), e = rg(r, 'e') | 0x80;
    const s = P.hit_shield({ d, e, h, l });
    if (!flag(s, 'cf')) return { d, e, h, l, cf: false };
    M[h << 8 | 0x71] = 1;
    return { d, e, h, l: 0x71, cf: true };
  });

  // hit_shield ($6DEF): the shield at row D, column E (bit 7 set) in phases 1 and 3: lit or put
  // out, 10/20/40 points, the sound, and the next phase when it was the last. Carry when the
  // place stops a pellet.
  P.def(0x6DEF, 'hit_shield', r => {
    const d = rg(r, 'd'), e = rg(r, 'e');
    let a = M[0x7FEA];
    if (!(a & 1)) return { a: rrc(a), cf: false };
    const c = rrc(rrc(a));
    const b = d === 0x9A ? 0x0A : d === 0xA0 ? 0x14 : 0x28;
    if (d !== 0x9A && d !== 0xA0 && d !== 0xA6) return { a: d, b, c, cf: false, zf: !d };
    const s = P.screen_attr_of({ a: d, b, c, d, e });
    if (flag(s, 'cf')) return { b, c, cf: false };
    const hl = rv(s, 'h', 0) << 8 | rv(s, 'l', 0);
    const de = d << 8 | e;
    if (!(M[de] & 0x38)) return { a: 0, b, c, h: hl >> 8, l: hl & 255, cf: false, zf: true };
    if (!(M[de] & 7)) return { a: 0, b, c, h: hl >> 8, l: hl & 255, cf: false, zf: true };
    if ((M[de] ^ c) & 0x80) return { b, c, h: hl >> 8, l: hl & 255, cf: true };
    a = M[de] ^ 0x80;
    M[de] = a;
    M[hl] = a;
    P.add_score({ a: b, b, c, d, e });
    P.shield_sound({});
    M[0x7FEB] = (M[0x7FEB] - 1) & 255;
    if (M[0x7FEB]) return { h: 0x7F, l: 0xEB, cf: true };
    P.next_phase({ h: 0x7F, l: 0xEB });
    return { cf: true };
  });

  // special_playtime ($6E33): A random: lesson id $F3-$F5 three times in 8, else the timetable's
  // (DE).
  P.def(0x6E33, 'special_playtime', r => {
    const a = ((rg(r, 'a') & 7) + 0xEE) & 255;
    if (a >= 0xF3) return { a, cf: false };
    return { a: M[rg(r, 'd') << 8 | rg(r, 'e')], cf: true };
  });

  // teacher_sees ($6E3C): carry when a free teacher sees the character in page H (his floor and
  // column, floor_of_character); H' the teacher.
  P.def(0x6E3C, 'teacher_sees', r => {
    const h = rg(r, 'h');
    const f = P.floor_of_character({ h });
    return P.teacher_sees_place({ a: rv(f, 'a', 0), b: rg(r, 'b'), c: rg(r, 'c'), d: rg(f, 'd'), e: rg(f, 'e'), h, l: rv(f, 'l', 0x60),
      bc_: r.bc_, hl_: r.hl_ });
  });
  // teacher_sees_place ($6E3F): the same for floor D, column E: a teacher ($A3-$A6, high byte of
  // offset $70 at 0) on that floor within his vision_range sees him when they stand together or
  // he faces him. Carry with H' the teacher; B' counts the teachers left.
  P.def(0x6E3F, 'teacher_sees_place', r => {
    const d = rg(r, 'd'), e = rg(r, 'e');
    const v = P.vision_range({ d, e });
    const B = rv(v, 'b', rg(r, 'b')), C = rv(v, 'c', rg(r, 'c'));
    const cx = (r.bc_ || 0) & 255;
    let hx = 0xA3, lx = 0x62, bx = 4, n = 0, a = 0;
    const done = cf => { count('teacher_sees_place', n); return { a, b: B, c: C, cf, bc_: bx << 8 | cx, hl_: hx << 8 | lx }; };
    for (;;) {
      n++;
      const q = hx << 8;
      lx = 0x62;
      a = M[q | 0x62];
      if (a <= B && a >= C) {
        lx = 0x70;
        a = M[q | 0x70];
        if (!a) {
          a = M[q | 0x61];
          lx = 0x62;
          a = a < 0x9E ? 0x9B : a < 0xA5 ? 0xA2 : 0xA9;
          if (a === d) {
            a = M[q | 0x62];
            if (a === e) return done(true);
            a = (a < e ? 0x80 : 0) ^ M[q | 0x60];
            a = rlc(a);
            if (!(a & 1)) return done(true);
          }
        }
      }
      hx = (hx + 1) & 255;
      bx = (bx - 1) & 255;
      if (!bx) return done(false);
    }
  });

  // floor_of_character ($6E90): D and E the floor (floor_of_row) and the column of the character in
  // page H.
  P.def(0x6E90, 'floor_of_character', r => {
    const h = rg(r, 'h'), e = M[h << 8 | 0x62], d = M[h << 8 | 0x61];
    return put(P.floor_of_row({ d, e, h, l: 0x60 }), { e, l: 0x60 });
  });
  // floor_of_row ($6E96): D the floor nearest row D (on_a_floor tests D): $9B above $9E, $A2 above
  // $A5, else $A9.
  P.def(0x6E96, 'floor_of_row', r => {
    const d = rg(r, 'd');
    if (flag(P.on_a_floor({ a: d, d, e: rg(r, 'e'), h: rg(r, 'h'), l: rg(r, 'l') }), 'zf')) return { a: d, d, zf: true, cf: false };
    if (d < 0x9E) return { a: d, d: 0x9B, zf: false, cf: true };
    if (d < 0xA5) return { a: d, d: 0xA2, zf: false, cf: true };
    return { a: d, d: 0xA9, zf: d === 0xA5, cf: false };
  });

  // vision_range ($6EA7): C and B the first and last columns seen from column E on floor D: 10
  // either side, short of the wall between the classrooms above the bottom floor.
  P.def(0x6EA7, 'vision_range', r => {
    const d = rg(r, 'd'), e = rg(r, 'e');
    let b = 0x60, c = 0;
    if (e >= 0x0A) {
      c = e - 0x0A;
      if (d !== 0xA9) {
        const w = d === 0xA2 ? 0x26 : 0x39;
        if (!(w < c) && w < e) c = w;
      }
    }
    const a = (e + 0x0A) & 255;
    if (a >= b) return { a, b, c, cf: false, zf: a === b };
    b = a;
    if (d === 0xA9) return { a: d, b, c, cf: false, zf: true };
    const w = d === 0xA2 ? 0x25 : 0x38;
    if (w >= b) return { a: w, b, c, cf: false, zf: w === b };
    if (w < e) return { a: w, b, c, cf: true, zf: false };
    return { a: w, b: w, c, cf: false, zf: w === e };
  });

  // target_at ($6F00): carry when the character in page H stands at row D, column E, faces the
  // other way from state C and is free.
  P.def(0x6F00, 'target_at', r => {
    const p = rg(r, 'h') << 8, c = rg(r, 'c');
    let a = M[p | 0x62];
    if (a !== rg(r, 'e')) return { a, l: 0x62, cf: false, zf: !a };
    a = M[p | 0x61];
    if (a !== rg(r, 'd')) return { a, l: 0x61, cf: false, zf: !a };
    a = (M[p | 0x60] ^ c) & 0x80;
    if (!a) return { a, l: 0x60, cf: false, zf: true };
    a = M[p | 0x70];
    return { a, l: 0x70, cf: !a, zf: !a };
  });

  // angelface_punch_check ($6F1E): Angelface's per-move routine: free, feet together, on a floor
  // and unseen, he punches someone 3 columns ahead facing him (Eric, $A9-$A7, $98-$9E): the punch
  // (punch_raise) becomes his interrupting routine and his move ends ({ up: true }).
  P.def(0x6F1E, 'angelface_punch_check', r => {
    const h = rg(r, 'h'), p = h << 8;
    if (M[p | 0x70]) return { h };
    if (M[p | 0x60] & 1) return { h };
    if (!flag(P.row_is_floor({ a: M[p | 0x61], h, l: 0x61 }), 'zf')) return { h };
    if (flag(P.teacher_sees({ h, bc_: r.bc_, de_: r.de_, hl_: r.hl_ }), 'cf')) return { h };
    const d = M[p | 0x61], c = M[p | 0x60];
    let e = (M[p | 0x62] - 3) & 255;
    if (c & 0x80) e = (e + 6) & 255;
    const at = (t, b) => flag(P.target_at({ b, c, d, e, h: t }), 'cf');
    let hit = at(0xAC, 0);
    for (let t = 0xA9, b = 3; !hit && b; t--, b--) hit = at(t, b);
    for (let t = 0x98, b = 7; !hit && b; t++, b--) hit = at(t, b);
    if (!hit) return { h: 0xA8 };
    M[0xA871] = c;
    M[0xA870] = 0x6F;
    M[0xA86F] = 0x80;
    return { up: true, h: 0xA8, l: 0x6F };
  });

  // punch_raise ($6F80): the fist raised (state + $2A, facing kept); punch_out next.
  P.def(0x6F80, 'punch_raise', r => {
    const h = rg(r, 'h');
    M[h << 8 | 0x6F] = 0x8E;
    const s = upd(h);
    return P.set_character_state({ a: ((s.a & 0x80) + 0x2A) & 255, d: s.d, e: s.e, h });
  });
  // punch_out ($6F8E): the arm out (state + 1), then the blow (punch_lands); punch_end next.
  P.def(0x6F8E, 'punch_out', r => {
    const h = rg(r, 'h');
    M[h << 8 | 0x6F] = 0xE2;
    const s = upd(h);
    P.set_character_state({ a: (s.a + 1) & 255, d: s.d, e: s.e, h });
    return P.punch_lands({ h, l: 0x62 });
  });
  // punch_lands ($6F99): the blow of the character in page H, two columns ahead: Eric when free
  // (bit 4 of $7FFB), else the first of $A9-$A7 and $98-$A2 there facing him and free ($6A46, 20
  // moves). H the one hit, or $A3 when nobody was.
  P.def(0x6F99, 'punch_lands', r => {
    const p = rg(r, 'h') << 8;
    const d = M[p | 0x61], c = M[p | 0x60];
    let e = (M[p | 0x62] - 2) & 255;
    if (c & 0x80) e = (e + 4) & 255;
    const at = (t, b) => flag(P.target_at({ b, c, d, e, h: t }), 'cf');
    if (!M[0x7FFB] && at(0xAC, rg(r, 'b'))) {
      M[0x7FFB] |= 0x10;
      return { c, d: 0x7F, e: 0xFB, h: 0xAC, l: 0x70 };
    }
    const knock = (t, b) => {
      M[t << 8 | 0x6F] = 0x46;
      M[t << 8 | 0x70] = 0x6A;
      M[t << 8 | 0x71] = 0x14;
      return { b, c, d, e, h: t, l: 0x71 };
    };
    let t = 0xA9;
    for (let b = 3; b; t--, b--) if (at(t, b)) return knock(t, b);
    t = 0x98;
    for (let b = 0x0B; b; t++, b--) if (at(t, b)) return knock(t, b);
    return { b: 0, c, d, e, h: t };
  });
  // punch_end ($6FE2): back to the state kept at offset $71; punch_done next.
  P.def(0x6FE2, 'punch_end', r => {
    const h = rg(r, 'h');
    M[h << 8 | 0x6F] = 0xEF;
    const s = upd(h);
    return P.set_character_state({ a: M[h << 8 | 0x71], d: s.d, e: s.e, h });
  });
  // punch_done ($6FEF): ends the punch.
  P.def(0x6FEF, 'punch_done', r => P.end_interrupt({ h: rg(r, 'h'), l: rg(r, 'l') }));

  // start_firing ($6FF9): HL at offset $6F: the catapult ($702C) the interrupting routine, and the
  // move ends: the return address dropped ({ up: true }).
  P.def(0x6FF9, 'start_firing', r => {
    const h = rg(r, 'h'), l = rg(r, 'l');
    M[h << 8 | l] = 0x2C;
    M[h << 8 | ((l + 1) & 255)] = 0x70;
    return { up: true };
  });

  // boywander_fire_check ($7000): Boy Wander's per-move routine: at a column a multiple of 4, feet
  // together, free, a coin won, on a floor, unseen and his pellet not in flight, he fires
  // (start_firing: { up: true }).
  P.def(0x7000, 'boywander_fire_check', r => {
    const h = rg(r, 'h'), p = h << 8;
    if (M[p | 0x62] & 3) return { h };
    if (M[p | 0x60] & 1) return { h };
    if (M[p | 0x70]) return { h };
    if (!(rg(P.random({ h, l: 0x70 }), 'a') & 1)) return { h };
    if (!flag(P.row_is_floor({ a: M[p | 0x61], h, l: 0x61 }), 'zf')) return { h };
    if (flag(P.teacher_sees({ h, bc_: r.bc_, de_: r.de_, hl_: r.hl_ }), 'cf')) return { h };
    if (!(M[0xAA62] & 0x80)) return { h };
    return P.start_firing({ h, l: 0x6F });
  });

  // catapult_raise ($702C): the state kept at offset $71, the catapult up (facing + $38);
  // catapult_aim next.
  P.def(0x702C, 'catapult_raise', r => {
    const h = rg(r, 'h');
    M[h << 8 | 0x6F] = 0x3D;
    const s = upd(h);
    M[h << 8 | 0x71] = s.a;
    return P.set_character_state({ a: ((s.a & 0x80) + 0x38) & 255, d: s.d, e: s.e, h });
  });
  // catapult_aim ($703D): state + 1; catapult_release next.
  P.def(0x703D, 'catapult_aim', r => {
    const h = rg(r, 'h');
    M[h << 8 | 0x6F] = 0x48;
    return P.state_plus_one({ h, l: 0x6F });
  });
  // state_plus_one ($7041): the character in page H to his next animatory state.
  P.def(0x7041, 'state_plus_one', r => {
    const h = rg(r, 'h'), s = upd(h);
    return P.set_character_state({ a: (s.a + 1) & 255, d: s.d, e: s.e, h });
  });
  // catapult_release ($7048): Boy Wander's pellet ($AA) launched from his place, in state + $46;
  // catapult_lower next.
  P.def(0x7048, 'catapult_release', r => {
    const h = rg(r, 'h'), p = h << 8;
    M[p | 0x6F] = 0x67;
    return P.launch_pellet({ a: (M[p | 0x60] + 0x46) & 255, d: M[p | 0x61], e: M[p | 0x62], h: 0xAA, l: 0x62 });
  });
  // launch_pellet ($7057): the pellet in page H (L at $62) at row D, column E in state A, with
  // pellet_flight for 13 moves.
  P.def(0x7057, 'launch_pellet', r => {
    const p = rg(r, 'h') << 8;
    let l = rg(r, 'l');
    M[p | l] = rg(r, 'e');
    l = (l - 1) & 255;
    M[p | l] = rg(r, 'd');
    l = (l - 1) & 255;
    M[p | l] = rg(r, 'a');
    M[p | 0x6F] = 0x1C;
    M[p | 0x70] = 0x6D;
    M[p | 0x71] = 0x0D;
    return { l: 0x71 };
  });
  // catapult_lower ($7067): state - 1; catapult_end next.
  P.def(0x7067, 'catapult_lower', r => {
    const h = rg(r, 'h');
    M[h << 8 | 0x6F] = 0x72;
    return P.state_minus_one({ h, l: 0x6F });
  });
  // state_minus_one ($706B): the character in page H to his previous animatory state.
  P.def(0x706B, 'state_minus_one', r => {
    const h = rg(r, 'h'), s = upd(h);
    return P.set_character_state({ a: (s.a - 1) & 255, d: s.d, e: s.e, h });
  });
  // catapult_end ($7072): back to the state kept at offset $71; catapult_done next.
  P.def(0x7072, 'catapult_end', r => {
    const h = rg(r, 'h'), s = upd(h);
    const a = M[h << 8 | 0x71];
    M[h << 8 | 0x6F] = 0x7F;
    return P.set_character_state({ a, d: s.d, e: s.e, h });
  });
  // catapult_done ($707F): ends the firing.
  P.def(0x707F, 'catapult_done', r => P.end_interrupt({ h: rg(r, 'h'), l: rg(r, 'l') }));

  // mark_cell_redraw ($7087): the cell at row D, column E, and the one right of it, marked in the
  // redraw map at $7F0C when in the view, through the SETs at $70B9 and $70CD whose bit numbers it
  // writes. DE and HL kept.
  P.def(0x7087, 'mark_cell_redraw', r => {
    const d = rg(r, 'd'), e = rg(r, 'e');
    let a = M[0x7F00] - 2;
    if (a >= 0 && a >= e) return { a, cf: false, zf: a === e };
    a = (a + 0x21) & 255;
    if (a < e) return { a, cf: true, zf: false };
    a = ((~(a - 0x20) & 255) + e) & 255;
    if (a & 0x80) a = (a + 1) & 255;
    const x = rlc(rlc(rlc(a)));
    M[0x70BA] = ((x & 0x38) + 0xC6) & 255;
    const k = (((((d - 0x95) & 255) * 4) & 255) + (rlc(rlc(x)) & 3)) & 255;
    let hl = 0x7F00 | k;
    cbOnHL(M[0x70BA], hl);
    a = M[0x70BA] + 8;
    if (a > 255) {
      hl = 0x7F00 | ((hl + 1) & 255);
      a = 0xC6;
      if (!(hl & 3)) return { a };
    }
    M[0x70CE] = a & 255;
    cbOnHL(M[0x70CE], hl);
    return { a: a & 255 };
  });

  // next_message_char ($70D2): A the next character of the message the character in page H speaks
  // or writes (pointer at offsets $6B-$6C): a code $80 and up starts the 12-byte field at
  // $DF00 + 12 x (code - $80), a code $10-$1F the name at $D980 + 14 x (code - $10), each read
  // through the second pointer at $6D-$6E until its 0.
  P.def(0x70D2, 'next_message_char', r => {
    const h = rg(r, 'h'), p = h << 8;
    let a;
    // $70E0: on through DE; the second pointer at $6D-$6E
    const via = de => { a = M[de]; de = (de + 1) & 0xFFFF; M[p | 0x6D] = de & 255; M[p | 0x6E] = de >> 8; return { a, d: de >> 8, e: de & 255, h, l: 0x6E }; };
    if (M[p | 0x6E]) {
      const de = M[p | 0x6E] << 8 | M[p | 0x6D];
      if (M[de]) return via(de);
      M[p | 0x6D] = 0;
      M[p | 0x6E] = 0;
    }
    let de = M[p | 0x6C] << 8 | M[p | 0x6B];
    a = M[de];
    de = (de + 1) & 0xFFFF;
    M[p | 0x6B] = de & 255;
    M[p | 0x6C] = de >> 8;
    if (a & 0x80) {
      const t = 3 * (a & 0x7F);
      const hl = ((((t > 255 ? 0x39 : 0x38) << 8 | (t & 255)) * 4) - 0x100) & 0xFFFF;
      return via(hl);
    }
    if (a >= 0x20) return { a, d: de >> 8, e: de & 255, h, l: 0x6D, cf: false };
    if (a < 0x10) return { a, d: de >> 8, e: de & 255, h, l: 0x6D, cf: true };
    const x = a - 0x10;
    return via(0xD900 | (((((x * 8) - x) * 2) + 0x80) & 255));
  });

  // nearest_board ($7128): A the blackboard nearest the character in page H and DE its top left
  // cell: $EC at $9B2A on the top floor, $EE at $A11A or $F0 at $A129 on the floors below. L ends
  // $61 for the top floor, $62 below.
  P.def(0x7128, 'nearest_board', r => {
    const p = rg(r, 'h') << 8;
    if (M[p | 0x61] < 0xA0) return { a: 0xEC, d: 0x9B, e: 0x2A, l: 0x61, cf: true, zf: false };
    const col = M[p | 0x62];
    if (col < 0x25) return { a: 0xEE, d: 0xA1, e: 0x1A, l: 0x62, cf: true, zf: false };
    return { a: 0xF0, d: 0xA1, e: 0x29, l: 0x62, cf: false, zf: col === 0x25 };
  });

  // write_char_on_board ($7142): the next character of the message on the nearest board: 0 ends
  // it (status $FF, Z), 2 starts the other line, any other is drawn (draw_board_char, NZ).
  P.def(0x7142, 'write_char_on_board', r => {
    const h = rg(r, 'h');
    const ch = rg(P.next_message_char({ h }), 'a');
    const nb = P.nearest_board({ a: ch, b: ch, h });
    const c = rg(nb, 'a'), bc = 0x7F00 | c;
    if (ch === 0) { M[bc] = 0xFF; return { a: 0, b: 0x7F, c, zf: true }; }
    if (ch === 2) {
      const a = (M[bc] & 0x40) ^ 0x40;
      M[bc] = a;
      return { a: a + 1, b: 0x7F, c, zf: false };
    }
    return P.draw_board_char({ a: ch, b: 0x7F, c, d: rg(nb, 'd'), e: rg(nb, 'e'), h, l: rv(nb, 'l', 0x62) });
  });

  // draw_board_char ($715F): character A on the board whose status is at BC (bits 0-5 the pixel
  // column, bit 6 the line), its top left cell at DE: a new line when it does not fit; each pixel
  // column of the glyph (font widths at $D900, columns in the pages after) cleared out of the
  // board's tiles (pages $80/$88) through the RES at $71AE, whose bit it writes. NZ, C 1.
  P.def(0x715F, 'draw_board_char', r => {
    const ch = rg(r, 'a'), bc = rg(r, 'b') << 8 | rg(r, 'c');
    let d = rg(r, 'd'), e = rg(r, 'e');
    const wa = 0xD900 | ch;
    if ((M[bc] & 0x3F) + 0xC1 + M[wa] > 255) M[bc] = (M[bc] & 0x40) ^ 0x40;
    let a = (rrc(rrc(rrc(M[bc])))) & 0x0F;
    if (a >= 8) { d = (d + 1) & 255; a &= 7; }
    e = (a + e) & 255;
    P.mark_cell_redraw({ a: e, b: bc >> 8, c: bc & 255, d, e, h: 0xD9, l: ch });
    M[0x71AF] = ((~((M[bc] & 7) * 8) & 255) - 0x41) & 255;
    M[bc] = (M[bc] + M[wa] + 1) & 255;
    let cnt = M[wa], cols = 0;
    const page = t => (t >= 0xE9 ? 0x80 : t >= 0xE7 ? 0x88 : t >= 0xE1 ? 0x80 : 0x88);
    let L = M[d << 8 | e], H = page(L), de = wa, px = 0;
    for (;;) {
      de = (de + 0x100) & 0xFFFF;
      px = M[de];
      cols++;
      for (let k = 0; k < 8; k++) {
        px = rlc(px);
        if (px & 1) cbOnHL(M[0x71AF], H << 8 | L);
        H = (H + 1) & 255;
      }
      cnt = (cnt - 1) & 255;
      if (!cnt) break;
      H = (H - 8) & 255;
      a = ((M[0x71AF] | 0x40) - 8) & 0xBF;
      M[0x71AF] = a;
      if (a !== 0xBE) continue;
      L = (L - 1) & 255;
      H = page(L);
    }
    count('draw_board_char', cols);
    return { a: px, b: 0, c: 1, d: de >> 8, e: de & 255, zf: false };
  });

  // cmd_wipe_board ($71DC): subcommand: wipe the nearest board (wipe_board_steps).
  P.def(0x71DC, 'cmd_wipe_board', r => {
    const h = rg(r, 'h');
    const nb = P.nearest_board({ h });
    return P.wipe_board_steps({ a: rg(nb, 'a'), d: rg(nb, 'd'), e: rg(nb, 'e'), h, l: rv(nb, 'l', 0x62) });
  });
  // wipe_board_steps ($71E8): the board at DE wiped a column a move over 32 moves (offset $6B),
  // from its right ($6C the column, $6D the row): the subcommand goes on at $71F7.
  P.def(0x71E8, 'wipe_board_steps', r => {
    const h = rg(r, 'h'), p = h << 8, d = rg(r, 'd'), e = rg(r, 'e');
    M[p | 0x69] = 0xF7;
    M[p | 0x6B] = 0x20;
    M[p | 0x6C] = (e + 7) & 255;
    M[p | 0x6D] = d;
    return P.wipe_board_steps_71F7({ a: (e + 7) & 255, d, e, h, l: 0x6D });
  });
  // wipe_board_steps_71F7: one step: the arm moves; on odd steps with bit 1 clear a column of the
  // board's two rows cleared to $FF and marked; at the end, board_wiped.
  P.def(0x71F7, 'wipe_board_steps_71F7', r => {
    const h = rg(r, 'h'), p = h << 8;
    M[p | 0x6B] = (M[p | 0x6B] - 1) & 255;
    if (M[p | 0x6B] & 0x80) return P.board_wiped({ h, l: 0x6B });
    const s = upd(h);
    let a = s.a, d = s.d, e = s.e;
    const k = M[p | 0x6B];
    if (!(k & 1)) {
      a &= 0xF8;
      if (a < 0x48) a &= 0xF0;
      if (k & 2) e = (e - 1) & 255;
      return P.set_character_state({ a, d, e, h });
    }
    if (k & 2) return P.set_character_state({ a: (a + 1) & 255, d, e, h });
    a = (a + 5) & 255;
    if (a < 0x48) a = (a + 8) & 255;
    P.set_character_state({ a, d, e, h });
    e = M[p | 0x6C];
    M[p | 0x6C] = (e - 1) & 255;
    d = M[p | 0x6D];
    P.mark_cell_redraw({ d, e, h, l: 0x6D });
    d = (d + 1) & 255;
    P.mark_cell_redraw({ d, e, h, l: 0x6D });
    const lo = M[d << 8 | e], e2 = (lo + 8) & 255;
    const pg = e2 >= 0xE9 ? 0x80 : 0x88;
    for (let i = 0; i < 8; i++) {
      M[((pg + i) & 255) << 8 | lo] = 0xFF;
      M[((pg + i) & 255) << 8 | e2] = 0xFF;
    }
    return { a: 0xFF, b: 0, d: (pg + 8) & 255, e: e2, h: (pg + 8) & 255, l: lo };
  });
  // board_wiped ($7250): the nearest board clean (status 1, nobody's writing) and the subcommand
  // ended.
  P.def(0x7250, 'board_wiped', r => {
    const h = rg(r, 'h');
    const nb = P.nearest_board({ h });
    const a = rg(nb, 'a');
    M[0x7F00 | a] = 1;
    M[0x7F00 | ((a + 1) & 255)] = 0;
    return P.end_subcommand({ a, d: rg(nb, 'd'), e: rg(nb, 'e'), h: 0x7F, l: (a + 1) & 255 });
  });

  // sub_write_on_board ($7264): subcommand: write on the nearest board if nobody has: the writer's
  // page into the board's second byte, one of the eight messages of page $E5 (the boys) or page +
  // $43 (a teacher) at random; then sub_write_on_board_7291 each move.
  P.def(0x7264, 'sub_write_on_board', r => {
    const h = rg(r, 'h'), p = h << 8;
    const nb = P.nearest_board({ h });
    const c = (rg(nb, 'a') + 1) & 255, bc = 0x7F00 | c;
    if (M[bc]) return P.end_subcommand({ a: M[bc], b: 0x7F, c, d: rg(nb, 'd'), e: rg(nb, 'e'), h, l: rv(nb, 'l', 0x62) });
    M[bc] = h;
    M[p | 0x6E] = 0;
    M[p | 0x6D] = 0;
    let a = (h + 0x43) & 255;
    if (a >= 0xEA) a = 0xE5;
    M[p | 0x6C] = a;
    M[p | 0x6B] = rg(P.random({ h, l: 0x6B }), 'a') & 0xE0;
    M[p | 0x69] = 0x91;
    return P.sub_write_on_board_7291({ h, l: 0x69 });
  });
  // sub_write_on_board_7291: a character a move (write_char_on_board), the writer's arm moving; at
  // the message's end he stands and the subcommand ends.
  P.def(0x7291, 'sub_write_on_board_7291', r => {
    const h = rg(r, 'h');
    const w = P.write_char_on_board({ h });
    const s = upd(h);
    let a = s.a;
    const { d, e } = s;
    if (flag(w, 'zf')) {
      a &= 0xF8;
      if (!(a & 0x40)) a &= 0xF0;
      P.set_character_state({ a, d, e, h });
      return P.end_subcommand({ h });
    }
    const b = a;
    if (!(a & 0x40)) {
      a = (a & 0x7F) === 0x3C ? 0x7A : 0x78;
      return P.set_character_state({ a: (a >> 1) | (b & 0x80), d, e, h });
    }
    a &= 0xF8;
    if (a === b) a = (a + 5) & 255;
    return P.set_character_state({ a, b, d, e, h });
  });

  // mark_bubble_cells ($72D2): the cells two rows above the bubble's place ($7F64-$7F65) and the row
  // below that marked for redrawing (bits 1-6 of two bytes of the redraw map); carry when the
  // bubble is out of the view. DE ends at the second byte (mark_bubble_area reads it).
  P.def(0x72D2, 'mark_bubble_cells', r => {
    let e = M[0x7F64] & 0xF8, d = M[0x7F65];
    const vc = M[0x7F00];
    let a = (vc - e) & 255;
    if (a) {
      if (vc > e) return { a, d, e, cf: true, zf: false };
      if (a < 0xE1) return { a, d, e, cf: true, zf: false };
      a = rrc(rrc(rrc((-a) & 255)));
    }
    e = ((((d - 0x97) & 255) * 4 & 255) + a) & 255;
    d = 0x7F;
    M[0x7F00 | e] |= 0x7E;
    e = (e + 4) & 255;
    M[0x7F00 | e] |= 0x7E;
    return { a: M[0x7F00 | e], d, e, cf: false, zf: false };
  });

  // bubble_char ($7302): character A shifted into the bubble's text line from the right, a pixel
  // column at a time (shift_bubble_lines on two lines of 4 pixel lines), then a blank column.
  // Carry when the bubble is out of the view.
  P.def(0x7302, 'bubble_char', r => {
    const ch = rg(r, 'a');
    const vc = M[0x7F00];
    let a = ((M[0x7F64] & 0x78) + 6) & 255;
    if (a < vc) return { a: (a - vc) & 255, e: ch, cf: true };
    a -= vc;
    if (a >= 0x20) return { a, e: ch, cf: true, zf: a === 0x20 };
    let c = a;
    const dr = (M[0x7F65] - 0x9A) & 255;
    const l = ((rrc(rrc(rrc(dr))) & 0xE0) + c) & 255;
    const h = ((dr & 0x18) + 0x44) & 255;
    // $7333: a pixel column into the two text lines, HL kept
    const column = x => {
      const s1 = P.shift_bubble_lines({ a: x, c, h, l });
      const b = rv(s1, 'a', x);
      let h1 = rv(s1, 'h', h), l1 = rv(s1, 'l', l) + 0x20;
      if (l1 < 0x100) h1 = (h1 - 8) & 255;
      P.shift_bubble_lines({ a: b, b, c, h: h1, l: l1 & 255 });
    };
    let de = 0xD900 | ch;
    c = M[de];
    do {
      de = (de + 0x100) & 0xFFFF;
      column(M[de]);
      c = (c - 1) & 255;
    } while (c);
    column(0);
    return { a: 0, c: 0, d: de >> 8, e: de & 255, h, l, cf: false, zf: true };
  });

  // open_bubble ($734E): a speech bubble above the character in page H, when he is in the view
  // (carry when not) and none is open ($7F65 not 0: NZ): the skool cells it covers saved at
  // $7F66-$7F87 and given the bubble's tiles $EF-$FF and attributes $38, and marked for redrawing.
  // Z, NC when opened.
  P.def(0x734E, 'open_bubble', r => {
    const h = rg(r, 'h'), p = h << 8;
    let b = M[0x7F00];
    let a = (M[p | 0x62] + 1) & 255;
    let e = a;
    if (a < b) return { a: (a - b) & 255, b, e, h, l: 0x62, cf: true, zf: false };
    a -= b;
    if (a >= 0x20) return { a, b, e, h, l: 0x62, cf: true, zf: a === 0x20 };
    let c = a;
    a = M[0x7F65];
    if (a) return { a, b, c, e, h, l: 0x62, cf: false, zf: false };
    let d = ((h < 0xA7 ? 0xFF : 0) + M[p | 0x61]) & 255;
    M[0x7F64] = e;
    M[0x7F65] = d;
    a = rrc(rrc(rrc((d - 0x98) & 255)));
    c = ((a & 0xE0) + c) & 255;
    b = ((a & 3) + 0x58) & 255;
    const bc = b << 8 | c;
    M[0x7F66] = M[d << 8 | e];
    M[d << 8 | e] = 0xEF;
    e |= 0x80;
    M[0x7F67] = M[d << 8 | e];
    M[d << 8 | e] = 0x38;
    M[bc] = 0x38;
    e &= 0x78;
    d = (d - 2) & 255;
    let hl = (bc + 0xFFC0) & 0xFFFF;
    hl &= 0xFFF8;
    for (let i = 0; i < 8; i++) { M[hl] = 0x38; hl = (hl + 1) & 0xFFFF; }
    hl = (hl + 0x18) & 0xFFFF;
    for (let i = 0; i < 8; i++) { M[hl] = 0x38; hl = (hl & 0xFF00) | ((hl + 1) & 255); }
    // the skool's tiles and attributes of the two rows, saved and replaced
    let to = 0x7F68;
    const ldir = from => { for (let i = 0; i < 8; i++) { M[to] = M[(from + i) & 0xFFFF]; to = (to + 1) & 0xFFFF; } };
    const fill = (row, col, v0, step) => { for (let i = 0; i < 8; i++) M[row << 8 | ((col + i) & 255)] = (v0 + step * i) & 255; };
    ldir(d << 8 | e); fill(d, e, 0xF0, 1);
    const d1 = (d + 1) & 255, ea = (e + 0x80) & 255;
    ldir(d1 << 8 | e); fill(d1, e, 0xF8, 1);
    ldir(d << 8 | ea); fill(d, ea, 0x38, 0);
    ldir(d1 << 8 | ea); fill(d1, ea, 0x38, 0);
    const bd = M[0x7F65], be = M[0x7F64];
    P.mark_cell_redraw({ d: bd, e: be, h: d1, l: ea });
    const t = P.bubble_tail({ d: bd, e: be, h: d1, l: ea });
    const m = P.mark_bubble_area({ d: rv(t, 'd', bd), e: rv(t, 'e', be) });
    a = (rv(m, 'a', 0xFF) + 1) & 255;
    return { a, h, l: 0x61, zf: !a, cf: flag(m, 'cf') };
  });

  // bubble_next_char ($740A): the speaker's next character into the bubble (bubble_char): carry at
  // the message's end; 2 is a space; 3 a space too, and the message goes on with the eight spaces
  // at $DA16.
  P.def(0x740A, 'bubble_next_char', r => {
    const h = rg(r, 'h'), p = h << 8;
    let a = rg(P.next_message_char({ h }), 'a');
    if (!a) return { a: 0, cf: true, zf: true };
    if (a === 3) {
      M[p | 0x6C] = 0xDA;
      M[p | 0x6B] = 0x16;
    }
    if (a === 2 || a === 3) a = 0x20;
    return P.bubble_char({ a, h });
  });

  // mark_bubble_area ($7427): $FF into the redraw map bytes at DE and DE - 4. A $FF, carry the
  // borrow of E - 4.
  P.def(0x7427, 'mark_bubble_area', r => {
    const d = rg(r, 'd'), e0 = rg(r, 'e');
    M[d << 8 | e0] = 0xFF;
    const e = (e0 - 4) & 255;
    M[d << 8 | e] = 0xFF;
    return { a: 0xFF, e, cf: e0 < 4, zf: !e };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
