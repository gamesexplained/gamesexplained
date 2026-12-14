// The start, the frame interrupt, the main loop and the front end ($84D0-$8A71): the game's
// spine. The far call at $8A02 is P.far (core.js).
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};
// what front_end gives back to the routine that called end_check: the game starts again at
// restart, with the stack as it was before the main loop's call
const RESTART = { restart: true };

G.main = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  P.RESTART = RESTART;

  // start ($84D0): the loader's hand-over. The interrupts on in IM 2 through the table at $8300
  // (I = $83: every interrupt goes to $8585), the stack at $8000, the bank recorded at $B8F1 paged
  // in; bank 4's set-up ($D104), the manual's word (bank 7, $C008), the screen's frame (setup,
  // which goes on into the front end), then the main loop.
  P.def(0x84D0, 'start', function* () {
    P.io.out(0x7FFD, M[0xB8F1] | 0x10);
    yield { cp: 0x84E5 }; P.far(4, 0xD104, {});
    yield { cp: 0x84EB }; if ((yield* P.farGen(7, 0xC008, {})) === P.RESET) return P.RESET;
    yield { cp: 0x84F1 }; yield* P.setup();
    yield* P.restart();
  });
  // setup ($6500): the screen's frame drawn once: a black border, the colours cleared, bank 3's
  // set-up ($CBDF), the top two thirds of the screen a dither of alternate rows $AA and $55, the
  // view's window ($4044, 12 rows of 24) and the message line cleared, the panel's lines from the
  // tables at $660C (across: x, y, length, or $FF, y, x, length to clear) and $66C6 (down), the
  // colours, and the five icons at the top left ($65C0). Then on into end_check, as a jump.
  P.def(0x6500, 'setup', function* () {
    P.io.out(0xFE, 0);
    M.fill(0, 0x5800, 0x5B00);
    P.far(3, 0xCBDF, {});
    for (let k = 0; k < 16; k++) M.fill(k & 1 ? 0x55 : 0xAA, 0x4000 + (k << 8), 0x4100 + (k << 8));
    M[0x9EF4] = M[0x6500];
    P.draw_block({ b: 0x0C, c: 0x18, de: 0x4044 });
    P.message_clear({});
    M[0x9EF4] = M[0x654F];
    const across = (de, b, clear) => {
      const q = P.screen_address({ de });
      let hl = q.hl, c = M[0x6E20 + q.a];
      do {
        M[hl] = clear ? M[hl] & ~c : M[hl] | c;
        const o = c & 1;
        c = (c >> 1) | (o << 7);
        if (o) hl = (hl & 0xFF00) | ((hl + 1) & 255);
        b = (b - 1) & 255;
      } while (b);
    };
    let hl = 0x660C;
    for (let n = M[hl++]; n; n = (n - 1) & 255) {
      const e = M[hl], d = M[hl + 1], b = M[hl + 2];
      hl += 3;
      if (d === 0xFF) { across(b << 8 | e, M[hl++], true); } else across(d << 8 | e, b, false);
    }
    hl = 0x66C6;
    for (let n = M[hl++]; n; n = (n - 1) & 255) {
      const e = M[hl], d = M[hl + 1];
      let b = M[hl + 2];
      hl += 3;
      const q = P.screen_address({ de: d << 8 | e });
      let at = q.hl;
      const c = M[0x6E20 + q.a];
      do { M[at] |= c; at = P.next_row({ hl: at }).hl; b = (b - 1) & 255; } while (b);
    }
    M.fill(0x30, 0x5800, 0x5A00);
    for (let row = 0; row < 12; row++) M.fill(0x68, 0x5844 + row * 0x20, 0x5844 + row * 0x20 + 24);
    M.fill(0x70, 0x59E4, 0x59FC);
    P.draw_icons({ hl: 0x65C0, de: 0x4021 });
    return yield* P.end_check();
  });
  // restart ($84F4): the play state cleared ($9F10), then the main loop for good.
  P.def(0x84F4, 'restart', function* () {
    for (;;) {
      yield { cp: 0x84F4 }; P.jump(0x9F10, {});
      const r = yield* P.main_loop();
      if (r !== RESTART) return r;
    }
  });

  // interrupt ($8585): the frame interrupt, 50 times a second. P.inIrq is set while it runs.
  P.def(0x8585, 'interrupt', () => {
    P.inIrq = true;
    try { return irq(); } finally { P.inIrq = false; }
  });
  const irq = () => {
    P.jump(0x8D62, {});
    M[0xB93B] = (M[0xB93B] + 1) & 255;
    M[0xB93C] = (M[0xB93C] + 1) & 255;
    // fire: a first press is a click (bit 0 of $B751) at the pointer; held for 30 frames, a click
    // every 5
    const click = () => { M[0xB751] |= 1; M[0xB731] = M[0xB733]; M[0xB732] = M[0xB734]; };
    if (!P.jump(0xA074, {}).cf) { M[0xB751] &= ~6; M[0xB90C] = 0; }
    else if (M[0xB751] & 4) {
      const n = M[0xB90C] = (M[0xB90C] + 1) & 255;
      if (n === 5) { M[0xB90C] = 0; click(); }
    } else {
      const n = M[0xB90C] = (M[0xB90C] + 1) & 255;
      if (n === 1) click();
      else if (n === 0x1E) { M[0xB751] |= 4; M[0xB90C] = 0; click(); }
    }
    // the keyboard: a key's code once, again after 25 frames held and every 15 after; on the
    // screens that take a name (0 and 1), into the line at ($B9E1)
    const k = P.jump(0xAB79, {});
    if (!k.cf) { if (!(M[0xB950] & 1)) M[0xB955] = 0; }
    else {
      const c = k.a;
      let take = true;
      if (c !== M[0xB955]) { M[0xB955] = c; M[0xB956] = 0x19; }
      else if ((M[0xB956] = (M[0xB956] - 1) & 255) !== 0) take = false;
      else M[0xB956] = 0x0F;
      if (take) {
        M[0xB950] |= 1;
        if (M[0xB755] < 2 && !M[0xB954]) {
          M[0xB950] = 0;
          let a = c;
          if (a >= 2) {
            if (a === 3) M[0xB954] = 1;
            else if (a === 4) {
              const n = (M[0xBB3A] - 1) & 255;
              if (!(n & 0x80)) { M[0xBB3A] = n; const hl = w(0xB9E1); setw(0xB9E1, (hl & 0xFF00) | ((hl - 1) & 255)); }
            } else {
              if (a === 2) a = 0x20;
              if (!(M[0xBB3A] & 8)) {
                M[0xBB3A] = (M[0xBB3A] + 1) & 255;
                const hl = w(0xB9E1);
                M[hl] = a;
                setw(0xB9E1, (hl & 0xFF00) | ((hl + 1) & 255));
              }
            }
          }
        }
      }
    }
    // with no click: in the 3D view of a screen's first page, fire held over the view aims there
    // ($B745, bit 1 of $B752); in direct control, the control key swaps the pointer and the view
    if (!(M[0xB751] & 1)) {
      if (!M[0xB758] && M[0xB755] !== 0x0A) {
        if (M[0xB754] === 1 && P.jump(0xA0AA, {}).cf) {
          const q = P.jump(0xA064, { hl: w(0xB733) });
          if (q.cf) { setw(0xB745, q.hl); M[0xB752] |= 2; }
        }
      } else if (!P.jump(0xA0AA, {}).cf) M[0xB752] &= ~1;
      else if (!(M[0xB752] & 1) && M[0xBB4C] &&
               (M[0xB755] === 0x0A || !(M[(w(0xB8F9) + 0x19) & 0xFFFF] & 0x20))) {
        M[0xB752] |= 1;
        M[0xA76E] ^= 1;
        if (!M[0xA76E]) P.jump(0xA6BA, {}); else P.jump(0xA6E6, {});
      }
    }
    P.jump(0xA0D0, {});
    const shown = M[0xA76E] & 1;
    if (shown) { if (!M[0xB936]) P.jump(0xABE1, {}); P.jump(0xA6BA, {}); }
    if (M[0xB756]) {
      P.far(4, 0xD26A, {});
      if (shown) P.jump(0xA6E6, {});
      P.jump(0xA511, {});
      M[0xB756] = 0;
    } else if (shown) P.jump(0xA6E6, {});
    P.jump(0xA967, {});
    return {};
  };

  // wait_frame ($A64F): asks the interrupt to show the finished 3D view ($B756 = 1) and waits until
  // it has (the interrupt clears it), then clears the view buffer, $6000-$68FF, with PUSH.
  P.def(0xA64F, 'wait_frame', function* () {
    P.store(0xB756, 1);
    while (P.irqByte(0xB756) === 1) yield { tstates: 24 };
    return P.clear_view();
  });
  // clear_view ($A659): the view buffer, $6000-$68FF, to 0 (46 rounds of 25 PUSHes and two more).
  P.def(0xA659, 'clear_view', () => { M.fill(0, 0x6000, 0x6900); return { a: 1, b: 0, hl: 0 }; });
  // frame_limit ($AC9E): waits until the frame counter at $B93B, which the interrupt counts up and
  // the main loop clears each pass (frame_count_clear), reaches 7: no pass is shorter than 7 frames.
  P.def(0xAC9E, 'frame_limit', function* () {
    let a = P.irqByte(0xB93B);
    // plug-in point (wait): under Fast CPU its own frame limiter keeps the loop's time
    while (a < 7 && P.plug.wait()) { yield { tstates: 32 }; a = P.irqByte(0xB93B); }
    return { a, cf: false, zf: a === 7 };
  });
  // frame_count_clear ($AC55): the frame counter back to 0, as a pass's frame is shown.
  P.def(0xAC55, 'frame_count_clear', () => { P.store(0xB93B, 0); return { a: 0 }; });

  // main_loop ($8715): once a pass. The screen number at $B755 picks the pass: below 5 a screen
  // of its own (the files), 5 and up the panel with the 3D view.
  P.def(0x8715, 'main_loop', function* () {
    for (;;) {
      yield { cp: 0x8715 };
      const s = M[0xB755];
      let r;
      if (s < 5) {
        yield { cp: 0x8721 }; P.jump(0xA8AA, { a: s, hl: 0x8736 });
        yield { cp: 0x8724 }; yield* P.frame_limit();
        yield { cp: 0x872B }; if (M[0xB990] && (r = yield* P.end_check()) === RESTART) return r;
        yield { cp: 0x872E }; yield* P.wait_frame();
        yield { cp: 0x8731 }; P.frame_count_clear();
      } else {
        yield { cp: 0x873F }; P.plug.read(); P.jump(0xA206, {});   // plug-in point (read): the controls read again
        yield { cp: 0x8742 }; P.far(3, 0xD93B, {});
        yield { cp: 0x874C }; P.jump(0xA8AA, { a: s - 5, hl: 0x8782 });
        yield { cp: 0x874F }; P.jump(0xE6F2, {});
        yield { cp: 0x8752 }; yield* P.frame_limit();
        yield { cp: 0x8759 }; if (M[0xB990] && (r = yield* P.end_check()) === RESTART) return r;
        yield { cp: 0x875C }; yield* P.wait_frame();
        yield { cp: 0x875F }; P.frame_count_clear();
        yield { cp: 0x8762 }; P.jump(0xA31C, {});
        yield { cp: 0x8765 }; P.far(6, 0xC79C, {});
        yield { cp: 0x876B }; P.far(6, 0xE85B, {});
        yield { cp: 0x8771 }; P.far(6, 0xFD38, {});
        yield { cp: 0x8777 }; P.jump(0x9059, {});
      }
      yield { cp: 0x877A }; yield* P.jumpGen(0x8A72, {});
      yield { cp: 0x877D }; P.jump(0xAAEC, {});
    }
  });

  // The screens' handlers (the table at $8782, by screen number less 5).
  // screen_view_extra ($87AA): when $B757 asks, the 3D view's extras drawn: the sight and its
  // marks, the object under the sight named, the view's frame.
  P.def(0x87AA, 'screen_view_extra', () => {
    if (!M[0xB757]) return { a: 0, zf: true };
    P.jump(0xF672, {});
    P.jump(0xE253, {});
    P.jump(0xC004, {});
    P.jump(0xF9EE, {});
    P.far(4, 0xD3F0, {});
    P.far(4, 0xD215, {});
    P.call_no_pointer(0xE70F, {});
    P.jump(0xEB8A, {});
    return P.far(3, 0xD7B6, {});
  });
  for (const [a, bank, to] of [[0x87D6, 6, 0xC000], [0x87DD, 3, 0xC000], [0x87E4, 6, 0xE526], [0x87EB, 3, 0xC30B],
    [0x87F2, 6, 0xE7C1], [0x87F9, 6, 0xDD92], [0x8800, 0, 0xE4F0], [0x8807, 3, 0xD8A5], [0x880F, 3, 0xC84B]]) {
    P.def(a, 'screen_' + a.toString(16).toUpperCase(), r => P.far(bank, to, r));
  }
  P.def(0x880E, 'screen_none', () => ({}));

  // end_check ($8816): called each pass while $B990 says a game has ended. Counts $B7C6 down,
  // and once it is past 0 goes to the front end; until then shows the end's summary: the
  // panel's box ($8880), the words from bank 4, and the score's figure.
  P.def(0x8816, 'end_check', function* () {
    M[0xB7C6] = (M[0xB7C6] - 1) & 255;
    if (M[0xB7C6] & 0x80) return yield* P.front_end();
    M[0xB936] = 1;
    P.jump(0xA36D, { hl: 0x8880, de: 0x8200 });
    M[0x79BA] = 0; M[0x79BB] = 4;
    P.jump(0xD2F8, {});
    for (let c = 0, hl = 0x6965; c < 4; c++, hl += 0x18) M.fill(0x72, hl, hl + 14);
    P.far(4, 0xD634, { hl: 0xD91C, de: 0x0506 });
    let b = 0, l = 0x14;
    do { l = (l + 1) & 255; b = (b + 1) & 255; } while (M[0xB900 | l] !== 0);
    const c = (b * 6 - 0x70) & 255;
    const a = ((((-c) & 255) >> 4) & 0x0F) + 0xB5;  // NEG, then RRA four times (carry from NEG)
    return P.jump(0xACAD, { a: (c >> 1) & 7, hl: 0xB914, de: 0x6400 | (a & 255), b, c });
  });

  // front_end ($8888): the title, and the choice of game. Leaves the routine that called
  // end_check (it drops its return address) for restart.
  P.def(0x8888, 'front_end', function* () {
    M[0xB7C6] = 0x1E;
    P.jump(0x8FD7, {});
    yield { cp: 0x888F }; P.jump(0xA6BA, {});
    yield { cp: 0x8892 }; yield* P.wait_frame();
    M.fill(0, 0x5800, 0x5A01);
    M.fill(0x47, 0x6800, 0x6900);
    M.fill(0, 0x7900, 0x7A00);
    P.jump(0x9F1F, { hl: 0x89E1 });
    M[0xA6A9] = 0x10;
    P.jump(0xACC2, { hl: 0xE203 });
    M[0xA6A9] = 0;
    P.jump(0xAA35, {});
    P.clear_view();
    P.jump(0xA361, { hl: 0x89F4, de: 0xB723 });
    P.jump(0xA361, { hl: 0x89F4, de: 0xBD80 });
    M[0xBD87] = 0x0A;
    setw(0xB727, 0x015E);
    P.jump(0xA786, { a: 0x47 });
    P.jump(0xF672, {});
    P.store(0xB950, 0); M[0xB90B] = 0; P.store(0xB951, 0); M[0xB990] = 0; M[0xB936] = 0;
    P.far(4, 0xD559, { hl: 0xD89F, de: 0, a: 0 });
    P.far(4, 0xD634, { hl: 0xD8BA, de: 0x0201 });
    P.far(4, 0xD559, { hl: 0xD8CA, de: 0x0400, a: 0 });
    P.far(4, 0xD559, { hl: 0xD8F0, de: 0x0500, a: 0 });
    M[0x89E0] = 4;
    let key;
    for (;;) {
      // the carrier turned and drawn, its name's colours flashed, until A, S or O
      yield { cp: 0x893E }; P.jump(0xA861, {});
      yield { cp: 0x8941 }; P.jump(0xC004, {});
      yield { cp: 0x8944 }; P.jump(0xA511, {});
      M.fill(0, 0x6480, 0x6900);
      const t = M[0xBD8B] + 3;
      M[0xBD8B] = t & 255;
      if (t > 255 && --M[0x89E0] === 0) { M[0x89E0] = 4; yield { cp: 0x8966 }; yield* P.farGen(4, 0xD0C0, {}); }
      M[0x6931] ^= 1;
      M.fill(M[0x6931], 0x6932, 0x6940);
      key = P.irqByte(0xB951);
      if (key === 0x41 || key === 0x53) break;
      if (key !== 0x4F) continue;
      // the options, until a game is chosen
      M[0xB937] = 0;
      for (;;) {
        yield { cp: 0x898E }; yield* P.wait_frame();
        yield { cp: 0x8991 }; P.far(4, 0xD110, {});
        if (M[0xB937]) continue;
        key = P.irqByte(0xB951);
        if (key === 0x53 || key === 0x41) break;
      }
      break;
    }
    yield { cp: key === 0x41 ? 0x89A8 : 0x89B0 }; P.far(3, key === 0x41 ? 0xCA32 : 0xCA26, {});
    P.clear_view();
    yield { cp: 0x89BA }; P.jump(0xA511, {});
    M.fill(0x30, 0x5800, 0x5A00);
    M[0xB8D8] = 0;
    M[0xB753] = 0xFF; M[0xB755] = 0xFF;
    yield { cp: 0x89D7 }; P.far(0, 0xC000, { a: 9 });
    return RESTART;
  });

  // call_no_pointer ($8A4A): the routine whose address follows the CALL, with the interrupts off
  // and the pointer taken off the screen first and put back after, when it is showing.
  P.call_no_pointer = (a, r) => {
    const shown = M[0xA76E] & 1;
    if (shown) P.jump(0xA6BA, {});
    const out = P.jump(a, r);
    if (shown) P.jump(0xA6E6, {});
    return out;
  };

  P.CHECKPOINTS = [0x84E5, 0x84EB, 0x84F1, 0x84F4, 0x8715, 0x8721, 0x8724, 0x872B, 0x872E, 0x8731, 0x873F, 0x8742,
    0x874C, 0x874F, 0x8752, 0x8759, 0x875C, 0x875F, 0x8762, 0x8765, 0x876B, 0x8771, 0x8777, 0x877A, 0x877D,
    0x888F, 0x8892, 0x893E, 0x8941, 0x8944, 0x8966, 0x898E, 0x8991, 0x89A8, 0x89B0, 0x89BA, 0x89D7, 0xC155];
  // the program: from the hand-over (boot), or from the main loop's start
  P.program = function* (boot) {
    if (boot) return yield* P.start();
    for (;;) {
      const r = yield* P.main_loop();
      if (r !== RESTART) return r;
      yield { cp: 0x84F4 }; P.jump(0x9F10, {});
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
