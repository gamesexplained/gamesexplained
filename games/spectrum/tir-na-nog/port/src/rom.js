// The pieces of the 48K Spectrum's ROM the game runs, ported like the game's own routines: the
// frame's interrupt (MASK-INT, $0038, with KEYBOARD, $02BF), channel K's printing (PRINT-OUT,
// $09F4, entered by RST $10), opening a channel (CHAN-OPEN, $1601) and the beeper (BEEPER, $03B5).
// Each keeps the system variables where the ROM keeps them, since the game reads some of them back
// (the frame counter, the last key) and the lockstep compares all of them. Only the paths the game
// takes are here: a path it never takes (printing off the screen, a graphics character, the
// printer) throws, so a test that reaches one says so.
//
// The ROM's data they read (the keyboard's tables, the ROM's font) is read from P.M below $4000:
// the tests fill it from the ROM, and the page puts there the excerpt it carries
// (rom-excerpt.json): never a whole ROM.
(function (root) {
'use strict';
const G = root.TNGroups = root.TNGroups || {};
// the system variables, by the ROM's names
const KSTATE = 0x5C00, LAST_K = 0x5C08, REPDEL = 0x5C09, REPPER = 0x5C0A, TVDATA = 0x5C0E,
  CHARS = 0x5C36, FLAGS = 0x5C3B, TV_FLAG = 0x5C3C, MODE = 0x5C41, BORDCR = 0x5C48, CHANS = 0x5C4F,
  CURCHL = 0x5C51, FLAGS2 = 0x5C6A, DF_SZ = 0x5C6B, FRAMES = 0x5C78, ECHO_E = 0x5C82, DF_CC = 0x5C84,
  DF_CCL = 0x5C86, S_POSN = 0x5C88, S_POSNL = 0x5C8A, ATTR_P = 0x5C8D, ATTR_T = 0x5C8F, MASK_T = 0x5C90,
  P_FLAG = 0x5C91;
const PRINT_OUT = 0x09F4, PO_TV_2 = 0x0A6D, PO_CONT = 0x0A87;

G.rom = P => {
  const M = P.M;
  const bit = (a, n) => (M[a] >> n) & 1;
  const set = (a, n, v) => P.wr(a, v ? M[a] | (1 << n) : M[a] & ~(1 << n));
  const romFail = what => { throw new Error('the ROM took a path the port leaves out: ' + what); };

  // ---- the frame's interrupt -------------------------------------------------------------------
  // KEY-SCAN ($028E): the keys held, as the ROM numbers them (0-39, $FF for none): e the key, d a
  // second one (a shift), and zf clear when more keys are held than it can tell apart.
  function keyScan() {
    let l = 0x2F, d = 0xFF, e = 0xFF;
    for (let b = 0xFE; ; ) {
      let h = (~P.inp((b << 8) | 0xFE)) & 0x1F;
      if (h) {
        let a = l;
        for (;;) {
          d = (d + 1) & 255;
          if (d !== 0) return { d, e, zf: false };
          let cy;
          do { a = (a - 8) & 255; cy = h & 1; h >>= 1; } while (!cy);
          d = e; e = a;
          if (!h) break;
        }
      }
      l--;
      const cy = b >> 7; b = ((b << 1) | cy) & 255;
      if (!cy) break;
    }
    if (d === 0xFF || d === 0x27 || d === 0x18) return { d, e, zf: true };
    return { d: e, e: d, zf: e === 0x18 };
  }
  // K-TEST ($031E): the main code of the key e with the shift d (cf clear for none).
  function kTest(d, e) {
    const b = d;
    if (e >= 0x27) return { cf: false, b };
    if (e === 0x18 && (b & 0x80)) return { cf: false, b };
    return { cf: true, a: M[0x0205 + e], b };
  }
  // K-DECODE ($0333): the code the main code e makes with the shift b, in the mode c, the flags d.
  function kDecode(e, b, c, d) {
    let a = e;
    const table = (hl) => M[(hl + e) & 0xFFFF];
    if (a >= 0x3A) {
      c = (c - 1) & 255;
      if (c & 0x80) {
        if (!(b & 1)) return table(0x0229);
        if (d & 8) {
          if (bit(FLAGS2, 3)) return a;
          if (((b + 1) & 255) !== 0) return a;
          return (a + 0x20) & 255;
        }
        return (a + 0xA5) & 255;
      }
      if (c === 0) return table(((b + 1) & 255) === 0 ? 0x01EB : 0x0205);
      return (a + 0x4F) & 255;
    }
    if (a < 0x30) return a;
    c = (c - 1) & 255;
    if (c & 0x80) {
      b = (b + 1) & 255;
      if (b === 0) return a;
      if (b & 0x20) return table(0x0230);
      a = (a - 0x10) & 255;
      if (a === 0x22) return 0x40;
      if (a === 0x20) return 0x5F;
      return a;
    }
    romFail('K-DECODE in the graphics or extended mode');
  }
  // KEYBOARD ($02BF): the two key sets in KSTATE, their counts down, LAST_K and FLAGS' bit 5.
  function keyboard() {
    const k = keyScan();
    if (!k.zf) return;
    for (const s of [KSTATE, KSTATE + 4]) {
      if (!(M[s] & 0x80)) {
        P.wr(s + 1, M[s + 1] - 1);
        if (M[s + 1] === 0) P.wr(s, 0xFF);
      }
    }
    const t = kTest(k.d, k.e);
    if (!t.cf) return;
    const a = t.a;
    let hl;
    if (M[KSTATE] === a) hl = KSTATE;
    else if (M[KSTATE + 4] === a) hl = KSTATE + 4;
    if (hl !== undefined) {
      // the key held on: count down to its repeat
      P.wr(hl + 1, 5);
      P.wr(hl + 2, M[hl + 2] - 1);
      if (M[hl + 2] !== 0) return;
      P.wr(hl + 2, M[REPPER]);
      P.wr(LAST_K, M[hl + 3]);
      set(FLAGS, 5, 1);
      return;
    }
    if (M[KSTATE + 4] & 0x80) hl = KSTATE + 4;
    else if (M[KSTATE] & 0x80) hl = KSTATE;
    else return;
    P.wr(hl, a); P.wr(hl + 1, 5); P.wr(hl + 2, M[REPDEL]);
    const code = kDecode(a, t.b, M[MODE], M[FLAGS]);
    P.wr(hl + 3, code);
    P.wr(LAST_K, code);
    set(FLAGS, 5, 1);
  }
  // MASK-INT ($0038), the handler the game's interrupt mode 1 runs every frame: the frame counter,
  // three bytes, and the keyboard.
  P.def(0x0038, 'rom_frame', () => {
    const f = (P.w(FRAMES) + 1) & 0xFFFF;
    P.setw(FRAMES, f);
    if (f === 0) P.wr(FRAMES + 2, M[FRAMES + 2] + 1);
    keyboard();
    return {};
  });

  // ---- channels and printing -------------------------------------------------------------------
  // TEMPS ($0D4D): the temporary colours from the permanent ones; in the lower screen the border's
  // colours, with no mask, and the temporary bits of P_FLAG cleared.
  function temps() {
    const lower = bit(TV_FLAG, 0);
    if (lower) { P.wr(ATTR_T, M[BORDCR]); P.wr(MASK_T, 0); }
    else { P.wr(ATTR_T, M[ATTR_P]); P.wr(MASK_T, M[ATTR_P + 1]); }
    const p = M[P_FLAG];
    const a = lower ? 0 : ((p >> 1) | (p << 7)) & 255;
    P.wr(P_FLAG, ((a ^ p) & 0x55) ^ p);
  }
  // CHAN-OPEN ($1601): stream a's channel made the current one, and its flags set.
  P.def(0x1601, 'rom_chan_open', r => {
    const off = P.w(0x5C16 + 2 * r.a);
    if (!off) romFail('CHAN-OPEN of a closed stream');
    const ch = (P.w(CHANS) + off - 1) & 0xFFFF;
    P.setw(CURCHL, ch);
    set(FLAGS2, 4, 0);
    const letter = M[ch + 4];
    if (letter === 0x4B) { set(TV_FLAG, 0, 1); set(FLAGS, 5, 0); set(FLAGS2, 4, 1); }
    else if (letter === 0x53) set(TV_FLAG, 0, 0);
    else romFail('CHAN-OPEN of channel ' + String.fromCharCode(letter));
    set(FLAGS, 1, 0);
    temps();
    return {};
  });

  const lower = () => bit(TV_FLAG, 0);
  // PO-FETCH ($0B03): the print position, the column count and line count in bc and the display
  // address in hl.
  function fetch() {
    if (bit(FLAGS, 1)) romFail('printing to the printer');
    return lower() ? { bc: P.w(S_POSNL), hl: P.w(DF_CCL) } : { bc: P.w(S_POSN), hl: P.w(DF_CC) };
  }
  // PO-STORE ($0ADC)
  function store(bc, hl) {
    if (lower()) { P.setw(S_POSNL, bc); P.setw(ECHO_E, bc); P.setw(DF_CCL, hl); }
    else { P.setw(S_POSN, bc); P.setw(DF_CC, hl); }
  }
  // PO-CHANGE ($0A80): the current channel's output routine
  const change = a => P.setw(P.w(CURCHL), a);
  // CL-SET ($0DD9) and CL-ADDR ($0E9B): the display address of line b (counted up from the
  // bottom, 24 the top) and column count c, stored as the print position.
  function clSet(b, c) {
    let a = b;
    if (lower()) a = (a + M[DF_SZ] - 0x18) & 255;
    const d = (0x18 - a) & 255;
    let hl = (((d & 0x18) | 0x40) << 8) | ((d << 5) & 0xE0);
    hl = (hl + ((0x21 - c) & 255)) & 0xFFFF;
    store((b << 8) | c, hl);
    return hl;
  }
  // PO-ATTR ($0BDB): the attribute of the cell whose last line of pixels is at hl.
  function attr(hl) {
    const a0 = 0x5800 | ((hl >> 3) & 0x0300) | (hl & 0xFF);
    const e = M[ATTR_T], d = M[MASK_T];
    let a = ((M[a0] ^ e) & d) ^ e;
    if (bit(P_FLAG, 6)) { a &= 0xC7; if (!(a & 4)) a ^= 0x38; }
    if (bit(P_FLAG, 4)) { a &= 0xF8; if (!(a & 0x20)) a ^= 0x07; }
    P.wr(a0, a);
  }
  // PO-CHAR and PR-ALL ($0B65, $0B7F): a character from CHARS drawn at the print position, with
  // OVER and INVERSE from P_FLAG, its attribute set, and the position moved on.
  function printChar(code, bc, hl) {
    if (code >= 0x80) romFail('a graphics character');
    P.count('chars');
    const glyph = (P.w(CHARS) + 8 * code) & 0xFFFF;
    set(FLAGS, 0, code === 0x20);
    let b = bc >> 8, c = bc & 255;
    if (c === 1) { b = (b - 1) & 255; c = 0x21; }
    if (c === 0x21) {
      // the start of a line, a new one or not: PO-SCR ($0C55), which in the lower screen returns
      // into CL-SET, so the position is worked out again and stored
      if (!lower()) romFail('PO-SCR in the upper screen');
      if (b < 2) romFail('printing off the lower screen');
      if (b + M[DF_SZ] < 0x19) romFail('the lower screen growing');
      hl = clSet(b, c);
    }
    const p = M[P_FLAG];
    const over = (p & 1) ? 0xFF : 0, inv = (p & 4) ? 0xFF : 0;
    let s = hl;
    for (let i = 0; i < 8; i++, s += 0x100) P.wr(s, (M[s] & over) ^ M[(glyph + i) & 0xFFFF] ^ inv);
    attr(s - 0x100);
    return { bc: (b << 8) | ((c - 1) & 255), hl: (hl + 1) & 0xFFFF };
  }
  // CO-TEMP-5 ($2211): a colour code's operand d set in the temporary colours.
  function coTemp(code, d) {
    const bits = (hl, b, a) => P.wr(hl, ((a ^ M[hl]) & b) ^ M[hl]);
    if (code === 0x10 || code === 0x11) {
      const ink = code === 0x10;
      let b = ink ? 7 : 0x38, c = ink ? d : (d << 3) & 255;
      if (d >= 10) romFail('a colour out of range');
      if (d === 8) c = M[ATTR_T];
      else if (d === 9) c = ((~(M[ATTR_T] | b)) & 0x24) ? b : 0;    // contrast with what is there
      bits(ATTR_T, b, c);
      bits(MASK_T, b, d > 7 ? 0xFF : 0);
      const b2 = ((b << 2) & 0xFF) & 0x50;
      bits(P_FLAG, b2, d > 8 ? 0xFF : 0);
      return;
    }
    if (code === 0x12 || code === 0x13) {
      const flash = code === 0x12;
      const b = flash ? 0x80 : 0x40;
      const c = flash ? ((d >> 1) | (d << 7)) & 255 : ((d >> 2) | (d << 6)) & 255;
      if (d !== 8 && d >= 2) romFail('FLASH or BRIGHT out of range');
      bits(ATTR_T, b, c);
      bits(MASK_T, b, ((c >> 3) | (c << 5)) & 255);
      return;
    }
    if (d >= 2) romFail('INVERSE or OVER out of range');
    if (code === 0x14) bits(P_FLAG, 4, (d << 2) & 255);
    else bits(P_FLAG, 1, d);
  }
  // PRINT-OUT ($09F4), PO-TV-2 ($0A6D) and PO-CONT ($0A87): a code sent to channel K or S, where
  // the channel's output routine is now.
  function printOut(a) {
    const { bc, hl } = fetch();
    if (a >= 0x20) { const r = printChar(a, bc, hl); store(r.bc, r.hl); return; }
    if (a >= 0x10 && a <= 0x15) { P.wr(TVDATA, a); change(PO_CONT); return; }
    if (a === 0x16 || a === 0x17) { P.wr(TVDATA, a); change(PO_TV_2); return; }
    romFail('control code ' + a);
  }
  function poTv2(a) {
    change(PO_CONT);
    P.wr(TVDATA + 1, a);
  }
  function poCont(d) {
    change(PRINT_OUT);
    const code = M[TVDATA], row = M[TVDATA + 1];
    if (code < 0x16) { coTemp(code, d); return; }
    if (code !== 0x16) romFail('TAB');
    if (d > 0x1F) romFail('AT a column off the screen');
    const c = (0x21 - d) & 255;
    if (row > 0x16) romFail('AT a line off the screen');
    const b = (0x18 - row) & 255;
    if (!lower()) {
      if (b - 1 < M[DF_SZ]) romFail('AT in the lower screen from the upper');
      clSet(b, c);
      return;
    }
    // PO-SCR, which returns into CL-SET
    if (b < 2) romFail('AT off the lower screen');
    if (b + M[DF_SZ] < 0x19) romFail('the lower screen growing');
    clSet(b, c);
  }
  // RST $10 (PRINT-A-2, $15F2): the code in a sent to the current channel. The ROM keeps the
  // caller's bc, de and hl (it works in the other set), and the port gives back none.
  P.def(0x0010, 'rom_print', r => {
    const out = P.w(P.w(CURCHL));
    if (out === PRINT_OUT) printOut(r.a);
    else if (out === PO_TV_2) poTv2(r.a);
    else if (out === PO_CONT) poCont(r.a);
    else romFail('a channel whose output is $' + out.toString(16));
    return {};
  });

  // ---- the beeper ------------------------------------------------------------------------------
  // BEEPER ($03B5): de + 1 cycles of a note whose half period is set by hl, the speaker (EAR, bit 4
  // of port $FE) moved at each half, with the border at BORDCR's colour and MIC off. The interrupts
  // are off throughout, so the frames it spans are not counted. P.T counts its T-states as the
  // ROM's instructions take them (the ROM is not contended), and each write to the port is handed
  // over at its T-state, for the sound.
  P.def(0x03B5, 'rom_beeper', r => {
    let { de, h, l } = r;
    let t = 4 + 4;                                    // DI, LD A,L
    const nops = 3 - ((~l) & 3);
    let c = (~l) & 3;
    l = l >> 2;
    t += 8 + 8 + 4 + 7 + 4 + 7 + 14 + 15;            // SRL L x2, CPL, AND, LD C,A, LD B,0, LD IX, ADD IX,BC
    let a = (((M[BORDCR] & 0x38) >> 3) | 8) & 255;
    t += 13 + 7 + 12 + 7;                             // LD A,(BORDCR), AND, RRCA x3, OR
    let b = 0;
    for (;;) {
      // BE-IX+3 .. BE-H&L-LP: the half period
      t += 4 * nops + 4 + 4;                          // the NOPs, INC B, INC C
      b = (b + 1) & 255; c = (c + 1) & 255;
      for (;;) {
        // DEC C / JR NZ: 16 T-states a turn, 11 the last
        const n = c === 0 ? 256 : c;
        t += 16 * n - 5;
        c = 0;
        t += 7 + 4;                                   // LD C,$3F, DEC B
        b = (b - 1) & 255;
        t += 10;                                      // JP NZ
        if (b === 0) break;
        c = 0x3F;
      }
      a ^= 0x10;
      t += 7;                                         // XOR $10
      P.T += t + 11; t = 0;                           // OUT ($FE),A
      P.outp(0xFE, a);
      b = h; c = a;
      t += 4 + 4 + 8;                                 // LD B,H, LD C,A, BIT 4,A
      if (a & 0x10) { t += 12 + 4 + 4 + 8; c = (l + 1) & 255; continue; }
      t += 7 + 4 + 4;                                 // JR NZ, LD A,D, OR E
      if (de === 0) { t += 12 + 4 + 10; break; }
      t += 7 + 4 + 4 + 6 + 8;                         // JR Z, LD A,C, LD C,L, DEC DE, JP (IX)
      a = c; c = l; de = (de - 1) & 0xFFFF;
    }
    P.T += t;
    P.count('beeper', 1);
    return { a: 0, b: h, c, de: 0, h, l, ix: 0x03D1 + 3 - nops, zf: true };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
