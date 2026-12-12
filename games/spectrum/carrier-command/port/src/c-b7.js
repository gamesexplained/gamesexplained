// Bank 7: the check of a word from the manual at the start ($C008-$C356), and the map's marks
// ($C5E1-$CC09).
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank7 = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 7);

  // code_word ($C008): the screen black with white on black text, the random numbers stirred by
  // the refresh register's count, the language ($C2B8, which skips its menu: English), then the
  // question: the page, paragraph and word picked at random from the language's list ($C358: three
  // numbers each), the answer found in the words after it ($C176), and a line to type it on
  // (14 letters, SPACE, DELETE, ENTER). A wrong answer asks another; the second ($C10E counts)
  // clears all memory from $4000, the code running included, and the machine resets.
  def(0xC008, 'code_word', function* () {
    P.io.out(0xFE, 0);
    let b = P.readR();
    do { P.random({}); b = (b - 1) & 255; } while (b);
    M.fill(0, 0x4000, 0x5800);
    M.fill(0x47, 0x5800, 0x5B00);
    M[0xB755] = 5;
    M[0xC175] = P.language({}).a;
    for (;;) {
      M.fill(0, 0x4000, 0x5000);
      P.print_rom({ ix: P.table_get({ hl: 0xC1DD, a: M[0xC175] }).hl, de: 0x4000 });
      const list = P.table_get({ hl: 0xC358, a: M[0xC175] }).hl;
      M[0xC06D] = P.random({}).a & 0x3F;
      P.word_place({ a: M[0xC06D], hl: list });
      let hl = P.add_a({ hl: list, a: 0xC0 }).hl;
      for (let n = M[0xC06D]; n; n--) { while (M[hl] !== 0) hl = (hl + 1) & 0xFFFF; hl = (hl + 1) & 0xFFFF; }
      setw(0xC176, hl);
      P.print_rom({ ix: P.table_get({ hl: 0xC18A, a: M[0xC175] }).hl, de: 0x4800 });
      setw(0xC163, 0xC165);
      M[0xC165] = 0x80; M[0xC166] = 0;
      M[0xC162] = 0;
      for (let typing = true; typing; ) {
        P.print_rom({ ix: 0xC165, de: 0x486A });
        for (;;) {
          let a;
          do { a = yield* P.wait_key(); } while (a < 2);
          if (a === 3) { typing = false; break; }
          if (a === 4) {
            if (!M[0xC162]) continue;
            M[0xC162]--;
            const at = w(0xC163);
            M[at] = 0x20; M[at - 1] = 0x80;
            setw(0xC163, at - 1);
            break;
          }
          if (M[0xC162] === 0x0E) continue;
          M[0xC162]++;
          const at = w(0xC163);
          M[at] = a === 2 ? 0x20 : a; M[at + 1] = 0x80; M[at + 2] = 0;
          setw(0xC163, at + 1);
          break;
        }
      }
      hl = w(0xC176);
      const n = M[0xC162];
      if (n) {
        let ok = true;
        for (let k = 0; k < n; k++, hl = (hl + 1) & 0xFFFF) if (M[0xC165 + k] !== M[hl]) { ok = false; break; }
        if (ok && !M[hl]) return {};
      }
      M[0xC10E] = (M[0xC10E] - 1) & 255;
      if (!M[0xC10E]) {
        return P.RESET;
      }
    }
  });
  // wait_key ($C155): waits for a key typed (bit 0 of $B950, set by the interrupt), takes it
  // from $B955 and clears the bit.
  // Each turn of its loop is a checkpoint (its first instruction).
  def(0xC155, 'wait_key', function* () {
    for (;;) { yield { cp: 0xC155 }; if (P.irqByte(0xB950) & 1) break; }
    const a = P.irqByte(0xB955);
    P.store(0xB950, M[0xB950] & ~1);
    return a;
  });
  // language ($C2B8): no key, and English (0): the menu after the JR at $C2BC ("1) ENGLISH 2)
  // FRANCAIS 3) DEUTCHES" at $C2DE, keys 1 to 3) is never reached.
  def(0xC2B8, 'language', () => {
    P.store(0xB951, 0);
    P.store(0xB950, M[0xB950] & ~1);
    return { a: 0, hl: 0xB950 };
  });
  // word_place ($C11B): the page, paragraph and word of entry A of the list at HL (three bytes)
  // written as two digits each (a leading 0 a space) where the question's table ($C178, three
  // places a language) says.
  def(0xC11B, 'word_place', r => {
    let hl = P.add_a({ hl: r.hl, a: (r.a * 3) & 255 }).hl;
    for (let c = 0; c < 3; c++) {
      P.digits3({ a: M[hl], de: 0xC151 });
      hl = (hl + 1) & 0xFFFF;
      let e = M[0xC152];
      const d = M[0xC153];
      if (e === 0x30) e = 0x20;
      const at = P.table_get({ hl: 0xC178, a: (M[0xC175] * 3 + c) & 255 }).hl;
      M[at] = e; M[(at + 1) & 0xFFFF] = d;
    }
    return { hl, c: 3, a: 3 };
  });
  // print_rom ($C334): the text at IX on the screen from DE on, a character a column, in the
  // ROM's font ($3C00 + 8 x code); codes $80 up from bank 7's own ($C000 + 8 x (code - $80):
  // the cursor).
  def(0xC334, 'print_rom', r => {
    let ix = r.ix, de = r.de;
    for (let a; (a = M[ix]); de = (de & 0xFF00) | ((de + 1) & 255)) {
      ix = (ix + 1) & 0xFFFF;
      let hl = (a * 8 + 0x3C00) & 0xFFFF;
      if (hl & 0x4000) hl |= 0x8000;
      for (let k = 0, d = de; k < 8; k++, d = (d + 0x100) & 0xFFFF) { M[d] = M[hl]; hl = (hl & 0xFF00) | ((hl + 1) & 255); }
    }
    return { ix: (ix + 1) & 0xFFFF, de, a: 0, zf: true };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
