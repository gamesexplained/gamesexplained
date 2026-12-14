// Skool Daze's port, the group "text" ($7432-$7DE9): closing the speech bubble, the boxes on the
// panel (lines, names, the lesson) and the text and numbers rendered into them, giving lines and
// catching Eric misbehaving, blaming a boy, speaking, questions and answers, the way to a place,
// chasing Eric, many commands of the characters' command lists, homework and the lesson's start.
//
// Conventions of this group, beyond core.js's:
// - A routine keeps the whole register set it was given (st) and returns it with its changes
//   (give), so a caller reads any register it likes; a routine of another group is called with
//   the whole set and what it returns is taken over it (call).
// - Routines that drop their return address (POP it, then RET: they return from their caller's
//   caller) take that address as r.ret, the address after the CALL that reached them, and return
//   { ..., up: true }: the caller then returns at once, as if it had returned from itself. They
//   are start_subcommand, say_message, set_homework, einstein_says, wait_for_einstein, and
//   wait_for_einstein_seated (only while Einstein is not yet seated). Each stores the low byte of
//   r.ret (minus 3 for wait_for_einstein_seated) as the character's command address at offset $63,
//   so the command resumes there at a later move: those resuming places in this range are
//   functions of their own (teach_board_lesson_7D44 and the rest).
// - creak_question ($F923), another group's, drops its return address when Mr Creak asks the year
//   he was born and goes on at $7AC9 with DE the answer: ask_question honours { up: true, de } from
//   it and finishes at $7AC9 itself, with the HL it pushed.
// - Entries in the middle of a routine: draw_box_7531 (from lines_reason; DE is the word the game
//   pops there), give_lines_776F (from show_letter, $F9A1: A the first value for port $FE, DE the
//   box's attribute address, the word on the stack it pops at $7784), ask_question_7AC9 (DE the
//   teacher's message, HL the word on the stack: the teacher's page in H), sub_chase_eric_7BDF
//   (from $F7D7: A the way, H the page), sub_speak_798C, cmd_check_eric_present_7C75,
//   check_eric_again ($7C97, a command's resuming place).
// - give_lines makes the lines buzz on port $FE: each OUT is given with P.T, and every routine it
//   runs between the two buzzes (lines_reason, render_text, shift_in_column, add_box_border,
//   draw_box) adds the T-states it takes to P.T.
(function (root) {
'use strict';
const G = root.SDGroups = root.SDGroups || {};
G.text = function (P) {
  const M = P.M;

  // ---- registers -------------------------------------------------------------------------------
  const PAIRS = [['bc', 'b', 'c'], ['de', 'd', 'e'], ['hl', 'h', 'l']];
  const R8 = ['a', 'b', 'c', 'd', 'e', 'h', 'l'];
  const RX = ['ix', 'iy', 'af_', 'bc_', 'de_', 'hl_'];
  const FL = [['zf', 0x40], ['cf', 0x01], ['sf', 0x80], ['pf', 0x04]];
  // the whole register set from what a routine is given
  function st(r) {
    r = r || {};
    const s = { a: 0, f: 0, b: 0, c: 0, d: 0, e: 0, h: 0, l: 0 };
    for (const [p, hi, lo] of PAIRS) if (r[p] !== undefined) { s[hi] = r[p] >> 8 & 255; s[lo] = r[p] & 255; }
    for (const k of R8) if (r[k] !== undefined) s[k] = r[k] & 255;
    if (r.f !== undefined) s.f = r.f & 255;
    for (const k of RX) if (r[k] !== undefined) s[k] = r[k] & 0xFFFF;
    for (const [k, bit] of FL) s[k] = r[k] !== undefined ? !!r[k] : !!(s.f & bit);
    return s;
  }
  // what a routine returns, or gives a routine it calls: the set with its pairs
  function give(s) {
    const o = {};
    for (const k in s) if (s[k] !== undefined) o[k] = s[k];
    o.bc = s.b << 8 | s.c; o.de = s.d << 8 | s.e; o.hl = s.h << 8 | s.l;
    return o;
  }
  // take over the set what a routine returned
  function take(s, o) {
    if (!o) return s;
    for (const [p, hi, lo] of PAIRS) if (o[p] !== undefined) { s[hi] = o[p] >> 8 & 255; s[lo] = o[p] & 255; }
    for (const k of R8) if (o[k] !== undefined) s[k] = o[k] & 255;
    for (const k of RX) if (o[k] !== undefined) s[k] = o[k] & 0xFFFF;
    if (o.f !== undefined) { s.f = o.f & 255; for (const [k, bit] of FL) s[k] = !!(o.f & bit); }
    for (const [k] of FL) if (o[k] !== undefined) s[k] = !!o[k];
    return s;
  }
  const call = (name, s) => take(s, P[name](give(s)));
  const jump = (a, s) => take(s, P.jump(a, give(s)));
  // a routine that drops its return address, called from here: true when it did (it returns up)
  const upcall = (name, s, ret) => { const o = P[name](Object.assign(give(s), { ret })); take(s, o); return !!(o && o.up); };
  // the end of a routine that dropped its return address
  const up = s => Object.assign(give(s), { up: true });
  const needRet = (r, name) => { if (r.ret === undefined) throw new Error(name + ': entered without its return address (r.ret)'); return r.ret & 0xFFFF; };
  // flags of CP v with A
  const cp = (s, a, v) => { const x = a - v; s.zf = (x & 255) === 0; s.cf = x < 0; s.sf = !!(x & 0x80); };

  const rrc = a => ((a >> 1) | (a << 7)) & 255;
  const rrc3 = a => ((a >> 3) | (a << 5)) & 255;
  const wb = (a, v) => { if (a >= 0x4000) M[a] = v & 255; };
  // LDIR of n bytes; returns the destination after
  function ldir(src, dst, n) {
    for (let i = 0; i < n; i++) { wb(dst, M[src]); src = (src + 1) & 0xFFFF; dst = (dst + 1) & 0xFFFF; }
    return dst;
  }
  const count = (k, n) => { P.N[k] = (P.N[k] || 0) + n; };
  const page = s => s.h << 8;

  // ---- the speech bubble -----------------------------------------------------------------------

  // close_bubble ($7432): puts back the tiles, attributes and pixels the bubble covered (saved at
  // $7F66-$7F87), marks its cells for redrawing when it is in the view, and sets $7F64-$7F65 to 0.
  // HL kept; returns A 0 with Z.
  P.def(0x7432, 'close_bubble', r => {
    const s = st(r);
    const h0 = s.h, l0 = s.l;
    call('mark_bubble_cells', s);
    if (!s.cf) {
      call('mark_bubble_area', s);
      s.e = M[0x7F64]; s.d = M[0x7F65];
      call('mark_cell_redraw', s);
      let e = (s.e - M[0x7F00]) & 255;
      let d = rrc3((s.d - 0x98) & 255);
      e = ((d & 0xE0) + e) & 255;
      d = (d & 3) + 0x58;
      let de = d << 8 | e;
      wb(de, M[0x7F67]);
      de = ((de + 0xFFC0) & 0xFFFF) & 0xFFF8;
      de = ldir(0x7F78, de, 8);
      de = (de + 0x18) & 0xFFFF;
      ldir(0x7F80, de, 8);
    }
    // $7477
    let de = P.w(0x7F64);
    wb(de, M[0x7F66]);
    de |= 0x80;
    wb(de, M[0x7F67]);
    const a = de & 0x78;
    de = (((de >> 8) - 2) & 255) << 8 | a;
    de = ldir(0x7F68, de, 8);
    de = (((de >> 8) + 1) & 255) << 8 | a;
    de = ldir(0x7F70, de, 8);
    const a2 = (a + 0x80) & 255;
    de = (((de >> 8) - 1) & 255) << 8 | a2;
    de = ldir(0x7F78, de, 8);
    de = (((de >> 8) + 1) & 255) << 8 | a2;
    de = ldir(0x7F80, de, 8);
    P.setw(0x7F64, 0);
    s.d = de >> 8; s.e = de & 255; s.b = 0; s.c = 0; s.h = h0; s.l = l0;
    s.a = 0; s.zf = true; s.cf = false; s.sf = false; s.pf = true;
    return give(s);
  });

  // shift_bubble_lines ($7DD8): shifts four rows of 6 bytes (from HL back, one row a page) left by
  // a bit, bringing in A's bits from bit 7 down. Returns A rotated left 4 times, H 4 pages on, L and
  // C kept, B 0.
  P.def(0x7DD8, 'shift_bubble_lines', r => {
    const s = st(r);
    let a = s.a, h = s.h, cf = s.cf;
    const l = s.l;
    for (let row = 0; row < 4; row++) {
      cf = !!(a & 0x80); a = ((a << 1) | (a >> 7)) & 255;
      let p = h << 8 | l;
      for (let k = 0; k < 6; k++) {
        const v = M[p];
        wb(p, (v << 1) | (cf ? 1 : 0));
        cf = !!(v & 0x80);
        p = (p - 1) & 0xFFFF;
      }
      h = (h + 1) & 255;
    }
    s.a = a; s.h = h; s.b = 0; s.cf = cf; s.zf = h === 0; s.sf = !!(h & 0x80);
    return give(s);
  });

  // sub_speak ($7986): subcommand, say the message at offsets $6B-$6C: clears $6D-$6E and opens the
  // bubble ($798C).
  P.def(0x7986, 'sub_speak', r => {
    const s = st(r);
    M[page(s) | 0x6E] = 0; M[page(s) | 0x6D] = 0;
    s.l = 0x6D; s.a = 0; s.zf = true; s.cf = false; s.sf = false; s.pf = true;
    return speak798C(s);
  });
  // $798C: opens the bubble ($734E); off screen, the subcommand ends; while another bubble is open
  // the subcommand is $798C again, otherwise $799A.
  function speak798C(s) {
    call('open_bubble', s);
    if (s.cf) return give(call('end_subcommand', s));
    s.l = 0x69;
    M[page(s) | 0x69] = s.zf ? 0x9A : 0x8C;
    return give(s);
  }
  P.def(0x798C, 'sub_speak_798C', r => speak798C(st(r)));

  // speak_chars ($799A): subcommand, at a slow walk ($7DF2) prints two characters of the message;
  // at its end closes the bubble and ends the subcommand.
  P.def(0x799A, 'speak_chars', r => {
    const s = st(r);
    call('walk_slowly', s);
    const h = s.h, l = s.l;
    call('bubble_next_char', s);
    s.h = h; s.l = l;
    if (!s.cf) {
      call('bubble_next_char', s);
      if (!s.cf) return give(s);
    }
    call('close_bubble', s);
    return give(call('end_subcommand', s));
  });

  // ---- boxes -----------------------------------------------------------------------------------

  // save_box_area ($74AF): saves the 3 rows of 8 attributes and their 24 pixel lines under a box at
  // row D, column E, at $EA00, if it is in the view. Returns carry when it is not (or, as the game
  // has it, when the last of its rows ends a third of the screen); DE the attribute address.
  P.def(0x74AF, 'save_box_area', r => {
    const s = st(r);
    const b = M[0x7F00];
    s.b = b;
    let a = (s.e & 0xF8) - b;
    if (a < 0) { s.a = a & 255; s.cf = true; s.zf = false; s.sf = !!(s.a & 0x80); return give(s); }
    if (a >= 0x20) { s.a = a; s.cf = true; s.zf = a === 0x20; s.sf = !!((a - 0x20) & 0x80); return give(s); }
    const e0 = a;
    a = s.d - 0x9B;
    if (a < 0) a = 0;
    a = rrc3(a);
    const attr = ((a & 3) + 0x58) << 8 | (((a & 0xE0) + e0) & 255);
    let src = attr, dst = 0xEA00;
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 8; k++) { M[dst] = M[(src + k) & 0xFFFF]; dst++; }
      src = (src + 32) & 0xFFFF;
    }
    let h = (((attr >> 8) - 0x50) * 8) & 255, l = attr & 255, cf = false;
    for (let row = 0; row < 3; row++) {
      for (let line = 0; line < 8; line++) {
        const p = h << 8 | l;
        for (let k = 0; k < 8; k++) { M[dst] = M[(p + k) & 0xFFFF]; dst = (dst + 1) & 0xFFFF; }
        h = (h + 1) & 255;
      }
      a = l + 0x20; l = a & 255;
      if (a > 255) { cf = true; a = l; } else { cf = h < 8; h = (h - 8) & 255; a = h; }
    }
    s.a = a; s.b = 0; s.c = 0; s.d = attr >> 8; s.e = attr & 255;
    s.cf = cf; s.zf = true; s.sf = false;
    return give(s);
  });

  // draw_box ($7519): draws a box of 3 rows by 8 columns at the attribute address DE from HL: its 24
  // attributes, then ($7531) its 24 pixel lines of 8 bytes.
  P.def(0x7519, 'draw_box', r => {
    const s = st(r);
    const de0 = s.d << 8 | s.e;
    let hl = s.h << 8 | s.l, de = de0;
    for (let row = 0; row < 3; row++) {
      de = ldir(hl, de, 8); hl = (hl + 8) & 0xFFFF;
      if (row < 2) de = (de + 0x18) & 0xFFFF;
    }
    P.T += 576;
    s.h = hl >> 8; s.l = hl & 255; s.b = 0; s.c = 0;
    s.d = de0 >> 8; s.e = de0 & 255;
    return box7531(s);
  });
  // $7531: the pixel lines of the box, DE the attribute address (the word the game pops here), HL
  // the source, B as BC's high byte for the LDIRs (0 from both callers)
  function box7531(s) {
    P.T += 44;
    let d = ((s.d - 0x50) * 8) & 255, e = s.e, hl = s.h << 8 | s.l;
    let b = s.b, c = 3, a = 0, cf = false;
    for (;;) {
      P.T += 7 + 11;
      const sb = b, sc = c;
      for (let n = 8; n > 0; n--) {
        const len = (b << 8 | 8);
        let dst = d << 8 | e;
        for (let k = 0; k < len; k++) { wb(dst, M[hl]); hl = (hl + 1) & 0xFFFF; dst = (dst + 1) & 0xFFFF; }
        b = 0;
        P.T += 11 + 7 + (21 * len - 5) + 10 + 4 + 4 + (n > 1 ? 12 : 7);
        d = (d + 1) & 255;
      }
      a = e + 0x20; e = a & 255;
      if (a > 255) { cf = true; a = e; P.T += 27; }
      else { cf = d < 8; d = (d - 8) & 255; a = d; P.T += 37; }
      b = sb; c = (sc - 1) & 255;
      P.T += 14;
      if (c) { P.T += 12; continue; }
      P.T += 7;
      break;
    }
    P.T += 10;
    s.a = a; s.b = b; s.c = 0; s.d = d; s.e = e; s.h = hl >> 8; s.l = hl & 255;
    s.zf = true; s.cf = cf; s.sf = false;
    return give(s);
  }
  P.def(0x7531, 'draw_box_7531', r => box7531(st(r)));

  // render_text ($755A): renders the text at HL, ending in 0, centred into the 8 pixel lines of the
  // 64-pixel-wide buffer at DE: each character's columns from the font ($D900 its width, then a
  // page a column), shifted in a column at a time. Returns HL after the 0, DE the buffer's last
  // byte, A 0, B 0, C the columns left over.
  P.def(0x755A, 'render_text', r => {
    const s = st(r);
    let de = s.d << 8 | s.e, hl = s.h << 8 | s.l;
    for (let i = 0; i < 64; i++) { wb(de, 0); de = (de + 1) & 0xFFFF; }
    de = (de - 1) & 0xFFFF;
    P.T += 11 + 1659 + 13;
    s.d = de >> 8; s.e = de & 255;
    let c = 0x3E;
    for (;;) {
      const ch = M[hl]; hl = (hl + 1) & 0xFFFF;
      if (!ch) { P.T += 29; break; }
      P.T += 57;
      let g = 0xD900 | ch;
      const n = M[g] || 256;
      for (let k = 0; k < n; k++) {
        g = (g + 0x100) & 0xFFFF;
        s.a = M[g];
        P.T += 28;
        call('shift_in_column', s);
        c = (c - 1) & 255;
        P.T += 4 + (k < n - 1 ? 13 : 8);
      }
      s.a = 0; c = (c - 1) & 255;
      P.T += 25;
      call('shift_in_column', s);
      P.T += 22;
    }
    s.h = hl >> 8; s.l = hl & 255; s.b = 0; s.a = 0;
    if (c & 0x80) { P.T += 19; s.c = c; s.zf = false; s.cf = false; s.sf = false; return give(s); }
    P.T += 13 + 12;
    c = ((c >> 1) + 1) & 255;
    for (;;) {
      s.a = 0;
      P.T += 21;
      call('shift_in_column', s);
      c = (c - 1) & 255;
      P.T += 4;
      if (c) P.T += 12; else { P.T += 7; break; }
    }
    P.T += 10;
    s.c = 0; s.a = 0; s.zf = true; s.sf = false;
    return give(s);
  });

  // shift_in_column ($7591): shifts one pixel column into the right of the 8-line buffer whose last
  // byte is DE, every line a bit left: line 7 takes A's bit 0, line 0 its bit 7. A comes back as it
  // was; BC' 0, HL' DE - 64.
  P.def(0x7591, 'shift_in_column', r => {
    const s = st(r);
    let a = s.a, hl = s.d << 8 | s.e, cf = false;
    for (let line = 0; line < 8; line++) {
      cf = !!(a & 1); a = rrc(a);
      for (let k = 0; k < 8; k++) {
        const v = M[hl];
        wb(hl, (v << 1) | (cf ? 1 : 0));
        cf = !!(v & 0x80);
        hl = (hl - 1) & 0xFFFF;
      }
    }
    P.T += 2393;
    s.a = a; s.bc_ = 0; s.hl_ = hl; s.zf = true; s.cf = cf; s.sf = false; s.pf = false;
    return give(s);
  });

  // add_box_border ($75B4): ORs the border at $75A3 (pairs of a left byte, plus one, and a right
  // byte, ended by $FF) into the 8 lines of a box's text buffer whose last byte is DE.
  P.def(0x75B4, 'add_box_border', r => {
    const s = st(r);
    const de = s.d << 8 | s.e;
    let hl = (de + 0xFFC1) & 0xFFFF, c = 0xA3, pairs = 0;
    P.T += 41;
    for (;;) {
      let a = M[0x7500 | c]; c = (c + 1) & 255;
      a = (a + 1) & 255;
      if (a === 0) { P.T += 26; break; }
      wb(hl, M[hl] | a); hl = (hl + 7) & 0xFFFF;
      a = M[0x7500 | c]; c = (c + 1) & 255;
      wb(hl, M[hl] | a); hl = (hl + 1) & 0xFFFF;
      P.T += 88; pairs++;
    }
    s.a = 0; s.b = 0x75; s.c = c; s.d = 0; s.e = 7; s.h = hl >> 8; s.l = hl & 255;
    s.zf = true; s.sf = false; s.pf = false; s.cf = pairs ? false : de + 0xFFC1 > 0xFFFF;
    return give(s);
  });

  // render_text_box ($7625): renders the text at HL into the box buffer at DE and adds the border.
  P.def(0x7625, 'render_text_box', r => {
    const s = st(r);
    P.T += 17;
    call('render_text', s);
    P.T += 10;
    return give(call('add_box_border', s));
  });

  // lines_reason ($75CC): renders reason A for lines, two lines of 16 characters from page
  // $DB + (A >> 2 & 3), offset $80 + 32 x (A & 3), into the box at $EC30 and $EC70 with its border,
  // and draws the box's pixels at the attribute address DE.
  P.def(0x75CC, 'lines_reason', r => {
    const s = st(r);
    const de0 = s.d << 8 | s.e;
    let a = rrc(rrc(s.a));
    const h = ((a & 3) + 0xDB) & 255, l = ((a & 0xC0) >> 1) | 0x80;
    P.T += 85;
    s.h = h; s.l = l; s.a = h; s.d = 0xEC; s.e = 0x30;
    P.T += 17; call('render_text', s);
    P.T += 17; call('add_box_border', s);
    s.h = h; s.l = (l + 0x10) & 255; s.a = s.l; s.d = 0xEC; s.e = 0x70;
    P.T += 35;
    P.T += 17; call('render_text', s);
    P.T += 17; call('add_box_border', s);
    s.b = 0; s.h = 0xEC; s.l = 0x18;
    P.T += 27;
    s.d = de0 >> 8; s.e = de0 & 255;
    return box7531(s);
  });

  // name_box ($7600): the box for the name of the character in page A: 24 attributes at $EB00 in his
  // colour ($17 Eric, $1F Boy Wander, $27 Angelface and Einstein), and his name ($D980, $D98E,
  // $D99C or $D9AA) rendered at $EB78 with the border.
  P.def(0x7600, 'name_box', r => {
    const s = st(r);
    let a = s.a, c = 0x17, e = 0x80;
    if (a !== 0xAC) {
      c = 0x1F; e = 0x8E; a = (a - 0xA7) & 255;
      if (a !== 0) { c = 0x27; e = 0x9C; a = (a - 1) & 255; if (a !== 0) e = 0xAA; }
    }
    for (let i = 0; i < 24; i++) M[0xEB00 + i] = c;
    s.a = a; s.b = 0; s.c = c; s.d = 0xEB; s.e = 0x78; s.h = 0xD9; s.l = e;
    return P.render_text_box(give(s));
  });

  // ---- numbers ---------------------------------------------------------------------------------

  // shift_digit_column ($7632): shifts the column in A into lines 1-7 of the 24-pixel-wide number
  // picture at $D908-$D91F (line 7 takes A's bit 1, line 1 its bit 7). A comes back as it was;
  // HL $D90A, BC 0.
  P.def(0x7632, 'shift_digit_column', r => {
    const s = st(r);
    let a = s.a, hl = 0xD91F, cf;
    a = rrc(a);
    for (let line = 0; line < 7; line++) {
      cf = !!(a & 1); a = rrc(a);
      for (let k = 0; k < 3; k++) {
        const v = M[hl];
        M[hl] = ((v << 1) | (cf ? 1 : 0)) & 255;
        cf = !!(v & 0x80);
        hl--;
      }
    }
    s.a = a; s.h = hl >> 8; s.l = hl & 255; s.b = 0; s.c = 0; s.cf = cf; s.zf = true; s.sf = false;
    return give(s);
  });

  // number_picture ($7646): the picture of the number DE (HL kept): its digits without leading
  // zeros at $D900, ended by 0, then each digit's glyph columns, after a blank one, shifted in
  // ($7632). Returns DE at the 0, A 0.
  P.def(0x7646, 'number_picture', r => {
    const s = st(r);
    const h0 = s.h, l0 = s.l;
    for (let a = 0xD901; a <= 0xD91F; a++) M[a] = 0;
    const n = s.d << 8 | s.e;
    const digits = String(n);
    let turns = 0;
    for (let i = 0; i < digits.length; i++) {
      M[0xD900 + i] = digits.charCodeAt(i);
      if (i < digits.length - 1) turns += digits.charCodeAt(i) - 0x2F;
    }
    M[0xD900 + digits.length] = 0;
    count('number_picture', turns);
    let e = 0, hh = s.hl_ >> 8, hl_l = s.hl_ & 255, bb = (s.bc_ >> 8) & 255;
    if (s.hl_ === undefined) { hh = 0; hl_l = 0; }
    if (s.bc_ === undefined) bb = 0;
    for (;;) {
      const ch = M[0xD900 | e];
      if (!ch) break;
      e = (e + 1) & 255;
      hl_l = ch; hh = 0xD9;
      bb = (M[0xD900 | ch] + 1) & 255;
      s.a = 0;
      let k = bb || 256;
      while (k--) {
        hh = (hh + 1) & 255;
        call('shift_digit_column', s);
        s.a = M[hh << 8 | hl_l];
      }
      bb = 0;
    }
    s.d = 0xD9; s.e = e; s.h = h0; s.l = l0; s.a = 0;
    s.zf = true; s.cf = false; s.sf = false; s.pf = true;
    s.hl_ = hh << 8 | hl_l;
    s.bc_ = ((s.bc_ || 0) & 0xFF) | bb << 8;
    return give(s);
  });

  // print_number ($76C8): prints the number HL in the panel at the screen address DE: 7 lines of 3
  // bytes of its picture; then $76F9.
  P.def(0x76C8, 'print_number', r => {
    const s = st(r);
    let t = s.d; s.d = s.h; s.h = t; t = s.e; s.e = s.l; s.l = t;
    call('number_picture', s);
    t = s.d; s.d = s.h; s.h = t; t = s.e; s.e = s.l; s.l = t;
    let src = 0xD90B, d = s.d;
    const e = s.e;
    for (let i = 0; i < 7; i++) {
      const dst = d << 8 | e;
      for (let k = 0; k < 3; k++) { wb((dst + k) & 0xFFFF, M[src]); src++; }
      d = (d + 1) & 255;
    }
    s.d = d; s.h = src >> 8; s.l = src & 255; s.b = 0; s.c = 0xEA;
    return linesPrinted(s);
  });

  // number_into_box ($76E0): the picture of the number DE, 7 lines of its right 2 bytes, into the
  // lines box at $EB39, 8 bytes a line.
  P.def(0x76E0, 'number_into_box', r => {
    const s = st(r);
    call('number_picture', s);
    let src = 0xD90C, de = 0xEB39, a = 0;
    for (let i = 0; i < 7; i++) {
      M[de] = M[src]; M[de + 1] = M[src + 1];
      src += 3; de = (de + 3) & 0xFFFF;
      a = ((de & 255) + 5) & 255; de = (de & 0xFF00) | a;
    }
    s.a = a; s.b = 0; s.c = 0xF1; s.d = de >> 8; s.e = de & 255; s.h = src >> 8; s.l = src & 255;
    s.zf = a === 0; s.cf = false; s.sf = !!(a & 0x80);
    return give(s);
  });

  // lines_printed ($76F9): after a number is printed, at E the low byte of the screen address:
  // the lines ($DC) go on to the check for an expulsion ($F9BB).
  function linesPrinted(s) {
    s.a = s.e;
    cp(s, s.e, 0xDC);
    if (!s.zf) return give(s);
    return give(call('expel_check', s));
  }
  P.def(0x76F9, 'lines_printed', r => linesPrinted(st(r)));

  // ---- lines -----------------------------------------------------------------------------------

  // give_lines ($7700): gives lines for reason B to the character in page A (Eric $AC, Boy Wander
  // $A7, Angelface $A8, Einstein $A9) from a teacher at row D, column E, when the box over him is
  // in the view ($74AF; otherwise nothing). The amount, (random AND $0E) + 2, times 5 (times 10 on
  // screen), goes on Eric's lines or, for Angelface and Einstein, on the score; the box shows the
  // name and the amount, with a buzz, then the reason, with another, then the screen as it was.
  // The first byte is the game's to switch: cmd_game_over ($F9DC) writes a RET ($C9) there for the
  // last words and the PUSH BC ($C5) back after.
  P.def(0x7700, 'give_lines', r => {
    const s = st(r);
    if (M[0x7700] === 0xC9) return give(s);
    const a0 = s.a, f0 = s.f, fl0 = [s.zf, s.cf, s.sf, s.pf], b0 = s.b, c0 = s.c;
    call('save_box_area', s);
    if (s.cf) {
      s.a = a0; s.f = f0; [s.zf, s.cf, s.sf, s.pf] = fl0; s.b = b0; s.c = c0;
      return give(s);
    }
    const attr = s.d << 8 | s.e;
    s.a = a0; s.f = f0; [s.zf, s.cf, s.sf, s.pf] = fl0;
    call('name_box', s);
    call('random', s);
    const amount = (((s.a & 0x0E) + 2) * 5) & 255;
    s.a = a0;
    if (a0 !== 0xA7) {
      let v, at, scr;
      if (a0 === 0xAC) { at = 0x7FC6; scr = 0x51DC; } else { at = 0x7FC4; scr = 0x51BC; }
      v = (P.w(at) + amount) & 0xFFFF;
      P.setw(at, v);
      s.h = v >> 8; s.l = v & 255; s.d = scr >> 8; s.e = scr & 255;
      call('print_number', s);
    }
    s.d = 0; s.e = amount;
    call('number_into_box', s);
    s.d = attr >> 8; s.e = attr & 255; s.h = 0xEB; s.l = 0x00;
    call('draw_box', s);
    // the first buzz: $2800 turns
    let a = rrc3(M[0xEB00]) & 7, t = P.T;
    for (let d = 0x28; d > 0; d--) {
      for (let e = 256; e > 0; e--) {
        P.io.out(0xFE, a, t);
        a ^= 0x10;
        t += 11 + 7 + 7 + 255 + 4;
        if (e > 1) t += 12; else t += 7 + 4 + (d > 1 ? 12 : 7);
      }
    }
    P.T = t + 10 + 10 + 11 + 11 + 4 + 17;
    s.b = b0; s.c = c0; s.d = attr >> 8; s.e = attr & 255;
    const a1 = a;
    s.a = b0;
    call('lines_reason', s);
    P.T += 10;
    s.a = a1;
    s.d = attr >> 8; s.e = attr & 255;
    return buzz776F(s);
  });
  // $776F: the second buzz, $1400 turns, the border back to blue, and the screen put back from
  // $EA00 at the attribute address DE (the word the game pops at $7784)
  function buzz776F(s) {
    const attr = s.d << 8 | s.e;
    P.T += 10;
    let a = s.a, t = P.T;
    for (let d = 0x14; d > 0; d--) {
      for (let e = 256; e > 0; e--) {
        P.io.out(0xFE, a, t);
        a ^= 0x10;
        t += 11 + 7 + 7 + 645 + 4;
        if (e > 1) t += 12; else t += 7 + 4 + (d > 1 ? 12 : 7);
      }
    }
    t += 7;
    P.io.out(0xFE, 1, t);
    P.T = t + 11 + 10 + 10 + 10;
    s.a = 1; s.b = 0; s.d = attr >> 8; s.e = attr & 255; s.h = 0xEA; s.l = 0x00;
    return give(call('draw_box', s));
  }
  P.def(0x776F, 'give_lines_776F', r => buzz776F(st(r)));

  // eric_misbehaving ($77AC): whether a teacher sees Eric where he should not be and gives him
  // lines: sitting on the stairs (0), in the head's study or the staffroom (1), in the wrong room
  // once the lesson has begun (2, or 5-7 from the lesson's teacher), not in his seat when told to
  // sit (3), sitting on the floor (4). The teacher who gave lines last is out of sight while the
  // count at $7FF2 runs down, and from $4B up nothing is checked.
  P.def(0x77AC, 'eric_misbehaving', r => {
    const s = st(r);
    let a = M[0x7FF2];
    s.h = 0x7F; s.l = 0xF2;
    if (a) {
      M[0x7FF2] = (a - 1) & 255;
      if (a >= 0x4B) { s.a = a; cp(s, a, 0x4B); return give(s); }
    }
    let c = M[0xAC61];
    const b = M[0xAC62];
    if (M[0x7FFB] & 4) {
      a = c; c = 0x9B;
      if (a >= 0x9C) { c = 0xA2; if (a >= 0xA3) c = 0xA9; }
    }
    s.b = b; s.c = c;
    let tbl = c === 0x9B ? 0x7790 : c === 0xA2 ? 0x779C : c === 0xA9 ? 0x77A6 : -1;
    let de, reason = -1, cf = false;
    s.h = 0x7F; s.l = 0xFB;
    if (tbl < 0) {
      de = 0x77A6;
      if (M[0x7FFB] & 0x80) reason = 0;
    } else {
      let p = tbl, turns = 0;
      for (;;) { const lim = M[p]; p += 2; turns++; if (b < lim) break; }
      count('eric_misbehaving', turns);
      de = p - 1;
    }
    let at = 0x77F8;
    s.d = de >> 8; s.e = de & 255;
    while (reason < 0) {
      if (at === 0x77F8) {
        if (M[de] === 0) { reason = 1; break; }
        a = M[de]; s.l = 0xC8;
        at = (M[0x7FC8] & 0x80) ? 0x7805 : 0x782B;
      } else if (at === 0x7805) {
        a = M[0x7FF4] & 7;
        if (a !== M[de]) { reason = 2; break; }
        a = M[0x7FC8];
        cf = !!(a & 0x40);
        at = 0x7814;
      } else if (at === 0x7814) {
        a = M[0xAC60];
        if (cf) {
          a &= 0x0F;
          if (a === 5) { s.a = a; s.zf = true; s.cf = false; s.sf = false; return give(s); }
          reason = 3;
        } else {
          a &= 7;
          if (a < 6) { s.a = a; s.cf = true; s.zf = false; s.sf = true; return give(s); }
          reason = 4;
        }
      } else if (at === 0x782B) {
        if (a >= 5) { cf = false; at = 0x7814; continue; }
        a = M[0x7FF8];
        if (a >= 0x13) { cf = false; at = 0x7814; continue; }
        at = 0x7805;
      }
    }
    // $7838: reason found
    let d = reason, e = de & 255;
    const cool = M[0x7FF2];
    if (cool) {
      const t = M[0x7FF3] << 8;
      e = M[t | 0x62]; wb(t | 0x62, 0xFF);
    }
    s.a = cool; s.zf = cool === 0;
    s.d = c; s.e = b; s.h = 0xAC; s.l = 0x60;
    call('floor_of_row', s);
    call('teacher_sees_place', s);
    if (!s.cf) {
      s.a = cool; s.zf = cool === 0; s.d = d; s.e = e;
      if (cool) { s.h = M[0x7FF3]; s.l = 0x62; wb(s.h << 8 | 0x62, e); s.a = s.h; }
      return give(s);
    }
    s.a = cool; s.zf = cool === 0; s.d = d; s.e = e;
    if (cool) { s.a = M[0x7FF3]; wb(s.a << 8 | 0x62, e); }
    s.b = d;
    const hlx = s.hl_ === undefined ? 0 : s.hl_;
    const h = hlx >> 8;
    M[0x7FF2] = 0x96; M[0x7FF3] = h;
    s.h = h; s.l = 0x61;
    s.e = M[h << 8 | 0x62]; s.d = M[h << 8 | 0x61];
    if (s.b === 2) {
      a = ((M[0x7FF4] & 0xF0) >> 4) + 0xA3;
      if (a === h) {
        let bb = 5;
        a = M[0x7FC8];
        if (!(a & 0x20)) a |= 0x20;
        else { a ^= 0x10; bb = 6; if (a & 0x10) bb = 7; }
        M[0x7FC8] = a;
        s.b = bb;
      }
    }
    s.a = 0xAC;
    return give(call('give_lines', s));
  });

  // blame_a_boy ($78AA): a teacher knocked down (page H) blames the boy nearest him on his floor and
  // in his sight ($6EA7) of Eric, Boy Wander, Angelface and Einstein (their places at $7F8C-$7F93):
  // lines for reason 8, the box a row lower; nobody when none is there. HL kept.
  P.def(0x78AA, 'blame_a_boy', r => {
    const s = st(r);
    const h0 = s.h, l0 = s.l;
    let a = M[0x7FFB];
    s.e = M[0xAC62]; s.d = M[0xAC61]; s.h = 0xAC; s.l = 0x61;
    s.b = 3; s.c = 0x8E;
    if (a & 4) {
      a = s.d; s.d = 0x9B;
      if (a >= 0x9C) { s.d = 0xA2; if (a >= 0xA3) s.d = 0xA9; }
      s.a = a;
    } else { s.a = a; call('floor_of_row', s); }
    M[0x7F8C] = s.e; M[0x7F8D] = s.d;
    s.h = 0xA7;
    do {
      call('floor_of_character', s);
      const l = s.c, pg = s.h;
      M[0x7F00 | l] = s.e; M[0x7F00 | ((l + 1) & 255)] = s.d;
      s.l = (l + 2) & 255; s.c = s.l; s.a = pg; s.h = (pg + 1) & 255;
      s.b = (s.b - 1) & 255;
    } while (s.b);
    s.h = h0; s.l = 0x61;
    s.e = M[h0 << 8 | 0x62]; s.d = M[h0 << 8 | 0x61];
    call('vision_range', s);
    let p = 0x7F93;
    for (let k = 0; k < 4; k++) {
      const fl = M[p]; p--;
      const col = M[p];
      M[p] = 0xFF;
      if (fl === s.d && col <= s.b && col >= s.c) {
        M[p] = col >= s.e ? col - s.e : (s.e - col) & 255;
      }
      p--;
    }
    p++;
    a = 0xFF;
    for (let k = 0; k < 4; k++) { if (!(a < M[p])) a = M[p]; p += 2; }
    if (a === 0xFF) {
      s.a = 0; s.zf = true; s.h = h0; s.l = l0; s.b = 0; s.d = s.d; s.e = s.e;
      return give(s);
    }
    s.d = (s.d + 1) & 255;
    s.b = 8;
    let c = 0xAC, l = 0x8C;
    if (a !== M[0x7F8C]) { c = 0xA6; do { c++; l += 2; } while (a !== M[0x7F00 | l]); }
    s.c = c; s.a = c; s.h = 0x7F; s.l = l;
    call('give_lines', s);
    s.h = h0; s.l = l0;
    return give(s);
  });

  // lines_for_tales ($7CA0): Einstein ($A9) gets lines for telling tales, reason 9.
  P.def(0x7CA0, 'lines_for_tales', r => {
    const s = st(r);
    s.a = 0xA9; s.b = 9;
    return linesFromTeacher(s);
  });
  // lines_from_teacher ($7CA4): lines for reason B to the character in page A from the teacher in
  // page H, the box placed by his row and column. Returns HL at his offset $61.
  function linesFromTeacher(s) {
    const h = s.h;
    s.l = 0x61; s.d = M[h << 8 | 0x61]; s.e = M[h << 8 | 0x62]; s.l = 0x62;
    call('give_lines', s);
    s.h = h; s.l = 0x61;
    return give(s);
  }
  P.def(0x7CA4, 'lines_from_teacher', r => linesFromTeacher(st(r)));

  // tales_punished ($7CE0): the teacher in page H punishes Einstein for telling tales (lines,
  // $7CA0) when a random number is below (H - $A3) x 16; otherwise returns L $FF.
  P.def(0x7CE0, 'tales_punished', r => {
    const s = st(r);
    s.l = (((s.h - 0xA3) & 255) * 16) & 255;
    call('random', s);
    cp(s, s.a, s.l);
    s.l = 0xFF;
    if (!s.cf) return give(s);
    s.a = 0xA9; s.b = 9;
    return linesFromTeacher(s);
  });

  // ---- the lesson box --------------------------------------------------------------------------

  // lesson_box ($7940): the lesson box at $5AAC: the teacher's name ($D9B8 + 14 x the teacher, from
  // bits 4-7 of $7FF4), "REVISION"-like lines for rooms 5-7 ($DA80, $DA89), and the room's name
  // ($DA80 + 16 x room).
  P.def(0x7940, 'lesson_box', r => {
    const s = st(r);
    const room = M[0x7FF4] & 7;
    s.d = 0xED; s.e = 0x30; s.h = 0xDA; s.l = room === 5 ? 0x80 : 0x89;
    if (room < 5) {
      const x = M[0x7FF4] & 0xF0, hh = rrc3(x);
      s.l = (x - hh + 0xB8) & 255; s.h = 0xD9;
    }
    call('render_text', s);
    s.h = 0xDA; s.l = (((M[0x7FF4] & 7) << 4) + 0x80) & 255;
    return lessonBoxRoom(s);
  });
  // lesson_box_room ($7975): renders the text at HL at $ED80 and draws the lesson box.
  function lessonBoxRoom(s) {
    s.d = 0xED; s.e = 0x80;
    call('render_text', s);
    s.h = 0xED; s.l = 0x00; s.d = 0x5A; s.e = 0xAC;
    return give(call('draw_box', s));
  }
  P.def(0x7975, 'lesson_box_room', r => lessonBoxRoom(st(r)));

  // ---- Einstein's answers ----------------------------------------------------------------------

  // cmd_einstein_answers ($79BA): command, waits until a teacher has asked a question (bit 7 of
  // $7FC9), then says the answer the teacher left at his $6B-$6C ($7986), the command becoming
  // $79CA.
  P.def(0x79BA, 'cmd_einstein_answers', r => {
    const s = st(r);
    let a = M[0x7FC9];
    const cf = a >> 7;
    s.a = ((a << 1) | cf) & 255; s.cf = !!cf;
    if (!cf) return give(s);
    M[page(s) | 0x63] = 0xCA; M[page(s) | 0x6A] = 0x79; s.l = 0x6A;
    return P.sub_speak(give(s));
  });

  // einstein_answered ($79CA): clears bit 7 of $7FC9 and makes $79BA the command again.
  P.def(0x79CA, 'einstein_answered', r => {
    const s = st(r);
    M[page(s) | 0x63] = 0xBA;
    M[0x7FC9] &= 0x7F;
    s.h = 0x7F; s.l = 0xC9;
    return give(s);
  });

  // ---- where Eric is ---------------------------------------------------------------------------

  // eric_floor ($79FD): D Eric's row, or while he jumps the floor nearest it ($7A0A), E his column.
  P.def(0x79FD, 'eric_floor', r => {
    const s = st(r);
    const row = M[0xAC61], col = M[0xAC62];
    s.a = row; s.d = row; s.e = col;
    if (!(M[0x7FFB] & 4)) { s.zf = true; return give(s); }
    return floorNearest(s);
  });
  // floor_nearest ($7A0A): D the floor nearest row A ($9B below $9C, $A2 below $A3, else $A9).
  function floorNearest(s) {
    const a = s.a;
    s.d = 0x9B;
    if (a >= 0x9C) { s.d = 0xA2; if (a >= 0xA3) s.d = 0xA9; cp(s, a, 0xA3); } else cp(s, a, 0x9C);
    return give(s);
  }
  P.def(0x7A0A, 'floor_nearest', r => floorNearest(st(r)));

  // eric_in_lesson_room ($79D4): Z when Eric is in the room of the lesson (bits 0-2 of $7FF4), from
  // the table of column limits and rooms at $7790; NZ on the stairs. HL kept.
  function ericInLessonRoom(s) {
    take(s, P.eric_floor(give(s)));
    let a = s.d;
    const p0 = a === 0x9B ? 0x7790 : a === 0xA2 ? 0x779C : a === 0xA9 ? 0x77A6 : -1;
    if (p0 < 0) { s.a = a; cp(s, a, 0xA9); return give(s); }
    a = s.e;
    let p = p0, turns = 0;
    for (;;) { const lim = M[p]; p += 2; turns++; if (a < lim) break; }
    count('eric_in_lesson_room', turns);
    p--;
    a = M[0x7FF4] & 7;
    s.a = a; cp(s, a, M[p]);
    return give(s);
  }
  P.def(0x79D4, 'eric_in_lesson_room', r => ericInLessonRoom(st(r)));

  // ---- questions -------------------------------------------------------------------------------

  // ask_question ($7A32): the question the teacher in page H asks and Einstein's answer: Mr Wacker
  // a product of two random numbers from 32 to 99 (at $F008 and $F00D, the product at $F017);
  // the others one of 42 pairs from their tables ($7A1A, $7A22, $7A2A), or Mr Creak his birth
  // year ($F923). Einstein's message at $A96B, the teacher's at his $6B-$6C, and his subcommand
  // $7986. Returns HL at the teacher's $69.
  P.def(0x7A32, 'ask_question', r => {
    const s = st(r);
    const h0 = s.h, l0 = s.l;
    let a = s.h, hl;
    if (a === 0xA3) {
      hl = 0xF008;
      let n1 = 0, turns = 0;
      s.b = 2;
      for (;;) {
        s.c = a;
        do { call('random', s); a = s.a & 0x7F; s.a = a; } while (a >= 0x64 || a < 0x20);
        let t = 0x2F, x = a;
        do { t++; x -= 10; turns++; } while (x >= 0);
        M[hl] = t; M[(hl & 0xFF00) | ((hl + 1) & 255)] = (x + 0x3A) & 255;
        hl = 0xF00D;
        s.b = (s.b - 1) & 255;
        if (!s.b) break;
      }
      n1 = s.c;
      const n2 = a;
      const prod = n1 * n2;
      turns += n2;
      const th = Math.floor(prod / 1000), rem = prod % 1000, hu = Math.floor(rem / 100), r2 = rem % 100;
      turns += th + hu + Math.floor(r2 / 10) + 3;
      count('ask_question', turns);
      M[0xF017] = 0x30 + th; M[0xF018] = 0x30 + hu;
      M[0xF019] = 0x30 + Math.floor(r2 / 10); M[0xF01A] = 0x30 + r2 % 10;
      s.h = 0x7A; s.l = 0x18;
    } else {
      a = (a - 0xA4) & 255;
      s.a = a; s.zf = a === 0; s.cf = h0 < 0xA4; s.sf = !!(a & 0x80);
      s.h = 0x7A; s.l = 0x1A;
      const o = P.creak_question(give(s));
      take(s, o);
      if (o && o.up) return tail7AC9(s, h0, l0);
      s.b = 0x80;
      if (!s.zf) {
        s.b = 0xAA; s.l = 0x22; s.a = (s.a - 1) & 255;
        if (s.a !== 0) { s.l = 0x2A; s.b = 0xD4; }
      }
      do call('random', s); while (s.a >= 0x2A);
      a = (s.a + s.b) & 255;
      if (a & 1) s.l = (s.l + 4) & 255;
      let p = s.h << 8 | s.l;
      M[0xF000 | M[p]] = a;
      s.l = (s.l + 1) & 255; p = s.h << 8 | s.l;
      a ^= 1;
      M[0xF000 | M[p]] = a;
      s.l = (s.l + 1) & 255;
      s.a = a;
    }
    // $7AC0
    let p = s.h << 8 | s.l;
    s.e = M[p]; s.d = 0xF0;
    M[0xA96B] = s.e; M[0xA96C] = 0xF0;
    s.l = (s.l + 1) & 255;
    s.e = M[s.h << 8 | s.l];
    return tail7AC9(s, h0, l0);
  });
  // $7AC9: the teacher (h, l: the HL ask_question pushed) gets the message DE and the subcommand
  // $7986
  function tail7AC9(s, h, l) {
    s.h = h; s.l = 0x69;
    M[h << 8 | 0x6B] = s.e; M[h << 8 | 0x6C] = s.d;
    M[h << 8 | 0x6A] = 0x79; M[h << 8 | 0x69] = 0x86;
    return give(s);
  }
  P.def(0x7AC9, 'ask_question_7AC9', r => { const s = st(r); return tail7AC9(s, s.h, s.l); });

  // ---- the way to a place ----------------------------------------------------------------------

  // way_to ($7ADC): which way the character in page H goes to reach row D, column E: 0 there, 1 up
  // the stairs, 2 down, 3 left, 4 right. On a staircase he keeps going the way he faces on it; on
  // the wrong floor, or the wrong side of a floor's wall, the way leads to the staircase.
  P.def(0x7ADC, 'way_to', r => {
    const s = st(r);
    const h = page(s);
    let l = 0x61, a = M[h | l], d = s.d, e = s.e, zf = false, cf = false;
    const done = v => { s.a = v; s.l = l; s.d = d; s.e = e; s.zf = zf; s.cf = cf; s.sf = !!(v & 0x80); return give(s); };
    if (a !== 0x9B && a !== 0xA2 && a !== 0xA9) {
      l = 0x60;
      const x = ((M[h | 0x62] + 0x50) & 255) ^ M[h | 0x60];
      cf = !!(x & 0x80); zf = false;
      return done(cf ? 2 : 1);
    }
    let at = 0x7AF8;
    for (;;) {
      switch (at) {
        case 0x7AF8:
          zf = a === d; cf = a < d;
          if (!zf) { at = 0x7B3D; break; }
          l = 0x62; a = M[h | l];
          { const x = a - e; zf = (x & 255) === 0; cf = x < 0; a = x & 255; }
          if (zf) return done(a);
          l = 0x61; a = M[h | l];
          zf = a === 0xA9; cf = a < 0xA9;
          if (!zf) { at = 0x7B0D; break; }
          l = 0x62; at = 0x7B06; break;
        case 0x7B06:
          a = M[h | l]; zf = a === e; cf = a < e; at = 0x7B08; break;
        case 0x7B08:
          zf = false; a = 3 + (cf ? 1 : 0); cf = false;
          return done(a);
        case 0x7B0D:
          zf = a === 0xA2; l = 0x62; a = zf ? 0x26 : 0x39;
          { const m = M[h | l]; zf = a === m; cf = a < m; }
          if (cf) { at = 0x7B2B; break; }
          zf = a === e; cf = a < e;
          if (!cf) { at = 0x7B06; break; }
          at = 0x7B1C; break;
        case 0x7B1C:
          a = M[h | l]; zf = a === 0x0C; cf = a < 0x0C;
          if (!zf) { at = 0x7B08; break; }
          l = 0x60; zf = !(M[h | l] & 0x80);
          if (zf) return done(4);
          return done(2);
        case 0x7B2B:
          zf = a === e; cf = a < e;
          if (cf) { at = 0x7B06; break; }
          at = 0x7B2E; break;
        case 0x7B2E:
          a = M[h | l]; zf = a === 0x4D; cf = a < 0x4D;
          if (!zf) { at = 0x7B08; break; }
          l = 0x60; zf = !(M[h | l] & 0x80);
          if (!zf) return done(3);
          return done(2);
        case 0x7B3D:
          if (!cf) { at = 0x7B4D; break; }
          zf = a === 0xA2; cf = a < 0xA2; l = (l + 1) & 255; a = zf ? 0x26 : 0x39;
          at = 0x7B48; break;
        case 0x7B48:
          { const m = M[h | l]; zf = a === m; cf = a < m; }
          at = cf ? 0x7B2E : 0x7B1C; break;
        case 0x7B4D: {
          const t = d;
          d = 0x9B; zf = t === 0xA2; cf = t < 0xA2; a = 0x39;
          if (!cf) { d = 0xA2; a = 0x26; }
          zf = a === e; cf = a < e; e = cf ? 0x61 : 0x01;
          a = M[h | l]; zf = a === 0xA9; cf = a < 0xA9; l = (l + 1) & 255;
          at = zf ? 0x7B67 : 0x7B86; break;
        }
        case 0x7B67: {
          a = 0x13; e = (e - 1) & 255;
          if (e !== 0) a = 0x46;
          const m = M[h | l]; zf = a === m; cf = !(a < m);
          if (!zf) { at = 0x7B08; break; }
          l = 0x60;
          const right = !!(M[h | l] & 0x80);
          zf = !right;
          if (a === 0x13) return done(right ? 3 : 1);
          return done(right ? 1 : 4);
        }
        case 0x7B86: {
          const m = M[h | l];
          a = 0x26 < m ? 0x61 : 0x01;
          zf = a === e; cf = a < e;
          if (zf) { at = 0x7B67; break; }
          cf = !cf;
          at = cf ? 0x7B2E : 0x7B1C; break;
        }
        default: throw new Error('way_to: no place $' + at.toString(16));
      }
    }
  });

  // ---- chasing Eric ----------------------------------------------------------------------------

  // chase_give_up ($7B96): Eric is in the lesson's room: the command list pointer (HL at offset
  // $76) goes back to DE, the subcommand ends and so does the command.
  function chaseGiveUp(s) {
    const h = page(s);
    M[h | s.l] = s.d; s.l = (s.l - 1) & 255; M[h | s.l] = s.e;
    s.l = 0x6A; M[h | 0x6A] = 0;
    return give(call('end_command', s));
  }
  P.def(0x7B96, 'chase_give_up', r => chaseGiveUp(st(r)));

  // sub_chase_eric ($7BA0): subcommand of a teacher fetching Eric to the lesson, at full speed: on
  // the floor of Eric, or at his place, the chase ends with a new lesson and is given up when Eric
  // is in the lesson's room (the list two GOTOs back); at Eric's place the teacher turns round when
  // FRAMES' low byte is 0; otherwise the first half of a step his way ($7BDF).
  P.def(0x7BA0, 'sub_chase_eric', r => {
    const s = st(r);
    call('eric_floor', s);
    call('walk_fast', s);
    call('way_to', s);
    const a = s.a;
    if (a === 0 || a >= 3) {
      s.l = 0x7A;
      if (M[page(s) | 0x7A] & 1) return give(call('end_subcommand', s));
      s.b = a;
      call('eric_in_lesson_room', s);
      s.a = s.b;
      if (s.zf) {
        const h = page(s);
        let de = M[h | 0x75] | M[h | 0x76] << 8, turns = 0;
        s.l = 0x76;
        for (let b = 2; b > 0; b--) {
          do { de = (de - 1) & 0xFFFF; turns++; } while (M[de] !== 0xBE);
        }
        count('sub_chase_eric', turns);
        s.d = de >> 8; s.e = de & 255; s.b = 0; s.a = 0xBE; s.zf = true; s.cf = false;
        return chaseGiveUp(s);
      }
    }
    return chase7BCF(s);
  });
  function chase7BCF(s) {
    if (s.a === 0) {
      const f = P.irqByte(0x5C78);
      s.a = f;
      if (f) { s.zf = false; s.sf = !!(f & 0x80); return give(s); }
      return turnRound(s);
    }
    return chase7BDF(s);
  }
  // $7BD7: the teacher turns round
  function turnRound(s) {
    call('update_character', s);
    s.a ^= 0x80;
    return give(call('set_character_state', s));
  }
  // $7BDF: the first half of a step the way A: the row and column offsets of the second half go to
  // $6C and $6B, the subcommand becomes $7BFB, and the teacher takes his stride (state + 1) after
  // the first half's offsets (up the stairs, a row up)
  function chase7BDF(s) {
    const h = page(s), a = s.a;
    let b = 0, c = 0, d = 0;
    cp(s, a, 3);
    s.l = 0x60;
    const right = !!(M[h | 0x60] & 0x80);
    if (a < 3) {
      b = 1;
      if (((a - 1) & 255) === 0) { b = 0; d = 0xFF; }
      c = right ? 1 : 0xFF;
    } else if (a !== 3) {
      if (!right) return turnRound(s);
      c = 1;
    } else {
      if (right) return turnRound(s);
      c = 0xFF;
    }
    M[h | 0x6B] = c; M[h | 0x6C] = b; M[h | 0x69] = 0xFB;
    s.b = b; s.c = c; s.d = d; s.e = 0; s.l = 0x69;
    call('update_character', s);
    const st1 = (s.a + 1) & 255;
    s.l = st1; s.b = d; s.c = 0;
    s.d = (d + s.d) & 255; s.a = st1;
    return give(call('set_character_state', s));
  }
  P.def(0x7BDF, 'sub_chase_eric_7BDF', r => chase7BDF(st(r)));

  // chase_step ($7BFB): the second half of the chasing teacher's step: moves him by the offsets at
  // $6C (row) and $6B (column), his state's low bits on by the column offset, and makes $7BA0 the
  // subcommand again.
  P.def(0x7BFB, 'chase_step', r => {
    const s = st(r);
    const h = page(s);
    M[h | 0x69] = 0xA0;
    call('update_character', s);
    const b = s.a;
    s.l = 0x6B;
    s.d = (s.d + M[h | 0x6C]) & 255;
    s.e = (s.e + M[h | 0x6B]) & 255;
    const c = (M[h | 0x6B] + b) & 3;
    s.b = b; s.c = c;
    s.a = ((b & 0xFC) + c) & 255;
    return give(call('set_character_state', s));
  });

  // cmd_check_eric_present ($7C6E): command, raises signal 7 (the meal has begun) and, unless Eric
  // is in the room ($79D4), fetches him ($7C7B).
  P.def(0x7C6E, 'cmd_check_eric_present', r => {
    const s = st(r);
    M[0x7FC8] |= 0x80;
    s.d = 0x7F; s.e = 0xC8;
    return check7C75(s);
  });
  // $7C75: Eric in the room? then the teacher walks to column $21 and the command resumes at $7C97
  function check7C75(s) {
    call('eric_in_lesson_room', s);
    s.d = 0x97; s.e = 0x21;
    return fetchEric(s);
  }
  P.def(0x7C75, 'cmd_check_eric_present_7C75', r => check7C75(st(r)));
  // fetch_eric ($7C7B): with NZ chases Eric ($7BA0); with Z the subcommand walks to column E
  // ($633C) and the command resumes at $7Cxx, xx = D
  function fetchEric(s) {
    const h = page(s);
    s.l = 0x69;
    if (!s.zf) {
      M[h | 0x69] = 0xA0; M[h | 0x6A] = 0x7B; s.l = 0x6A;
      return P.sub_chase_eric(give(s));
    }
    M[h | 0x69] = 0x3C; M[h | 0x6A] = 0x63; M[h | 0x6B] = s.e; M[h | 0x6C] = 0;
    M[h | 0x63] = s.d; s.l = 0x63;
    return give(call('sub_walk_to', s));
  }
  P.def(0x7C7B, 'fetch_eric', r => fetchEric(st(r)));
  // $7C97 (the listing's dead_7C97, reached as the resuming place $7C97 set at $7C75): Eric still
  // in the room? then the teacher walks back to column $3E and the command resumes at $7C75
  P.def(0x7C97, 'check_eric_again', r => {
    const s = st(r);
    call('eric_in_lesson_room', s);
    s.d = 0x75; s.e = 0x3E;
    return fetchEric(s);
  });

  // ---- commands --------------------------------------------------------------------------------

  // cmd_wait_for_lesson ($7C3F): command, ends once $7FF8 is below $0F; until then restarts the
  // character's list for the lesson ($7C47).
  P.def(0x7C3F, 'cmd_wait_for_lesson', r => {
    const s = st(r);
    s.a = M[0x7FF8];
    cp(s, s.a, 0x0F);
    if (s.cf) return give(call('end_command', s));
    return restartList(s);
  });
  // cmd_restart_list ($7C47): command, the character's list for the lesson ($FE00 + $7FF9) again
  // ($671B), and the subcommand ends.
  function restartList(s) {
    s.a = M[0x7FF9];
    s.e = M[0xFE00 | s.a]; s.a = s.e; s.b = 1; s.d = 0xFE;
    call('set_command_lists', s);
    return give(call('end_subcommand', s));
  }
  P.def(0x7C47, 'cmd_restart_list', r => restartList(st(r)));

  // cmd_set_move_routine ($7C5A): command (two bytes, an address), the character's per-move routine
  // at $7C-$7D; then the next command at once ($628A). Four NOPs, then $7C5E.
  P.def(0x7C5A, 'cmd_set_move_routine', r => setMoveRoutine(st(r)));
  function setMoveRoutine(s) {
    const h = s.h;
    s.l = 0x7C;
    call('next_command_byte', s);
    s.h = h; s.l = 0x7C; M[h << 8 | 0x7C] = s.a;
    s.l = 0x7D;
    call('next_command_byte', s);
    s.h = h; s.l = 0x7D; M[h << 8 | 0x7D] = s.a;
    return give(jump(0x628A, s));
  }
  P.def(0x7C5E, 'cmd_set_move_routine_2', r => setMoveRoutine(st(r)));

  // ---- teachers and Einstein -------------------------------------------------------------------

  // einstein_says ($7CAF): Einstein's message becomes BC ($A96B), and $7CB6 (drops its return).
  P.def(0x7CAF, 'einstein_says', r => {
    const s = st(r);
    const ret = needRet(r, 'einstein_says');
    M[0xA96B] = s.c; M[0xA96C] = s.b;
    s.d = s.h; s.e = s.l; s.h = 0xA9; s.l = 0x6C;
    return waitForEinstein(s, ret);
  });
  // wait_for_einstein ($7CB6): raises bit 7 of $7FC9 (Einstein's cue) and gives the teacher in page
  // D the subcommand $7CC8, his command resuming at the return address: returns up.
  function waitForEinstein(s, ret) {
    M[0x7FC9] |= 0x80;
    const h = s.d << 8;
    s.h = s.d; s.l = s.e; s.d = 0x7F; s.e = 0xC9;
    M[h | 0x6A] = 0x7C; M[h | 0x69] = 0xC8;
    s.d = ret >> 8; s.e = ret & 255;
    M[h | 0x63] = s.e; s.l = 0x63;
    return up(s);
  }
  P.def(0x7CB6, 'wait_for_einstein', r => waitForEinstein(st(r), needRet(r, 'wait_for_einstein')));

  // sub_wait_for_einstein ($7CC8): subcommand, ends once Einstein has spoken (bit 7 of $7FC9 clear).
  P.def(0x7CC8, 'sub_wait_for_einstein', r => {
    const s = st(r);
    const a = M[0x7FC9];
    s.a = ((a << 1) | (a >> 7)) & 255; s.cf = !!(a & 0x80);
    if (s.cf) return give(s);
    return give(call('end_subcommand', s));
  });

  // wait_for_einstein_seated ($7CD0): once Einstein sits in class (state $15 at $A960), Z when Eric
  // is in the lesson's room ($79D4); until then the teacher's command resumes at the CALL that came
  // here (r.ret - 3) and it returns up.
  P.def(0x7CD0, 'wait_for_einstein_seated', r => {
    const s = st(r);
    s.a = M[0xA960];
    cp(s, s.a, 0x15);
    if (s.zf) return ericInLessonRoom(s);
    const ret = needRet(r, 'wait_for_einstein_seated');
    s.d = ret >> 8; s.e = ret & 255; s.l = 0x63;
    const a = (s.e - 3) & 255;
    cp(s, s.e, 3); s.a = a;
    M[page(s) | 0x63] = a;
    return up(s);
  });

  // start_subcommand ($7CF1): starts the subcommand BC for the character in page H, his command to
  // resume at the return address r.ret, and runs it now (P.jump); returns up.
  function startSubcommand(s, ret) {
    const h = page(s);
    M[h | 0x6A] = s.b; M[h | 0x69] = s.c;
    s.d = ret >> 8; s.e = ret & 255;
    M[h | 0x63] = s.e; s.l = 0x63;
    return up(jump(s.b << 8 | s.c, s));
  }
  P.def(0x7CF1, 'start_subcommand', r => startSubcommand(st(r), needRet(r, 'start_subcommand')));

  // say_message ($7D26): the character's message becomes BC (his $6B-$6C) and the subcommand $7986
  // starts ($7CF1); returns up.
  function sayMessage(s, ret) {
    const h = page(s);
    M[h | 0x6C] = s.b; M[h | 0x6B] = s.c; s.l = 0x6B;
    s.b = 0x79; s.c = 0x86;
    return startSubcommand(s, ret);
  }
  P.def(0x7D26, 'say_message', r => sayMessage(st(r), needRet(r, 'say_message')));

  // set_homework ($7CFC): "TURN TO PAGE nnn ..." ($F262, the page at $F26F) or "ANSWER THE
  // QUESTIONS ON PAGE nnn ..." ($F29D, at $F2BA) at random, the page from 128 to 255; then says it
  // ($7D26); returns up.
  function setHomework(s, ret) {
    s.d = 0xF2; s.e = 0x6F; s.c = 0x62; s.b = 0xF2;
    call('random', s);
    let a = s.a;
    if (!(a & 0x80)) { s.e = 0xBA; s.c = 0x9D; }
    a = 0x80 | (a & 0x7F);
    const p = s.d << 8 | s.e;
    const hund = Math.floor(a / 100), rest = a % 100, tens = Math.floor(rest / 10);
    M[p] = 0x30 + hund; M[0xF200 | ((s.e + 1) & 255)] = 0x30 + tens; M[0xF200 | ((s.e + 2) & 255)] = 0x30 + rest % 10;
    count('set_homework', hund + tens + 2);
    s.e = (s.e + 2) & 255;
    s.a = 0x30 + rest % 10;
    return sayMessage(s, ret);
  }
  P.def(0x7CFC, 'set_homework', r => setHomework(st(r), needRet(r, 'set_homework')));

  // teach_board_lesson ($7D30): a teacher's lesson at a board, unless in the map room (top floor,
  // column $3A on), which has none (homework, $7D70): wipes the nearest board ($71DC), walks 3
  // columns on ($633C, $7D44), writes on it 3 times in 8 ($7264, $7D54), and 3 times in 8 after that
  // says "WRITE AN ESSAY ..." ($F2D6, $7D61) or else sets homework; then paces 3 columns back and
  // forth ($7D73). Each step starts a subcommand and the command resumes after it at a later move.
  const startSub = (s, bc, ret) => { s.b = bc >> 8; s.c = bc & 255; startSubcommand(s, ret); return give(s); };
  P.def(0x7D30, 'teach_board_lesson', r => {
    const s = st(r);
    call('nearest_board', s);
    s.c = s.a;
    if (s.a === 0xEC) {
      s.l = (s.l + 1) & 255; s.a = M[page(s) | s.l];
      cp(s, s.a, 0x3A);
      if (!s.cf) return board7D70(s);
    }
    return startSub(s, 0x71DC, 0x7D44);
  });
  P.def(0x7D44, 'teach_board_lesson_7D44', r => {
    const s = st(r);
    const h = page(s);
    s.a = (M[h | 0x62] + 3) & 255;
    M[h | 0x6B] = s.a; M[h | 0x6C] = s.a; s.l = 0x6C;
    return startSub(s, 0x633C, 0x7D54);
  });
  P.def(0x7D54, 'teach_board_lesson_7D54', r => {
    const s = st(r);
    call('random', s);
    cp(s, s.a, 0xA0);
    if (s.cf) return board7D70(s);
    return startSub(s, 0x7264, 0x7D61);
  });
  P.def(0x7D61, 'teach_board_lesson_7D61', r => {
    const s = st(r);
    call('random', s);
    cp(s, s.a, 0xA0);
    if (s.cf) return board7D70(s);
    s.b = 0xF2; s.c = 0xD6;
    sayMessage(s, 0x7D6E);
    return give(s);
  });
  function board7D70(s) { setHomework(s, 0x7D73); return give(s); }
  function board7D73(s) {
    const h = page(s);
    s.a = M[h | 0x62] ^ 3;
    M[h | 0x6B] = s.a; s.l = 0x6B;
    return startSub(s, 0x633C, 0x7D81);
  }
  P.def(0x7D6E, 'teach_board_lesson_7D6E', r => board7D73(st(r)));
  P.def(0x7D73, 'teach_board_lesson_7D73', r => board7D73(st(r)));
  P.def(0x7D81, 'teach_board_lesson_7D81', r => board7D73(st(r)));

  // cmd_lesson_start ($7D84): command, when a teacher reaches his classroom: after $F6D7 (Mr Creak's
  // birth year on the board), says his line ($F1C1 as $F6D7 leaves BC for Mr Wacker, $F159,
  // $F17B or $F197), the command ending after ($7D9B).
  P.def(0x7D84, 'cmd_lesson_start', r => {
    const s = st(r);
    call('birth_year_check', s);
    let a = (s.h - 0xA3) & 255;
    if (a !== 0) {
      s.c = 0x59; a = (a - 1) & 255;
      if (a !== 0) { s.c = 0x7B; a = (a - 1) & 255; if (a !== 0) s.c = 0x97; }
    }
    s.a = a; s.zf = a === 0;
    sayMessage(s, 0x7D9B);
    return give(s);
  });
  P.def(0x7D9B, 'cmd_lesson_start_7D9B', r => give(call('end_command', st(r))));

  // cmd_write_on_board ($7D9E): command, writes on the nearest board ($7264), then ends ($7DA4).
  function writeOnBoard(s) { return startSub(s, 0x7264, 0x7DA4); }
  P.def(0x7D9E, 'cmd_write_on_board', r => writeOnBoard(st(r)));
  P.def(0x7DA4, 'cmd_write_on_board_7DA4', r => give(call('end_command', st(r))));

  // cmd_write_unless_signal ($7DA7): command (one byte, a signal): writes on the board unless the
  // signal is raised ($631E).
  P.def(0x7DA7, 'cmd_write_unless_signal', r => {
    const s = st(r);
    call('next_command_byte', s);
    call('test_signal', s);
    if (s.zf) return writeOnBoard(s);
    return give(call('end_command', s));
  });

  // cmd_teach ($7DB2): command, the last of a teacher's lesson list: the lesson's own teacher (bits
  // 4-7 of $7FF4) teaches it ($F300, the signals cleared); any other spends it at a board ($7D30).
  P.def(0x7DB2, 'cmd_teach', r => {
    const s = st(r);
    const a = ((M[0x7FF4] & 0xF0) >> 4) + 0xA3;
    const h = page(s);
    s.l = 0x63;
    cp(s, a, s.h);
    s.a = a;
    if (a !== s.h) {
      M[h | 0x63] = 0x30;
      return P.teach_board_lesson(give(s));
    }
    M[h | 0x63] = 0x00; M[h | 0x64] = 0xF3; s.l = 0x64;
    s.a = 0; M[0x7FC8] = 0;
    return give(call('teach_lesson', s));
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
