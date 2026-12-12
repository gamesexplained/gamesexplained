// Mindfighter's interpreter ($6EEB-$7494) and the routines its condacts share ($758F-$79EA): the
// story's processes run entry by entry, each entry a verb and a noun to match and a list of
// condacts, the conditions that stop it and the actions that act on the story's flags ($8C93,
// 256 bytes) and its objects' places ($8D93, one byte each, $FF after the last; $FC destroyed, $FD
// worn, $FE carried).
//
// The interpreter keeps its place on the processor's stack, which it also uses to run a process
// inside another (PROCESS) and to run the rest of a process again for each object (DOALL). The
// port keeps the same words on a stack of its own (S), in the same order, so that it ends a
// process where the game would; the words themselves are never in the game's memory the lockstep
// compares. It runs as the game's code does, from address to address (L), so that the condacts can
// leave it where the game's do.
(function (root) {
'use strict';
const G = root.MFGroups = root.MFGroups || {};

G.interp = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const X = n => (0x8C93 + n) & 0xFFFF;
  const bit = (a, n) => (M[a] >> n) & 1;
  const set = (a, n) => { M[a] |= 1 << n; };
  const res = (a, n) => { M[a] &= ~(1 << n) & 255; };
  const OBJ = 0x8D93;

  // $79EB: the next random number from SEED ($5C76): SEED's low byte plus one, times 101, made
  // the new SEED, again while its high byte is 0; gives the high byte (1 to 100)
  P.RANDOM = function () {
    let hl;
    do {
      const e = (M[0x5C76] + 1) & 255;
      hl = (e * 0x65) & 0xFFFF;
      setw(0x5C76, hl);
    } while (!(hl >> 8));
    return hl >> 8;
  };
  // $7601: a place, $FF meaning the player's ($8CB9)
  P.HERE_IF_FF = a => (a === 0xFF ? M[X(38)] : a);
  // $7614: object e's attributes ($961D): bit 7 wearable, bit 6 a container, bits 0-5 its weight
  P.ATTR = e => M[(w(0x961D) + e) & 0xFFFF];
  // $75C1: d plus object e's weight, a container's with what is in it (to a depth of ten, where
  // the game counts d again instead), at most 255
  P.WEIGHT_ADD = function (e, d, depth) {
    const at = P.ATTR(e) & 0x7F;
    const wt = at & 0x3F;
    let t;
    if (at < 0x40) t = wt;
    else if (!wt) t = 0;
    else if (depth + 1 === 10) t = d;
    else {
      let dd = wt;
      const n = M[0x9604];
      for (let i = 0, k = n || 256; k; k--, i = (i + 1) & 255) if (M[OBJ + i] === e) dd = P.WEIGHT_ADD(i, dd, depth + 1);
      t = dd;
    }
    return Math.min(255, d + t);
  };
  // $75B6: object a's weight
  P.WEIGHT_OF = a => P.WEIGHT_ADD(a, 0, 0);
  // $758F: the weight of everything carried and worn, at most 255
  P.WEIGHT_CARRIED = function () {
    let a = 0;
    for (let c = 0, b = M[0x9604] || 256; b; b--, c++) {
      const h = M[OBJ + c] >= 0xFD ? P.WEIGHT_OF(c) : 0;
      a += h;
      if (a > 255) return 0xFF;
    }
    return a;
  };
  // $7681: object a made the current one ($8CC6), with flags 54 to 57: its place, its weight, and
  // bit 7 of each for a container and for a wearable ($FF: no object, the flags 0)
  P.SET_OBJ = function (a) {
    setw(0x8CC9, 0); setw(0x8CCB, 0);
    M[0x8CC6] = a;
    if (a === 0xFF) return;
    const at = P.ATTR(a);
    M[X(57)] = (at & 0x80) | (M[X(57)] >> 1);
    M[X(56)] = ((at << 1) & 0x80) | (M[X(56)] >> 1);
    M[0x8CC9] = M[OBJ + a];
    M[X(55)] = P.WEIGHT_OF(a);
  };
  // $76B4: the next object from e on at place b ($FF anywhere) that has a noun; gives { found, a
  // its noun, hl its words' address, e the object after it, ptr its place's address + 1 } (the
  // game leaves ptr on the stack for its caller)
  P.NEXT_AT = function (b, e) {
    let hl = (OBJ + e) & 0xFFFF;
    for (;;) {
      if (M[0x9604] === e) return { found: false, e };
      const a = b;
      e = (e + 1) & 255;
      const match = a === 0xFF || a === M[hl];
      hl = (hl + 1) & 0xFFFF;
      if (!match) continue;
      const words = (w(0x961B) + 2 * ((e - 1) & 255)) & 0xFFFF;
      const n = M[words];
      if (n < 0xFF) return { found: true, a: n, hl: words, e, ptr: hl };
    }
  };
  // $7666: the first object at place b whose words are the sentence's first noun and adjective
  // ($8CB5, $8CB6; an adjective $FF matches any)
  P.FIND_AT = function (b) {
    let e = 0;
    for (;;) {
      const r = P.NEXT_AT(b, e);
      if (!r.found) return { found: false };
      e = r.e;
      let z = r.a === M[X(34)], a = r.a;
      if (z) {
        a = M[0x8CB6];
        if (a !== 0xFF) z = a === M[(r.hl + 1) & 0xFFFF];
      }
      if (z) return { found: true, a, ptr: r.ptr, e: r.e };
    }
  };
  // $7634: the object the sentence's first noun means, looked for at place a (kept at $8CC6), then
  // b, then c, then anywhere; made the current one. Gives the game's flags as its callers test
  // them: { z, c, a the object, de its place's address }: found in one of the three places, c
  // false (z when the adjective matched was 0); found elsewhere, z and c; no noun, z and c; none,
  // z alone.
  P.FIND_NOUN = function (a, b, c) {
    M[0x8CC6] = a;
    if (M[X(34)] === 0xFF) { P.SET_OBJ(0xFF); return { z: true, c: true, a: 0xFF }; }
    let r = P.FIND_AT(M[0x8CC6]), far = false;
    if (!r.found) r = P.FIND_AT(b);
    if (!r.found) r = P.FIND_AT(c);
    if (!r.found) { r = P.FIND_AT(0xFF); far = true; }
    if (!r.found) { P.SET_OBJ(0xFF); return { z: true, c: false, a: 0xFF }; }
    const de = (r.ptr - 1) & 0xFFFF, obj = (r.e - 1) & 255;
    P.SET_OBJ(obj);
    if (far) return { z: true, c: true, a: obj, de };
    return { z: r.a === 0, c: false, a: obj, de };
  };
  // $7625: carried, worn, here; $762F: carried, b, here
  P.FIND_HELD = () => P.FIND_NOUN(0xFE, 0xFD, M[X(38)]);
  // $7765: where the player's verb leads from place a (the story's connections, $9615); null
  // for nowhere
  P.CONNECTION = function (a) {
    let hl = w((w(0x9615) + 2 * a) & 0xFFFF);
    for (;;) {
      if (M[hl] === 0xFF) return null;
      const z = M[hl] === M[X(33)];
      hl = (hl + 1) & 0xFFFF;
      if (z) return M[hl];
      hl = (hl + 1) & 0xFFFF;
    }
  };

  // $76DB: the objects at place d listed: one to a line, or (F(53) bit 6) in a sentence with
  // commas and "and"; LISTOBJ (F(-1) bit 1) heads them with system message 1, LISTAT says system
  // message 53 when there are none
  P.LIST_AT = function* (d) {
    let prev = 0;                                  // the object before (high byte) and whether first
    res(X(53), 7);
    res(X(-3), 4);
    for (let c = 0; ; c++) {
      const a = M[(OBJ + c) & 0xFFFF];
      if (a === 0xFF) break;
      if (a !== d) continue;
      const cur = (c & 255) << 8;
      const last = prev;
      prev = cur;
      if (bit(X(53), 7)) { yield* P.LIST_ONE(last >> 8, last & 1); continue; }
      set(X(53), 7);
      if (bit(X(-1), 1)) {
        yield* P.SYSMESS(1);
        if (!bit(X(53), 6)) yield* P.NEWLINE();
      }
      prev = cur | 1;
    }
    if (!bit(X(53), 7)) {
      if (bit(X(-1), 1)) return;
      return yield* P.SYSMESS(0x35);
    }
    let first = prev & 1;
    if (!bit(X(53), 6)) return yield* P.LIST_ONE(prev >> 8, first);
    if (!first) { yield* P.SYSMESS(0x2F); first = 1; }
    yield* P.LIST_ONE(prev >> 8, first);
    yield* P.SYSMESS(0x30);
  };
  // $7722: one object of the list: its whole description on a line, or its name after a comma
  // (none before the first, nor after "and")
  P.LIST_ONE = function* (a, first) {
    if (!bit(X(53), 6)) return yield* P.PRINT_TEXT_NL(P.OBJ_TEXT(a));
    if (!first) yield* P.SYSMESS(0x2E);
    yield* P.OBJ_NAME(a);
  };

  // $6CC1: the engine's own report n (the ROM's error, with F(-1) bit 0 saying it is the story's)
  P.ENGINE_ERROR = function (d) {
    set(X(-1), 0);
    P.ERROR_3(d);
  };

  // ---- $6EEB: process a run ----
  const T = 0x6FC7, F = 0x6F75, A1 = 0x71E7, A0 = 0x71E8;
  P.RUN_PROCESS = function* (pnum) {
    const top = (P.sp - 2) & 0xFFFF;               // the stack pointer after the CALL
    setw(0x8BCA, top);
    M[0x8BCD] = pnum;
    let hl = P.PROC_ADDR(pnum);
    const S = [];
    const isp = () => (top - 2 * S.length) & 0xFFFF;  // the game's SP inside a condact (g-tape.js)
    P.isp = isp;
    S.push(0x0044);                                // XOR A, PUSH AF: the marker of the first process
    M[0x8BCF] = 0;
    M[0x8BCC] = 0;
    let bc = 0, de = 0, a = 0, msg = 0, L = 0x6EFD, r;
    for (;;) {
      switch (L) {
        // the next entry: its verb and noun matched with the sentence's ($FF matches any)
        case 0x6EFD:
          if (M[hl] !== 0) { L = 0x6F19; break; }
        // $6F01: the process has ended: the one it was run from goes on, or the DOALL before
        // runs again with the next object, or the run is over
        // falls through
        case 0x6F01: {
          de = S.pop();
          if (de >> 8) { hl = S.pop(); bc = S.pop(); L = 0x731F; break; }
          if (M[0x8BCC] === 0) return;
          M[0x8BCD] = de & 255;
          M[0x8BCC] = (M[0x8BCC] - 1) & 255;
          bc = S.pop(); hl = S.pop();
          L = 0x6F38; break;
        }
        case 0x6F19: {
          let v = M[hl]; hl = (hl + 1) & 0xFFFF;
          if (v !== 0xFF && v !== M[X(33)]) { hl = (hl + 3) & 0xFFFF; L = 0x6EFD; break; }
          v = M[hl];
          if (v !== 0xFF && v !== M[X(34)]) { hl = (hl + 3) & 0xFFFF; L = 0x6EFD; break; }
          hl = (hl + 1) & 0xFFFF;
          bc = w(hl);
          hl = (hl + 2) & 0xFFFF;
          L = 0x6F38; break;
        }
        // $6F38: the next condact, through the jump table at $7495 with its first parameter in a
        case 0x6F38: {
          a = M[bc];
          if (a === 0xFF) { L = 0x6EFD; break; }
          M[0x8BCE] = a;
          S.push(hl);
          P.isp = isp;                               // this run's, when an icon's sentence ran another
          if (a >= 0x7D) { L = 0x72FF; break; }
          const op = a;
          bc = (bc + 1) & 0xFFFF;
          a = M[bc];
          hl = (0x8C93 + a) & 0xFFFF;
          de = (OBJ + a) & 0xFFFF;
          P.count('condact');
          L = w(0x7495 + 2 * op);
          break;
        }
        // the ways back: true (past one parameter, or none), false (the next entry), an action
        // done (F(-1) bit 4)
        case T: bc = (bc + 1) & 0xFFFF;
        // falls through
        case 0x6FC8: hl = S.pop(); L = 0x6F38; break;
        case F: hl = S.pop(); L = 0x6EFD; break;
        case A1: bc = (bc + 1) & 0xFFFF;
        // falls through
        case A0: hl = S.pop(); set(X(-1), 4); L = 0x6F38; break;

        // ---- conditions ----
        case 0x6F62: L = a === M[X(38)] ? T : F; break;                            // AT
        case 0x6F69: L = a !== M[X(38)] ? T : F; break;                            // NOTAT
        case 0x6F70: L = a < M[X(38)] ? T : F; break;                              // ATGT
        case 0x6F78: L = a > M[X(38)] ? T : F; break;                              // ATLT
        case 0x6F81: L = M[de] === M[X(38)] || M[de] >= 0xFD ? T : F; break;       // PRESENT
        case 0x6F8D: L = M[de] === M[X(38)] || M[de] >= 0xFD ? F : T; break;       // ABSENT
        case 0x6F99: L = M[de] === 0xFD ? T : F; break;                            // WORN
        case 0x6FA0: L = M[de] !== 0xFD ? T : F; break;                            // NOTWORN
        case 0x6FA7: L = M[de] === 0xFE ? T : F; break;                            // CARRIED
        case 0x6FAE: L = M[de] !== 0xFE ? T : F; break;                            // NOTCARR
        case 0x6FB5: L = a >= P.RANDOM() ? T : F; break;                           // CHANCE
        case 0x6FBD: L = M[hl] ? F : T; break;                                     // ZERO
        case 0x6FC3: L = M[hl] ? T : F; break;                                     // NOTZERO
        case 0x6FCC: bc = (bc + 1) & 0xFFFF; L = M[bc] === M[hl] ? T : F; break;   // EQ
        case 0x6FD8: bc = (bc + 1) & 0xFFFF; L = M[bc] === M[hl] ? F : T; break;   // NOTEQ
        case 0x6FD3:                                                               // SAME
        case 0x6FDF: {                                                             // NOTSAME
          const same = L === 0x6FD3;
          r = P.PARAM2(bc, hl); bc = r.bc; hl = r.hl;
          L = (r.e === M[hl]) === same ? T : F; break;
        }
        case 0x6FE4: bc = (bc + 1) & 0xFFFF; L = M[bc] < M[hl] ? T : F; break;     // GT
        case 0x6FEB: bc = (bc + 1) & 0xFFFF; L = M[bc] > M[hl] ? T : F; break;     // LT
        case 0x6FF4: L = a === M[X(35)] ? T : F; break;                            // ADJECT1
        case 0x6FFC: L = a === M[X(36)] ? T : F; break;                            // ADVERB
        case 0x7001: L = a === M[X(43)] ? T : F; break;                            // PREP
        case 0x7006: L = a === M[X(44)] ? T : F; break;                            // NOUN2
        case 0x700B: L = a === M[X(45)] ? T : F; break;                            // ADJECT2
        case 0x718D: L = bit(X(49), 7) ? 0x6FC8 : F; break;                        // TIMEOUT
        case 0x723B:                                                               // ISAT
        case 0x7248: {                                                             // ISNOTAT
          bc = (bc + 1) & 0xFFFF;
          const at = P.HERE_IF_FF(M[bc]) === M[de];
          L = at === (L === 0x723B) ? T : F; break;
        }
        case 0x742F:                                                               // ISATF
        case 0x7478: {                                                             // ISNOTATF
          bc = (bc + 1) & 0xFFFF;
          const at = M[de] === M[(0x8C93 + M[bc]) & 0xFFFF];
          L = at === (L === 0x742F) ? T : F; break;
        }
        case 0x7469: bc = (bc + 1) & 0xFFFF; L = M[bc] & M[hl] ? T : F; break;     // BSET
        case 0x7471: bc = (bc + 1) & 0xFFFF; L = M[bc] & M[hl] ? F : T; break;     // BCLEAR
        case 0x72C2:                                                               // PARSE
          if (yield* P.PARSE_SPEECH()) { L = 0x6FC8; break; }
          set(X(-1), 4);
          L = F; break;

        // ---- actions ----
        case 0x7010: throw new P.Unwind(0x6DD5);                                   // DESC
        case 0x7018: {                                                             // QUIT
          r = yield* P.INPUT_SHORT(0x0C);
          L = M[r.hl] === (~M[P.SYS_ADDR(0x1E)] & 255) ? A0 : F; break;
        }
        case 0x7A4F: {                                                             // END
          r = yield* P.INPUT_SHORT(0x0D);
          if (M[r.hl] !== (~M[P.SYS_ADDR(0x1F)] & 255)) throw new P.Unwind(0x6CFA);
          yield* P.SYSMESS(0x0E);
          yield* P.FLUSH_WORD();
          for (let n = 0x32; n; n--) yield* P.HALT();
          throw P.RESET;
        }
        case 0x702D: res(X(-1), 2);                                                // a message, then DONE
        // falls through
        case 0x7031: yield* P.SYSMESS(msg);
        // falls through
        case 0x7034: hl = S.pop(); set(X(-1), 4); L = 0x6F01; break;               // DONE
        case 0x703C: msg = 0x0F; L = 0x7031; break;                                // OK
        case 0x7040: yield* P.ANYKEY(); L = A0; break;                             // ANYKEY
        case 0x7BE0: yield* P.SYSMESS(0x0B); L = 0x7B05; break;                    // SAVE, LOAD
        case 0x7048: {                                                             // TURNS
          yield* P.SYSMESS(0x11);
          const t = w(0x8CB2);
          yield* P.NUMBER(t);
          yield* P.SYSMESS(0x12);
          if (t !== 1) yield* P.SYSMESS(0x13);
          yield* P.SYSMESS(0x14);
          L = A0; break;
        }
        case 0x706E:                                                               // SCORE
          yield* P.SYSMESS(0x15);
          yield* P.NUMBER(M[0x8CB1]);
          yield* P.SYSMESS(0x16);
          L = A0; break;
        case 0x7080:                                                               // DROPALL
          M[X(1)] = 0;
          for (let p = OBJ; M[p] !== 0xFF; p++) if (M[p] >= 0xFD) M[p] = M[X(38)];
          L = A0; break;
        case 0x7098:                                                               // AUTOG
          r = P.FIND_NOUN(M[X(38)], 0xFE, 0xFD);
          msg = 0x1A;
          if (r.z) { L = r.c ? 0x7131 : 0x712F; break; }
          bc = (bc - 1) & 0xFFFF; a = r.a; de = r.de;
        // falls through
        case 0x70A9: {                                                             // GET
          P.SET_OBJ(a);
          const v = M[de];
          msg = 0x19;
          if (v >= 0xFD) { L = 0x7131; break; }
          msg = 0x1A;
          if (v !== M[X(38)]) { L = 0x7131; break; }
        }
        // falls through
        case 0x70B9: {                                                             // the weight
          const h = P.WEIGHT_OF(M[0x8CC6]);
          let s = P.WEIGHT_CARRIED() + h;
          msg = 0x2B;
          if (s > 255) { L = 0x7131; break; }
          if (s !== M[0x8CC7] && s > M[0x8CC7]) { L = 0x7131; break; }
        }
        // falls through
        case 0x70D1: msg = 0x1B24;
        // falls through
        case 0x70D5:                                                               // and the count
          if (M[X(1)] >= M[0x8CB8]) {
            msg >>= 8;
            M[0x8BCF] = M[0x9604];
            L = 0x702D; break;
          }
          M[de] = 0xFE;
          M[X(1)] = (M[X(1)] + 1) & 255;
          msg &= 255;
        // falls through
        case 0x70E6: yield* P.SYSMESS(msg & 255); L = A1; break;
        case 0x70F7:                                                               // AUTOD
          r = P.FIND_HELD();
          msg = 0x1C;
          if (r.z) { L = r.c ? 0x7131 : 0x712F; break; }
          bc = (bc - 1) & 0xFFFF; a = r.a; de = r.de;
        // falls through
        case 0x70FD: {                                                             // DROP
          P.SET_OBJ(a);
          const v = M[de];
          msg = 0x18;
          if (v === 0xFD) { L = 0x702D; break; }
          msg = 0x31;
          if (v === M[X(38)]) { L = 0x702D; break; }
          msg = 0x1C;
          if (v !== 0xFE) { L = 0x702D; break; }
          M[de] = M[X(38)];
          M[X(1)] = (M[X(1)] - 1) & 255;
          msg = 0x27;
          L = 0x70E6; break;
        }
        case 0x711F:                                                               // AUTOR
          r = P.FIND_NOUN(0xFD, 0xFE, M[X(38)]);
          bc = (bc - 1) & 0xFFFF;
          if (!r.z) { a = r.a; de = r.de; L = 0x7137; break; }
          msg = 0x17;
          L = r.c ? 0x7131 : 0x712F; break;
        case 0x712F: msg = 0x08;
        // falls through
        case 0x7131: L = 0x702D; break;
        case 0x7134: P.SET_OBJ(a);                                                 // REMOVE
        // falls through
        case 0x7137: {
          const v = M[de];
          msg = 0x32;
          if (v === 0xFE || v === M[X(38)]) { L = 0x7131; break; }
          msg = 0x17;
          if (v !== 0xFD) { L = 0x7131; break; }
          msg = 0x29;
          if (!(P.ATTR(M[X(51)]) & 0x80)) { L = 0x7131; break; }
          msg = 0x2A26;
          L = 0x70D5; break;
        }
        case 0x7155:                                                               // AUTOW
          r = P.FIND_NOUN(0xFE, 0xFD, M[X(38)]);
          msg = 0x1C;
          if (r.z) { L = r.c ? 0x7131 : 0x712F; break; }
          bc = (bc - 1) & 0xFFFF; a = r.a; de = r.de;
        // falls through
        case 0x7161: {                                                             // WEAR
          P.SET_OBJ(a);
          const v = M[de];
          msg = 0x31;
          if (v === M[X(38)]) { L = 0x7131; break; }
          msg = 0x1D;
          if (v === 0xFD) { L = 0x7131; break; }
          msg = 0x1C;
          if (v < 0xFD) { L = 0x7131; break; }
          msg = 0x28;
          if (!(P.ATTR(M[X(51)]) & 0x80)) { L = 0x7131; break; }
          M[de] = 0xFD;
          M[X(1)] = (M[X(1)] - 1) & 255;
          msg = 0x25;
          L = 0x70E6; break;
        }
        case 0x7185:                                                               // PAUSE
          do { yield* P.HALT(); a = (a - 1) & 255; } while (a);
          L = A1; break;
        case 0x7197: M[X(38)] = a; L = A1; break;                                  // GOTO
        case 0x719C:                                                               // MESF
          a = M[hl];
          if (a >= M[0x9606]) P.ENGINE_ERROR(6);
          L = 0x71AC; break;
        case 0x71A8: set(X(-1), 6);                                                // MESSAGE
        // falls through
        case 0x71AC: yield* P.PRINT_TEXT(w((w(0x9611) + 2 * a) & 0xFFFF)); L = A1; break; // MES
        case 0x722A: yield* P.PRINT_TEXT(w((w(0x9613) + 2 * a) & 0xFFFF)); L = A1; break; // SYSMESS
        case 0x71B1: {                                                             // DESTROY
          P.SET_OBJ(a);
          const v = M[de];
          M[de] = 0xFC;
          if (v === 0xFE) M[X(1)] = (M[X(1)] - 1) & 255;
          L = A1; break;
        }
        case 0x71C1: {                                                             // CREATE
          P.SET_OBJ(a);
          const v = M[de];
          M[de] = M[X(38)];
          if (v === 0xFE) M[X(1)] = (M[X(1)] - 1) & 255;
          L = A1; break;
        }
        case 0x71CD: {                                                             // SWAP
          bc = (bc + 1) & 0xFFFF;
          const p2 = M[bc];
          P.SET_OBJ(p2);
          const v = M[de], q = (OBJ + p2) & 0xFFFF, d = M[q];
          M[q] = v;
          M[de] = d;
          L = A1; break;
        }
        case 0x71E1: M[hl] = 0xFF; L = A1; break;                                  // SET
        case 0x71E5: M[hl] = 0; L = A1; break;                                     // CLEAR
        case 0x71F0: {                                                             // PLUS
          bc = (bc + 1) & 0xFFFF;
          const s = M[bc] + M[hl];
          P.LET_FLAG(hl, a, s > 255 ? 0xFF : s);
          L = A1; break;
        }
        case 0x71FA: {                                                             // MINUS
          bc = (bc + 1) & 0xFFFF;
          const s = M[hl] - M[bc];
          M[hl] = s < 0 ? 0 : s;
          L = A1; break;
        }
        case 0x7205: bc = (bc + 1) & 0xFFFF; P.LET_FLAG(hl, a, M[bc]); L = A1; break; // LET
        case 0x721D: yield* P.NEWLINE(); L = A0; break;                            // NEWLINE
        case 0x7222: yield* P.NUMBER(M[hl]); L = A1; break;                        // PRINT
        case 0x7255: {                                                             // PLACE
          P.SET_OBJ(a);
          bc = (bc + 1) & 0xFFFF;
          P.MOVE_OBJ(de, P.HERE_IF_FF(M[bc]));
          L = A1; break;
        }
        case 0x7262:                                                               // PUTO
          P.MOVE_OBJ((OBJ + M[0x8CC6]) & 0xFFFF, P.HERE_IF_FF(a));
          L = A1; break;
        case 0x726B:                                                               // COPYFO
          a = M[hl];
          if (a === 0xFF) P.ENGINE_ERROR(2);
          L = 0x7276; break;
        case 0x7275: a = M[de];                                                    // COPYOO
        // falls through
        case 0x7276: {
          bc = (bc + 1) & 0xFFFF;
          const p2 = M[bc];
          P.SET_OBJ(p2);
          P.MOVE_OBJ((OBJ + p2) & 0xFFFF, a);
          L = A1; break;
        }
        case 0x7292:                                                               // COPYFF
        case 0x7293: {                                                             // COPYOF
          r = P.PARAM2(bc, L === 0x7292 ? hl : de);
          bc = r.bc;
          P.LET_FLAG(r.hl, r.d, r.e);
          L = A1; break;
        }
        case 0x72A9: {                                                             // ADD
          r = P.PARAM2(bc, hl); bc = r.bc;
          const s = r.e + M[r.hl];
          P.LET_FLAG(r.hl, r.d, s > 255 ? 0xFF : s);
          L = A1; break;
        }
        case 0x72AF: {                                                             // SUB
          r = P.PARAM2(bc, hl); bc = r.bc;
          const s = M[r.hl] - r.e;
          M[r.hl] = s < 0 ? 0 : s;
          L = A1; break;
        }
        case 0x72B5:                                                               // LISTOBJ
          set(X(-1), 1);
          yield* P.LIST_AT(M[X(38)]);
          L = A0; break;
        case 0x72D1:                                                               // LISTAT
          res(X(-1), 1);
          yield* P.LIST_AT(P.HERE_IF_FF(a));
          L = A1; break;
        case 0x72DF: {                                                             // PROCESS
          bc = (bc + 1) & 0xFFFF;
          const sub = a;
          hl = P.PROC_ADDR(sub);
          M[0x8BCC] = (M[0x8BCC] + 1) & 255;
          if (M[0x8BCC] === 0x0F) P.ENGINE_ERROR(3);
          S.push(bc);
          S.push(M[0x8BCD]);
          M[0x8BCD] = sub;
          L = 0x6EFD; break;
        }
        case 0x72FF: P.ENGINE_ERROR(5); break;                                     // no such condact
        case 0x7304: res(X(-1), 2); L = A0; break;                                 // NEWTEXT
        case 0x730B:                                                               // DOALL
          M[0x8CC5] = P.HERE_IF_FF(a);
          if (M[0x8BCF]) P.ENGINE_ERROR(4);
          hl = S.pop();
          res(X(-1), 4);
        // falls through
        case 0x731F: {                                                             // the next object
          S.push(bc); S.push(hl); S.push(0xFF00); S.push(hl); S.push(bc);
          let e = M[0x8BCF];
          for (;;) {
            r = P.NEXT_AT(M[0x8CC5], e);
            if (!r.found) break;
            e = r.e;
            M[X(34)] = r.a;
            const adj = M[(r.hl + 1) & 0xFFFF];
            M[X(35)] = adj;
            if (r.a !== M[X(44)]) break;
            const a2 = M[0x8CC0];
            if (a2 !== 0xFF && a2 !== adj) break;
          }
          if (!r.found) {
            M[0x8BCF] = 0;
            S.pop(); S.pop(); S.pop(); S.pop(); S.pop();
            L = 0x6F01; break;
          }
          M[0x8BCF] = e;
          P.SET_OBJ((e - 1) & 255);
          bc = S.pop();
          L = A1; break;
        }
        case 0x7366: {                                                             // WEIGH
          r = P.PARAM2(bc, de); bc = r.bc;
          P.LET_FLAG(r.hl, r.d, P.WEIGHT_OF(a));
          L = A1; break;
        }
        case 0x7373: P.LET_FLAG(hl, a, P.WEIGHT_CARRIED()); L = A1; break;         // WEIGHT
        case 0x737A: P.LET_FLAG(hl, a, P.RANDOM()); L = A1; break;                 // RANDOM
        case 0x7384:                                                               // AUTOP
          r = P.FIND_HELD();
          msg = 0x1C;
          if (r.z) { L = r.c ? 0x7131 : 0x712F; break; }
          bc = (bc - 1) & 0xFFFF; a = r.a; de = r.de;
        // falls through
        case 0x738B: {                                                             // PUTIN
          P.SET_OBJ(a);
          const v = M[de];
          msg = 0x18;
          if (v === 0xFD) { L = 0x702D; break; }
          msg = 0x31;
          if (v === M[X(38)]) { L = 0x702D; break; }
          msg = 0x1C;
          if (v !== 0xFE) { L = 0x702D; break; }
          bc = (bc + 1) & 0xFFFF;
          M[de] = M[bc];
          M[X(1)] = (M[X(1)] - 1) & 255;
          msg = yield* P.MSG_INTO(0x2C, M[bc]);
          L = 0x70E6; break;
        }
        case 0x73B3: {                                                             // AUTOT
          r = P.FIND_NOUN(a, 0xFE, 0xFD);
          if (r.z) r = P.FIND_NOUN(M[X(38)], M[X(38)], M[X(38)]);
          if (r.z) {
            if (r.c) { msg = yield* P.MSG_INTO(0x34, M[bc]); L = 0x702D; break; }
            L = 0x712F; break;
          }
          bc = (bc - 1) & 0xFFFF; a = r.a; de = r.de;
        }
        // falls through
        case 0x73CD: {                                                             // TAKEOUT
          P.SET_OBJ(a);
          bc = (bc + 1) & 0xFFFF;
          const h = M[bc], v = M[de];
          msg = 0x19;
          if (v >= 0xFD) { L = 0x702D; break; }
          if (v === h) {
            L = M[(OBJ + h) & 0xFFFF] >= 0xFD ? 0x70D1 : 0x70B9; break;
          }
          msg = yield* P.MSG_INTO(v === M[X(38)] ? 0x2D : 0x34, h);
          L = 0x702D; break;
        }
        case 0x740B: P.FIND_HELD(); L = A0; break;                                 // WHATO
        case 0x7415: res(X(-1), 4); hl = S.pop(); L = 0x6F01; break;               // NOTDONE
        case 0x741D: {                                                             // MOVE
          const v = M[hl];
          const to = v < M[0x9605] ? P.CONNECTION(v) : null;
          if (to === null) { L = F; break; }
          M[hl] = to;
          L = A1; break;
        }
        case 0x743F: {                                                             // COPYIF
          r = P.PARAM2(bc, (0x8C93 + M[hl]) & 0xFFFF); bc = r.bc;
          P.LET_FLAG(r.hl, r.d, r.e);
          L = A1; break;
        }
        case 0x744B: {                                                             // COPYFI
          r = P.PARAM2(bc, hl); bc = r.bc;
          const d = M[r.hl];
          P.LET_FLAG((0x8C93 + d) & 0xFFFF, d, r.e);
          L = A1; break;
        }
        case 0x745A: bc = (bc + 1) & 0xFFFF; P.LET_FLAG(hl, a, M[bc] | M[hl]); L = A1; break; // SETB
        case 0x7461: bc = (bc + 1) & 0xFFFF; M[hl] = ~M[bc] & M[hl]; L = A1; break;          // CLEARB
        case 0x7A70:                                                               // OOPSAVE
          P.OOP_SAVE();
          hl = S.pop(); L = 0x6F38; break;
        case 0x7AA2:                                                               // OOPS
          if (!M[0x8BD1]) { yield* P.SYSMESS(9); res(X(-1), 2); L = 0x7B05; break; }
          yield* P.OOPS(a);
          L = P.TURN_UNDONE() ? 0x7B0C : 0x7B05; break;
        case 0x7B14: yield* P.GRAPHICS(); L = A0; break;                           // GRAPHICS
        case 0x7B55: yield* P.TEXT_ONLY(); L = A0; break;                          // TEXT
        case 0x7B84: {                                                             // RAMSAVE
          const to = w(0x8B96);
          if (!to) { L = A0; break; }
          set(X(-3), 0);
          M.copyWithin(to, 0x8C93, 0x8E93);
          L = 0x7B05; break;
        }
        case 0x7B9E:                                                               // RAMLOAD
          if (!bit(X(-3), 0)) { yield* P.SYSMESS(0x0A); res(X(-1), 2); L = 0x7B05; break; }
          yield* P.RAM_LOAD(a);
          L = 0x7B05; break;
        case 0x7BE8: yield* P.TSAVE(); L = 0x7B05; break;                          // TSAVE
        case 0x7C31: L = (yield* P.TLOAD()) ? 0x7B05 : 0x6CFA; break;              // TLOAD
        case 0x6CFA: throw new P.Unwind(0x6CFA);
        case 0x7487:                                                               // PART
          M[0x8CCD] = a;
          yield* P.PART_LOAD();
          throw new P.Unwind(0x6E46);
        case 0x7B05: setw(0x8CB2, w(0x8CB2) - 1);                                  // NOTURN
        // falls through
        case 0x7B0C: throw new P.Unwind(0x6E8D);
        default:
          throw new Error('interp: no condact at $' + L.toString(16));
      }
    }
  };

  // $7299/$729A: the second parameter, a flag: { bc past it, hl its address, d its number, e the
  // byte at src }
  P.PARAM2 = function (bc, src) {
    bc = (bc + 1) & 0xFFFF;
    const d = M[bc];
    return { bc, hl: (0x8C93 + d) & 0xFFFF, d, e: M[src] };
  };
  // $7208: flag d (at hl) set to e; flag 38, the player's place, only to a place the story has
  P.LET_FLAG = function (hl, d, e) {
    if (d === 0x26 && M[0x9605] <= e) P.ENGINE_ERROR(1);
    M[hl] = e;
  };
  // $727F: the object whose place is at de moved to place a, the count of things carried kept
  P.MOVE_OBJ = function (de, a) {
    if (M[de] === 0xFE) M[X(1)] = (M[X(1)] - 1) & 255;
    if (a === 0xFE) M[X(1)] = (M[X(1)] + 1) & 255;
    M[de] = a;
  };
  // $73FC: system message l and the container's name without its article; gives 51 for the
  // message after
  P.MSG_INTO = function* (l, a) {
    yield* P.SYSMESS(l);
    set(X(-3), 4);
    yield* P.OBJ_NAME(a);
    return 0x33;
  };
  // $7AF7: whether OOPS, RAMLOAD and the rest end the turn without counting it (a time-out
  // turn already did not count, F(49) bit 7); the time-out bits cleared
  P.TURN_UNDONE = function () {
    const t = bit(X(49), 7);
    res(X(49), 7); res(X(49), 6);
    return t;
  };
  // $777F: PARSE: the words between quotes ($8BC8) parsed as the sentence; true (the game's
  // carry) when there are none, or none it understands
  P.PARSE_SPEECH = function* () {
    if (!w(0x8BC8)) { res(X(-1), 2); return true; }
    return yield* P.PARSE(1);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
