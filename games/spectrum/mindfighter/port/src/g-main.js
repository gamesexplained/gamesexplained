// Mindfighter's main loop: the engine's start ($89F0), the error handler and restart ($6CC9-$6DD4)
// and the turn ($6DD5-$6EEA), as a label machine like the game's own jumps.
//
// The checkpoints (the places the port yields { cp } at, for kit/spectrum/lockstep.js): the CALLs
// at $6E43 and $6E48 (processes 1 and 2), $6E9F (the line parsed) and $6EBF (process 0), and $816F,
// where a key is taken (g-input.js).
//
// An icon's sentence ($87A4, from the typed line) jumps to the turn at $6EB3 with the calls that
// led to it still on the stack; picking the exit icon later RETs into them, and the line goes on.
// The port keeps those calls as the suspended generator (P.suspended, innermost last) and the
// stack pointer they leave (P.iconSp, set by PARSE_LINE): a { icons: true } from inside a call
// the loop drives is that jump.
(function (root) {
'use strict';
const G = root.MFGroups = root.MFGroups || {};

G.main = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const X = n => (0x8C93 + n) & 0xFFFF;
  const bit = (a, n) => (M[a] >> n) & 1;
  const set = (a, n) => { M[a] |= 1 << n; };
  const res = (a, n) => { M[a] &= ~(1 << n) & 255; };
  const dec = a => { if (M[a]) M[a] = (M[a] - 1) & 255; };
  const ERR_NR = 0x5C3A, FLAGS = 0x5C3B, ERR_SP = 0x5C3D, T_ADDR = 0x5C74, REPPER = 0x5C0A,
    PROG = 0x5C53, E_LINE = 0x5C59, STKEND = 0x5C65, UDG = 0x5C7B;
  P.suspended = [];
  P.iconSp = 0;
  P.CRASH = { crash: true, toString: () => 'the game ran its flags at $8C93 as code' };

  // $89F0: the engine's start, from the loader: BASIC's program and variables reclaimed, 512 bytes
  // of the stack kept for RAMSAVE ($8B96), the first window, part 0 loaded
  P.INIT = function* () {
    M[T_ADDR] = 1;
    P.SET_MIN();
    P.RECLAIM_1(w(PROG), (w(E_LINE) - 1) & 0xFFFF);
    const sp = (P.sp + 0xFE00) & 0xFFFF;
    if (sp < w(STKEND)) P.ERROR_3(3);
    P.sp = sp;
    setw(ERR_SP, sp);
    setw(0x8B96, (sp + 2) & 0xFFFF);
    M[REPPER] = 5;
    yield* P.SET_WINDOW(0x8A32);
    yield* P.LOAD_PART(0, P.sp);
  };

  // $6CC9: the handler at ERR_SP: the screen's channel, the text's modes off, bank 0, the
  // workspace cleared, the report, a key; then $6CFA
  P.ERROR_HANDLER = function* () {
    P.CHAN_OPEN(2);
    res(X(-1), 6); res(X(-1), 7); res(X(-4), 6); res(X(29), 7);
    M[0x8C89] = 0;
    P.PAGE(0);
    P.SET_MIN();
    yield* P.REPORT();
    P.store(FLAGS, P.irqByte(FLAGS) & 0xDF);
    yield* P.WAIT_KEY();
    M[ERR_NR] = 0xFF;
  };
  // $6D19: the error's report: BREAK, "I/O Error" (report R), "Internal error" and its number
  // when the story's own (F(-1) bit 0), else "Error" and the report's number
  P.REPORT = function* () {
    yield* P.NEWLINE();
    let a = M[ERR_NR], hl = 0x6D5D;
    if (!bit(X(-1), 0)) {
      a = (a + 1) & 255;
      if (a === 0x0D) return yield* P.PRINT_TEXT(0x6D4C);
      if (a === 0x1B) return yield* P.PRINT_TEXT(0x6D52);
      hl = 0x6D56;
    }
    res(X(-1), 0);
    yield* P.PRINT_TEXT(hl);
    yield* P.NUMBER(a);
  };
  // $6CFA as far as its hook: the text's wrap on, the line emptied; gives the hook at $8B8F (a
  // tape save's $7C1C) when its high byte is not 0, else 0 (the restart, $6D6D, follows)
  P.RESTART_HOOK = function () {
    set(X(-10), 6); res(X(-1), 2);
    P.WORD_RESET();
    M[0x89F0] = 0x0D;
    setw(0x8ABA, 0x89F0);
    M[X(-7)] = 0xC9;
    const hl = w(0x8B8F);
    return hl >> 8 ? hl : 0;
  };
  // $6D6D: the stack back to ERR_SP, the screen and the flags cleared, the window and frame, the
  // part flag 58 names loaded, the objects to their starting places. Gives the load's carry.
  P.RESTART = function* () {
    setw(w(ERR_SP), 0x6CC9);
    P.sp = (w(ERR_SP) - 2) & 0xFFFF;               // PUSH HL ($8C93) at $6D90, never taken off
    setw(P.sp, 0x8C93);
    P.suspended = [];
    P.BORDER_OUT(M[0x8BFF]);
    yield* P.WIN_COLOURS(0x8BFE);
    P.PERMS();
    P.CLS();
    setw(UDG, 0x667C);
    M.fill(0, 0x8C93, 0x8D93);
    M[0x89D6] = 0;
    M[0x8C8B] = 0xFF;
    setw(0x8CC1, 0xFFFF);
    M[0x8B93] = 0xFC;
    M[X(37)] = 4;
    M[X(52)] = 0x0A;
    yield* P.SET_WINDOW(0x8BF0);
    yield* P.PIC_FRAME();
    const carry = yield* P.PART_LOAD(P.sp);
    let hl = w(0x9619), de = 0x8D93;
    for (;;) {
      const a = M[hl];
      M[de] = a; hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF;
      if (a < 0xFE) continue;
      if (a !== 0xFE) break;
      M[X(1)] = (M[X(1)] + 1) & 255;
    }
    return carry;
  };

  // A call the loop makes that may meet an icon's sentence: its yields passed on, until it
  // returns ({ done, value }) or the sentence jumps out of it ({ icons }), when it is kept
  function* drive(gen) {
    let v;
    for (;;) {
      const r = gen.next(v);
      if (r.done) return { done: true, value: r.value };
      if (r.value && r.value.icons) return { icons: true };
      v = yield r.value;
    }
  }
  const lit = () => {
    if (!M[X(0)]) return true;
    const a = M[0x8D93];
    return a === M[X(38)] || a >= 0xFD;
  };

  // The game, from the hand-over at $89F0. RST 0 (END, a corrupt part) ends it: the machine resets.
  // The exit icon with no typed line to go back to (the icons' flag, F(29) bit 3, set again by a
  // tape name of ten letters, g-tape.js) RETs to the $8C93 the restart left on the stack, and runs
  // the flags as code: the port stops there, as P.CRASH.
  P.MAIN = function* () {
    let L = 0x89F0, ret = null, gen = null, cont = 0;
    for (;;) {
      try {
        for (;;) {
          switch (L) {
            case 0x89F0: yield* P.INIT(); L = 0x6CFA; break;
            case 0x6CC9: yield* P.ERROR_HANDLER(); L = 0x6CFA; break;
            case 0x6CFA: {
              const hook = P.RESTART_HOOK();
              if (hook) throw new Error('main: the restart\'s hook $' + hook.toString(16) + ' with no save running');
              L = (yield* P.RESTART()) ? 0x6DD5 : 0x6DD8;
              break;
            }
            case 0x6DD5: yield* P.NEWLINE(); L = 0x6DD8; break;
            case 0x6DD8:
              dec(X(2));
              if (!M[X(0)]) { L = 0x6E17; break; }
              dec(X(3));
              if (lit()) { L = 0x6E17; break; }
              if (!bit(X(29), 3) && !bit(X(29), 6)) yield* P.PIC_DARK();
              yield* P.SYSMESS(0);
              dec(X(4));
              L = 0x6E41; break;
            case 0x6E17: {
              if (!bit(X(29), 3) && !bit(X(29), 6)) yield* P.PIC_PLACE();
              const hl = w((w(0x960F) + 2 * M[0x8CB9]) & 0xFFFF);
              set(X(-1), 7);
              yield* P.PRINT_TEXT(hl);
              res(X(-1), 7);
              L = 0x6E41; break;
            }
            case 0x6E41: yield { cp: 0x6E43 }; gen = P.RUN_PROCESS(1); cont = 0x6E46; L = -1; break;
            case 0x6E46: yield { cp: 0x6E48 }; gen = P.RUN_PROCESS(2); cont = 0x6E4B; L = -1; break;
            case 0x6E4B:
              for (let n = 5; n <= 8; n++) dec(X(n));
              if (!M[X(0)]) { L = 0x6E8D; break; }
              dec(X(9));
              if (!M[X(10)] || lit()) { L = 0x6E8D; break; }
              M[X(10)]--;
              L = 0x6E8D; break;
            case 0x6E8D:
              if (M[X(59)]) { M[X(59)]--; L = 0x6E46; break; }
              if (bit(X(29), 3)) { L = 0x87E3; break; }
              yield { cp: 0x6E9F };
              gen = P.PARSE_LINE((P.sp - 2) & 0xFFFF); cont = 0x6EA2; L = -1; break;
            case 0x6EA2:
              if (!ret) { L = 0x6EB3; break; }
              yield* P.SYSMESS(bit(X(49), 7) ? 0x23 : 6);
              L = 0x6E46; break;
            case 0x6EB3:
              setw(0x8CB2, w(0x8CB2) + 1);
              res(X(-1), 4);
              yield { cp: 0x6EBF };
              gen = P.RUN_PROCESS(0); cont = 0x6EC2; L = -1; break;
            case 0x6EC2: {
              if (bit(X(-1), 4)) { L = 0x6E46; break; }
              const to = P.CONNECTION(M[0x8CB9]);
              if (to !== null) { M[0x8CB9] = to; L = 0x6DD5; break; }
              yield* P.SYSMESS(M[0x8CB4] >= 0x0E ? 8 : 7);
              res(X(-1), 2);
              L = 0x6E46; break;
            }
            // $87E3, jumped to: the icons again. An icon's sentence goes to the turn; the exit
            // icon RETs into the line the icons were first called from, or, with none, into the
            // error handler whose address the stack's top keeps
            case 0x87E3: {
              const r = yield* drive(P.ICONS_AGAIN());
              if (r.icons) { L = 0x6EB3; break; }
              const s = P.suspended.pop();
              if (!s) return P.CRASH;
              P.sp = s.sp; gen = s.gen; cont = s.cont; L = -1; break;
            }
            // a call the loop drives (gen), going on at cont with what it gives (ret)
            case -1: {
              const r = yield* drive(gen);
              if (r.icons) {
                P.suspended.push({ gen, cont, sp: P.sp });
                P.sp = P.iconSp;
                gen = null; L = 0x6EB3; break;
              }
              ret = r.value; gen = null; L = cont; break;
            }
            default: throw new Error('main: no label $' + L.toString(16));
          }
        }
      } catch (e) {
        if (e instanceof P.Unwind) {
          if (e.to !== 0x6CFA) P.sp = (w(0x8BCA) + 2) & 0xFFFF;
          gen = null; L = e.to; continue;
        }
        if (e instanceof P.ZXError) { gen = null; L = 0x6CC9; continue; }
        if (e === P.RESET) return P.RESET;
        throw e;
      }
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
