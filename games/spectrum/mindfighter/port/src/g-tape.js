// Mindfighter's tape: the story's parts loaded as the player reaches them, and a position saved
// to tape and loaded from it ($7BE8-$7E42), with the ROM's own loading and saving round them
// ($0708-$0805, $0984-$0998, and SA/LD-RET at $053F).
//
// The tape is P.io.tape: find(name) gives the file of that name, { bytes, header }, or nothing
// (the header, 17 bytes, may be left out for a story file, which is made as the game's tape has
// it); save(flag, bytes) takes a block the game saves. LD-BYTES ($0556) and SA-BYTES ($04C2) are
// the cassette's, not the game's: each block takes half a second here (P.TAPE_T, with the
// interrupts off, as the ROM has them), where a real tape takes from five seconds to two and a half
// minutes. The time matters: the ROM reads SPACE (BREAK) when the block ends, and the key that
// started a save has been let go by then.
//
// A load the game makes keeps its own error handler at ERR_SP while it runs ($7D2A), so a BREAK
// or a tape error asks for the file again; the address the game would write there is the stack
// pointer it has, which every caller gives (sp, the SP at its CALL).
(function (root) {
'use strict';
const G = root.MFGroups = root.MFGroups || {};

G.tape = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const X = n => (0x8C93 + n) & 0xFFFF;
  const bit = (a, n) => (M[a] >> n) & 1;
  const set = (a, n) => { M[a] |= 1 << n; };
  const res = (a, n) => { M[a] &= ~(1 << n) & 255; };
  const ERR_SP = 0x5C3D, WORKSP = 0x5C61, T_ADDR = 0x5C74, BORDCR = 0x5C48, SCR_CT = 0x5C8C, CURCHL = 0x5C51;
  const NAME = 0x6C9F;        // "\x01MINDF000.A": the file a part is loaded from, its digits at $6CA5
  const HDR = 0x7E27;         // the header a position is saved with: type 3, the name, $0200 bytes from $8C93

  // ---- the cassette: LD-BYTES ($0556) and SA-BYTES ($04C2), and SA/LD-RET ($053F) after them ----
  let want = null;            // the bytes of the file whose header was read last
  const header = (name, bytes, start) => {
    const h = new Uint8Array(17);
    h[0] = 3;
    for (let i = 0; i < 10; i++) h[1 + i] = i < name.length ? name.charCodeAt(i) : 0x20;
    h[11] = bytes.length & 255; h[12] = bytes.length >> 8; h[13] = start & 255; h[14] = start >> 8; h[16] = 0x80;
    return h;
  };
  // SA/LD-RET: the border back from BORDCR; SPACE held is BREAK, report D
  const ldRet = () => {
    P.io.out(0xFE, (M[BORDCR] >> 3) & 7);
    if (!(P.io.in(0x7FFE) & 1)) P.ERROR_1(0x0C);
  };
  P.TAPE_T = 25 * 69888;
  // LD-BYTES: de bytes to ix, flag 0 a header (the file the header at ix-17 names), else data;
  // false (the ROM's carry clear) when the tape has no such file
  P.LD_BYTES = function* (ix, de, flag) {
    let ok = false;
    const tape = P.io.tape;
    if (flag === 0) {
      let name = '';
      for (let i = 0; i < 10; i++) name += String.fromCharCode(M[(ix - 16 + i) & 0xFFFF]);
      const f = tape && tape.find(name.replace(/ +$/, ''));
      if (f) {
        const h = f.header || header(name.replace(/ +$/, ''), f.bytes, w((ix - 4) & 0xFFFF));
        for (let i = 0; i < 17; i++) M[(ix + i) & 0xFFFF] = h[i];
        want = f.bytes; ok = true;
      }
    } else if (want) {
      const n = Math.min(de, want.length);
      for (let i = 0; i < n; i++) M[(ix + i) & 0xFFFF] = want[i];
      want = null; ok = true;
    }
    yield { tstates: P.TAPE_T, di: true };
    yield;
    ldRet();
    return ok;
  };
  P.SA_BYTES = function* (ix, de, flag) {
    const bytes = new Uint8Array(de);
    for (let i = 0; i < de; i++) bytes[i] = M[(ix + i) & 0xFFFF];
    if (P.io.tape && P.io.tape.save) P.io.tape.save(flag, bytes);
    yield { tstates: P.TAPE_T, di: true };
    yield;
    ldRet();
  };

  // ---- the ROM's LOAD ... CODE, from where the game enters it ----
  // PO-MSG ($0C0A): message a of the table at de (each ends with bit 7 set; the entry de is in
  // counts as the first), printed through RST $10. The tape's are below $20: no space before.
  P.PO_MSG = function* (de, a) {
    if (a >= 0x20) throw new Error('tape: PO-MSG of a message $20 up is not ported');
    for (let k = a + 1; k; k--) { let v; do { v = P.romByte(de); de++; } while (!(v & 0x80)); }
    for (;;) {
      const v = P.romByte(de); de++;
      yield* P.RST10(v & 0x7F);
      if (v & 0x80) return;
    }
  };
  // $0708 (from the game's $7D3E, which makes T_ADDR 1, LOAD, and the length 0, any): CODE at bc
  P.LD_CODE = function* (ix, bc) {
    M[T_ADDR] = 1;
    M[(ix + 11) & 0xFFFF] = 0; M[(ix + 12) & 0xFFFF] = 0;
    M[(ix + 13) & 0xFFFF] = bc & 255; M[(ix + 14) & 0xFFFF] = bc >> 8;
    M[ix] = 3;
    yield* P.LD_CONTRL(ix, bc);
  };
  // $0761: headers read until one's type and name are those at ix (a name of $FF first matches
  // any), each printed as "Bytes: name"; then VR-CONTROL ($07CB) and the data to hl (or to the
  // header's own address when hl is 0). Report R when the file is longer than the one wanted.
  P.LD_CONTRL = function* (ix, hl) {
    const start = hl;
    ix = (ix + 17) & 0xFFFF;
    for (;;) {
      if (!(yield* P.LD_BYTES(ix, 17, 0))) continue;       // $0773: not found yet, read on
      P.CHAN_OPEN(0xFE);
      M[SCR_CT] = 3;
      let c = 0x80;
      const t = M[ix];
      if (t === M[(ix - 17) & 0xFFFF]) c = 0xF6;
      if (t >= 4) continue;
      yield* P.PO_MSG(0x09C0, t);
      let h = (ix - 16) & 0xFFFF, d = ix;
      if (M[h] === 0xFF) c = (c + 10) & 255;
      for (let b = 10; b; b--) {
        d = (d + 1) & 0xFFFF;
        const a = M[d];
        if (a === M[h]) c = (c + 1) & 255;
        h = (h + 1) & 0xFFFF;
        yield* P.RST10(a);
      }
      if (c & 0x80) continue;
      yield* P.RST10(0x0D);
      break;
    }
    // VR-CONTROL (type 3 only reaches here from the game)
    const wanted = w((ix - 6) & 0xFFFF), len = w((ix + 11) & 0xFFFF);
    if (wanted && wanted < len) P.ERROR_1(0x1A);
    hl = start || w((ix + 13) & 0xFFFF);
    if (!(yield* P.LD_BYTES(hl, len, 0xFF))) P.ERROR_1(0x1A);
  };
  // $0984, the end of SA-CONTRL: the header at ix saved, a second's pause (50 HALTs, the last
  // going on at $0992), then the header's length of bytes from hl
  P.SA_CONTRL = function* (ix, hl) {
    yield* P.SA_BYTES(ix, 17, 0);
    for (let b = 0x32; b; b--) yield* P.HALT(0x0992);
    yield* P.SA_BYTES(hl, w((ix + 11) & 0xFFFF), 0xFF);
  };

  // ---- the game's own ----
  // $7DBA: the file's name asked for (system message 60) for LOAD (a = 1) or SAVE (0) into the
  // header at $7E28, ten characters at most, up to a space or the end, then spaces. A name of ten
  // characters or more leaves out what follows the padding ($7DDE), as the game's LDI loop does.
  P.TAPE_NAME = function* (a) {
    M[T_ADDR] = a;
    const r = yield* P.INPUT_SHORT(0x3C);
    let hl = r.hl, de = 0x7E28, c = 10;
    for (;;) {
      const v = M[hl];
      if (v === 0x0D || v === 0x20) break;
      M[de] = v; de++; hl = (hl + 1) & 0xFFFF;
      if (!--c) return;
    }
    for (; c; c--) M[de++] = 0x20;
    P.TAPE_FLAGS();
  };
  // $7DDE: the text's word wrap stopped (F(-10) bit 6), F(29) kept in the header's last byte
  // ($7E36) and its bit 7 cleared while the tape runs
  P.TAPE_FLAGS = function () {
    res(X(-10), 6);
    M[0x7E36] = M[X(29)];
    res(X(29), 7);
  };
  // $7DED: 34 bytes of workspace, the save's header copied to its start; gives its address
  P.TAPE_HEADER = function () {
    const ix = P.BC_SPACES(0x22).de;
    for (let i = 0; i < 17; i++) M[(ix + i) & 0xFFFF] = M[HDR + i];
    return ix;
  };
  // $7E00: the screen's channel opened and its output sent to the game's own printing ($81A2),
  // so the ROM's "Bytes:" lines come out in the game's font; gives the output it had
  P.REDIRECT = function () {
    set(X(-4), 6);
    P.CHAN_OPEN(2);
    const hl = w(CURCHL), de = w(hl);
    setw(hl, 0x81A2);
    return de;
  };
  // $7E12: the output given back; $7E1C: the word wrap on again, F(29) from the header's byte
  P.RESTORE_OUT = function (de) {
    setw(w(CURCHL), de);
    res(X(-4), 6);
    P.TAPE_DONE();
  };
  P.TAPE_DONE = function () {
    set(X(-10), 6);
    M[X(29)] = M[0x7E36];
  };

  // $7C70: the part flag 58 ($8CCD) names loaded, unless it is the one in memory ($8BD0); sp is
  // the stack pointer at the CALL. Gives the routine's carry: true when the story has no tokens.
  P.PART_LOAD = function* (sp) {
    yield* P.FLUSH_WORD();
    const a = M[0x8CCD];
    if (a === M[0x8BD0]) return false;
    M[0x8BD0] = a;
    return yield* P.LOAD_PART(a, sp);
  };
  // $7C7F: part a loaded: MINDF00a.A to $9600, and on a 128 MINDF00a.B to bank 1 at $C000
  P.LOAD_PART = function* (a, sp) {
    let hl = 0x6CA5;
    for (const e of [100, 10]) {            // $7D4D, a digit
      let d = 0x30;
      do { d++; a -= e; } while (a >= 0);
      a += e; d--;
      M[hl++] = d;
    }
    M[hl] = (a + 0x30) & 255;
    P.TAPE_FLAGS();
    M[0x9601] = 0xFF;
    M[0x6CA9] = 0x41;
    yield* P.PRINT_TAPE_MSG(0x7D58);         // "Searching for 'MINDF00n.A'."
    const out = P.REDIRECT();
    // push de, ERR_SP and IX, and $7D2A, the handler: ERR_SP is the stack pointer after them
    const errSp = w(ERR_SP), frame = (sp - 2 - 8) & 0xFFFF;
    for (;;) {                               // $7CAA
      setw(ERR_SP, frame);
      try {
        let ix = P.BC_SPACES(0x22).de;
        for (let i = 0; i < 11; i++) M[(ix + i) & 0xFFFF] = M[NAME + i];
        let big = true;
        if (M[0x6CA9] === 0x41) {
          yield* P.LD_CODE(ix, 0x9600);
          big = P.IS128();
        }
        if (big) {                           // $7CD5: the .B, named in the workspace's first block
          ix = w(WORKSP);
          M[(ix + 10) & 0xFFFF] = 0x42;
          M[0x6CA9] = 0x42;
          P.PAGE(1);
          yield* P.LD_CODE(ix, 0xC000);
          P.PAGE(0);
        }
        break;
      } catch (e) {
        if (!(e instanceof P.ZXError)) throw e;
        // $7D2A: the workspace cleared, bank 0 back, the error's report, and the file asked for again
        P.SET_MIN();
        P.PAGE(0);
        yield* P.REPORT();
        yield* P.PRINT_TAPE_MSG(0x7D6C);     // "Unable to load '...'. Rewind cassette."
      }
    }
    if (M[0x9601] !== 1) {                   // $7CEF
      yield* P.PRINT_DOLLAR(0x7D93);         // "Overlay corrupt!"
      yield* P.WAIT_KEY();
      throw P.RESET;
    }
    setw(ERR_SP, errSp);
    P.RESTORE_OUT(out);
    P.SET_MIN();
    M[0x8C81] = M[0x8C84];
    setw(0x8C8D, w(0x9602));
    res(X(-3), 2);
    if (!w(0x9609)) return true;
    set(X(-3), 2);
    return false;
  };

  // $7BE8: TSAVE, the position (flags and objects, $8C93-$8E92, with the story's mark at $8E92)
  // saved to tape. Its own handler ($6CC9 at ERR_SP, the restart's hook $8B8F at $7C1C) brings an
  // error back here after the report, to end as a save does.
  P.TSAVE = function* () {
    M[0x8E92] = M[0x9604];
    setw(0x8B8F, 0x7C1C);
    const sp = P.isp(), errSp = w(ERR_SP);
    setw(ERR_SP, (sp - 6) & 0xFFFF);
    try {
      yield* P.TAPE_NAME(0);
      yield* P.PRINT_TEXT(0x7E37);           // "Start tape."
      yield* P.WAIT_KEY();
      const ix = P.TAPE_HEADER();
      yield* P.SA_CONTRL(ix, 0x8C93);
    } catch (e) {
      if (!(e instanceof P.ZXError)) throw e;
      yield* P.ERROR_HANDLER();              // $6CC9, then $6CFA as far as its hook
      if (!P.RESTART_HOOK()) throw new Error('tape: the save\'s hook is gone');
    }
    setw(ERR_SP, errSp);                     // $7C1C
    P.TAPE_DONE();
    M[0x8E92] = 0xFF;
    M[0x8B90] = 0;
  };
  // $7C31: TLOAD. Errors go to the game's own handler (g-main.js), which starts again. Gives false
  // when the block was not saved by this story (its mark at $8E92), after system message 55 and a
  // key: the game then starts again ($6CFA).
  P.TLOAD = function* () {
    yield* P.TAPE_NAME(1);
    const out = P.REDIRECT();
    const ix = P.TAPE_HEADER();
    yield* P.LD_CONTRL(ix, 0x8C93);
    P.RESTORE_OUT(out);
    const ok = M[0x9604] === M[0x8E92];
    M[0x8E92] = 0xFF;
    if (!ok) {
      yield* P.SYSMESS_NL(0x37);
      yield* P.ANYKEY();
      return false;
    }
    yield* P.PART_LOAD(P.isp());
    if (!bit(X(29), 3)) yield* P.PIC_UPDATE();
    res(X(-1), 2);
    return true;
  };

  // $7B9E: RAMLOAD, after its check: flags 0 to a and the objects from the copy in memory ($8B96)
  P.RAM_LOAD = function* (a) {
    const from = w(0x8B96);
    M[0x8B91] = M[X(29)];
    for (let i = 0; i <= a; i++) M[(0x8C93 + i) & 0xFFFF] = M[(from + i) & 0xFFFF];
    for (let i = 0; i < 0x100; i++) M[0x8D93 + i] = M[(from + 0x100 + i) & 0xFFFF];
    M[X(29)] = M[0x8B91];
    yield* P.PART_LOAD(P.isp());
    if (!bit(X(29), 3)) yield* P.PIC_UPDATE();
  };
  // $7A70: OOPSAVE, the turn's position kept in bank 3 on a 128: the last 31 moved up one
  // ($C000-$FDFF to $C200-$FFFF), this one at $C000, the count at $8BD1 at most 32
  P.OOP_SAVE = function () {
    if (!P.IS128()) return;
    P.PAGE(3);
    M.copyWithin(0xC200, 0xC000, 0xFE00);
    M.copyWithin(0xC000, 0x8C93, 0x8E93);
    P.PAGE(0);
    if (M[0x8BD1] !== 0x20) M[0x8BD1]++;
  };
  // $7AB6: OOPS, after its check: the newest position taken back out of bank 3
  P.OOPS = function* (a) {
    M[0x8BD1]--;
    M[0x8B91] = M[X(29)];
    P.PAGE(3);
    for (let i = 0; i <= a; i++) M[0x8C93 + i] = M[0xC000 + i];
    M.copyWithin(0x8D93, 0xC100, 0xC200);
    M.copyWithin(0xC000, 0xC200, 0x10000);
    P.PAGE(0);
    M[X(29)] = M[0x8B91];
    yield* P.PART_LOAD(P.isp());
    if (!bit(X(29), 3)) yield* P.PIC_UPDATE();
  };

  // $7B14: GRAPHICS (the player's GRAPH), the picture back above the text, eleven rows fewer
  // before "More..."
  P.GRAPHICS = function* () {
    if (!bit(X(29), 6)) return;
    res(X(29), 6);
    if (bit(X(29), 3)) return;
    let a = M[0x8C81] - 0x0B;
    if (a <= 0) a = 1;
    M[0x8C81] = a & 255;
    yield* P.WINDOW_ONLY(0x8C04);
    P.CLEAR_WIN();
    yield* P.PIC_FRAME();
    yield* P.WINDOW_ONLY(0x8BF0);
    P.BUF_CLEAR();
    M[X(-8)] = 0;
    yield* P.PIC_UPDATE();
  };
  // $7B55: TEXT, the picture's window given to the text (eleven more rows before "More...")
  P.TEXT_ONLY = function* () {
    if (bit(X(29), 6)) return;
    set(X(29), 6);
    if (bit(X(29), 3)) return;
    M[0x8C81] = (M[0x8C81] + 0x0B) & 255;
    yield* P.WINDOW_ONLY(0x8C04);
    P.CLEAR_WIN();
    yield* P.WINDOW_ONLY(0x8BFA);
    M[X(-8)] = 0xFF;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
