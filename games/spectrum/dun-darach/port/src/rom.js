// The ROM routines the game calls, and the ROM's frame interrupt, written again in JavaScript:
// the page has no ROM, so these stand in for it, on the game's memory at the ROM's own system
// variables. Each is the ROM's code taken instruction by instruction, along the paths the game can
// reach, and named by its label in The Complete Spectrum ROM Disassembly (Logan and O'Hara). The
// ROM's bytes they read (the keyboard's tables, the font) are in P.M at their own addresses: on the
// page, the bytes the page carries (../rom-excerpt.json). The keyboard, the channels and the
// printing are taken from the port of the same ROM routines in games/spectrum/mindfighter, cut to
// the paths this game reaches; the beeper, the number printer and the tape are this game's.
//
// The registers a routine takes and gives are numbers or an object of them (core.js). IY is always
// $5C3A, as the ROM keeps it.
(function (root) {
'use strict';
const G = root.DDGroups = root.DDGroups || {};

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
  P.ERROR_3 = function (code) { throw new Error('rom: error report ' + code + ', which the game never meets'); };
  // RST $08 (ERROR-1), with the report's byte after it: X_PTR takes CH_ADD first.
  P.ERROR_1 = function (code) { setw(X_PTR, w(CH_ADD)); P.ERROR_3(code); };

  // ---- The frame interrupt: MASK-INT ($0038) and KEYBOARD ($02BF) ----
  // The 48K's: FRAMES counted on, then the keyboard read into KSTATE and LAST_K. On the 128 the
  // call at $004A goes to $386E, which scans the keypad first when FLAGS bit 4 says 128 BASIC.
  P.MASK_INT = function () {
    let f = (w(FRAMES) + 1) & 0xFFFF;
    setw(FRAMES, f);
    if (f === 0) M[FRAMES + 2] = (M[FRAMES + 2] + 1) & 255;
    P.KEYBOARD();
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
    return { a: M[0x0205 + e], b };
  };
  // K-DECODE ($0333): the code a key gives in the mode C (0 K/L, 1 E, 2 G) with the shift b
  // (from KEY-SCAN's d: $27 caps, $18 symbol, $FF none) and FLAGS d.
  P.K_DECODE = function (e, c, d, b) {
    let a = e;
    const table = (hl) => M[(hl + e) & 0xFFFF];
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
  P.RST10 = function (a) {
    const out = w(w(CURCHL));
    if (out === 0x09F4) return P.PRINT_OUT(a);
    if (out === 0x0A87 || out === 0x0A6D) return P.PO_CONT_OUT(out, a);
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
  P.PRINT_OUT = function (a) {
    let { b, c, hl } = P.PO_FETCH();
    if (a >= 0x20) return P.PO_ABLE(a, b, c, hl);
    if (a < 6 || a >= 0x18) return P.PO_ABLE(0x3F, b, c, hl);
    // the control code's routine from CTLCHRTAB, reached by a jump to PO-FETCH again
    ({ b, c, hl } = P.PO_FETCH());
    switch (a) {
      case 6: return P.PO_COMMA(b, c, hl);
      case 8: return P.PO_BACK(b, c);
      case 9: return P.PO_RIGHT(b, c);
      case 0x0D: return P.PO_ENTER(b, c);
      case 0x10: case 0x11: case 0x12: case 0x13: case 0x14: case 0x15: return P.PO_1_OPER(a);
      case 0x16: case 0x17: return P.PO_2_OPER(a);
      default: return P.PO_ABLE(0x3F, b, c, hl);   // PO-QUEST: 7, $0A-$0C, $0E, $0F
    }
  };
  // The codes that take operands: the output address moved to PO-CONT, the code kept in TVDATA
  P.PO_1_OPER = function (a) { P.PO_CHANGE(0x0A87); M[TVDATA] = a; };
  P.PO_2_OPER = function (a) { P.PO_CHANGE(0x0A6D); M[TVDATA] = a; };
  P.PO_CHANGE = function (de) { const hl = w(CURCHL); setw(hl, de); };
  // The operands arrive by later calls of the channel's output, which reaches these (P.RST10)
  P.PO_CONT_OUT = function (out, a) {
    if (out === 0x0A6D) { P.PO_CHANGE(0x0A87); M[TVDATA + 1] = a; return; }   // PO-TV-2: the first of two
    // PO-CONT ($0A87)
    P.PO_CHANGE(0x09F4);
    const l = M[TVDATA], h = M[TVDATA + 1], d = a;
    if (l < 0x16) return P.CO_TEMP_5(l, d);
    if (l === 0x16) return P.PO_AT_SET(h, d);
    // PO-TAB ($0AC2)
    const { b, c, hl } = P.PO_FETCH();
    let n = ((h + c - 1) & 0x1F);
    if (n === 0) return;
    setF(0);
    for (let k = n; k; k--) P.PO_SAVE(0x20);
  };
  // PO-AT-SET ($0A9B): b the line, c the column, as PRINT AT gives them
  P.PO_AT_SET = function (b, c) {
    let a = (0x1F - c) & 255;
    if (c > 0x1F) P.ERROR_1(0x0A);
    c = (a + 2) & 255;
    if (bitF(1)) return P.CL_SET(b, c);
    a = (0x16 - b) & 255;
    if (b > 0x16) P.ERROR_1(0x0A);
    a = (a + 1) & 255; b = (a + 1) & 255;
    if (bit(TV_FLAG, 0)) return P.PO_SCR(b, c, true);
    if (a < M[DF_SZ]) P.ERROR_1(0x04);
    return P.CL_SET(b, c);
  };
  P.PO_SAVE = function (a) { P.RST10(a); };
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
  P.PO_ENTER = function (b, c) {
    if (bitF(1)) throw new Error('rom: the printer, not ported');
    c = 0x21;
    b = P.PO_SCR(b, c);
    b = (b - 1) & 255;
    return P.CL_SET(b, c);
  };
  P.PO_COMMA = function (b, c, hl) {
    const a = ((c - 2) & 0x10);
    // PO-FILL through PO-TAB's loop with the TAB's own count
    let n = ((a + c - 1) & 0x1F);
    if (n === 0) return;
    setF(0);
    for (let k = n; k; k--) P.PO_SAVE(0x20);
  };
  // PO-ABLE ($0AD9): a printable code, then the position kept
  P.PO_ABLE = function (a, b, c, hl) {
    const r = P.PO_ANY(a, b, c, hl);
    P.PO_STORE(r.b, r.c, r.hl);
  };
  // PO-ANY ($0B24): a character, a graphic or a user-defined graphic (tokens never reach it here)
  P.PO_ANY = function (a, b, c, hl) {
    if (a < 0x80) return P.PO_CHAR(a, b, c, hl, w(CHARS));
    if (a < 0x90) {
      // PO-GR-1: the block graphic built in MEMBOT
      P.PO_GR_1(a);
      return P.PR_ALL(MEMBOT, b, c, hl);
    }
    let x = (a - 0xA5) & 255;
    if (a < 0xA5) return P.PO_CHAR((x + 0x15) & 255, b, c, hl, w(UDG));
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
  P.PO_CHAR = function (a, b, c, hl, base) {
    if (base === undefined) base = w(CHARS);
    resF(0);
    if (a === 0x20) setF(0);
    const de = (base + a * 8) & 0xFFFF;
    return P.PR_ALL(de, b, c, hl);
  };
  // PR-ALL ($0B7F): the glyph drawn at hl (screen or printer buffer), the position moved on
  P.PR_ALL = function (de, b, c, hl) {
    let a = 0x21;
    if (((c - 1) & 255) === 0) {
      b = (b - 1) & 255; c = a;
      if (bitF(1)) throw new Error('rom: the printer, not ported');
    }
    // PO-SCR returns through CL-SET, whose BIT 1,(FLAGS) and PO-STORE's are the two reads of
    // FLAGS here, and which leaves hl at the new position; for the printer it returns at once.
    // (FLAGS bit 1 is the main program's alone, so M holds it.)
    if (a === c) { b = P.PO_SCR(b, c); if (!(M[FLAGS] & 2)) { P.PO_FETCH(); hl = P.PO_FETCH().hl; } }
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
  P.PO_SCR = function (b, c, lower) {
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


  // ---- BEEPER ($03B5): de cycles of a note whose half-period is set by hl ----
  // Taken instruction by instruction: the interrupts off (DI), the loop entered at $03D1 plus
  // (NOT l) AND 3 for the fine tuning, each half-period B x 256 + C turns of the delay loop, the
  // EAR bit toggled by OUT ($FE) with MIC set and the border from BORDCR, and EI at the end. Each
  // write is made with the T-state from the routine's start at which the OUT writes (io.out's third
  // argument), and the routine's whole length is added to P.T and returned.
  P.BEEPER = function (de, hl) {
    const L0 = hl & 255, H = (hl >> 8) & 255;
    let t = 4 + 4 + 8 + 8 + 4 + 7 + 4 + 7 + 14 + 15 + 13 + 7 + 12 + 7;   // DI to OR $08
    const ent = (~L0) & 3, L = L0 >> 2;
    let b = 0, c = ent;
    let a = ((M[BORDCR] & 0x38) >> 3) | 8;
    for (;;) {
      t += 4 * (3 - ent);                       // the NOPs from IX on
      b = (b + 1) & 255; c = (c + 1) & 255; t += 8;
      for (;;) {                                // BE-H&L-LP
        for (;;) { c = (c - 1) & 255; if (c) t += 16; else { t += 11; break; } }
        c = 0x3F; b = (b - 1) & 255; t += 7 + 4 + 10;
        if (!b) break;
      }
      a ^= 0x10; t += 7;
      P.io.out(0xFE, a, t + 8); t += 11;        // OUT ($FE),A
      b = H; c = a; t += 4 + 4 + 8;             // LD B,H / LD C,A / BIT 4,A
      if (a & 0x10) { c = L; c = (c + 1) & 255; t += 12 + 4 + 4 + 8; continue; }   // BE-AGAIN
      t += 7 + 4 + 4;                           // JR NZ not taken, LD A,D, OR E
      if (!de) { t += 12 + 4 + 10; break; }     // JR Z to BE-END: EI, RET
      t += 7; a = c; c = L; de = (de - 1) & 0xFFFF; t += 4 + 4 + 6 + 8;   // LD A,C / LD C,L / DEC DE / JP (IX)
    }
    P.T = (P.T || 0) + t;
    return t;
  };

  // ---- OUT-NUM-1 ($1A1B): the number in bc (0-9999) printed in decimal, leading zeros left out ----
  P.OUT_NUM_1 = function (bc) {
    if (bc & 0x8000) { P.OUT_CODE(0); return; }      // BIT 7,B: OUT-NUM-4 with A = 0
    let hl = bc, e = 0xFF;
    for (const step of [0xFC18, 0xFF9C, 0xFFF6]) ({ hl, e } = P.OUT_SP_NO(hl, step, e));
    P.OUT_CODE(hl & 255);
  };
  // OUT-SP-NO ($192A): how many times -bc goes into hl, printed as a digit; a zero printed as e
  // (a space, '0' once a digit has been printed, nothing for $FF)
  P.OUT_SP_NO = function (hl, bc, e) {
    let a = 0;
    for (;;) { const s = hl + bc; a = (a + 1) & 255; hl = s & 0xFFFF; if (s <= 0xFFFF) break; }
    hl = (hl - bc) & 0xFFFF; a = (a - 1) & 255;
    if (a === 0) { if (!(e & 0x80)) P.RST10(e); return { hl, e }; }   // OUT-SP-2, OUT-CHAR
    P.OUT_CODE(a);
    return { hl, e: 0x30 };
  };
  // OUT-CODE ($15EF): the digit a printed on the current channel (PRINT-A-2)
  P.OUT_CODE = function (a) { P.RST10((a + 0x30) & 255); };

  // ---- The tape: SA-BYTES ($04C6) and LD-BYTES ($0556, entered at $0562 by the game) ----
  // The machine's cassette is not the page's: P.io.tape, where there is one, keeps the blocks the
  // game saves ({ flag, bytes }) and gives them back to a load. Each returns the carry the ROM
  // would: true for a block saved or loaded whole, false for one broken off or not found.
  P.SA_BYTES = function (ix, de, a) {
    const tape = P.io.tape;
    if (!tape) return false;
    tape.save({ flag: a & 255, bytes: M.slice(ix, ix + de) });
    return true;
  };
  P.LD_BYTES = function (ix, de, a) {
    const tape = P.io.tape;
    if (!tape) return false;
    const blk = tape.load(a & 255, de);
    if (!blk) return false;
    for (let i = 0; i < de; i++) M[(ix + i) & 0xFFFF] = blk.bytes[i];
    return true;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
