// The title and its menus, the hall of fame and the name typed into it, and the title tune on the
// beeper or the 128K's sound chip.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};

G.menu = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const HL = r => (r.hl !== undefined ? r.hl : ((r.h & 255) << 8 | (r.l & 255)));
  const DE = r => (r.de !== undefined ? r.de : ((r.d & 255) << 8 | (r.e & 255)));
  const IX = r => r.ix & 0xFFFF;
  P.T = P.T || 0;
  const spend = t => { P.T += t; };
  // the T-states counted since the last yield of time, given to the lockstep or the page's clock;
  // di: the interrupts off all through them
  let mark = 0;
  const flush = function* (di) {
    const n = P.T - mark;
    if (n > 0) yield di ? { tstates: n, di: true } : { tstates: n };
    mark = P.T;
  };
  const frames = () => P.irqByte(0xFF54) | P.irqByte(0xFF55) << 8;
  const zeroFrames = (v = 0) => { P.store(0xFF54, v & 255); P.store(0xFF55, v >> 8); };
  // One turn of each loop that waits on the frame counter, in T-states, no key held: what the
  // game's own turn takes, so that the game runs a turn for each of the port's and reads the counter
  // as often. read_controls and read_menu_controls take longer with a joystick chosen ($FF56). A
  // loop that reads the keys is a checkpoint at each turn, at the call that reads them, so that the
  // port and the game read them at the same moment.
  const kindT = (k0, k1, k2) => (M[0xFF56] === 0 ? k0 : M[0xFF56] === 1 ? k1 : k2);
  const WAIT_FRAMES_TURN = 47;
  const titleTurn = () => 87 + kindT(401, 790, 802);
  const timeoutTurn = () => 102 + kindT(318, 286, 298);
  const typedTurn = () => 70 + 518;

  // --- windows

  // screen_address ($6FDE) and attribute_address ($6FB9): character row H, column L
  P.def(0x6FDE, 'screen_address', function (r) {
    const h = r.h & 255, l = r.l & 255;
    return { hl: (((h & 0x18) | 0x40) << 8) | (((h << 5) & 0xE0) | l), c: h };
  });
  P.def(0x6FB9, 'attribute_address', function (r) {
    const h = r.h & 255, l = r.l & 255;
    return { hl: (0x5800 + 32 * h + l) & 0xFFFF, bc: 0x5800 };
  });
  // fill_attribute_row ($6FCA): E cells from HL with A, then black beside them with bit 0 of C set;
  // HL a row down
  P.def(0x6FCA, 'fill_attribute_row', function (r) {
    const hl = HL(r), e = r.e & 255, n = e || 256;
    for (let k = 0; k < n; k++) M[(hl + k) & 0xFFFF] = r.a & 255;
    if (r.c & 1) M[(hl + n) & 0xFFFF] = 0;
    return { hl: (hl + 0x20) & 0xFFFF, b: 0 };
  });
  P.def(0x6F7F, 'clear_bright', function (r) { for (let a = 0x5800; a < 0x5B00; a++) M[a] &= 0xBF; return {}; });
  P.def(0x6F94, 'clear_window_pixels', function (r) {
    let h = r.h & 255, d = r.d & 255;
    const l = r.l & 255, e = r.e & 255;
    do {
      let hl = P.screen_address({ h, l }).hl;
      for (let b = e || 256; b > 0; b--) {
        for (let k = 0; k < 8; k++) M[(hl + 0x100 * k) & 0xFFFF] = 0;
        hl = (hl + 1) & 0xFFFF;
      }
      h = (h + 1) & 255; d = (d - 1) & 255;
    } while (d);
    return {};
  });
  // draw_window ($6F52): from the four bytes at IX (row, column, height, width): bright off the
  // screen, the window's pixels cleared, white on bright white with a black shadow right and below
  P.def(0x6F52, 'draw_window', function (r) {
    const ix = IX(r);
    const h = M[ix], l = M[ix + 1], e = M[ix + 3];
    let d = M[ix + 2];
    P.clear_bright({});
    P.clear_window_pixels({ h, l, d, e });
    let hl = P.attribute_address({ h, l }).hl;
    hl = P.fill_attribute_row({ hl, e, a: 0x7F, c: 0 }).hl;
    d = (d - 1) & 255;
    do { hl = P.fill_attribute_row({ hl, e, a: 0x7F, c: 1 }).hl; d = (d - 1) & 255; } while (d);
    P.fill_attribute_row({ hl: (hl + 1) & 0xFFFF, e, a: 0, c: 0 });
    return {};
  });

  // --- the menus

  P.def(0x70C0, 'print_saving_registers', function (r) { P.print_text({ hl: HL(r) }); return {}; });
  P.def(0x70AE, 'print_normal_colour', function (r) { P.print_text({ hl: 0x7147 }); return {}; });
  P.def(0x70B7, 'print_highlight_colour', function (r) { P.print_text({ hl: 0x714A }); return {}; });
  // print_menu_items ($708C): each item in the normal colour, the chosen one highlighted
  P.def(0x708C, 'print_menu_items', function (r) {
    const ix = IX(r);
    let hl = w(ix + 11);
    const e = M[ix + 8], sel = M[0x714D];
    for (let c = 0, b = M[ix + 7] || 256; b > 0; b--, c++) {
      P.print_normal_colour({});
      if ((c & 255) === sel) P.print_highlight_colour({});
      P.print_saving_registers({ hl });
      hl = (hl + e) & 0xFFFF;
    }
    return {};
  });
  // read_menu_controls ($70D0): fire, climb and dive (bits 0-2) from the controls chosen, and from
  // the keys too with a joystick chosen; a press asks for the key click
  P.def(0x70D0, 'read_menu_controls', function (r) {
    P.read_controls({});
    let a = M[0xFF1B] & 7;
    if (!a) {
      const kind = M[0xFF56];
      if (!kind) return { a: 0, cf: false };
      M[0xFF56] = 0;
      P.read_controls({});
      const b = M[0xFF1B];
      M[0xFF56] = kind;
      a = b & 7;
      if (!a) return { a: 0, cf: false };
    }
    M[0xFF58] |= 2;
    return { a, cf: true };
  });
  // wait_frames ($70FC): until the frame counter $FF54 reaches DE
  P.def(0x70FC, 'wait_frames', function* (r) {
    const de = DE(r);
    while (frames() < de) yield { tstates: WAIT_FRAMES_TURN };
    return {};
  });
  // title_wait ($7105): CAPS SHIFT and SPACE let go first. The first time, 32 frames and the
  // title tune, and back as if fire was pressed; after, the controls until one is pressed (carry
  // clear) or 800 frames pass (carry set)
  P.def(0x7105, 'title_wait', function* (r) {
    while (!(P.io.in(0xFEFE) & 1) || !(P.io.in(0x7FFE) & 1)) yield;
    if (!M[0xFF05]) {
      for (let b = 0; b < 0x20; b++) yield { halt: true };
      yield* P.play_title_tune({});
      M[0xFF05] = 1;
      return { a: 1, cf: false };
    }
    zeroFrames();
    for (let turn = 0; ; turn++) {
      yield turn ? { cp: 0x7134, tstates: titleTurn() } : { cp: 0x7134 };
      const c = P.read_menu_controls({});
      if (c.cf) return { a: c.a, cf: false };
      if (frames() >= w(0x714E)) return { a: 0, cf: true };
    }
  });
  // menu_engine ($6FEE): the menu at IX: its window, title and items, the chosen one moved by
  // climb and dive (wrapping) and taken by fire, which keeps it in the menu's byte; carry set
  // when the title's wait runs out. With the Kempston chosen and none answering, the keys
  P.def(0x6FEE, 'menu_engine', function* (r) {
    const ix = IX(r);
    M[0x714D] = M[w(ix + 5)];
    P.draw_window({ ix });
    P.print_normal_colour({});
    if (w(ix + 9)) P.print_saving_registers({ hl: w(ix + 9) });
    let a;
    if (M[ix + 4]) {
      P.print_menu_items({ ix });
      const t = yield* P.title_wait({ ix });
      if (t.cf) return { cf: true, a: t.a };
      a = t.a;
    } else a = null;
    for (;;) {
      if (a === null) {
        P.print_menu_items({ ix });
        yield* P.wait_frames({ de: 0x0A });
        yield { cp: 0x7022 };
        a = P.read_menu_controls({}).a;
      }
      zeroFrames();
      if (a & 1) break;
      if (a & 2) {
        let s = (M[0x714D] - 1) & 255;
        if (s === 0xFF) s = (M[ix + 7] - 1) & 255;
        M[0x714D] = s;
      } else if (a & 4) {
        let s = (M[0x714D] + 1) & 255;
        if (s === M[ix + 7]) s = 0;
        M[0x714D] = s;
      } else zeroFrames(0x0A);
      a = null;
    }
    zeroFrames();
    yield* P.wait_frames({ de: 0x14 });
    M[w(ix + 5)] = M[0x714D];
    let v = M[0xFF56];
    if (v === 1) {
      v = P.io.in(0x011F) & 0x1F;
      if (v === 0x1F) { M[0xFF56] = 0; v = 0; }
    }
    return { cf: false, a: v };
  });
  // title_menu ($6A5B): the title on cyan and its menu; CONTROL, PILOT RATING and SOUND open their
  // own menus and come back; carry set for START GAME, clear when the wait ran out
  P.def(0x6A5B, 'title_menu', function* (r) {
    for (;;) {
      P.fill_screen_colour({ a: 5 });
      const m = yield* P.menu_engine({ ix: 0x6A8D });
      if (m.cf) return { cf: false, a: m.a };
      const s = M[0x6A9A];
      if (!s) return { cf: true, a: 0 };
      yield* P.menu_engine({ ix: w(0x6A85 + 2 * s) });
    }
  });

  // --- the hall of fame

  // show_hall_of_fame ($6D09): the window, its title, and the eight places
  P.def(0x6D09, 'show_hall_of_fame', function (r) {
    setw(0x6E5F, 0x6E65); setw(0x6E61, 0x6E75); setw(0x6E63, 0x050A);
    P.draw_window({ ix: 0x6EE2 });
    P.print_text({ hl: 0x6EE6 });
    for (let a = 0x31; a !== 0x39; a++) {
      P.set_print_position({ hl: w(0x6E63) });
      P.print_character({ a });
      P.print_text({ hl: 0x6EFE });
      P.print_text({ hl: w(0x6E61) });
      P.print_text({ hl: 0x6EFE });
      P.print_number_word({ hl: w(w(0x6E5F)), cf: true });
      setw(0x6E63, w(0x6E63) + 0x200);
      setw(0x6E5F, w(0x6E5F) + 2);
      setw(0x6E61, w(0x6E61) + 12);
    }
    return {};
  });
  // find_score_place ($6D74): the place (0-7) of the first score that HL is above, carry set; 8
  // and carry clear when it is above none (an equal score does not take a place)
  P.def(0x6D74, 'find_score_place', function (r) {
    const s = HL(r);
    let b = 8;
    for (let ix = 0x6E65; b > 0; b--, ix += 2) if (w(ix) < s) break;
    const a = 8 - b;
    return { a, cf: a < 8, hl: s };
  });
  P.def(0x6E55, 'times_12', function (r) { const v = (r.a & 255) * 12; return { hl: v, de: (r.a & 255) * 2 }; });
  // insert_score ($6E10): the score HL into place A, those below moved down and the last dropped,
  // the typed name copied in
  P.def(0x6E10, 'insert_score', function (r) {
    const a = r.a & 255, score = HL(r);
    if (a !== 7) {
      const n = (~a) & 7;
      M.copyWithin(0x6E74 - 2 * n + 1, 0x6E72 - 2 * n + 1, 0x6E73);
      const k = 12 * n;
      M.copyWithin(0x6ED4 - k + 1, 0x6EC8 - k + 1, 0x6EC9);
    }
    setw(0x6E65 + 2 * a, score);
    M.copyWithin(0x6E75 + 12 * a, 0x6ED6, 0x6ED6 + 12);
    return {};
  });
  // read_typed_key ($7150): a key for the name: a letter, space, ENTER or DELETE (CAPS SHIFT and 0);
  // the joystick's fire is ENTER; a key held repeats after 12 frames
  P.def(0x7150, 'read_typed_key', function* (r) {
    zeroFrames();
    for (let turn = 0; ; turn++) {
      yield turn ? { cp: 0x7156, tstates: typedTurn() } : { cp: 0x7156 };
      let a;
      if (!P.scan_keyboard({}).cf) {
        M[0x71E8] = 0;
        const kind = M[0xFF56];
        if (!kind) continue;
        if (kind === 1) { if (!(P.io.in(0x011F) & 0x10)) continue; }
        else if (P.io.in(0xEFFE) & 1) continue;
        a = 0x0D;
      } else {
        let found = -1;
        for (let row = 0, de = 0x71F1; row < 8 && found < 0; row++) {
          let v = M[0x71E9 + row];
          for (let b = 0; b < 5; b++, de++) { if (!(v & 1)) { found = de; break; } v >>= 1; }
        }
        if (found < 0) continue;
        a = M[found];
        if (a === 8) a = (M[0x71E9] & 1) || (M[0x71ED] & 1) ? 0x2D : 8;
      }
      if (M[0x71E8] === a && frames() < 0x0C) continue;
      M[0x71E8] = a;
      if (a === 0x2D) continue;
      M[0xFF58] |= 2;
      return { a };
    }
  });
  // scan_keyboard ($71CC): the eight half-rows into $71E9-$71F0; carry set with a key down
  P.def(0x71CC, 'scan_keyboard', function (r) {
    let d = 0x1F;
    for (let k = 0, b = 0xFE; k < 8; k++, b = ((b << 1) | (b >> 7)) & 255) {
      const a = P.io.in(b << 8 | 0xFE) & 0x1F;
      M[0x71E9 + k] = a;
      d &= a;
    }
    return { cf: d !== 0x1F, a: d };
  });
  // enter_name ($6D93): GREAT SCORE !!! and the name typed over eleven dashes; DELETE rubs out,
  // ENTER fills the rest with spaces; then the score inserted at place A
  P.def(0x6D93, 'enter_name', function* (r) {
    const place = r.a & 255, score = HL(r);
    P.draw_window({ ix: 0x6F02 });
    P.print_text({ hl: 0x6F06 });
    M.fill(0x2D, 0x6ED6, 0x6ED6 + 11);
    let hl = 0x6ED6;
    for (;;) {
      P.set_print_position({ hl: 0x0F0B });
      P.print_text({ hl: 0x6ED6 });
      const a = (yield* P.read_typed_key({})).a;
      if (a === 8) {
        hl--;
        if (!M[hl]) hl++;
        M[hl] = 0x2D;
      } else if (a === 0x0D) {
        while (M[hl]) M[hl++] = 0x20;
        break;
      } else if (M[hl]) M[hl++] = a;
    }
    P.insert_score({ a: place, hl: score });
    return {};
  });
  // wait_fire_or_timeout ($6DED): fire (with the key click) or 800 frames
  P.def(0x6DED, 'wait_fire_or_timeout', function* (r) {
    zeroFrames();
    for (let turn = 0; ; turn++) {
      yield turn ? { cp: 0x6DF3, tstates: timeoutTurn() } : { cp: 0x6DF3 };
      P.read_controls({});
      if (M[0xFF1B] & 1) { M[0xFF58] |= 2; return {}; }
      if (frames() >= 0x320) return {};
    }
  });
  // hall_of_fame ($6CE7): on magenta; with carry clear and a score in HL that takes a place, the
  // name asked for first
  P.def(0x6CE7, 'hall_of_fame', function* (r) {
    const score = HL(r);
    P.fill_screen_colour({ a: 3 });
    P.show_hall_of_fame({});
    if (!r.cf) {
      const f = P.find_score_place({ hl: score });
      if (f.cf) {
        yield* P.enter_name({ a: f.a, hl: score });
        P.fill_screen_colour({ a: 3 });
        P.show_hall_of_fame({});
      }
    }
    yield* P.wait_fire_or_timeout({});
    return {};
  });

  // --- the title tune

  // play_title_tune ($E73C): a sound chip that answers (register 0 written and read back) plays
  // the tune and is chosen for the effects ($FF57 = 2); otherwise the beeper plays it
  P.def(0xE73C, 'play_title_tune', function* (r) {
    mark = P.T;
    P.io.out(0xFFFD, 0, P.T); P.io.out(0xBFFD, 0xF0, P.T);
    const e = P.io.in(0xFFFD);
    P.io.out(0xBFFD, 0x0F, P.T);
    const a = P.io.in(0xFFFD) ^ 0xFF;
    spend(140);
    if (a !== e) return yield* P.play_beeper_tune({});
    M[0xFF57] = 2;
    yield* flush();
    return yield* P.play_ay_tune({});
  });
  // the keys pressed: the eight half-rows from $BFFE ANDed, CAPS SHIFT's half-row last
  const keyRows = () => {
    let l = 0xFF;
    for (let k = 0, b = 0xBF; k < 8; k++, b = ((b << 1) | (b >> 7)) & 255) l = ((P.io.in(b << 8 | 0xFE) | 0xE0) & l) & 255;
    return l;
  };
  const anyKey = () => keyRows() !== 0xFF;

  // beep ($EDB8): DE + 1 cycles of a square wave with a half-period set by HL (H turns of a delay
  // of 63, L / 4 turns and L mod 4 NOPs), the speaker first raised, the border cyan; the
  // interrupts off. The ROM's BEEPER, with the border colour fixed
  const decLoop = n => ((n & 255) || 256) * 16 - 5;
  P.def(0xEDB8, 'beep', function (r) {
    let de = DE(r);
    const hl = HL(r), L = hl & 255, H = (hl >> 8) & 255, nops = L & 3, Ls = L >> 2;
    const delay = c => 4 * nops + 8 + decLoop(c) + 21 + H * (decLoop(63) + 21);
    let a = 0x0D;
    spend(89 + 12 + 8 + decLoop(((~L) & 3) + 1) + 21);
    for (;;) {
      a ^= 0x10; spend(7);
      P.io.out(0xFE, a, P.T); spend(11);
      if (a & 0x10) { spend(44); spend(delay((Ls + 2) & 255)); continue; }
      if (!de) { spend(57); return {}; }
      de = (de - 1) & 0xFFFF;
      spend(60); spend(delay((Ls + 1) & 255));
    }
  });
  // beeper_note ($ED72): a gap, then the note at HL: the low five bits its pitch from $EE25 (0 a
  // rest), the top three its length, one to eight units
  P.def(0xED72, 'beeper_note', function* (r) {
    const hl = HL(r);
    spend(35001 + 44);
    const v = M[hl];
    let b = v >> 5;
    const n = v & 0x1F;
    if (!n) {
      spend(12 + 4);
      b++;
      spend(b * (10 + 26 * 0x499E - 5 + 13) - 5 + 10);
      return {};
    }
    spend(7 + 4 + 7 + 11 + 11 + 10 + 11 + 11 + 14 + 19 + 19 + 4 + 4);
    const ix = 0xEE25 + 4 * n;
    let de = w(ix);
    if (b) { spend(7 + 8 + b * 24 - 5 + 4); de = (de * (b + 1)) & 0xFFFF; } else spend(12);
    spend(19 + 19 + 17);
    yield* flush();
    P.beep({ de, hl: w(ix + 2) });
    yield* flush(true);
    spend(10);
    return {};
  });
  // beeper_pattern ($ED4B): the pattern's notes, the keys checked after each; carry set when one
  // was pressed
  P.def(0xED4B, 'beeper_pattern', function* (r) {
    let hl = HL(r);
    let b = M[hl];
    hl = (hl + 1) & 0xFFFF;
    spend(13);
    for (;;) {
      spend(39);
      yield* P.beeper_note({ hl });
      spend(24);
      yield* flush();
      const key = anyKey();
      spend(403 + 4);
      if (key) { spend(12 + 34); return { cf: true }; }
      spend(7 + 26);
      hl = (hl + 1) & 0xFFFF;
      b = (b - 1) & 255;
      if (!b) { spend(8 + 14); return { cf: false }; }
      spend(13);
    }
  });
  // beeper_tune_once ($ED2F): the patterns of the order list at $EEB5 once
  P.def(0xED2F, 'beeper_tune_once', function* (r) {
    spend(14);
    for (let ix = 0xEEB5; ; ix += 2) {
      const hl = w(ix);
      spend(46);
      if (!hl) { spend(12 + 10); return { cf: false }; }
      spend(7 + 15 + 17);
      const o = yield* P.beeper_pattern({ hl });
      spend(34);
      if (o.cf) { spend(7 + 10); return { cf: true }; }
      spend(12);
    }
  });
  // play_beeper_tune ($ED29): the tune over and over until a key
  P.def(0xED29, 'play_beeper_tune', function* (r) {
    for (;;) {
      spend(17);
      const o = yield* P.beeper_tune_once({});
      if (o.cf) { spend(7 + 10); yield* flush(); return {}; }
      spend(12);
    }
  });

  // --- the title tune on the 128K's sound chip ($E243-$E40C): three channels of notes from
  // patterns in an order list, a frame at a time

  // play_ay_tune ($E243): until a key, a frame of the tune at each interrupt; then silence
  P.def(0xE243, 'play_ay_tune', function* (r) {
    M[0xE4BD] |= 0x82;
    let l;
    for (;;) {
      P.ay_frame({ hl: 0xE4BD });
      yield { halt: true };
      l = keyRows();
      if (l !== 0xFF) break;
    }
    // HL is left as the key scan leaves it, $00 and the rows ANDed: the stop writes its 0 into
    // the ROM, and the tune's flags at $E4BD stay as they were
    P.stop_ay_tune({ hl: l });
    return {};
  });
  // ay_frame ($E26B): the tune started when asked (bit 7); while it plays (bit 0), the next
  // pattern when every channel has run out, then each channel stepped and the frame written
  P.def(0xE26B, 'ay_frame', function (r) {
    const hl = HL(r);
    if (M[hl] & 0x80) P.start_ay_tune({ hl });
    if (!(M[hl] & 1)) return {};
    if (!(M[0xE3F3] | M[0xE3FB] | M[0xE3F8] | M[0xE400])) { if (P.next_pattern({ hl }).cf) return {}; }
    P.channel_step({ ix: 0xE3F1 });
    P.channel_step({ ix: 0xE3F9 });
    P.channel_step({ ix: 0xE401 });
    P.write_ay_frame({});
    return {};
  });
  // next_pattern ($E2B0): each channel's note pointer, count and transposition from the next of
  // the order list; at its 0 the tune asked to start again, and stopped unless it repeats (bit 1)
  P.def(0xE2B0, 'next_pattern', function (r) {
    const hl = HL(r);
    P.clear_channels({});
    const at = w(0xE409);
    const de = w(at);
    setw(0xE409, at + 2);
    if (!de) {
      M[hl] |= 0x80;
      if (!(M[hl] & 2)) P.stop_ay_tune({ hl });
      return { cf: true };
    }
    const ix = de;
    for (let c = 0; c < 3; c++) {
      const rec = 0xE3F1 + 8 * c;
      M[rec] = M[ix + c]; M[rec + 1] = M[ix + 3 + c];
      M[rec + 2] = M[ix + 6 + c]; M[rec + 3] = M[ix + 9 + c];
    }
    return { cf: false };
  });
  // channel_step ($E311): a frame of one channel. A note ended: the next byte, its low five bits
  // the note (transposed; 0 silent) and its top three the length, 8 to 64 frames; a note
  // sounding: the volume down a step every other frame, from 15 to 12
  P.def(0xE311, 'channel_step', function (r) {
    const ix = IX(r);
    if (!M[ix + 7]) {
      M[ix + 2] = (M[ix + 2] - 1) & 255;
      const p = w(ix);
      const a = M[p];
      setw(ix, p + 1);
      let de = 0;
      M[ix + 4] = 0;
      if (a & 0x1F) {
        M[ix + 4] = 0x0F;
        const n = ((a & 0x1F) + M[ix + 3]) & 255;
        de = w(0xE445 + 2 * n);
      }
      setw(ix + 5, de);
      M[ix + 7] = ((((a >> 5) & 7) + 1) * 8) & 255;
      return {};
    }
    if (M[ix + 7] & 1) return {};
    if (!M[ix + 4]) return {};
    const v = (M[ix + 4] - 1) & 255;
    if (v < 0x0C) return {};
    M[ix + 4] = v;
    return {};
  });
  // write_ay_frame ($E370): each channel's frames counted down, and the frame written: the three
  // periods, noise 15, the mixer $1C and the three volumes
  P.def(0xE370, 'write_ay_frame', function (r) {
    P.reset_ay_image({});
    for (const a of [0xE3F8, 0xE400, 0xE408]) M[a] = (M[a] - 1) & 255;
    setw(0xE429, w(0xE3F6)); setw(0xE42B, w(0xE3FE)); setw(0xE42D, w(0xE406));
    M[0xE42F] = 0x0F; M[0xE430] = 0x1C;
    M[0xE431] = M[0xE3F5]; M[0xE432] = M[0xE3FD]; M[0xE433] = M[0xE405];
    return P.write_ay_registers({ hl: 0xE429 });
  });
  P.def(0xE3BD, 'start_ay_tune', function (r) {
    const hl = HL(r);
    M[hl] = (M[hl] & 0x7F) | 1;
    setw(0xE409, hl + 1);
    P.clear_channels({});
    P.reset_ay_image({});
    P.silence_ay({});
    return {};
  });
  P.def(0xE3CE, 'stop_ay_tune', function (r) {
    const a = HL(r);
    if (a >= 0x4000) M[a] = 0;
    P.reset_ay_image({});
    P.silence_ay({});
    return {};
  });
  P.def(0xE3D7, 'reset_ay_image', function (r) { M.copyWithin(0xE429, 0xE437, 0xE437 + 14); return {}; });
  P.def(0xE3E3, 'clear_channels', function (r) { M.fill(0, 0xE3F1, 0xE3F1 + 0x18); return {}; });
  // silence_ay ($E40C), and $E40F: the 14 registers from HL
  P.write_ay_registers = function (r) {
    let hl = HL(r);
    for (let a = 0; a < 14; a++) { P.io.out(0xFFFD, a, P.T); P.io.out(0xBFFD, M[hl], P.T); hl = (hl + 1) & 0xFFFF; }
    return {};
  };
  P.CODE[0xE40F] = 'write_ay_registers';
  P.def(0xE40C, 'silence_ay', function (r) { return P.write_ay_registers({ hl: 0xE437 }); });
};
})(typeof window !== 'undefined' ? window : globalThis);
