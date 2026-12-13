// The ROM routines the game calls, and the ROM's frame interrupt, written again in JavaScript:
// the page has no ROM, so these stand in for it, on the game's memory at the ROM's own system
// variables. Each is the ROM's code taken instruction by instruction, along the paths the game can
// reach, and named by its label in The Complete Spectrum ROM Disassembly (Logan and O'Hara). The
// ROM's tables they read (the keyboard's, the tape's messages, the glyphs it prints) are bytes of
// the ROM the page carries (rom-excerpt.json): P.romByte(a). On the 128 the ROM in view is ROM 1,
// the 48K BASIC, which differs from the 48K ROM in the interrupt (it also scans the 128's keypad)
// and in the printer's channel; those paths are the 128's own below.
//
// The registers a routine takes and gives are an object r (core.js). IY is always $5C3A, as the
// ROM keeps it: Y(n) is the byte at IY+n.
(function (root) {
'use strict';
const G = root.MFGroups = root.MFGroups || {};

G.rom = function (P) {
  const M = P.M;
  const w = P.w, setw = P.setw;
  const IY = 0x5C3A;
  const ERR_NR = 0x5C3A, FLAGS = 0x5C3B, TV_FLAG = 0x5C3C, ERR_SP = 0x5C3D, KSTATE = 0x5C00, LAST_K = 0x5C08,
    REPDEL = 0x5C09, REPPER = 0x5C0A, MODE = 0x5C41, BORDCR = 0x5C48, CHANS = 0x5C4F, CURCHL = 0x5C51,
    PROG = 0x5C53, E_LINE = 0x5C59, K_CUR = 0x5C5B, CH_ADD = 0x5C5D, X_PTR = 0x5C5F, WORKSP = 0x5C61,
    STKBOT = 0x5C63, STKEND = 0x5C65, FLAGS2 = 0x5C6A, DF_SZ = 0x5C6B, S_TOP = 0x5C6C, T_ADDR = 0x5C74,
    FRAMES = 0x5C78, UDG = 0x5C7B, COORDS = 0x5C7D, P_POSN = 0x5C7F, PR_CC = 0x5C80, ECHO_E = 0x5C82,
    DF_CC = 0x5C84, DF_CCL = 0x5C86, S_POSN = 0x5C88, S_POSNL = 0x5C8A, SCR_CT = 0x5C8C, ATTR_P = 0x5C8D,
    MASK_P = 0x5C8E, ATTR_T = 0x5C8F, MASK_T = 0x5C90, P_FLAG = 0x5C91, MEMBOT = 0x5C92, MEM = 0x5C68,
    STRMS = 0x5C10, TVDATA = 0x5C0E, CHARS = 0x5C36;
  const bit = (a, n) => (M[a] >> n) & 1;
  const set = (a, n) => { M[a] |= 1 << n; };
  const res = (a, n) => { M[a] &= ~(1 << n) & 255; };
  // FLAGS as the main program reads and writes it: the interrupt sets its bit 5 when a key goes
  // down, so the main program's reads go through P.irqByte and its writes through P.store
  // (kit/spectrum/lockstep.js, irqBytes); the interrupt's own code reads M.
  const bitF = n => (P.irqByte(FLAGS) >> n) & 1;
  const setF = n => P.store(FLAGS, P.irqByte(FLAGS) | 1 << n);
  const resF = n => P.store(FLAGS, P.irqByte(FLAGS) & ~(1 << n) & 255);
  // The ROM's error: ERR_NR takes the code, the machine stack is dropped to ERR_SP and SET-STK
  // runs; then the RET there goes to the handler whose address is at ERR_SP (core.js, ZXError).
  P.ERROR_3 = function (code) {
    M[ERR_NR] = code & 255;
    P.SET_STK();
    throw new P.ZXError(code);
  };
  // RST $08 (ERROR-1), with the report's byte after it: X_PTR takes CH_ADD first.
  P.ERROR_1 = function (code) { setw(X_PTR, w(CH_ADD)); P.ERROR_3(code); };

  // ---- The frame interrupt: MASK-INT ($0038) and KEYBOARD ($02BF) ----
  // The 48K's: FRAMES counted on, then the keyboard read into KSTATE and LAST_K. On the 128 the
  // call at $004A goes to $386E, which scans the keypad first when FLAGS bit 4 says 128 BASIC.
  P.MASK_INT = function () {
    let f = (w(FRAMES) + 1) & 0xFFFF;
    setw(FRAMES, f);
    if (f === 0) M[FRAMES + 2] = (M[FRAMES + 2] + 1) & 255;
    if (P.model === 128) { if (bit(FLAGS, 4)) P.KP_SCAN(); }
    P.KEYBOARD();
  };
  // ---- The 128's keypad, KP-SCAN ($3A42 in ROM 1), from its interrupt in 128 BASIC ----
  // The keypad answers on the sound chip's port A (register 14, bit 5). On odd frames KSTATE's
  // keypad keys ($5B up) count down; on even ones the keypad is looked for ($39A0, $3938): bit 5
  // high starts a count of 76 even frames ($5B88, $5B89), then the ROM pulls bit 0 low and waits for
  // bit 5 to drop, and with no keypad it never does. A keypad that answers is not ported: no page
  // has one, and the machine's port A reads $FF.
  const ayIn = r => { P.io.out(0xFFFD, r); return P.io.in(0xFFFD) & 255; };
  const kpWrite = l => { P.io.out(0xFFFD, 0x0E); P.io.out(0xBFFD, l); };
  const kpFail = l => { kpWrite(l | 1); M[0x5B88] = 0; };
  const noKeypad = () => { throw new Error('rom: a 128 keypad that answers is not ported'); };
  P.KP_SCAN = function () {
    if (!(M[FRAMES] & 1)) {
      P.KP_LOOK();
      if ((~M[0x5B88]) & 0xC0) return;
      noKeypad();
    }
    for (const hl of [0x5C00, 0x5C04]) {
      if (M[hl] & 0x80 || M[hl] < 0x5B) continue;
      M[hl + 1] = (M[hl + 1] - 1) & 255;
      if (!M[hl + 1]) M[hl] = 0xFF;
    }
  };
  P.KP_LOOK = function () {
    ayIn(7);
    const l = ayIn(0x0E) | 0xF0;
    if (M[0x5B88] & 0x80) return;
    if (!(ayIn(0x0E) & 0x20)) return kpFail(l);
    if (!M[0x5B88]) { M[0x5B88] = 1; M[0x5B89] = 0x4C; return; }
    M[0x5B89] = (M[0x5B89] - 1) & 255;
    if (M[0x5B89]) return;
    M[0x5B88] = 0; M[0x5B89] = 0; M[0x5B8A] = 0;
    kpWrite(l & 0xFE);
    for (let b = 0x21; b; b--) if (!(ayIn(0x0E) & 0x20)) noKeypad();
    kpFail(l & 0xFE);
  };
  // KEY-SCAN ($028E): every half-row read; d, e the two keys found (e the last, d the one before),
  // $FF for none; zf false when more than two keys, or two with neither a shift, are down.
  P.KEY_SCAN = function () {
    let l = 0x2F, d = 0xFF, e = 0xFF, b = 0xFE;
    for (;;) {
      const a = (~P.io.in((b << 8) | 0xFE)) & 0x1F;
      if (a) {
        let h = a, k = l;
        for (;;) {
          d = (d + 1) & 255;
          if (d !== 0) return { d, e, zf: false };
          // SUB 8 until the key's bit is found
          for (;;) { k = (k - 8) & 255; const c = h & 1; h >>= 1; if (c) break; }
          d = e; e = k;
          if (h === 0) break;
        }
      }
      l = (l - 1) & 255;
      const c = b >> 7; b = ((b << 1) | c) & 255;
      if (!c) break;
    }
    // KEY-SCAN's end: a single key, or a shift with another
    let a = (d + 1) & 255;
    if (a === 0) return { d, e, zf: true };
    if (a === 0x28 || a === 0x19) return { d, e, zf: true };
    a = e; e = d; d = a;
    return { d, e, zf: a === 0x18 };
  };
  P.KEYBOARD = function () {
    const s = P.KEY_SCAN();
    if (!s.zf) return;
    // KSTATE's two sets, each counted down while its key is not found
    for (let hl = KSTATE; ; ) {
      if (!bit(hl, 7)) {
        M[hl + 1] = (M[hl + 1] - 1) & 255;
        if (M[hl + 1] === 0) M[hl] = 0xFF;
      }
      if ((hl & 255) === 0x04) break;
      hl = KSTATE + 4;
    }
    const t = P.K_TEST(s.d, s.e);
    if (!t) return;
    const a = t.a;
    let hl = KSTATE;
    if (M[hl] === a) return P.K_REPEAT(hl);
    let de = hl; hl = KSTATE + 4;
    if (M[hl] === a) return P.K_REPEAT(hl);
    if (!bit(hl, 7)) { hl = de; if (!bit(hl, 7)) return; }
    // K-NEW
    M[hl] = a; M[hl + 1] = 5; M[hl + 2] = M[REPDEL];
    const code = P.K_DECODE(a, M[MODE], M[FLAGS], t.b);
    M[hl + 3] = code;
    M[LAST_K] = code; set(FLAGS, 5);
  };
  P.K_REPEAT = function (hl) {
    M[hl + 1] = 5;
    M[hl + 2] = (M[hl + 2] - 1) & 255;
    if (M[hl + 2] !== 0) return;
    M[hl + 2] = M[REPPER];
    M[LAST_K] = M[hl + 3]; set(FLAGS, 5);
  };
  // K-TEST ($031E): the key's main code, or null for none (or symbol shift alone)
  P.K_TEST = function (d, e) {
    const b = d;
    if (e >= 0x27) return null;
    if (e === 0x18 && (b & 0x80)) return null;
    return { a: P.romByte(0x0205 + e), b };
  };
  // K-DECODE ($0333): the code a key gives in the mode C (0 K/L, 1 E, 2 G) with the shift b
  // (from KEY-SCAN's d: $27 caps, $18 symbol, $FF none) and FLAGS d.
  P.K_DECODE = function (e, c, d, b) {
    let a = e;
    const table = (hl) => P.romByte((hl + e) & 0xFFFF);
    if (a < 0x3A) {
      // digits and space, ENTER
      if (a < 0x30) return a;
      c = (c - 1) & 255;
      if (c & 0x80) {
        // K-KLC-DGT
        b = (b + 1) & 255;
        if (b === 0) return a;
        if (b & 0x20) return table(0x0230);
        a = (a - 0x10) & 255;
        if (a === 0x22) return 0x40;
        if (a === 0x20) return 0x5F;
        return a;
      }
      if (c !== 0) {
        // K-GRA-DGT
        if (a === 0x39 || a === 0x30) return table(0x0230);
        a = (a & 7) + 0x80;
        b = (b + 1) & 255;
        if (b === 0) return a;
        return a ^ 0x0F;
      }
      // E mode digits
      if (!(b & 0x20)) return table(0x0254);
      if (a >= 0x38) { a = (a - 0x36) & 255; b = (b + 1) & 255; if (b === 0) return a; return (a + 0xFE) & 255; }
      a = (a - 0x20) & 255; b = (b + 1) & 255; if (b === 0) return a; return (a + 8) & 255;
    }
    c = (c - 1) & 255;
    if (c & 0x80) {
      // K-LOOK-UP: K/L modes
      if (!(b & 1)) return table(0x0229);
      if (!(d & 8)) return (a + 0xA5) & 255;
      if (bit(FLAGS2, 3)) return a;
      b = (b + 1) & 255;
      if (b !== 0) return a;
      return (a + 0x20) & 255;
    }
    if (c === 0) {
      b = (b + 1) & 255;
      return b === 0 ? table(0x01EB) : table(0x0205);
    }
    return (a + 0x4F) & 255;
  };

  // ---- Channels ----
  // CHAN-OPEN ($1601): stream a's channel made the current one, and its flags set.
  P.CHAN_OPEN = function (a) {
    const hl = 0x5C00 | (((a << 1) + 0x16) & 255);
    let de = w(hl);
    if (de === 0) P.ERROR_1(0x17);
    de = (de - 1) & 0xFFFF;
    const ch = (w(CHANS) + de) & 0xFFFF;
    setw(CURCHL, ch);
    res(FLAGS2, 4);
    P.CHAN_FLAG(M[(ch + 4) & 0xFFFF]);
  };
  P.CHAN_FLAG = function (letter) {
    if (letter === 0x4B) { set(TV_FLAG, 0); resF(5); set(FLAGS2, 4); resF(1); P.TEMPS(); }
    else if (letter === 0x53) { res(TV_FLAG, 0); resF(1); P.TEMPS(); }
    else if (letter === 0x50) setF(1);
  };
  // TEMPS ($0D4D): the temporary colours from the permanent ones (the lower screen's from BORDCR)
  P.TEMPS = function () {
    let hl = w(ATTR_P);
    if (bit(TV_FLAG, 0)) hl = M[BORDCR];
    setw(ATTR_T, hl);
    let a = 0;
    if (!bit(TV_FLAG, 0)) a = ((M[P_FLAG] >> 1) | (M[P_FLAG] << 7)) & 255;
    M[P_FLAG] = ((a ^ M[P_FLAG]) & 0x55) ^ M[P_FLAG];
  };
  // RST $10 (PRINT-A-1): the current channel's output routine, which for every channel the game
  // prints on is PRINT-OUT on the 48K (a channel the 128 sends elsewhere is P.out128).
  P.RST10 = function* (a) {
    const out = w(w(CURCHL));
    if (out === 0x09F4) return yield* P.PRINT_OUT(a);
    if (out === 0x0A87 || out === 0x0A6D) return yield* P.PO_CONT_OUT(out, a);
    if (out === 0x81A2) return yield* P.CHAR_OUT(a);      // the game's own, while the tape runs ($7E00)
    if (P.out128) return yield* P.out128(out, a);
    throw new Error('rom: no output routine at $' + out.toString(16));
  };

  // ---- PRINT-OUT ($09F4) ----
  // bc, hl: the column and line counts and the address of the current channel's position
  P.PO_FETCH = function () {
    if (bitF(1)) return { c: M[P_POSN], b: 0, hl: w(PR_CC) };
    if (!bit(TV_FLAG, 0)) return { c: M[S_POSN], b: M[S_POSN + 1], hl: w(DF_CC) };
    return { c: M[S_POSNL], b: M[S_POSNL + 1], hl: w(DF_CCL) };
  };
  P.PO_STORE = function (b, c, hl) {
    if (bitF(1)) { M[P_POSN] = c; setw(PR_CC, hl); return; }
    if (!bit(TV_FLAG, 0)) { M[S_POSN] = c; M[S_POSN + 1] = b; setw(DF_CC, hl); return; }
    M[S_POSNL] = c; M[S_POSNL + 1] = b; setw(ECHO_E, c | b << 8); setw(DF_CCL, hl);
  };
  P.PRINT_OUT = function* (a) {
    let { b, c, hl } = P.PO_FETCH();
    if (a >= 0x20) return yield* P.PO_ABLE(a, b, c, hl);
    if (a < 6 || a >= 0x18) return yield* P.PO_ABLE(0x3F, b, c, hl);
    // the control code's routine from CTLCHRTAB, reached by a jump to PO-FETCH again
    ({ b, c, hl } = P.PO_FETCH());
    switch (a) {
      case 6: return yield* P.PO_COMMA(b, c, hl);
      case 8: return P.PO_BACK(b, c);
      case 9: return P.PO_RIGHT(b, c);
      case 0x0D: return yield* P.PO_ENTER(b, c);
      case 0x10: case 0x11: case 0x12: case 0x13: case 0x14: case 0x15: return P.PO_1_OPER(a);
      case 0x16: case 0x17: return P.PO_2_OPER(a);
      default: return yield* P.PO_ABLE(0x3F, b, c, hl);   // PO-QUEST: 7, $0A-$0C, $0E, $0F
    }
  };
  // The codes that take operands: the output address moved to PO-CONT, the code kept in TVDATA
  P.PO_1_OPER = function (a) { P.PO_CHANGE(0x0A87); M[TVDATA] = a; };
  P.PO_2_OPER = function (a) { P.PO_CHANGE(0x0A6D); M[TVDATA] = a; };
  P.PO_CHANGE = function (de) { const hl = w(CURCHL); setw(hl, de); };
  // The operands arrive by later calls of the channel's output, which reaches these (P.RST10)
  P.PO_CONT_OUT = function* (out, a) {
    if (out === 0x0A6D) { P.PO_CHANGE(0x0A87); M[TVDATA + 1] = a; return; }   // PO-TV-2: the first of two
    // PO-CONT ($0A87)
    P.PO_CHANGE(0x09F4);
    const l = M[TVDATA], h = M[TVDATA + 1], d = a;
    if (l < 0x16) return P.CO_TEMP_5(l, d);
    if (l === 0x16) return yield* P.PO_AT_SET(h, d);
    // PO-TAB ($0AC2)
    const { b, c, hl } = P.PO_FETCH();
    let n = ((h + c - 1) & 0x1F);
    if (n === 0) return;
    setF(0);
    for (let k = n; k; k--) yield* P.PO_SAVE(0x20);
  };
  // PO-AT-SET ($0A9B): b the line, c the column, as PRINT AT gives them
  P.PO_AT_SET = function* (b, c) {
    let a = (0x1F - c) & 255;
    if (c > 0x1F) P.ERROR_1(0x0A);
    c = (a + 2) & 255;
    if (bitF(1)) return P.CL_SET(b, c);
    a = (0x16 - b) & 255;
    if (b > 0x16) P.ERROR_1(0x0A);
    a = (a + 1) & 255; b = (a + 1) & 255;
    if (bit(TV_FLAG, 0)) return yield* P.PO_SCR(b, c, true);
    if (a < M[DF_SZ]) P.ERROR_1(0x04);
    return P.CL_SET(b, c);
  };
  P.PO_SAVE = function* (a) { yield* P.RST10(a); };
  P.PO_BACK = function (b, c) {
    c = (c + 1) & 255;
    if (c === 0x22) {
      if (bitF(1)) c = 0x21;
      else { b = (b + 1) & 255; c = 2; if (b === 0x18) { b = (b - 1) & 255; } else {} c = b === 0x17 && false ? c : c; }
    }
    // the ROM's own order: INC B; LD C,$02; LD A,$18; CP B; JR NZ; DEC B; then LD C,$21
    return P.CL_SET(b, c);
  };
  P.PO_RIGHT = function (b, c) {
    const pf = M[P_FLAG];
    M[P_FLAG] = 1;
    P.PO_CHAR(0x20, b, c, P.PO_FETCH().hl);
    M[P_FLAG] = pf;
  };
  P.PO_ENTER = function* (b, c) {
    if (bitF(1)) return yield* P.COPY_BUFF();
    c = 0x21;
    b = yield* P.PO_SCR(b, c);
    b = (b - 1) & 255;
    return P.CL_SET(b, c);
  };
  P.PO_COMMA = function* (b, c, hl) {
    const a = ((c - 2) & 0x10);
    // PO-FILL through PO-TAB's loop with the TAB's own count
    let n = ((a + c - 1) & 0x1F);
    if (n === 0) return;
    setF(0);
    for (let k = n; k; k--) yield* P.PO_SAVE(0x20);
  };
  // PO-ABLE ($0AD9): a printable code, then the position kept
  P.PO_ABLE = function* (a, b, c, hl) {
    const r = yield* P.PO_ANY(a, b, c, hl);
    P.PO_STORE(r.b, r.c, r.hl);
  };
  // PO-ANY ($0B24): a character, a graphic or a user-defined graphic (tokens never reach it here)
  P.PO_ANY = function* (a, b, c, hl) {
    if (a < 0x80) return yield* P.PO_CHAR(a, b, c, hl, w(CHARS));
    if (a < 0x90) {
      // PO-GR-1: the block graphic built in MEMBOT
      P.PO_GR_1(a);
      return yield* P.PR_ALL(MEMBOT, b, c, hl);
    }
    let x = (a - 0xA5) & 255;
    if (a < 0xA5) return yield* P.PO_CHAR((x + 0x15) & 255, b, c, hl, w(UDG));
    throw new Error('rom: PO-ANY with a token, $' + a.toString(16));
  };
  P.PO_GR_1 = function (a) {
    let b = a, hl = MEMBOT;
    for (let k = 0; k < 2; k++) {
      let v = (b & 1) ? 0x0F : 0; b >>= 1;
      v |= (b & 1) ? 0xF0 : 0; b >>= 1;
      for (let n = 0; n < 4; n++) M[hl++] = v;
    }
  };
  // PO-CHAR ($0B65): the glyph's address from CHARS (or UDG), FLAGS bit 0 kept for a space
  P.PO_CHAR = function* (a, b, c, hl, base) {
    if (base === undefined) base = w(CHARS);
    resF(0);
    if (a === 0x20) setF(0);
    const de = (base + a * 8) & 0xFFFF;
    return yield* P.PR_ALL(de, b, c, hl);
  };
  // PR-ALL ($0B7F): the glyph drawn at hl (screen or printer buffer), the position moved on
  P.PR_ALL = function* (de, b, c, hl) {
    let a = 0x21;
    if (((c - 1) & 255) === 0) {
      b = (b - 1) & 255; c = a;
      if (bitF(1)) { yield* P.COPY_BUFF(); a = c; hl = w(PR_CC); }
    }
    // PO-SCR returns through CL-SET, whose BIT 1,(FLAGS) and PO-STORE's are the two reads of
    // FLAGS here, and which leaves hl at the new position; for the printer it returns at once.
    // (FLAGS bit 1 is the main program's alone, so M holds it.)
    if (a === c) { b = yield* P.PO_SCR(b, c); if (!(M[FLAGS] & 2)) { P.PO_FETCH(); hl = P.PO_FETCH().hl; } }
    // the glyph
    const pf = M[P_FLAG];
    const over = (pf & 1) ? 0x00 : 0xFF;     // B: $FF without OVER (AND keeps nothing), 0 with
    const inv = ((pf >> 2) & 1) ? 0xFF : 0;  // C
    let printer = bitF(1);
    if (printer) set(FLAGS2, 1);
    let d = hl, s = de;
    for (let n = 8; n; n--) {
      M[d] = ((M[d] & (over === 0xFF ? 0 : 0xFF)) ^ M[s] ^ inv) & 255;
      s = (s + 1) & 0xFFFF;
      d = printer ? (d + 0x20) & 0xFFFF : (d + 0x100) & 0xFFFF;
    }
    if (!bitF(1)) { d = (d - 0x100) & 0xFFFF; P.PO_ATTR(d); }
    return { b, c: (c - 1) & 255, hl: (hl + 1) & 0xFFFF };
  };
  // PO-ATTR ($0BDB): the attribute byte of the screen address hl set from ATTR_T, MASK_T, P_FLAG
  P.PO_ATTR = function (hl) {
    const h = ((((hl >> 8) >> 3) | ((hl >> 8) << 5)) & 3) | 0x58;
    const at = (h << 8) | (hl & 255);
    const e = M[ATTR_T], d = M[MASK_T];
    let a = ((M[at] ^ e) & d) ^ e;
    if (bit(P_FLAG, 6)) { a &= 0xC7; if (!(a & 4)) a ^= 0x38; }
    if (bit(P_FLAG, 4)) { a &= 0xF8; if (!(a & 0x20)) a ^= 7; }
    M[at] = a;
  };
  // PO-SCR ($0C55): whether the position b may print, scrolling (and asking) when it may not; the
  // line it leaves for the caller's CL-SET. Only the paths the game reaches: the upper screen,
  // which the game's text never scrolls, and the lower screen through PO-AT-SET (lower true).
  P.PO_SCR = function* (b, c, lower) {
    if (bitF(1)) return b;
    if (bit(TV_FLAG, 0) || lower) {
      // PO-SCR-4 ($0D02)
      if (b < 2) P.ERROR_1(0x04);
      let a = (b + M[DF_SZ] - 0x19) & 255;
      if (b + M[DF_SZ] - 0x19 >= 0) { if (lower) P.CL_SET(b, c); return b; }
      throw new Error('rom: the lower screen grows (PO-SCR-4), not ported');
    }
    if (b < M[DF_SZ]) P.ERROR_1(0x04);
    if (b !== M[DF_SZ]) return b;
    if (bit(TV_FLAG, 4)) throw new Error('rom: PO-SCR with an automatic listing, not ported');
    M[SCR_CT] = (M[SCR_CT] - 1) & 255;
    if (M[SCR_CT] === 0) throw new Error('rom: "scroll?", not ported');
    // PO-SCR-3: the whole upper screen up a line, then its bottom line's attributes swapped
    P.CL_SC_ALL();
    const bb = (M[DF_SZ] + 1) & 255;
    const line = P.CL_ADDR(bb);
    const at = (((((line >> 8) >> 3) | ((line >> 8) << 5)) & 3) | 0x58) << 8 | (line & 255);
    for (let n = 0; n < 32; n++) { const x = M[0x5AE0 + n]; M[0x5AE0 + n] = M[at + n]; M[at + n] = x; }
    return b;
  };
  // CL-SC-ALL ($0DFE): the 23 lines of the upper screen scrolled up a line
  P.CL_SC_ALL = function () { P.CL_SCROLL(0x17); };
  P.CL_SCROLL = function (b) {
    let hl = P.CL_ADDR(b);
    for (let c = 8; c; c--) {
      let a = b, h = hl;
      for (;;) {
        let de;
        if ((a & 7) === 0) {
          // a third's top line: from the line below in the next third
          de = (h + 0xF8E0) & 0xFFFF;
          for (let n = 0; n < 32; n++) M[(de + n) & 0xFFFF] = M[(h + n) & 0xFFFF];
          h = (h + 32) & 0xFFFF; a = (a - 1) & 255;
        }
        de = (h + 0xFFE0) & 0xFFFF;
        let cnt = ((a & 7) >> 3 | (a & 7) << 5) & 255;   // RRCA x3 of (a AND 7): lines x 32
        for (let n = 0; n < cnt; n++) M[(de + n) & 0xFFFF] = M[(h + n) & 0xFFFF];
        h = (h + cnt + 7 * 256) & 0xFFFF;   // ADD HL,BC with B=7
        a &= 0xF8;
        if (!a) break;
      }
      hl = (hl + 0x100) & 0xFFFF;
    }
    // the attributes
    const { de, bc } = P.CL_ATTR(hl, b);
    // CL-LINE's caller copies the attribute lines up
    const from = de, to = (de + 0xFFE0) & 0xFFFF;
    for (let n = 0; n < bc; n++) M[(to + n) & 0xFFFF] = M[(from + n) & 0xFFFF];
    P.CL_LINE(1);
  };
  // CL-ATTR ($0E88): de the attribute address of the screen line address hl, bc 32 x b
  P.CL_ATTR = function (hl, b) {
    const h = ((((hl >> 8) >> 3) | ((hl >> 8) << 5)) - 1 | 0x50) & 255;
    return { de: (h << 8) | (hl & 255), bc: (b * 32) & 0xFFFF };
  };
  // CL-ADDR ($0E9B): the address of the first byte of line b counted from the bottom (24 the top)
  P.CL_ADDR = function (b) { return P.CL_ADDR_A((0x18 - b) & 255); };
  // and from $0E9E, as the game calls it: a the line from the top
  P.CL_ADDR_A = function (a) {
    const d = a;
    const l = (((a >> 3) | (a << 5)) & 0xE0);
    const h = (d & 0x18) | 0x40;
    return (h << 8) | l;
  };
  // CL-LINE ($0E44): the bottom b lines cleared, their attributes from ATTR_P (BORDCR lower)
  P.CL_LINE = function (b) {
    const hl0 = P.CL_ADDR(b);
    let hl = hl0;
    for (let c = 8; c; c--) {
      let h = hl, a = b;
      for (;;) {
        const n = (((a & 7) >> 3) | ((a & 7) << 5)) & 255;
        const cnt = n === 0 ? 256 : n;     // LD C,n / DEC C / LDIR: n lines' bytes, 256 for none
        for (let i = 0; i < cnt; i++) M[(h + i) & 0xFFFF] = 0;
        h = (h + cnt) & 0xFFFF;
        h = (h + 0x0701 - 1) & 0xFFFF;     // the LDIR left HL one short: ADD HL,$0701 after DEC
        a = (a - 1) & 0xF8;
        if (!a) break;
      }
      hl = (hl + 0x100) & 0xFFFF;
    }
    const { de, bc } = P.CL_ATTR(hl, b);
    const v = bit(TV_FLAG, 0) ? M[BORDCR] : M[ATTR_P];
    for (let i = 0; i < bc; i++) M[(de + i) & 0xFFFF] = v;
  };
  // CL-SET ($0DD9): the position b, c made the current one, with its screen (or buffer) address
  P.CL_SET = function (b, c) {
    let hl = 0x5B00;
    if (!bitF(1)) {
      let a = b;
      if (bit(TV_FLAG, 0)) a = (a + M[DF_SZ] - 0x18) & 255;
      hl = P.CL_ADDR(a);
    }
    hl = (hl + ((0x21 - c) & 255)) & 0xFFFF;
    P.PO_STORE(b, c, hl);
  };
  // CLS ($0D6B): the whole screen cleared, the lower part made two lines, the position top left
  P.CLS = function () {
    P.CL_ALL();
    res(TV_FLAG, 5); set(TV_FLAG, 0);
    P.TEMPS();
    const b = M[DF_SZ];
    P.CL_LINE(b);
    let hl = 0x5AC0;
    const a = M[ATTR_P];
    for (let k = b - 1; k > 0; k--) for (let n = 0; n < 32; n++) { hl--; M[hl] = a; }
    P.CLS_LOWER_END();
  };
  P.CLS_LOWER_END = function () {
    M[DF_SZ] = 2;
    P.CHAN_OPEN(0xFD);
    const hl = w(CURCHL);
    setw(hl, 0x09F4); setw(hl + 2, 0x10A8);
    P.CL_SET(0x17, 0x21);
  };
  P.CL_ALL = function () {
    setw(COORDS, 0);
    res(FLAGS2, 0);
    P.CLS_LOWER_END();
    P.CHAN_OPEN(0xFE);
    P.TEMPS();
    P.CL_LINE(0x18);
    const hl = w(CURCHL);
    setw(hl, 0x09F4);
    M[SCR_CT] = 1;
    P.CL_SET(0x18, 0x21);
  };

  // ---- The colour codes: CO-TEMP-5 ($2211) for INK, PAPER, FLASH, BRIGHT, INVERSE and OVER ----
  P.CO_TEMP_5 = function (l, d) {
    let a = (l - 0x11) & 255;
    a = (a + (l - 0x11 < 0 ? 1 : 0)) & 255;      // SUB $11 / ADC A,0: INK and PAPER give 0
    if (a === 0) return P.CO_TEMP_7(l, d);
    a = (a - 2) & 255; const cy = (l - 0x11 - (l - 0x11 < 0 ? 0 : 0));
    // FLASH ($12) and BRIGHT ($13) give 0 here too
    if (l === 0x12 || l === 0x13) return P.CO_TEMP_C(l, d);
    // INVERSE ($14) and OVER ($15): CO-TEMP-6
    let v = d, b = 1;
    if (l === 0x14) { v = ((d << 2) | (d >> 6)) & 255; b = 4; }
    if (d >= 2) P.ERROR_1(0x13);
    P.CO_CHANGE(P_FLAG, v, b);
  };
  // INK ($10) and PAPER ($11)
  P.CO_TEMP_7 = function (l, d) {
    let a = d, b = 7;
    if (l === 0x11) { a = (d << 3) & 255; b = 0x38; }
    let c = a;
    if (d >= 0x0A) P.ERROR_1(0x13);
    let hl = ATTR_T;
    if (d >= 8) {
      a = M[hl];
      if (d !== 8) { a = (~(a | b)) & 0x24 ? b : a; }
      c = a;
    }
    // CO-TEMP-B: ATTR_T, then MASK_T, then P_FLAG's INK 9 / PAPER 9 bits
    P.CO_CHANGE(hl, c, b); hl++;
    a = d >= 8 ? 0xFF : 0;                    // LD A,7 / CP D / SBC A,A: $FF for 8 and 9
    a = 0x07 < d ? 0xFF : 0;
    P.CO_CHANGE(hl, a, b); hl++;
    // INK 9 / PAPER 9 flags in P_FLAG (bits 4 and 6 for INK and PAPER 9, from B rotated)
    b = (((b << 2) | (b >> 6)) & 0x50);
    a = d > 8 ? 0xFF : 0;                     // LD A,8 / CP D / SBC A,A
    P.CO_CHANGE(P_FLAG, a, b);
  };
  // FLASH and BRIGHT: CO-TEMP-C ($2273)
  P.CO_TEMP_C = function (l, d) {
    let a = d, b = 0x80;
    let c = ((a >> 1) | (a << 7)) & 255;
    if (l === 0x13) { c = ((c >> 1) | (c << 7)) & 255; b = 0x40; }
    if (d !== 8 && d >= 2) P.ERROR_1(0x13);
    P.CO_CHANGE(ATTR_T, c, b);
    const c2 = ((c >> 3) | (c << 5)) & 255;
    P.CO_CHANGE(MASK_T, c2, b);
  };
  P.CO_CHANGE = function (hl, a, b) { M[hl] = ((a ^ M[hl]) & b) ^ M[hl]; };
  // $1CAD (the end of CLASS-07's colour handling): the temporary colours made permanent
  P.PERMS = function () {
    setw(ATTR_P, w(ATTR_T));
    const a = M[P_FLAG];
    M[P_FLAG] = ((((a << 1) | (a >> 7)) & 255 ^ a) & 0xAA) ^ a;
  };
  // $229B, BORDER's end: the border set and BORDCR's colours made from it
  P.BORDER_OUT = function (a) {
    P.io.out(0xFE, a);
    a = ((a << 3) | (a >> 5)) & 255;
    if (!(a & 0x20)) a ^= 7;
    M[BORDCR] = a;
  };

  // ---- PLOT and DRAW ----
  // PIXEL-ADD ($22AA): the screen address of pixel (c, b) counted from the bottom, and its bit
  P.PIXEL_ADD = function (b, c) {
    let a = (0xAF - b) & 255;
    if (b > 0xAF) P.ERROR_1(0x0A);
    b = a;
    a = (((a >> 1) >> 1) | 0x80) >> 1;        // AND A / RRA / SCF / RRA / AND A / RRA
    a = ((a ^ b) & 0xF8) ^ b;
    const h = a;
    a = ((c << 3) | (c >> 5)) & 255;
    a = ((a ^ b) & 0xC7) ^ b;
    a = ((a << 2) | (a >> 6)) & 255;
    return { hl: (h << 8) | a, a: c & 7 };
  };
  // PLOT-SUB ($22E5): the pixel set (or by OVER, INVERSE changed), COORDS kept, the attribute set
  P.PLOT_SUB = function (b, c) {
    M[COORDS] = c; M[COORDS + 1] = b;
    const { hl, a } = P.PIXEL_ADD(b, c);
    // the ROM rotates $FE right a+1 times: the bit that is 0 is the pixel's
    let m = 0xFE; for (let k = 0; k <= a; k++) m = ((m >> 1) | (m << 7)) & 255;
    let v = M[hl];
    const pf = M[P_FLAG];
    if (!(pf & 1)) v &= m;
    if (!(pf & 4)) v = (~(v ^ m)) & 255;
    M[hl] = v;
    P.PO_ATTR(hl);
  };
  // DRAW-LINE ($24BA): from COORDS by c across (sign e) and b up (sign d), plotting each pixel
  P.DRAW_LINE = function (b, c, d, e) {
    let l, h, a;
    const diag = { d, e };                    // PUSH DE: the diagonal step
    if (c < b) { l = c; e = 0; }              // steeper than 45 degrees: the straight step is up or down
    else { if ((c | b) === 0) return; l = b; b = c; d = 0; }
    h = b; a = b >> 1;
    for (;;) {
      // D-L-LOOP: the error term; past the larger count, a diagonal step
      a += l;
      let step;
      if (a > 255 || a >= h) { a = (a - h) & 255; step = diag; } else step = { d, e };
      c = a & 255;
      // D-L-STEP: the new point, x checked against the screen's edge
      const x = M[COORDS], y = M[COORDS + 1];
      const nb = (step.d + y) & 255;
      const s = ((step.e + 1) & 255) + x;
      let nx = s & 255;
      if (s > 255) { if (nx !== 0) P.ERROR_1(0x0A); }
      else if (nx === 0) P.ERROR_1(0x0A);
      nx = (nx - 1) & 255;
      P.PLOT_SUB(nb, nx);
      a = c;
      b = (b - 1) & 255;
      if (b === 0) return;
    }
  };

  // ---- Memory: SET-MIN, MAKE-ROOM, RECLAIM, BC-SPACES ----
  P.SET_MIN = function () {
    let hl = w(E_LINE);
    M[hl] = 0x0D; setw(K_CUR, hl);
    hl++; M[hl] = 0x80; hl++;
    setw(WORKSP, hl);
    P.SET_WORK();
  };
  P.SET_WORK = function () { setw(STKBOT, w(WORKSP)); P.SET_STK(); };
  P.SET_STK = function () { setw(STKEND, w(STKBOT)); setw(MEM, MEMBOT); };
  // POINTERS ($1664): each of the fourteen pointers from VARS to STKEND that points past hl
  // moved on by bc; gives the old STKEND, from which the block above hl is moved
  P.POINTERS = function (hl, bc) {
    let de = 0;
    for (let p = 0x5C4B, n = 0x0E; n; n--, p += 2) {
      de = w(p);
      if (hl < de) setw(p, (de + bc) & 0xFFFF);
    }
    return de;
  };
  // MAKE-ROOM ($1655): bc bytes opened after hl, the memory above moved up; returns the
  // registers LDDR leaves: hl one below the old hl's byte, de one below where it went
  P.MAKE_ROOM = function (hl, bc) {
    P.TEST_ROOM(bc);
    const old = P.POINTERS(hl, bc);
    let n = (old - hl + 1) & 0xFFFF;
    let s = old, d = w(STKEND);
    for (; n; n--) { M[d] = M[s]; s = (s - 1) & 0xFFFF; d = (d - 1) & 0xFFFF; }
    return { hl: s, de: d };
  };
  P.TEST_ROOM = function (bc) {
    let hl = w(STKEND) + bc;
    if (hl > 0xFFFF) P.ERROR_3(3);
    hl = hl + 0x50;
    if (hl > 0xFFFF || hl >= P.sp) P.ERROR_3(3);
  };
  // BC-SPACES ($0030), through RESERVE ($169E): bc bytes made at the workspace's end; gives de,
  // the first of them (the old STKBOT), and hl, the last
  P.BC_SPACES = function (bc) {
    const worksp = w(WORKSP);
    const r = P.MAKE_ROOM((w(STKBOT) - 1) & 0xFFFF, bc);
    setw(WORKSP, worksp);
    return { de: (r.hl + 2) & 0xFFFF, hl: (r.de + 1) & 0xFFFF };
  };
  // RECLAIM-1 ($19E5): the bytes from de to hl-1 taken out, the memory above moved down (LDIR from
  // hl, as many bytes as lay from de to the old STKEND)
  P.RECLAIM_1 = function (de, hl) {
    const bc = (hl - de) & 0xFFFF;
    const old = P.POINTERS(de, (-bc) & 0xFFFF);
    let n = (old - de + 1) & 0xFFFF;
    let s = hl, d = de;
    for (; n; n--) { M[d] = M[s]; s = (s + 1) & 0xFFFF; d = (d + 1) & 0xFFFF; }
    return de;
  };

  // ---- The ZX Printer (SCRIPT on the 48K) ----
  // COPY-BUFF ($0ECD): the printer's buffer sent a pixel line at a time, the interrupts off, then
  // emptied. With no printer on the port, each line ends at the printer's first answer ($FB's bit
  // 6 set), which is the only path the page has; BREAK stops it with report D.
  P.COPY_BUFF = function* () {
    for (let b = 8; b; b--) P.COPY_LINE(b);
    P.io.out(0xFB, 4);
    P.CLEAR_PRB();
  };
  P.COPY_LINE = function (b) {
    P.io.out(0xFB, b < 3 ? 2 : 0);
    for (;;) {
      if (!P.BREAK_KEY()) { P.io.out(0xFB, 4); P.CLEAR_PRB(); P.ERROR_1(0x0C); }
      const a = P.io.in(0x00FB);
      if (a & 0x40) return;
      throw new Error('rom: a ZX Printer that answers, not ported');
    }
  };
  // ---- The 128's printer: channel P's output is POUT ($5B34, in the 128's system variables) ----
  // POUT pages ROM 0 (BANK_M bit 4 off) and runs its $07CA through $05E6, which clears TV_FLAG
  // bit 3; $5B4A puts the page back. $07CA sends the printer's characters out of the RS232 port
  // ($08A3): before each it selects the sound chip's register 14 and waits for bit 6 there (the
  // printer's ready line) to go low, reading BREAK as it waits ($05D6). With no printer on the port
  // the register reads $FF, so the first character sent waits for BREAK, which raises report L
  // (BREAK into program) through ROM 0's $05AC. The paths of $07CA the game cannot reach (tokens,
  // the comma, AT and TAB's operands) stop the port, as a printer that answers does.
  const BANK_M = 0x5B5C, RS_COL = 0x5B63, RS_WIDTH = 0x5B64, RS_OPS = 0x5B65;
  P.out128 = function* (out, a) {
    if (out !== 0x5B34) throw new Error('rom: no output routine at $' + out.toString(16));
    const bm = M[BANK_M];
    M[BANK_M] = bm & 0xEF; P.io.out(0x7FFD, bm & 0xEF);
    res(TV_FLAG, 3);
    yield* P.RS232_OUT(a);
    M[BANK_M] = bm; P.io.out(0x7FFD, bm);
  };
  // $07CA (ROM 0): a character for the printer. RS_COL counts the line's characters against
  // RS_WIDTH (80), and a code that takes operands has RS_OPS count them.
  P.RS232_OUT = function* (a) {
    if (M[RS_OPS]) throw new Error("rom: an operand sent to the 128's printer, not ported");
    if (a >= 0xA3) throw new Error("rom: a token sent to the 128's printer, not ported");
    resF(0);
    if (a === 0x20) setF(0);
    if (a >= 0x7F) a = 0x3F;
    if (a >= 0x20) {
      M[RS_COL] = (M[RS_COL] + 1) & 255;
      if (M[RS_WIDTH] < M[RS_COL]) { yield* P.RS232_NL(); M[RS_COL] = 1; }
      return yield* P.RS232_SEND(a);
    }
    if (a === 0x0D) return yield* P.RS232_NL();
    if (a === 0x06) throw new Error("rom: a comma sent to the 128's printer, not ported");
    if (a < 0x10) return;
    M[TVDATA] = a; M[RS_OPS] = 2;
  };
  // $0822: a new line, the count back to 0, carriage return and line feed sent
  P.RS232_NL = function* () {
    M[RS_COL] = 0;
    yield* P.RS232_SEND(0x0D);
    yield* P.RS232_SEND(0x0A);
  };
  // $08A3: one character sent, once the printer is ready; a turn of the wait is a bare yield
  P.RS232_SEND = function* (a) {
    P.io.out(0xFFFD, 0x0E);
    for (;;) {
      if (!P.BREAK_KEY()) P.ERROR_ROM0(0x14);
      if (!(P.io.in(0xFFFD) & 0x40)) throw new Error("rom: a printer on the 128's RS232 port that answers, not ported");
      yield;
    }
  };
  // $05AC (ROM 0): its report. Bank 0 and ROM 0 paged (BANK_M 0), the code kept at $5B5E, and
  // ROM 1's RST $08 reached through ROM 0's RST $28 ($0028, $005C), which keeps the return and
  // target addresses at $5B5A and $5B58 and pages ROM 1 back in (SWAP, $5B00)
  P.ERROR_ROM0 = function (code) {
    M[BANK_M] = 0; P.io.out(0x7FFD, 0);
    M[0x5B5E] = code;
    setw(0x5B5A, 0x05C8); setw(0x5B58, 0x5B5D);
    M[BANK_M] = 0x10; P.io.out(0x7FFD, 0x10);
    P.ERROR_1(code);
  };

  // CLEAR-PRB ($0EDF): the buffer emptied and the printer's position put back at its start
  P.CLEAR_PRB = function () {
    M[PR_CC] = 0;
    M.fill(0, 0x5B00, 0x5C00);
    res(FLAGS2, 1);
    P.CL_SET(0, 0x21);
  };
  // BREAK-KEY ($1F54): true (the ROM's carry) unless SPACE and CAPS SHIFT are both down
  P.BREAK_KEY = function () {
    if (P.io.in(0x7FFE) & 1) return true;
    return !!(P.io.in(0xFEFE) & 1);
  };

  // ---- BEEPER ($03B5): de cycles of a note whose half-period is set by hl ----
  // The ULA writes are made (the border from BORDCR, MIC on, EAR toggled), each with the T-states
  // from the routine's start at which the ROM makes it (the third argument of io.out), with the
  // interrupts off throughout. Gives the T-states the routine takes: the first OUT 232 less 16 x
  // (hl & 3) T-states in, 118 + 4 x hl between OUTs, 57 from the last to the RET (measured on the
  // ROM with the kit's Z80: test/t-rom.js holds it).
  P.BEEPER = function (de, hl) {
    const base = ((M[BORDCR] & 0x38) >> 3) | 8;
    const gap = 118 + 4 * (hl & 0xFFFF);
    let a = base, at = 232 - 16 * (hl & 3);
    for (;;) {
      a ^= 0x10; P.io.out(0xFE, a, at);
      if (!(a & 0x10)) {
        if (de === 0) break;
        de = (de - 1) & 0xFFFF;
      }
      at += gap;
    }
    return at + 57;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
