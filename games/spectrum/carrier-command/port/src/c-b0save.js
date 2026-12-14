// The game's save and load page (bank 0, $E4F0) and its tape routines ($B125 to save a block,
// $B07B to load one: the 48K ROM's own, copied into the game). The port saves and loads through
// P.io.tapeSave(flag, bytes) and P.io.tapeLoad(flag, length), which give the bytes of a block, or
// nothing; on the Play tab they keep the blocks in the browser.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.bank0save = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const def = (a, name, f) => P.def(a, name, f, 0);

  // tape_save ($B125): DE bytes from IX as a block with the flag byte A (0 a header, $FF data).
  // Carry when it went out whole (the ROM's stops at the BREAK key).
  P.def(0xB125, 'tape_save', r => {
    const ix = r.ix & 0xFFFF, n = (r.de & 0xFFFF) || 0x10000, bytes = [];
    for (let k = 0; k < n; k++) bytes.push(M[(ix + k) & 0xFFFF]);
    const ok = P.io.tapeSave ? P.io.tapeSave(r.a & 255, bytes) !== false : true;
    P.io.out(0xFE, 0x0D);
    return { cf: ok, ix: (ix + n) & 0xFFFF, de: 0 };
  });
  // tape_load ($B07B): a block with the flag byte A loaded to IX, DE bytes long (carry set to
  // load, clear to verify). Carry when it came in whole.
  P.def(0xB07B, 'tape_load', r => {
    const ix = r.ix & 0xFFFF, n = r.de & 0xFFFF;
    const bytes = P.io.tapeLoad ? P.io.tapeLoad(r.a & 255, n) : null;
    if (!bytes || bytes.length < n) return { cf: false };
    if (r.cf !== false) for (let k = 0; k < n; k++) M[(ix + k) & 0xFFFF] = bytes[k];
    return { cf: true, ix: (ix + n) & 0xFFFF, de: 0 };
  });

  // load_header ($E623): the header loaded to $BBA8 (17 bytes), tried again until it loads or
  // the SPACE key ends it (bit 0 of half-row $7F).
  def(0xE623, 'load_header', () => {
    for (;;) {
      const q = P.tape_load({ ix: 0xBBA8, de: 0x11, a: 0, cf: true });
      if (q.cf) return q;
      if (!(P.io.in(0x7FFE) & 1)) return { cf: false };
    }
  });

  // save_page ($E4F0): the page that saves and loads a game (screen 1 loads, the others save),
  // its state at $B954: 0 the name being typed (the cursor, a block or a space as bit 4 of the
  // frame count $B93C says, after the name at ($B9E1)); 1 the name checked (the first letter A
  // to Z, no spaces after; none needed to load) and kept at $B73B; 2 "start the tape", until
  // ENTER ($B950); 3 the game's 2K at $B800 saved or loaded under its name; 4 and on, done.
  def(0xE4F0, 'save_page', () => {
    P.view_attrs({ a: 0x4F });
    const s = M[0xB954];
    if (s >= 4) return P.text_buffer2({ hl: 0xDD17 });
    if (s === 2) {
      P.text_buffer2({ hl: 0xDD43 });
      if (M[0xB950]) M[0xB954] = 3;
      return {};
    }
    if (s === 3) return saveOrLoad();
    P.text_buffer2({ hl: 0xDD30 });
    if (!M[0xB954]) {
      const a = P.irqByte(0xB93C) & 0x10 ? 0x7F : 0x20;
      const hl = w(0xB9E1);
      M[hl] = a; M[(hl + 1) & 0xFFFF] = 0;
      P.text_buffer({ hl: 0xB9D7, de: 0x63C9 });
      return {};
    }
    let b = M[0xBB3A];
    let ok = true;
    if (b || M[0xB755] !== 1) {
      let hl = 0xB9D7;
      const c0 = M[hl];
      if (c0 >= 0x5B || c0 < 0x41) ok = false;
      else {
        for (;;) {
          b = (b - 1) & 255;
          if (!b) break;
          hl = (hl & 0xFF00) | ((hl + 1) & 255);
          if (M[hl] === 0x20) { ok = false; break; }
        }
      }
    }
    if (!ok) {
      M[0xB954] = 0;
      return P.message({ hl: 0xDD26 });
    }
    M.fill(0, 0xB73B, 0xB743);
    const n = M[0xBB3A];
    for (let k = 0; k < n; k++) M[0xB73B + k] = M[0xB9D7 + k];
    M[0xB954] = 2;
    M[0xB950] = 0;
    return {};
  });
  const done = hl => {
    P.io.out(0xFE, 0);
    P.message({ hl });
    M[0xB954] = 4;
    return P.clear_view({});
  };
  const saveOrLoad = () => {
    if (M[0xB755] !== 1) {
      for (let k = 0; k < 8; k++) M[0xBBA8 + k] = M[0xB73B + k];
      setw(0xBBB0, 0);
      P.tape_save({ ix: 0xBBA7, de: 0x11, a: 0 });
      const q = P.tape_save({ ix: 0xB800, de: 0x0800, a: 0xFF });
      return done(q.cf ? 0xDD70 : 0xDD79);
    }
    for (;;) {
      if (!P.load_header({}).cf) return done(0xDD79);
      const n = M[0xBB3A];
      if (n) {
        let same = true;
        for (let k = 0; k < n; k++) if (M[0xBBA8 + k] !== M[0xB73B + k]) { same = false; break; }
        if (!same || M[0xBBA8 + n]) continue;
      }
      break;
    }
    if (!P.tape_load({ ix: 0x6100, de: 0x0800, a: 0xFF, cf: true }).cf) return done(0xDD79);
    M.copyWithin(0xB800, 0x6100, 0x6900);
    return done(0xDD66);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
