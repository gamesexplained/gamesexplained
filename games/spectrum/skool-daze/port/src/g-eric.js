// Skool Daze's port, the group "eric": walking speeds, the demonstration ended by a key, the tunes
// and the ending speech, the cast screen's helpers, the sound effects, the lessons a teacher teaches,
// Eric's actions (firing, hitting, jumping, writing, standing on a boy), the key that moves him,
// the shields, the safe's combination and the phases of the game, Mr Creak's question, the letters
// the teachers give away, the expulsion, and the commands among them ($7DEA-$FE7E).
//
// Conventions of this group, beyond core.js's:
// - A routine keeps a register file R (single bytes and the flags zf, cf, sf, pf), passes it whole
//   to the routines it calls, and takes back what they return, so that a routine of another group
//   sees the registers the game's would.
// - A call of a routine that may drop its return address (start_subcommand and the routines that
//   end in it: say_message, set_homework, einstein_says, wait_for_einstein, and
//   wait_for_einstein_seated when Einstein is not yet seated) passes ret, the address after the
//   CALL, from whose low byte the character's command resumes next move (offset $63). The routine
//   returns { up: true } when it dropped it: the command has ended its move, and the routine here
//   returns at once. Each such resume address is a P.def of its own, named <routine>_<HEX>.
// - Sound: each OUT to port $FE is given with P.T, the T-states counted from the start of the
//   outermost sound routine of this group (P.T is set to 0 there), exactly as the Z80 counts them.
(function (root) {
'use strict';
const G = root.SDGroups = root.SDGroups || {};
G.eric = function (P) {
  const M = P.M;

  // ---- registers ---------------------------------------------------------------------------
  const PAIRS = [['bc', 'b', 'c'], ['de', 'd', 'e'], ['hl', 'h', 'l']];
  const FLAGS = [['zf', 0x40], ['cf', 0x01], ['sf', 0x80], ['pf', 0x04]];
  // the registers as bytes and flags (a pair, when given, is read before its halves)
  const regs = r => {
    const R = Object.assign({}, r || {});
    for (const [p, hi, lo] of PAIRS) {
      if (R[p] !== undefined) { R[hi] = R[p] >> 8 & 255; R[lo] = R[p] & 255; }
      delete R[p];
    }
    if (R.f !== undefined) for (const [k, bit] of FLAGS) if (R[k] === undefined) R[k] = !!(R.f & bit);
    delete R.up; delete R.ret;
    return R;
  };
  // what a routine called gives back, taken into R
  const take = (R, o) => Object.assign(R, regs(o));
  // R to pass on, with x changed, and the pairs
  const give = (R, x) => {
    const o = Object.assign({}, R, x ? regs(x) : {});
    for (const [p, hi, lo] of PAIRS) if (o[hi] !== undefined && o[lo] !== undefined) o[p] = o[hi] << 8 | o[lo];
    return o;
  };
  const parity = v => { v ^= v >> 4; v ^= v >> 2; v ^= v >> 1; return !(v & 1); };
  // the flags of CP n with A = a
  const cp = (a, n) => {
    const d = (a - n) & 255;
    return { zf: d === 0, cf: a < n, sf: !!(d & 0x80), pf: !!((a ^ n) & (a ^ d) & 0x80) };
  };
  // the flags of AND/OR/XOR leaving a
  const logic = a => ({ zf: a === 0, cf: false, sf: !!(a & 0x80), pf: parity(a) });
  // a call of a routine that may drop its return address: null when it came back, otherwise what
  // to return (the command has ended its move)
  const callR = (name, R, ret) => {
    const o = P[name](Object.assign(give(R), { ret }));
    if (o && o.up) return regs(o);
    take(R, o);
    return null;
  };
  // a routine of another group that returns { up: true } has returned from its caller too
  const up = o => Object.assign(regs(o), { up: true });

  // ---- walking speeds ($7DEA) ------------------------------------------------------------------
  // walk_fast ($7DEA): the character in page H walks at full speed (offset $7B at 4, bit 7 of $7A
  // reset). Returns L = $7A.
  P.def(0x7DEA, 'walk_fast', r => {
    const p = regs(r).h << 8;
    M[p | 0x7B] = 4; M[p | 0x7A] &= 0x7F;
    return { l: 0x7A };
  });
  // walk_slowly ($7DF2): the same with bit 7 of $7A set, at half speed.
  P.def(0x7DF2, 'walk_slowly', r => {
    const p = regs(r).h << 8;
    M[p | 0x7B] = 4; M[p | 0x7A] |= 0x80;
    return { l: 0x7A };
  });
  // demo_interrupted ($7DFA): a key in the demonstration: closes the bubble and redraws ($7ED6),
  // then a game starts at start_play ($691A), which sets the stack afresh.
  P.def(0x7DFA, 'demo_interrupted', r => {
    P.end_speech(r);
    throw new P.Restart(0x691A, {});
  });

  // ---- the beeper ------------------------------------------------------------------------------
  let depth = 0;
  // a sound routine: P.T from 0 at the outermost one
  const sound = (a, name, f) => P.def(a, name, r => {
    if (!depth++) P.T = 0;
    try { return f(r); } finally { depth--; }
  });
  const out = v => P.io.out(0xFE, v, P.T);
  // DJNZ to itself from b (0 is 256): its T-states
  const djnz = b => 13 * ((b || 256) - 1) + 8;
  // DEC E / JR NZ in a loop with DEC D / JR NZ round it, D from d and E from 0: its T-states
  const pause = d => { const n = d || 256; return n * (256 * 4 + 255 * 12 + 7) + (n - 1) * 16 + 11; };

  // play_tune ($7E17): plays the tune at HL with the interrupts off, to its 0. Each byte: bit 0 a
  // pause first, bits 1-3 the note (its two bytes in the table at $7E07, and the border's colour),
  // bits 4-7 the length. The edges of a note: (the first byte x the length, the 16-bit sum, with the
  // carry of its last addition) shifted right; the delay between them the second byte. D (the high
  // byte of the sum's addend) is 0 after a pause and otherwise as it came. Ends with the border 1.
  sound(0x7E17, 'play_tune', r => {
    const R = regs(r);
    let hl = R.h << 8 | R.l, b = R.b, c = R.c, d = R.d, e = R.e;
    P.T += 4;                                             // DI
    for (;;) {
      let a = M[hl]; hl = (hl + 1) & 0xFFFF;
      P.T += 7 + 6 + 4;                                   // LD A,(HL); INC HL; AND A
      if (!a) {
        P.T += 7 + 4 + 11; out(1); P.T += 4 + 10;         // JR NZ; INC A; OUT; EI; RET
        return { a: 1, b, c, d, e, h: hl >> 8, l: hl & 255, zf: false, cf: false, sf: false, pf: false };
      }
      P.T += 12 + 11 + 4 + 4;                             // JR NZ; PUSH HL; LD B,A; RRCA
      b = a;
      if (a & 1) { P.T += 7 + 10 + pause(0x0F); d = 0; e = 0; } else P.T += 12;
      c = (a >> 1) & 7;                                   // the note, and the border
      const t = 0x7E00 | (c * 2 + 7);
      const n = (a >> 4) || 256;                          // the length (0 is 256 turns)
      e = M[t]; const delay = M[t + 1];
      P.T += 7 + 4 + 4 + 7 + 4 + 7 + 4 + 16 + 7 + 4 + 7 + 4 + 7 + 10;
      const de = d << 8 | e;
      const before = (de * (n - 1)) % 65536, sum = before + de;
      const carry = sum > 0xFFFF ? 1 : 0;
      P.T += n * 11 + djnz(n & 255);
      b = 0;
      let count = (carry << 15) | ((sum & 0xFFFF) >> 1);
      P.T += 8 + 8 + 4;                                   // RR H; RR L; LD E,A
      e = delay;
      const turn = 4 + 11 + 7 + 4 + 4 + djnz(e) + 6 + 4 + 4;
      do {
        P.T += 4 + 11; out(c); c ^= 0x10;                 // LD A,C; OUT
        count = (count - 1) & 0xFFFF;
        P.T += turn - 15 + (count ? 12 : 7);
      } while (count);
      P.T += 10 + 10;                                     // POP HL; JP
    }
  });
  // play_opening_tune ($7E86): the opening tune, and HL = 0 (the high score at power on).
  sound(0x7E86, 'play_opening_tune', r => {
    P.T += 10 + 17;
    const o = regs(P.play_tune(give(regs(r), { h: 0x7E, l: 0x61 })));
    P.T += 10 + 10;
    return Object.assign(o, { h: 0, l: 0 });
  });
  // play_term_tune ($7E90): the opening tune again, when a term begins.
  sound(0x7E90, 'play_term_tune', r => {
    P.T += 10 + 10;
    return P.play_tune(give(regs(r), { h: 0x7E, l: 0x61 }));
  });
  // play_shields_tune ($7E96): the first phrase of "Au clair de la lune" twice, then its end.
  sound(0x7E96, 'play_shields_tune', r => {
    const R = regs(r);
    P.T += 17; take(R, P.play_au_clair(give(R)));
    P.T += 17; take(R, P.play_au_clair(give(R)));
    P.T += 10 + 10;
    return P.play_tune(give(R, { h: 0x7E, l: 0xBE }));
  });
  // play_au_clair ($7EA2): the tune at $7EB2, and a pause.
  sound(0x7EA2, 'play_au_clair', r => {
    P.T += 10 + 17;
    const o = regs(P.play_tune(give(regs(r), { h: 0x7E, l: 0xB2 })));
    P.T += 10 + pause(0x3C) + 10;
    return Object.assign(o, { d: 0, e: 0, zf: true, sf: false, pf: false });
  });
  // end_speech ($7ED6): closes a speech bubble that is open ($7F65), redraws, and returns the high
  // score in HL.
  P.def(0x7ED6, 'end_speech', r => {
    const R = regs(r);
    R.a = M[0x7F65]; Object.assign(R, logic(R.a));
    if (R.a) take(R, P.close_bubble(give(R)));
    take(R, P.redraw_marked(give(R)));
    const v = P.w(0x7FC2);
    R.h = v >> 8; R.l = v & 255;
    return R;
  });

  // ---- the cast screen's helpers ($ADE8-$B5FD) ---------------------------------------------------
  // shift_text_line ($ADE8): shifts the 8 pixel lines of the text line at $5B00 one pixel left,
  // from the bottom line up, bringing in bit 0 of A on the bottom line, bit 1 on the next and so on
  // (A rotated right before each line, so that it ends as it came). Uses the other register set.
  P.def(0xADE8, 'shift_text_line', r => {
    let a = regs(r).a, cf = false;
    for (let line = 7; line >= 0; line--) {
      cf = !!(a & 1); a = (a >> 1) | (cf ? 0x80 : 0);
      for (let x = 31; x >= 0; x--) {
        const p = 0x5B00 | line << 5 | x, v = M[p];
        M[p] = (v << 1 | (cf ? 1 : 0)) & 255; cf = !!(v & 0x80);
      }
    }
    return { a, bc_: 0, hl_: 0x5AFF, cf, zf: true, sf: false, pf: false };
  });
  // text_into_line ($AEE8): renders the text at DE, to its 0, into the text line: each character's
  // columns from the font ($D900 the widths, the columns in the pages after), then a blank column.
  // C counts down the columns used. Returns DE after the 0, C, A = 0.
  P.def(0xAEE8, 'text_into_line', r => {
    const R = regs(r);
    let de = R.d << 8 | R.e, c = R.c, b = R.b, h = R.h, l = R.l, alt = null;
    for (;;) {
      const a = M[de]; de = (de + 1) & 0xFFFF;
      if (!a) break;
      l = a; h = 0xD9; b = M[0xD900 | l];
      do {
        h = (h + 1) & 255;
        alt = P.shift_text_line({ a: M[h << 8 | l] });
        c = (c - 1) & 255; b = (b - 1) & 255;
      } while (b);
      c = (c - 1) & 255;
      alt = P.shift_text_line({ a: 0 });
    }
    const o = { a: 0, b, c, d: de >> 8, e: de & 255, h, l, zf: true, cf: false, sf: false, pf: true };
    if (alt) { o.bc_ = alt.bc_; o.hl_ = alt.hl_; }
    return o;
  });
  // cast_sprite_page ($AF77): the cast member's page for the walk ($B5EC, the operand of LD H at
  // $B5EB): H, or $A4 for a teacher's state (A at $C8 or more); then his state A and row $A4.
  P.def(0xAF77, 'cast_sprite_page', r => {
    const R = regs(r);
    R.d = 0xB5; R.e = 0xEC; Object.assign(R, cp(R.a, 0xC8));
    return P.cast_set_page(give(R));
  });
  // print_centred ($AFE8): prints the text at HL centred on the screen line at DE: clears the text
  // line and renders the text into it ($B272), then copies its 8 lines of 32 bytes to the screen.
  P.def(0xAFE8, 'print_centred', r => {
    const R = regs(r);
    const text = R.h << 8 | R.l, scr = R.d << 8 | R.e;
    take(R, P.clear_text_line(give(R, { d: text >> 8, e: text & 255, h: scr >> 8, l: scr & 255 })));
    let src = 0x5B00, line = scr, b = R.b;
    for (;;) {
      let n = (b << 8 | 0x20), d = line;                  // LD C,$20 with B as it is: LDIR
      while (n--) { M[d] = M[src]; src = (src + 1) & 0xFFFF; d = (d + 1) & 0xFFFF; }
      b = 0;
      line = (line + 0x100) & 0xFFFF;
      if (!(src & 0x200)) break;
    }
    return Object.assign(R, { b: 0, c: 0, d: line >> 8, e: line & 255, h: src >> 8, l: src & 255, zf: true, sf: false, pf: true });
  });
  // cast_name_offset ($B072): L = $80 + 14 x (8 - B), the cast member's name at $D9xx.
  P.def(0xB072, 'cast_name_offset', r => {
    const b = regs(r).b, n = (8 - b) & 255, t = (n * 14) & 255, s = t + 0x80, a = s & 255;
    return { a, c: n, l: a, zf: a === 0, cf: s > 255, sf: !!(a & 0x80), pf: !!((t ^ a) & (0x80 ^ a) & 0x80) };
  });
  // cast_show_member ($B0E8): cast member 8 - B: his title from $B868 - B x $100 at $40E0, his
  // name ($B1E8), and his walk on ($B2E8). Returns HL at his name.
  P.def(0xB0E8, 'cast_show_member', r => {
    const R = regs(r);
    const b = R.b, c = R.c;
    take(R, P.print_centred(give(R, { h: (0xB8 - b) & 255, l: 0x68, d: 0x40, e: 0xE0 })));
    R.b = b; R.c = c;
    take(R, P.cast_name_offset(give(R)));
    R.h = 0xD9;
    const name = R.l;                                     // PUSH HL: taken back at $B3F4
    take(R, P.cast_show_name(give(R)));
    R.h = 0xD9; R.l = name;
    return R;
  });
  // cast_set_page ($B175): part of $AF77: with NC the page $A4; the page into ($DE); then $B47A.
  P.def(0xB175, 'cast_set_page', r => {
    const R = regs(r);
    if (!R.cf) R.h = 0xA4;
    M[R.d << 8 | R.e] = R.h;
    return P.cast_place(give(R));
  });
  // cast_show_name ($B1E8): prints the name at HL at $5020, the empty text at $B477 at $50A0
  // (clearing that line), and has the member walk on in his state ($B2E8). Entered (by a jump from
  // $B0FC) with HL on the stack too, which $B3F4 takes back: HL is returned as it came.
  P.def(0xB1E8, 'cast_show_name', r => {
    const R = regs(r);
    const name = R.h << 8 | R.l, b = R.b, c = R.c;
    take(R, P.print_centred(give(R, { d: 0x50, e: 0x20 })));
    take(R, P.print_at_50A0(give(R, { h: 0xB4, l: 0x77 })));
    Object.assign(R, { h: 0x98, l: 0x60, b, c, a: b });
    take(R, P.cast_state(give(R)));
    R.h = name >> 8; R.l = name & 255;
    return R;
  });
  // clear_text_line ($B272): clears the text line $5B00-$5BFF and renders the text at DE centred
  // in it ($B371).
  P.def(0xB272, 'clear_text_line', r => {
    const R = regs(r);
    M.fill(0, 0x5B00, 0x5C00);
    Object.assign(R, { a: 0, h: 0x5B, l: 0, c: 0xFE });
    return P.render_centred(give(R));
  });
  // cast_state ($B2E8): the state the cast member B walks in: B of 5 or more, ((B + 4) AND $0B) x 2;
  // below, ((5 - B) AND 3) + $19; times 8 (rotated left three times). Then $B3E8.
  P.def(0xB2E8, 'cast_state', r => {
    const R = regs(r);
    let a = (R.a - 5) & 255;
    if (R.a >= 5) a = ((((a + 9) & 255) & 0x0B) * 2) & 255;
    else a = ((-a & 255) & 3) + 0x19;
    R.a = ((a << 3) | (a >> 5)) & 255; R.cf = !!(a & 0x20);
    return P.cast_walk_on(give(R));
  });
  // render_centred ($B371): renders the text at DE into the text line ($AEE8) and shifts it right
  // ... on by half the columns left (C), and one more: the text centred.
  P.def(0xB371, 'render_centred', r => {
    const R = regs(r);
    take(R, P.text_into_line(give(R)));
    let c = ((R.c >> 1) + 1) & 255;
    do { take(R, P.shift_text_line({ a: 0 })); c = (c - 1) & 255; } while (c);
    return Object.assign(R, { a: 0, c: 0, zf: true, sf: false, pf: false });
  });
  // cast_walk_on ($B3E8): puts the cast member in state A at row $A4, column 3 ($AF77) and walks him
  // on ($B5E8). Keeps BC. Its POP HL takes the word $B0FB left on the stack, which cast_show_name
  // gives back as HL.
  P.def(0xB3E8, 'cast_walk_on', r => {
    const R = regs(r);
    const b = R.b, c = R.c;
    take(R, P.cast_sprite_page(give(R)));
    R.l = (R.l + 1) & 255; M[R.h << 8 | R.l] = 3;
    take(R, P.cast_walk(give(R)));
    R.b = b; R.c = c;
    return R;
  });
  // print_press_c ($B3F6): "PRESS'C'TO CHANGE NAME" ($AE68) at $50A0.
  P.def(0xB3F6, 'print_press_c', r => P.print_at_50A0(give(regs(r), { h: 0xAE, l: 0x68 })));
  // print_at_50A0 ($B3F9): the text at HL centred at $50A0.
  P.def(0xB3F9, 'print_at_50A0', r => P.print_centred(give(regs(r), { d: 0x50, e: 0xA0 })));
  // cast_place ($B47A): state A and row $A4 into the buffer at HL; returns HL + 1.
  P.def(0xB47A, 'cast_place', r => {
    const R = regs(r);
    M[R.h << 8 | R.l] = R.a; R.l = (R.l + 1) & 255; M[R.h << 8 | R.l] = 0xA4;
    return R;
  });
  // cast_step ($B4E8): the next of the cast member's four walking frames, a column on with every
  // other one; then the screen redrawn ($6992).
  P.def(0xB4E8, 'cast_step', r => {
    const R = regs(r);
    take(R, P.update_character(give(R)));
    let a = (R.a + 1) & 255;
    R.c = a;
    if (!(a & 1)) {
      R.e = (R.e + 1) & 255;
      if (!(a & 3)) a = (a - 4) & 255;
    }
    R.a = a;
    take(R, P.set_character_state(give(R)));
    return take(R, P.redraw_marked(give(R)));
  });
  // cast_walk ($B5E8): 38 steps ($B4E8) in the page at $B5EC, each with a buzz ($FE40) and a pause.
  P.def(0xB5E8, 'cast_walk', r => {
    const R = regs(r);
    const c0 = R.c;
    let turns = 0;
    for (let n = 0x26; n; n--) {
      R.b = n; R.c = c0;
      R.h = M[0xB5EC];
      take(R, P.cast_step(give(R)));
      take(R, P.buzz(give(R)));
      turns += (R.b || 256) + 99 * 256;                   // the pause: DJNZ from B, then 99 more from 0
      R.b = 0; R.c = 0;
    }
    P.N.cast_walk = (P.N.cast_walk || 0) + turns;
    return Object.assign(R, { b: 0, c: c0, zf: true, sf: false, pf: false });
  });

  // ---- sound effects ---------------------------------------------------------------------------
  // the eight edges of buzz and click ($FE43), the border from a, with a delay of $C0
  const edges = a => {
    P.T += 7;                                             // LD C,8
    for (let i = 0; i < 8; i++) {
      a ^= 0x10; P.T += 7 + 11; out(a);
      P.T += 7 + djnz(0xC0) + 4 + (i < 7 ? 12 : 7);
    }
    return a;
  };
  // sweep ($FE62): D edges (0 is 256), A XOR L each time, the delay E growing by H after each; ends
  // with the border 1.
  const sweepFrom = (a, h, l, d, e) => {
    let cf = false;
    do {
      a ^= l; P.T += 4 + 11; out(a);
      P.T += 4 + djnz(e);
      const s = e + h; cf = s > 255; e = s & 255;
      P.T += 4 * 5;
      d = (d - 1) & 255; P.T += 4 + (d ? 12 : 7);
    } while (d);
    P.T += 7 + 11; out(1); P.T += 10;
    return { a: 1, b: a, d: 0, e, h, l, cf, zf: true, sf: false, pf: false };
  };
  // shield_sound ($E4EC): a shield hit: the sweep with HL $FE17, DE $4000, A 1, 16 times, with the
  // interrupts off.
  sound(0xE4EC, 'shield_sound', () => {
    P.T += 4 + 7;
    let o;
    for (let c = 0x10; c; c--) {
      P.T += 10 + 7 + 10 + 17;
      o = sweepFrom(1, 0xFE, 0x17, 0x40, 0);
      P.T += 4 + (c > 1 ? 12 : 7);
    }
    P.T += 4 + 10;
    return Object.assign(o, { c: 0 });
  });
  // hit_sound ($EAE0): two buzzes and the border back to blue.
  sound(0xEAE0, 'hit_sound', r => {
    P.T += 17; P.buzz(r);
    P.T += 17; const o = P.buzz(r);
    P.T += 7 + 11; out(1); P.T += 10;
    return Object.assign({}, o, { a: 1 });
  });
  // jump_sound ($EAEB): meant as a sweep with HL $0310, DE $3260 and A 1, but the CALL is to $F562,
  // not $FE62: eric_on_a_boy runs with H = $03 (so the row and column it looks under are the ROM's
  // bytes at $0361 and $0362); then a click ($FE52).
  sound(0xEAEB, 'jump_sound', r => {
    const R = regs(r);
    Object.assign(R, { h: 0x03, l: 0x10, d: 0x32, e: 0x60, a: 1 });
    P.T += 10 + 10 + 7 + 17;
    take(R, P.eric_jumping_F562(give(R)));
    P.T += 10;
    return take(R, P.click(give(R)));
  });
  // buzz ($FE40): eight edges, the border yellow. Keeps BC.
  sound(0xFE40, 'buzz', () => {
    P.T += 11 + 7;
    const a = edges(6);
    P.T += 10 + 10;
    return { a, zf: true, sf: false, pf: false };
  });
  // click ($FE52): the same, the border blue.
  sound(0xFE52, 'click', () => {
    P.T += 11 + 7 + 12;
    const a = edges(1);
    P.T += 10 + 10;
    return { a, zf: true, sf: false, pf: false };
  });
  // knocked_sound ($FE57): when A is $27, the sweep with HL $0113, DE 0, A 2.
  sound(0xFE57, 'knocked_sound', r => {
    const a = regs(r).a;
    P.T += 7;
    if (a !== 0x27) { P.T += 11; return cp(a, 0x27); }
    P.T += 5 + 10 + 10 + 7;
    return sweepFrom(2, 0x01, 0x13, 0, 0);
  });
  // sweep ($FE62)
  sound(0xFE62, 'sweep', r => {
    const R = regs(r);
    return sweepFrom(R.a, R.h, R.l, R.d, R.e);
  });
  // pellet_sound ($FE75): the sweep with HL $F812, DE $8000, A 4.
  sound(0xFE75, 'pellet_sound', () => {
    P.T += 10 + 10 + 7 + 12;
    return sweepFrom(4, 0xF8, 0x12, 0x80, 0);
  });

  // ---- the lesson its own teacher teaches ($F300-$F41E) -----------------------------------------
  // teach_lesson ($F300), from cmd_teach and again each move (the command's address $F300): once
  // Einstein is seated, Eric absent ($F305) or present ($F32C).
  P.def(0xF300, 'teach_lesson', r => {
    const R = regs(r);
    const o = callR('wait_for_einstein_seated', R, 0xF303); if (o) return o;
    if (R.zf) return lessonF32C(R);
    return P.lesson_eric_absent(give(R));
  });
  // lesson_eric_absent ($F305): "Please Sir - I cannot tell a lie . . . ERIC is not here" ($F103).
  P.def(0xF305, 'lesson_eric_absent', r => {
    const R = regs(r);
    R.b = 0xF1; R.c = 0x03;
    const o = callR('einstein_says', R, 0xF30B); if (o) return o;
    return P.lesson_eric_absent_F30B(give(R));
  });
  // $F30B: the teacher may punish the tale ($7CE0), then sets reading ($7CFC).
  P.def(0xF30B, 'lesson_eric_absent_F30B', r => {
    const R = regs(r);
    take(R, P.tales_punished(give(R)));
    const o = callR('set_homework', R, 0xF311); if (o) return o;
    return P.lesson_eric_absent_F311(give(R));
  });
  // $F311: Eric still away: signal 7 of $7FC8 raised and he is fetched ($7C7B); back: lines, reason
  // 11 if he had been fetched (bit 7 of $7FC8), else 10.
  P.def(0xF311, 'lesson_eric_absent_F311', r => {
    const R = regs(r);
    take(R, P.eric_in_lesson_room(give(R)));
    R.a = M[0x7FC8];
    if (!R.zf) { R.a |= 0x80; M[0x7FC8] = R.a; return P.fetch_eric(give(R)); }
    R.cf = !!(R.a & 0x80); R.a = (R.a << 1 | (R.cf ? 1 : 0)) & 255;
    R.b = R.cf ? 0x0B : 0x0A; R.a = 0xAC;
    take(R, P.lines_from_teacher(give(R)));
    return lessonF32C(R);
  });
  // $F32C: signals 6 and 7 of $7FC8 raised, then $F334.
  const lessonF32C = R => {
    R.a = M[0x7FC8] | 0xC0; M[0x7FC8] = R.a;
    return P.lesson_eric_absent_F334(give(R, logic(R.a)));
  };
  // $F334: Eric in the room: 226 times in 256 the board ($F35E), else Einstein's "ERIC hit me".
  P.def(0xF334, 'lesson_eric_absent_F334', r => {
    const R = regs(r);
    const o = callR('wait_for_einstein_seated', R, 0xF337); if (o) return o;
    if (!R.zf) return P.lesson_eric_absent(give(R));
    take(R, P.random(give(R)));
    if (R.a < 0xE2) return P.lesson_board(give(R, cp(R.a, 0xE2)));
    R.b = 0xF0; R.c = 0xF9;
    return P.lesson_hit_me(give(R, cp(R.a, 0xF9)));
  });
  // lesson_hit_me ($F349): Einstein says the message BC ($F0F9, "ERIC hit me").
  P.def(0xF349, 'lesson_hit_me', r => {
    const R = regs(r);
    const o = callR('einstein_says', R, 0xF34C); if (o) return o;
    return P.lesson_hit_me_F34C(give(R));
  });
  // $F34C: unless the teacher punishes the tale, Eric gets lines, reason 8.
  P.def(0xF34C, 'lesson_hit_me_F34C', r => {
    const R = regs(r);
    take(R, P.tales_punished(give(R)));
    R.l = (R.l + 1) & 255;
    if (!R.l) { R.b = 8; R.a = 0xAC; take(R, P.lines_from_teacher(give(R, { zf: true }))); }
    return P.lesson_board_check(give(R));
  });
  // lesson_board_check ($F359): Eric still there, then the board.
  P.def(0xF359, 'lesson_board_check', r => {
    const R = regs(r);
    const o = callR('wait_for_einstein_seated', R, 0xF35C); if (o) return o;
    if (!R.zf) return P.lesson_eric_absent(give(R));
    return P.lesson_board(give(R));
  });
  // lesson_board ($F35E): in the map room (top floor, column $3A on) no board ($F3D3). If Boy
  // Wander, Angelface, Einstein or Eric wrote on the nearest board, Einstein tells ($F112): of Boy
  // Wander by name 200 times in 256, otherwise Eric.
  P.def(0xF35E, 'lesson_board', r => {
    const R = regs(r);
    take(R, P.nearest_board(give(R)));
    R.c = R.a;
    if (R.a === 0xEC) {
      R.l = (R.l + 1) & 255; R.a = M[R.h << 8 | R.l];
      if (R.a >= 0x3A) return P.lesson_questions_or_reading(give(R, cp(R.a, 0x3A)));
    }
    R.c = (R.c + 1) & 255; R.b = 0x7F; R.a = M[0x7F00 | R.c];
    if (R.a >= 0xA7) {
      if (R.a === 0xA7) { take(R, P.random(give(R))); R.a = R.a < 0xC8 ? 0x11 : 0x10; } else R.a = 0x10;
      M[0xF113] = R.a; R.b = 0xF1; R.c = 0x12;
      const o = callR('einstein_says', R, 0xF38C); if (o) return o;
      return P.lesson_board_F38C(give(R));
    }
    return lessonF3A1(R);
  });
  // $F38C: unless the tale is punished, lines for the one named, reason 12.
  P.def(0xF38C, 'lesson_board_F38C', r => {
    const R = regs(r);
    take(R, P.tales_punished(give(R)));
    R.l = (R.l + 1) & 255;
    if (!R.l) {
      R.cf = !!(M[0xF113] & 1); R.a = R.cf ? 0xA7 : 0xAC; R.b = 0x0C;
      take(R, P.lines_from_teacher(give(R)));
    }
    return lessonF3A1(R);
  });
  // $F3A1: the teacher wipes the board ($71DC)
  const lessonF3A1 = R => {
    R.b = 0x71; R.c = 0xDC;
    const o = callR('start_subcommand', R, 0xF3A7); if (o) return o;
    return P.lesson_board_F3A7(give(R));
  };
  // $F3A7: walks 3 columns on ($633C)
  P.def(0xF3A7, 'lesson_board_F3A7', r => {
    const R = regs(r);
    const p = R.h << 8;
    R.a = (M[p | 0x62] + 3) & 255; M[p | 0x6B] = R.a; M[p | 0x6C] = R.a; R.l = 0x6C;
    R.b = 0x63; R.c = 0x3C;
    const o = callR('start_subcommand', R, 0xF3B7); if (o) return o;
    return P.lesson_board_F3B7(give(R));
  });
  // $F3B7: 76 times in 256 writes on the board ($7264)
  P.def(0xF3B7, 'lesson_board_F3B7', r => {
    const R = regs(r);
    take(R, P.random(give(R)));
    if (R.a < 0xB4) return P.lesson_questions_or_reading(give(R, cp(R.a, 0xB4)));
    R.b = 0x72; R.c = 0x64;
    const o = callR('start_subcommand', R, 0xF3C4); if (o) return o;
    return P.lesson_board_F3C4(give(R));
  });
  // $F3C4: then 96 times in 256 sets the essay ($F2D6) and the class reads
  P.def(0xF3C4, 'lesson_board_F3C4', r => {
    const R = regs(r);
    take(R, P.random(give(R)));
    if (R.a < 0xA0) return P.lesson_questions_or_reading(give(R, cp(R.a, 0xA0)));
    R.b = 0xF2; R.c = 0xD6;
    const o = callR('say_message', R, 0xF3D1); if (o) return o;
    return P.lesson_board_F3D1(give(R));
  });
  P.def(0xF3D1, 'lesson_board_F3D1', r => P.lesson_questions_or_reading_F3DD(r));
  // lesson_questions_or_reading ($F3D3): 240 times in 256 questions ($F400), else reading.
  P.def(0xF3D3, 'lesson_questions_or_reading', r => {
    const R = regs(r);
    take(R, P.random(give(R)));
    Object.assign(R, cp(R.a, 0xF0));
    if (R.cf) return P.lesson_questions(give(R));
    const o = callR('set_homework', R, 0xF3DD); if (o) return o;
    return P.lesson_questions_or_reading_F3DD(give(R));
  });
  // $F3DD: while Eric stays, the teacher paces 3 columns to and fro ($633C)
  P.def(0xF3DD, 'lesson_questions_or_reading_F3DD', r => {
    const R = regs(r);
    const o = callR('wait_for_einstein_seated', R, 0xF3E0); if (o) return o;
    if (!R.zf) return P.lesson_eric_absent(give(R));
    const p = R.h << 8;
    R.a = M[p | 0x62] ^ 3; M[p | 0x6B] = R.a; M[p | 0x6C] = R.a; R.l = 0x6C;
    R.b = 0x63; R.c = 0x3C;
    const o2 = callR('start_subcommand', R, 0xF3F3); if (o2) return o2;
    return P.lesson_questions_or_reading_F3F3(give(R));
  });
  P.def(0xF3F3, 'lesson_questions_or_reading_F3F3', r => P.lesson_questions_or_reading_F3DD(r));
  // lesson_questions ($F400): the command's address moved to page $F4 (offset $64), so that the
  // resume points below are in that page.
  P.def(0xF400, 'lesson_questions', r => {
    const R = regs(r);
    M[R.h << 8 | 0x64] = 0xF4; R.l = 0x64;
    return P.lesson_questions_F404(give(R));
  });
  // $F404: Eric gone: the address back to page $F3 and $F305; otherwise a question ($7A32) said
  // ($7986), and Einstein's answer awaited ($7CB6).
  P.def(0xF404, 'lesson_questions_F404', r => {
    const R = regs(r);
    const o = callR('wait_for_einstein_seated', R, 0xF407); if (o) return o;
    if (!R.zf) { M[R.h << 8 | 0x64] = 0xF3; R.l = 0x64; return P.lesson_eric_absent(give(R)); }
    take(R, P.ask_question(give(R)));
    R.b = 0x79; R.c = 0x86;
    const o2 = callR('start_subcommand', R, 0xF419); if (o2) return o2;
    return P.lesson_questions_F419(give(R));
  });
  P.def(0xF419, 'lesson_questions_F419', r => {
    const R = regs(r);
    [R.d, R.e, R.h, R.l] = [R.h, R.l, R.d, R.e];         // EX DE,HL
    const o = callR('wait_for_einstein', R, 0xF41D); if (o) return o;
    return P.lesson_questions_F41D(give(R));
  });
  P.def(0xF41D, 'lesson_questions_F41D', r => P.lesson_questions_F404(r));

  // ---- Eric's actions --------------------------------------------------------------------------
  // the count of Eric's action $7FF6 down by one: HL at it
  const countDown = R => {
    const n = (M[0x7FF6] - 1) & 255;
    M[0x7FF6] = n; R.h = 0x7F; R.l = 0xF6;
    R.zf = n === 0; R.sf = !!(n & 0x80); R.pf = n === 0x7F;
    return n;
  };
  // eric_firing ($F41F): as $7FF6 counts down from $18: at $12 the catapult up ($7041), at 6 down
  // ($706B), at $0C the pellet launched ($7057, page $AB) with its sound ($FE75), and lines, reason
  // 13, from a teacher who sees ($F456); at 0 Eric is put back ($F425).
  P.def(0xF41F, 'eric_firing', r => {
    const R = regs(r);
    const n = countDown(R);
    if (!n) return P.eric_action_done(give(R));
    R.a = n; R.h = 0xAC;
    if (n === 0x12) return P.state_plus_one(give(R, cp(n, 0x12)));
    if (n === 0x06) return P.state_minus_one(give(R, cp(n, 0x06)));
    Object.assign(R, cp(n, 0x0C));
    if (n !== 0x0C) return R;
    R.a = M[0xAC60] | 0x7F; R.d = M[0xAC61]; R.e = M[0xAC62]; R.l = 0x62; R.h = 0xAB;
    Object.assign(R, logic(R.a));
    take(R, P.launch_pellet(give(R)));
    take(R, P.pellet_sound(give(R)));
    R.b = 0x0D;
    return P.eric_seen_misbehaving(give(R));
  });
  // eric_action_done ($F425): Eric's status $7FFB cleared and his state from before the action
  // ($AC66) put back.
  P.def(0xF425, 'eric_action_done', r => {
    const R = regs(r);
    R.a = 0; M[0x7FFB] = 0; R.h = 0xAC;
    take(R, P.update_character(give(R)));
    R.l = 0x66; R.a = M[0xAC66];
    return P.set_character_state(give(R));
  });
  // eric_seen_misbehaving ($F456): lines for Eric, reason B, when a teacher sees him ($6E3C), from
  // that teacher (his page in H') at his place. NC when none sees.
  P.def(0xF456, 'eric_seen_misbehaving', r => {
    const R = regs(r);
    R.h = 0xAC;
    const b = R.b, c = R.c;
    take(R, P.teacher_sees(give(R)));
    R.b = b; R.c = c;
    if (!R.cf) return R;
    const t = (R.hl_ >> 8) & 255, d = M[t << 8 | 0x61], e = M[t << 8 | 0x62];
    R.hl_ = t << 8 | 0x62; R.de_ = d << 8 | e;
    R.d = d; R.e = e; R.a = R.h;
    return P.give_lines(give(R));
  });
  // key_fire ($F46E): when Eric's pellet is not flying (bit 7 of $AB62), firing starts: status 1,
  // count $18, state + 8.
  P.def(0xF46E, 'key_fire', r => {
    const R = regs(r);
    const v = M[0xAB62];
    R.cf = !!(v & 0x80); R.a = (v << 1 | v >> 7) & 255;
    if (!R.cf) return R;
    Object.assign(R, { b: 8, c: 1, a: 0x18 });
    return P.eric_start_action(give(R));
  });
  // eric_start_action ($F478): unless Eric sits (bit 7 of $7FFB), his status C, the count $7FF6 at
  // A, his state kept at $AC66 and the new one his facing + B.
  P.def(0xF478, 'eric_start_action', r => {
    const R = regs(r);
    R.h = 0x7F; R.l = 0xFB;
    R.zf = !(M[0x7FFB] & 0x80);
    if (!R.zf) return R;
    M[0x7FFB] = R.c; R.l = 0xF6; M[0x7FF6] = R.a;
    const b = R.b, c = R.c;
    R.h = 0xAC;
    take(R, P.update_character(give(R)));
    R.b = b; R.c = c;
    R.l = 0x66; M[0xAC66] = R.a;
    R.a = ((R.a & 0x80) + R.b) & 255;
    return P.set_character_state(give(R));
  });
  // key_hit ($F492): a punch: status 2, count $12, state + $0A.
  P.def(0xF492, 'key_hit', r => P.eric_start_action(give(regs(r), { b: 0x0A, c: 0x02, a: 0x12 })));
  // key_jump ($F499): on a floor, a jump: status 4, count $10, state + $0C.
  P.def(0xF499, 'key_jump', r => {
    const R = regs(r);
    take(R, P.on_a_floor(give(R)));
    if (!R.zf) return R;
    return P.eric_start_action(give(R, { b: 0x0C, c: 0x04, a: 0x10 }));
  });
  // eric_hitting ($F4A4): as $7FF6 counts down from $12: at $0C the fist out ($7041), at $0B it
  // lands ($6F99): 3 points for hitting Angelface ($A8), the sound ($EAE0), and lines, reason 14,
  // from a teacher who sees; at 0 Eric is put back.
  P.def(0xF4A4, 'eric_hitting', r => {
    const R = regs(r);
    const n = countDown(R);
    if (!n) return P.eric_action_done(give(R));
    R.a = n; R.h = 0xAC;
    if (n === 0x0C) return P.state_plus_one(give(R, cp(n, 0x0C)));
    Object.assign(R, cp(n, 0x0B));
    if (n !== 0x0B) return R;
    take(R, P.punch_lands(give(R)));
    R.a = R.h; Object.assign(R, cp(R.h, 0xA3));
    if (R.h !== 0xA3) {
      Object.assign(R, cp(R.h, 0xA8));
      const hit = R.h === 0xA8;
      R.a = 3;
      if (hit) take(R, P.add_score(give(R)));
    }
    take(R, P.hit_sound(give(R)));
    R.b = 0x0E;
    return P.eric_seen_misbehaving(give(R));
  });
  // screen_attr_of ($F4D2): the attribute address in HL of skool row D, column E (bit 7 ignored),
  // with NC when it is in view; carry when not.
  P.def(0xF4D2, 'screen_attr_of', r => {
    const R = regs(r);
    const x = R.e & 0x7F, v = M[0x7F00];
    let a = (x - v) & 255;
    if (x < v) return { a, h: 0x7F, l: 0, cf: true, zf: false, sf: !!(a & 0x80) };
    if (a >= 0x20) return { a, h: 0x7F, l: 0, cf: true, zf: a === 0x20, sf: !!((a - 0x20) & 0x80) };
    const l0 = a;
    a = (R.d - 0x98) & 255;
    a = ((a >> 3) | (a << 5)) & 255;
    const h0 = a;
    const l = ((a & 0xE0) + l0) & 255, h = ((h0 & 3) + 0x58) & 255;
    return { a: h, h, l, cf: false, zf: false, sf: false, pf: false };
  });
  // set_and_print_score ($F4F1): HL as the score $7FC4, printed at $51BC ($76C8).
  P.def(0xF4F1, 'set_and_print_score', r => {
    const R = regs(r);
    M[0x7FC4] = R.l; M[0x7FC5] = R.h;
    R.d = 0x51; R.e = 0xBC;
    return P.print_number(give(R));
  });
  // bubble_tail ($F4FA): the bottom line of the bubble's tiles $F8-$FF in the three tile sets
  // (pages $87, $8F, $97: $7E), with the tail ($81) at tile $F8 + (E AND 7); then $72D2.
  P.def(0xF4FA, 'bubble_tail', r => {
    const R = regs(r);
    const e = ((R.e & 7) + 0xF8) & 255;
    for (const page of [0x87, 0x8F, 0x97]) for (let l = 0xF8; l <= 0xFF; l++) M[page << 8 | l] = l === e ? 0x81 : 0x7E;
    Object.assign(R, { a: e, e, b: 0, c: 0, h: 0x97, l: 0, zf: true, sf: false, pf: false });
    return take(R, P.mark_bubble_cells(give(R)));
  });
  // eric_jump_up ($F51E): up a row with the arm raised (state + 1); what the hand reaches, the cell
  // above his head (and two columns on when he faces right), goes to $F726.
  P.def(0xF51E, 'eric_jump_up', r => {
    const R = regs(r);
    take(R, P.update_character(give(R)));
    R.a = (R.a + 1) & 255; R.d = (R.d - 1) & 255; R.b = R.d; R.c = R.e;
    if (R.a & 0x80) R.c = (R.c + 2) & 255;
    const b = R.b, c = R.c;
    take(R, P.set_character_state(give(R)));
    R.d = b; R.e = c;
    return P.jump_reach(give(R));
  });
  // eric_jumping ($F533): as $7FF6 counts down from $10 ($F53B).
  P.def(0xF533, 'eric_jumping', r => {
    const R = regs(r);
    const n = countDown(R);
    if (!n) return P.eric_action_done(give(R));
    R.a = n;
    return P.eric_jumping_F53B(give(R));
  });
  // $F53B, also for a jump from a boy ($F5B1): the count A: $0E the sound ($EAEB); $0D up a row
  // ($F51E); $0C lines, reason 15, from a teacher who sees; 9 the arm down ($706B); 6 a boy lying
  // under him ($F563); 3 down a row; more than 6, the counts from $80 ($F5AB).
  P.def(0xF53B, 'eric_jumping_F53B', r => {
    const R = regs(r);
    const a = R.a;
    R.b = 0x0F;
    if (a === 0x0C) return P.eric_seen_misbehaving(give(R, cp(a, 0x0C)));
    R.h = 0xAC;
    if (a === 0x0D) return P.eric_jump_up(give(R, cp(a, 0x0D)));
    if (a === 0x0E) return P.jump_sound(give(R, cp(a, 0x0E)));
    if (a === 0x09) return P.state_minus_one(give(R, cp(a, 0x09)));
    if (a === 0x03) {
      take(R, P.update_character(give(R, cp(a, 0x03))));
      R.d = (R.d + 1) & 255;
      return P.set_character_state(give(R));
    }
    Object.assign(R, cp(a, 0x06));
    if (a < 6) return R;
    if (a > 6) return P.eric_on_a_boy_count(give(R));
    return P.eric_on_a_boy(give(R));
  });
  // $F562, the operand of the JR at $F561 (LD C,B), called by jump_sound: then eric_on_a_boy.
  P.def(0xF562, 'eric_jumping_F562', r => {
    const R = regs(r);
    R.c = R.b;
    return P.eric_on_a_boy(give(R));
  });
  // eric_on_a_boy ($F563): a boy knocked down under the character in page H (row + 1, a column
  // either side): the little boys ($98-$A2), then Boy Wander, Angelface and Einstein. On one, the
  // count goes to 7 again; a key read ($673A): J sets it to $90, O and P turn Eric.
  P.def(0xF563, 'eric_on_a_boy', r => {
    const R = regs(r);
    const p = R.h << 8;
    R.d = (M[p | 0x61] + 1) & 255; R.e = M[p | 0x62]; R.l = 0x62;
    R.b = 0x0B; R.h = 0x98;
    take(R, P.lying_boy_at(give(R)));
    if (!R.cf) {
      R.h = 0xA7; R.b = 3;
      take(R, P.lying_boy_at_F5BF(give(R)));
      if (!R.cf) return R;
    }
    take(R, P.read_key({}));
    return onBoyF57D(R);
  });
  // $F57D: the count at 7; with Z (no key) that is all
  const onBoyF57D = R => {
    R.h = 0x7F; R.l = 0xF6; M[0x7FF6] = 7;
    if (R.zf) return R;
    R.a |= 0x20;
    Object.assign(R, cp(R.a, 0x6A));
    if (R.a === 0x6A) { M[0x7FF6] = 0x90; return R; }
    Object.assign(R, cp(R.a, 0x6F));
    R.b = 0;
    if (R.a !== 0x6F) {
      R.b = 0x80; Object.assign(R, cp(R.a, 0x70));
      if (R.a !== 0x70) return R;
    }
    R.h = 0xAC; R.l = 0x66;
    R.a = M[0xAC66] & 0x80; Object.assign(R, cp(R.a, R.b));
    if (R.a === R.b) return R;
    R.a = M[0xAC66] ^ 0x80; M[0xAC66] = R.a;
    take(R, P.update_character(give(R)));
    R.a ^= 0x80;
    return P.set_character_state(give(R, logic(R.a)));
  };
  // $F57C, the last byte of CALL read_key at $F57A (LD H,A), where $F5B4 jumps: the count at 7, no
  // key read (Z is set).
  P.def(0xF57C, 'eric_on_a_boy_F57C', r => {
    const R = regs(r);
    R.h = R.a;
    return onBoyF57D(R);
  });
  // eric_on_a_boy_count ($F5AB): counts of $80 and over, standing on a boy: $86 nothing; $80 the
  // count back at 7 ($F57C); above, the count less $80 as a jump's ($F53B).
  P.def(0xF5AB, 'eric_on_a_boy_count', r => {
    const R = regs(r);
    if (R.a === 0x86) return Object.assign(R, cp(0x86, 0x86));
    const f = cp(R.a, 0x80);
    R.a = (R.a - 0x80) & 255; Object.assign(R, f);
    if (f.cf) return R;
    if (R.a) return P.eric_jumping_F53B(give(R));
    return P.eric_on_a_boy_F57C(give(R));
  });
  // lying_boy_at ($F5B9): a boy lying down (state AND $0F = 7) at row D, column E - 1 to E + 1,
  // among B characters from page H ($F5BF). Carry, with H at him, when there is.
  P.def(0xF5B9, 'lying_boy_at', r => {
    const R = regs(r);
    R.c = (R.e + 2) & 255; R.e = (R.e - 1) & 255; R.l = 0x61;
    return P.lying_boy_at_F5BF(give(R));
  });
  // $F5BF: the search, from row D, columns E to C - 1, offset L the row.
  P.def(0xF5BF, 'lying_boy_at_F5BF', r => {
    const R = regs(r);
    let h = R.h, b = R.b, a = R.a, turns = 0;
    const L = R.l;
    do {
      turns++;
      const p = h << 8;
      a = R.d;
      if (a === M[p | L]) {
        a = M[p | ((L - 1) & 255)] & 0x0F;
        if (a === 7) {
          a = M[p | ((L + 1) & 255)];
          if (a >= R.e && a < R.c) {
            P.N.lying_boy_at = (P.N.lying_boy_at || 0) + turns;
            return Object.assign(R, { a, h, b }, cp(a, R.c));
          }
        }
      }
      h = (h + 1) & 255; b = (b - 1) & 255;
    } while (b);
    P.N.lying_boy_at = (P.N.lying_boy_at || 0) + turns;
    return Object.assign(R, { a, h, b: 0 }, logic(a));
  });
  // read_eric_key ($F5DA): the key for Eric's next move. In a game ($7FEA not 0), the key pressed
  // ($673A). In the demonstration, the score and lines cleared; a key starts a game ($7DFA); Eric
  // follows the last little boy ($A2): when he sits Eric sits ('s') once a count at $7FC1 runs out,
  // otherwise the way to him ($7ADC) as Q, A, O or P, in capitals (running) when bit 7 of FRAMES is
  // clear. Returns A and Z (none).
  P.def(0xF5DA, 'read_eric_key', r => {
    if (M[0x7FEA]) return P.read_key({});
    M[0x7FC7] = 0; M[0x7FC6] = 0; M[0x7FC5] = 0; M[0x7FC4] = 0;
    const k = regs(P.read_key({}));
    if (!k.zf) return P.demo_interrupted(give(k));
    const sit = { a: 0x73, zf: false, cf: false, sf: false, pf: parity(0x73) };
    const none = { a: 0, zf: true, cf: false, sf: false, pf: true };
    if (M[0xAC60] === 5) {
      if (M[0xA260] === 0x45) { M[0x7FC1] = 0; return { a: 0x45, zf: true, cf: false, sf: false, pf: false }; }
      const n = M[0x7FC1];
      if (!n) { M[0x7FC1] = 0x1D; return none; }
      M[0x7FC1] = n - 1;
      return n - 1 ? none : sit;
    }
    M[0x7FC1] = 0;
    if (M[0x7FFB] & 0x80) return sit;
    let a = regs(P.way_to({ h: 0xAC, l: 0x62, d: M[0xA261], e: M[0xA262], hl: 0xAC62, de: M[0xA261] << 8 | M[0xA262] })).a;
    if (!a) {
      if (M[0xA260] !== 0x45) return none;
      if (!(M[0xAC60] & 0x80)) return sit;
      a = 3;
    }
    const b = a === 1 ? 0x51 : a === 2 ? 0x41 : (a - 2 + 0x4E) & 255;
    const t = (P.irqByte(0x5C78) & 0x80) >> 2, s = t + b;
    a = s & 255;
    return { a, zf: a === 0, cf: s > 255, sf: !!(a & 0x80), pf: !!((t ^ a) & (b ^ a) & 0x80) };
  });
  // key_write ($F650): standing on a floor by a board (top floor columns $2C-$2F, middle $1C-$1F
  // and $2B-$2E), unless he sits, Eric starts writing: bit 5 of $7FFB, the board marked as Eric's,
  // its record (at $7FA8, $7FAE or $7FB4) four bytes of the board's last writer XOR $80 and a 1;
  // then the arm up ($F693).
  P.def(0xF650, 'key_write', r => {
    const R = regs(r);
    R.h = 0x7F; R.l = 0xFB;
    R.zf = !(M[0x7FFB] & 0x80);
    if (!R.zf) return R;
    take(R, P.on_a_floor(give(R)));
    if (!R.zf) return R;
    Object.assign(R, cp(R.a, 0xA9));
    if (R.zf) return R;
    const top = R.a === 0x9B, col = R.e;
    let lo, hi;
    if (top) { hi = 0x30; lo = 0x2C; } else if (col < 0x28) { hi = 0x20; lo = 0x1C; } else { hi = 0x2F; lo = 0x2B; }
    Object.assign(R, { b: hi, c: lo, a: col });
    if (col < lo) return Object.assign(R, cp(col, lo));
    if (col >= hi) return Object.assign(R, cp(col, hi));
    R.h = 0x7F; R.l = 0xFB; M[0x7FFB] |= 0x20;
    R.h = 0xAC;
    take(R, P.nearest_board(give(R)));
    const id = R.a, l = (id + 1) & 255, b = (id - 0xB4) & 255;
    const c = M[0x7F00 | l] ^ 0x80;
    M[0x7F00 | l] = 0xAC;
    let p = (b * 3) & 255;
    for (let i = 0; i < 4; i++) { M[0x7F00 | p] = c; p = (p + 1) & 255; }
    M[0x7F00 | p] = 1;
    return P.eric_arm_up(give(R, { h: 0x7F, l: p, b: 0, c }));
  });
  // eric_arm_up ($F693): Eric's arm up to the board for the next letter ($653C, his facing + $0D at
  // his place), the key code $57 in $7FFC.
  P.def(0xF693, 'eric_arm_up', r => {
    const R = regs(r);
    R.b = M[0xAC60]; R.d = M[0xAC61]; R.e = M[0xAC62];
    R.a = 0x57; M[0x7FFC] = 0x57;
    R.h = R.d; R.l = R.e;
    R.a = ((R.b & 0x80) + 0x0D) & 255;
    return P.eric_start_move(give(R));
  });
  // eric_writing ($F6AA): a key A while Eric writes: Enter stops (bit 5 cleared at HL, $7FFB from
  // the main loop); anything else is kept in the board's record while there is room (a byte with
  // bit 7 set), written on the board ($715F), and the arm goes up again ($F693).
  P.def(0xF6AA, 'eric_writing', r => {
    const R = regs(r);
    if (R.a === 0x0D) {
      M[R.h << 8 | R.l] &= ~0x20;
      return Object.assign(R, cp(0x0D, 0x0D));
    }
    R.b = R.a; R.h = 0xAC;
    take(R, P.nearest_board(give(R)));
    const c = (((R.a - 0xB3) & 255) * 3) & 255;
    let l = c;
    R.c = c;
    if (M[0x7F00 | l] & 0x80) {
      l = (c - 4) & 255;
      do { l = (l + 1) & 255; } while (!(M[0x7F00 | l] & 0x80));
      M[0x7F00 | l] = R.b;
    }
    Object.assign(R, { c: (c + 1) & 255, a: R.b, b: 0x7F, h: 0x7F, l });
    take(R, P.draw_board_char(give(R)));
    return P.eric_arm_up(give(R));
  });
  // birth_year_check ($F6D7): Mr Creak in phase 1 or 2 ($F8F6): if Eric wrote on the nearest board
  // ($FA10) and it begins with the year Creak was born ($7F9B-$7F9E), Creak gives his letter away
  // ($F970). Returns BC = $F1C1, H kept.
  P.def(0xF6D7, 'birth_year_check', r => {
    const R = regs(r);
    take(R, P.creak_check_due(give(R)));
    if (R.cf) return R;
    take(R, P.board_by_eric(give(R)));
    if (!R.zf) return R;
    const h = R.h, l0 = R.l;
    let l = (((R.e - 0xB5) & 255) * 3) & 255, e = 0x9B, match = true;
    for (let n = 0; n < 4; n++) {
      R.a = M[R.d << 8 | e]; e = (e + 1) & 255;
      if (R.a !== M[R.d << 8 | l]) { match = false; break; }
      l = (l + 1) & 255;
    }
    R.e = e;
    if (match) take(R, P.show_letter(give(R, { h, l: l0 })));
    Object.assign(R, { h, l: l0, b: 0xF1, c: 0xC1 });
    return R;
  });
  // end_message ($F6FF): BC at the last words: $F1E6 (Mr Wacker's, H = $A3), otherwise $FA96.
  P.def(0xF6FF, 'end_message', r => {
    const R = regs(r);
    R.a = R.h; Object.assign(R, cp(R.h, 0xA3));
    if (R.h === 0xA3) { R.b = 0xF1; R.c = 0xE6; } else { R.b = 0xFA; R.c = 0x96; }
    return R;
  });
  // unflash_shields ($F70A): FLASH off in the screen's attributes $5800-$5A00 and the skool's,
  // offsets $80-$DF of pages $9A-$A6.
  P.def(0xF70A, 'unflash_shields', () => {
    for (let a = 0x5800; a <= 0x5A00; a++) M[a] &= 0x7F;
    for (let h = 0x9A; h <= 0xA6; h++) for (let l = 0x80; l <= 0xDF; l++) M[h << 8 | l] &= 0x7F;
    return { a: 0x57, b: 0, h: 0xA7, l: 0x7F, zf: false, cf: false, sf: true, pf: false };
  });
  // jump_reach ($F726): what Eric's hand reaches at row D, column E. Outside phase 2, a shield
  // ($6DE2). In phase 2 only the safe (row $A1, column $0A): a board Eric wrote on whose record,
  // in capitals, is the combination ($7F9F) opens it ($F8B4) and it flashes (the skool's
  // attribute $A18A, and the screen's when in view).
  P.def(0xF726, 'jump_reach', r => {
    const R = regs(r);
    R.a = M[0x7FEA];
    if (R.a !== 2) return P.jump(0x6DE2, give(R, cp(R.a, 2)));
    R.a = R.d; Object.assign(R, cp(R.d, 0xA1));
    if (R.d !== 0xA1) return R;
    R.a = R.e; Object.assign(R, cp(R.e, 0x0A));
    if (R.e !== 0x0A) return R;
    let hl = 0x7FED, e = 0xA8;
    for (let c = 3; c; c--) {
      const w = M[hl]; hl += 2;
      if (w === 0xAC) {
        let x = e, l = 0x9F, b = 4;
        for (; b; b--) {
          if ((M[0x7F00 | x] & 0x5F) !== M[0x7F00 | l]) break;
          x = (x + 1) & 255; l = (l + 1) & 255;
        }
        if (!b) {
          Object.assign(R, { a: 0, b: 0, c, d: 0x7F, e, h: hl >> 8, l: hl & 255 }, logic(0));
          take(R, P.next_phase(give(R)));
          M[0xA18A] |= 0x80;
          const de = R.d << 8 | R.e;
          Object.assign(R, { d: 0xA1, e: 0x8A, h: de >> 8, l: de & 255 });
          take(R, P.screen_attr_of(give(R)));
          if (R.cf) return R;
          M[R.h << 8 | R.l] |= 0x80;
          return R;
        }
      }
      e = (e + 6) & 255;
    }
    return Object.assign(R, { a: e, c: 0, d: 0x7F, e, h: hl >> 8, l: hl & 255, zf: true });
  });
  // wait_for_u ($F778): while bit 0 of $7FCB (a teacher waits for Eric to understand), U clears
  // bit 3 of $7FFB.
  P.def(0xF778, 'wait_for_u', r => {
    const R = regs(r);
    R.h = 0x7F; R.l = 0xCB;
    R.zf = !(M[0x7FCB] & 1);
    if (R.zf) return R;
    take(R, P.read_key({}));
    if (R.zf) return R;
    R.a |= 0x20; Object.assign(R, cp(R.a, 0x75));
    if (!R.zf) return R;
    R.h = 0x7F; R.l = 0xFB; M[0x7FFB] &= ~0x08;
    return R;
  });
  // cmd_catch_eric ($F78E), a command: the clock stopped ($FA04), the interrupting routine $F79E.
  P.def(0xF78E, 'cmd_catch_eric', r => {
    const R = regs(r);
    R.a = 0xFF;
    take(R, P.stop_clock(give(R)));
    const p = R.h << 8;
    M[p | 0x69] = 0xA0; M[p | 0x6F] = 0x9E; M[p | 0x70] = 0xF7; R.l = 0x70;
    return P.catching_eric(give(R));
  });
  // catching_eric ($F79E): Mr Wacker at full speed; mid-step ($69 at $FB) the step goes on
  // ($7BFB); otherwise once within 3 rows of Eric's floor on a floor ($F9E5) and 3 columns of him,
  // and Eric free, the routine, the subcommand and the command end; else the way to him ($7ADC,
  // $7BDF).
  P.def(0xF79E, 'catching_eric', r => {
    const R = regs(r);
    R.a = R.h; Object.assign(R, cp(R.h, 0xA3));
    if (R.h === 0xA3) take(R, P.walk_fast(give(R)));
    R.l = 0x69; R.a = M[R.h << 8 | 0x69];
    Object.assign(R, cp(R.a, 0xFB));
    if (R.a === 0xFB) return P.chase_step(give(R));
    take(R, P.eric_floor(give(R)));
    R.l = 0x61; R.a = M[R.h << 8 | 0x61]; Object.assign(R, cp(R.a, R.d));
    take(R, P.within_reach(give(R)));
    const chase = () => { take(R, P.way_to(give(R))); return P.jump(0x7BDF, give(R)); };
    if (!R.zf) return chase();
    R.l = 0x62;
    const col = M[R.h << 8 | 0x62];
    let a = (col - R.e) & 255;
    if (a) {
      if (col < R.e) a = (-a) & 255;
      Object.assign(R, { a }, cp(a, 4));
      if (a >= 4) return chase();
    }
    R.a = M[0x7FFB] & 0x7F; Object.assign(R, logic(R.a));
    if (R.a) return R;
    M[R.h << 8 | 0x70] = 0; M[R.h << 8 | 0x6A] = 0; R.l = 0x6A;
    return P.end_command(give(R));
  });
  // cmd_two_thousand_lines ($F7E0), a command: "TAKE 2000 LINES YOU NASTY BOY" ($DE00).
  P.def(0xF7E0, 'cmd_two_thousand_lines', r => {
    const R = regs(r);
    R.b = 0xDE; R.c = 0;
    const o = callR('say_message', R, 0xF7E6); if (o) return o;
    return P.cmd_two_thousand_lines_F7E6(give(R));
  });
  // $F7E6: 200 more lines, printed at $51DC; the lesson clock's high byte at 1.
  P.def(0xF7E6, 'cmd_two_thousand_lines_F7E6', r => {
    const R = regs(r);
    const v = (P.w(0x7FC6) + 0xC8) & 0xFFFF;
    P.setw(0x7FC6, v);
    Object.assign(R, { h: v >> 8, l: v & 255, d: 0x51, e: 0xDC });
    take(R, P.print_number(give(R)));
    R.a = 1; M[0x7FF8] = 1;
    return P.end_command(give(R));
  });
  // cmd_tell_story ($F800), a command: Eric held (bit 3 of $7FFB), the clock stopped, and the story
  // ($FF00, $FF35 or $FF8F) and "Understand?" ($ECE0) said; while Eric has not pressed U, said again
  // after $28 moves; once he has, the clock at $0C and the command ends.
  P.def(0xF800, 'cmd_tell_story', r => {
    const R = regs(r);
    R.a = M[0x7FFB] | 8; M[0x7FFB] = R.a;
    return storyF808(R);
  });
  const storyF808 = R => {
    R.a = 0xFF; M[0x7FF8] = 0xFF;
    R.a = M[0xA478]; Object.assign(R, cp(R.a, 0xFA)); R.b = 0xFF; R.c = 0x00;
    if (R.a !== 0xFA) {
      R.c = 0x35; R.a = M[0xA375]; Object.assign(R, cp(R.a, 0x3C));
      if (R.a >= 0x3C) R.c = 0x8F;
    }
    const o = callR('say_message', R, 0xF825); if (o) return o;
    return P.cmd_tell_story_F825(give(R));
  };
  P.def(0xF825, 'cmd_tell_story_F825', r => {
    const R = regs(r);
    M[R.h << 8 | 0x68] = 0x28; R.l = 0x68; R.b = 0xEC; R.c = 0xE0;
    R.a = M[0x7FCB] | 1; M[0x7FCB] = R.a;
    const o = callR('say_message', R, 0xF837); if (o) return o;
    return P.cmd_tell_story_F837(give(R));
  });
  P.def(0xF837, 'cmd_tell_story_F837', r => {
    const R = regs(r);
    R.a = M[0x7FFB]; R.zf = !(R.a & 8);
    if (R.zf) { R.a = 0x0C; M[0x7FF8] = 0x0C; return P.end_command(give(R)); }
    R.l = 0x68;
    const n = (M[R.h << 8 | 0x68] - 1) & 255;
    M[R.h << 8 | 0x68] = n; R.zf = !n;
    if (n) return R;
    R.a = M[0x7FCB] & ~1; M[0x7FCB] = R.a;
    return storyF808(R);
  });
  // new_combination ($F855): a term's secrets, with A = 0: $7FA0-$7FB8 cleared; Mr Wacker's letter
  // (A to P) first in the combination ($7F9F) and his ($7FA3); the other three (A to Z) in a random
  // order in $7FA0-$7FA2, each given to a teacher at random among $7FA4-$7FA6 not yet given one; one
  // of 21 battles ($7F9A), whose year goes to $7F9B-$7F9E; phase 1.
  P.def(0xF855, 'new_combination', r => {
    const R = regs(r);
    const a0 = R.a;
    for (let l = 0xB8; l >= 0xA0; l--) M[0x7F00 | l] = a0;
    let hl = 0x7F9F, d = a0, e = a0, c = 4;
    const rnd = () => { take(R, P.random(give(R, { h: hl >> 8, l: hl & 255, b: 0, c, d, e }))); return R.a; };
    let a = rnd() & 0x0F;
    for (;;) {
      a = (a + 0x41) & 255;
      M[hl] = a;
      hl = ((hl & 0xFF00 | 0xA3) + (d << 8 | e)) & 0xFFFF;
      if (!(M[hl] & 0x40)) {
        M[hl] = a;
        if (!--c) break;
      }
      hl = ((hl & 0xFF00 | 0x9F) + c) & 0xFFFF;
      for (;;) {
        const x = rnd();
        e = ((x & 1) << 1) | ((x >> 1) & 1);
        a = (((x >> 2) | (x << 6)) & 255) & 0x1F;
        if (a < 0x1A) break;
      }
    }
    hl = hl & 0xFF00 | 0x9A;
    let x;
    do x = rnd(); while (x >= 0x15);
    x = (x * 2 + 0xD5) & 255;
    M[hl] = x;
    e = (x - 0x81) & 255;
    const de = d << 8 | e;
    let src = (((d << 8 | d) + de * 3) * 4) & 0xFFFF;
    src = ((((src >> 8) + 0xDF) & 255) << 8) | (src & 255);
    for (let n = 0; n < 4; n++) M[0x7F9B + n] = M[(src + n) & 0xFFFF];
    src = (src + 4) & 0xFFFF;
    M[0x7FEA] = 1;
    return Object.assign(R, { a: 1, b: 0, c: 0, d: 0x7F, e: 0x9F, h: src >> 8, l: src & 255, pf: false });
  });
  // next_phase ($F8B4): 15 shields to hit again ($7FEB) and the phase on. Phase 1: a new term
  // ($F855), the shields put out ($F70A) and its tune; phase 2, 200 points and the shields' tune;
  // phase 3, 100 and the tune; phase 4, 500 points, "WELL DONE! GO UP A YEAR" ($FEE0) and the lesson
  // clock near its end, then a new term as for phase 1. HL kept.
  P.def(0xF8B4, 'next_phase', r => {
    const R = regs(r);
    const h0 = R.h, l0 = R.l;
    M[0x7FEB] = 0x0F;
    let a = (M[0x7FEA] + 1) & 255;
    M[0x7FEA] = a;
    let score = P.w(0x7FC4);
    if (a === 4) {
      score = (score + 0x1F4) & 0xFFFF;
      take(R, P.set_and_print_score(give(R, { a, h: score >> 8, l: score & 255, d: 0x01, e: 0xF4 })));
      take(R, P.print_box_text(give(R, { h: 0xFE, l: 0xE0 })));
      M[0x7FF8] = 0x0C; a = 1;
    }
    a = (a - 1) & 255;
    if (!a) {
      take(R, P.new_combination(give(R, { a: 0 })));
      take(R, P.unflash_shields(give(R)));
      take(R, P.play_term_tune(give(R)));
    } else {
      score = (score + 0x64) & 0xFFFF;
      a = (a - 1) & 255;
      if (!a) score = (score + 0x64) & 0xFFFF;
      take(R, P.set_and_print_score(give(R, { a, h: score >> 8, l: score & 255, d: 0, e: 0x64 })));
      take(R, P.play_shields_tune(give(R)));
    }
    R.h = h0; R.l = l0;
    return R;
  });
  // creak_check_due ($F8F6): BC = $F1C1; carry (no check) unless H is Mr Creak's page ($A6 on) and
  // the phase is 1 or 2.
  P.def(0xF8F6, 'creak_check_due', r => {
    const R = regs(r);
    R.b = 0xF1; R.c = 0xC1; R.a = R.h;
    if (R.h < 0xA6) return Object.assign(R, cp(R.h, 0xA6));
    R.a = (M[0x7FEA] - 1) & 255;
    const f = cp(R.a, 2);
    return Object.assign(R, f, { cf: !f.cf });
  });
  // lesson_id ($F905): the id of lesson E from the timetable at $FE00 (D = $FE). In a game, a
  // playtime ($F3 on) may become a special one ($6E33, from a random number).
  P.def(0xF905, 'lesson_id', r => {
    const R = regs(r);
    R.d = 0xFE; R.a = M[0xFE00 | R.e];
    Object.assign(R, cp(R.a, 0xF3));
    if (R.cf) return R;
    const ph = M[0x7FEA];
    Object.assign(R, logic(ph));
    R.a = M[0xFE00 | R.e];
    if (!ph) return R;
    take(R, P.random(give(R)));
    return take(R, P.special_playtime(give(R)));
  });
  // creak_question ($F923): Mr Creak (A = 2), phase 1 or 2, the first question of the lesson ($7FDA):
  // the battle ($7F9A) into Einstein's answer ($F0F7, his message $F0E1), and the question
  // "WHAT HAPPENED IN THE YEAR THAT I WAS BORN" ($F12D) for $7AC9, in its caller ask_question:
  // the game drops its return address and jumps there. Here it returns { up: true } with DE = $F12D,
  // HL = $F0E1 and A the battle, and the caller goes on at $7AC9 with the HL it pushed.
  // Otherwise returns A as it came, Z for 0, HL = $7A1A.
  P.def(0xF923, 'creak_question', r => {
    const R = regs(r);
    R.b = R.a; R.h = 0x7A; R.l = 0x1A;
    const normal = () => { R.a = R.b; return Object.assign(R, logic(R.a)); };
    if (R.a !== 2) return normal();
    const ph = M[0x7FEA];
    if (ph >= 3 || !ph || M[0x7FDA]) return normal();
    M[0x7FDA] = 1; R.zf = false; R.sf = false; R.pf = false; // INC A, 0 to 1
    R.a = M[0x7F9A]; M[0xF0F7] = R.a;
    P.setw(0xA96B, 0xF0E1);
    R.h = 0xF0; R.l = 0xE1; R.d = 0xF1; R.e = 0x2D;
    return up(give(R));
  });
  // teacher_down_letter ($F955), part of $6A46: A the count of a teacher knocked down: at 9 he blames
  // a boy ($6A3C) and, at $12 in phase 2, Mr Wacker, Mr Rockitt or Mr Withit gives his letter away
  // ($F970); both return from the caller too ({ up: true }). Otherwise returns A and the flags.
  P.def(0xF955, 'teacher_down_letter', r => {
    const R = regs(r);
    const a = R.a;
    if (a !== 0x12) {
      Object.assign(R, cp(a, 9));
      if (a !== 9) return R;
      return up(P.teacher_knocked_blame(give(R)));
    }
    const ph = M[0x7FEA];
    Object.assign(R, cp(ph, 2)); R.a = 0x12;
    if (ph !== 2) return R;
    R.a = R.h; Object.assign(R, cp(R.h, 0xA3));
    if (R.h < 0xA3) return R;
    Object.assign(R, cp(R.h, 0xA6));
    if (R.h >= 0xA6) return R;
    return up(P.show_letter(give(R)));
  });
  // show_letter ($F970): the letter of the teacher in page H ($7FA3-$7FA6, through $7F96) in a box
  // over him: a blank line ($DA89) and the letter, white on black, then the lines box's buzz and
  // the screen put back ($776F, which takes the box's place DE from the stack: given as DE).
  P.def(0xF970, 'show_letter', r => {
    const R = regs(r);
    const page = R.h;
    R.d = M[page << 8 | 0x61]; R.e = M[page << 8 | 0x62];
    R.l = 0x96; R.h = 0x7F; R.a = M[0x7F00 | page]; M[0x7F96] = R.a;
    take(R, P.save_box_area(give(R)));
    if (R.cf) return R;
    const de = R.d << 8 | R.e;
    take(R, P.render_text_box(give(R, { d: 0xEC, e: 0x30, h: 0xDA, l: 0x89 })));
    take(R, P.render_text_box(give(R, { d: 0xEC, e: 0x70, h: 0x7F, l: 0x96 })));
    for (let l = 0x17; l >= 0; l--) M[0xEC00 | l] = 7;
    Object.assign(R, { h: 0xEC, l: 0, d: de >> 8, e: de & 255, zf: true });
    take(R, P.draw_box(give(R)));
    Object.assign(R, { a: 0 }, logic(0));
    return P.jump(0x776F, give(R, { d: de >> 8, e: de & 255 }));
  });
  // print_lesson_box ($F9A5): the lesson box ($7940); in the demonstration "DEMO. - PRESS A KEY TO
  // PLAY" ($EBE0).
  P.def(0xF9A5, 'print_lesson_box', r => {
    const R = regs(r);
    R.a = M[0x7FEA]; Object.assign(R, logic(R.a));
    if (R.a) return P.lesson_box(give(R));
    return P.print_box_text(give(R, { h: 0xEB, l: 0xE0 }));
  });
  // print_box_text ($F9AF): the line at HL into the lesson box ($ED30, $755A), then the line at
  // offset $F0 of the page HL is left in ($7975).
  P.def(0xF9AF, 'print_box_text', r => {
    const R = regs(r);
    R.d = 0xED; R.e = 0x30;
    take(R, P.render_text(give(R)));
    R.l = 0xF0;
    return P.lesson_box_room(give(R));
  });
  // expel_check ($F9BB): 1000 lines or more ($7FC6): Mr Wacker's command list at $FAE2 ($A377)
  // and restarted (bit 0 of $A37A), and the lesson clock stopped. HL kept.
  P.def(0xF9BB, 'expel_check', r => {
    const R = regs(r);
    R.a = M[0x7FC7]; Object.assign(R, cp(R.a, 3));
    if (R.a < 3) return R;
    if (R.a === 3) { R.a = M[0x7FC6]; Object.assign(R, cp(R.a, 0xE8)); if (R.a < 0xE8) return R; }
    P.setw(0xA377, 0xFAE2); M[0xA37A] |= 1; M[0x7FF8] = 0xFF;
    return R;
  });
  // cmd_game_over ($F9DC), a command: the last words ($F6FF) said with give_lines switched off
  // (a RET, $C9, written over its first instruction at $7700).
  P.def(0xF9DC, 'cmd_game_over', r => {
    const R = regs(r);
    take(R, P.end_message(give(R)));
    R.a = 0xC9;
    return P.cmd_game_over_F9F6(give(R));
  });
  P.def(0xF9F6, 'cmd_game_over_F9F6', r => {
    const R = regs(r);
    M[0x7700] = R.a;
    const o = callR('say_message', R, 0xF9FC); if (o) return o;
    return P.cmd_game_over_F9FC(give(R));
  });
  // $F9FC: give_lines back ($C5, PUSH BC) and the game over ($6908, a new stack).
  P.def(0xF9FC, 'cmd_game_over_F9FC', r => {
    const R = regs(r);
    R.a = 0xC5; M[0x7700] = 0xC5;
    throw new P.Restart(0x6908, give(R));
  });
  // within_reach ($F9E5), part of $F79E: with NZ (rows differ) and the row A more than 3 from D,
  // NZ; otherwise the row at (HL) on a floor ($6649) gives Z.
  P.def(0xF9E5, 'within_reach', r => {
    const R = regs(r);
    if (!R.zf) {
      let a = (R.a - R.d) & 255;
      if (R.a < R.d) a = (-a) & 255;
      if (a >= 4) return Object.assign(R, { a }, logic(a));
    }
    R.a = M[R.h << 8 | R.l];
    return P.row_is_floor(give(R));
  });
  // stop_clock ($FA04): the lesson clock's high byte $7FF8 at A, and the character's arm down
  // (state AND $FA).
  P.def(0xFA04, 'stop_clock', r => {
    const R = regs(r);
    M[0x7FF8] = R.a;
    take(R, P.update_character(give(R)));
    R.l = 0x60; R.a &= 0xFA; M[R.h << 8 | 0x60] = R.a;
    return Object.assign(R, logic(R.a));
  });
  // board_by_eric ($FA10): Z when Eric wrote on the nearest board ($7F00 + its id + 1 at $AC),
  // E = id + 1; NZ at once on the top floor from column $40 (bit 6 of the column), where there is
  // no board.
  P.def(0xFA10, 'board_by_eric', r => {
    const R = regs(r);
    take(R, P.nearest_board(give(R)));
    if (R.a === 0xEC) {
      R.l = (R.l + 1) & 255;
      if (M[R.h << 8 | R.l] & 0x40) return Object.assign(R, { zf: false });
    }
    R.a = (R.a + 1) & 255; R.e = R.a; R.d = 0x7F; R.a = M[0x7F00 | R.e];
    return Object.assign(R, cp(R.a, 0xAC));
  });
  // cmd_loop_list ($FA23), a command: the list's pointer at offset 1 of its page, and $7C5A.
  P.def(0xFA23, 'cmd_loop_list', r => {
    const R = regs(r);
    R.l = 0x75; M[R.h << 8 | 0x75] = 1;
    return P.cmd_set_move_routine(give(R));
  });
  // mumps_touch ($FA2A): Angelface's per-move routine in the mumps playtime: once the story has
  // been told (bit 4 of $7FCB) he walks fast, and where Eric stands raises bit 5 of $7FCB.
  P.def(0xFA2A, 'mumps_touch', r => {
    const R = regs(r);
    R.a = M[0x7FCB]; R.zf = !(R.a & 0x10);
    if (R.zf) return R;
    take(R, P.walk_fast(give(R)));
    const p = R.h << 8;
    R.a = M[0xAC62]; R.l = 0x62; Object.assign(R, cp(R.a, M[p | 0x62]));
    if (!R.zf) return R;
    R.a = M[0xAC61]; R.l = 0x61; Object.assign(R, cp(R.a, M[p | 0x61]));
    if (!R.zf) return R;
    R.a = M[0x7FCB] | 0x20; M[0x7FCB] = R.a;
    return R;
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
