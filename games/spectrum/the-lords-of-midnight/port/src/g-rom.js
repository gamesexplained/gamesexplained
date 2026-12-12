// The ROM's work the game relies on, written again: the frame interrupt in IM 1 ($0038), which
// counts FRAMES and reads the keyboard into LAST-K, where the game's get_key finds each key
// (KEYBOARD $02BF, KEY-SCAN $028E, K-TEST $031E, K-DECODE $0333, with the ROM's key tables at
// $0205-$028D, which the page carries as an excerpt: ../rom-excerpt.json); and the cassette, for
// SA-BYTES ($04C2) and LD-BYTES ($0556), as a tape that holds the one block the game saves.
(function (root) {
'use strict';
const G = root.LOMGroups = root.LOMGroups || {};

G.rom = function (P) {
  const M = P.M, def = P.def, setw = P.setw;
  const b8 = v => v & 255;

  // KEY-SCAN: E the key pressed (its number), D a second (a shift); Z clear for three keys or two
  // that are not a shift and a key
  def(0x028E, 'key_scan', () => {
    let l = 0x2F, d = 0xFF, e = 0xFF, b = 0xFE;
    for (;;) {
      let a = (~P.io.in(b << 8 | 0xFE)) & 0x1F;
      if (a !== 0) {
        let h = a;
        a = l;
        for (;;) {
          d = b8(d + 1);
          if (d !== 0) return { zf: false, d, e };
          let cy;
          do { a = b8(a - 8); cy = h & 1; h >>= 1; } while (!cy);
          d = e; e = a;
          if (h === 0) break;
        }
      }
      l = b8(l - 1);
      const c = b >> 7;
      b = ((b << 1) | c) & 255;
      if (!c) break;
    }
    const a = b8(d + 1);
    if (a === 0 || a === 0x28 || a === 0x19) return { zf: true, d, e };
    return { zf: e === 0x18, d: e, e: d };
  });
  // K-TEST: the main code of the key E (MAIN-KEYS, $0205), B the shift; no key (carry clear) for
  // none or a symbol shift alone
  def(0x031E, 'k_test', r => {
    const b = r.d & 255, e = r.e & 255;
    if (e >= 0x27) return { cf: false };
    if (e === 0x18 && (b & 0x80)) return { cf: false };
    return { cf: true, a: M[0x0205 + e], b, e };
  });
  // K-DECODE: the code the key E (a main code) gives with the shift B, in mode C and FLAGS D
  def(0x0333, 'k_decode', r => {
    let a = r.e & 255, b = r.b & 255, c = r.c & 255;
    const d = r.d & 255, e = a;
    const look = hl => M[(hl + e) & 0xFFFF];
    if (a >= 0x3A) {                                  // a letter
      c = b8(c - 1);
      if (c & 0x80) {                                 // K, L or C mode
        if (!(b & 1)) return { a: look(0x0229) };
        if (!(d & 0x08)) return { a: b8(a + 0xA5) };
        if (M[0x5C6A] & 0x08) return { a };
        b = b8(b + 1);
        if (b !== 0) return { a };
        return { a: b8(a + 0x20) };
      }
      if (c === 0) {                                  // E mode
        b = b8(b + 1);
        return { a: look(b === 0 ? 0x01EB : 0x0205) };
      }
      return { a: b8(a + 0x4F) };                     // G mode
    }
    if (a < 0x30) return { a };                       // space, enter, the shifts
    c = b8(c - 1);
    if (c & 0x80) {                                   // a digit in K, L or C mode
      b = b8(b + 1);
      if (b === 0) return { a };
      if (b & 0x20) return { a: look(0x0230) };
      a = b8(a - 0x10);
      if (a === 0x22) return { a: 0x40 };
      if (a === 0x20) return { a: 0x5F };
      return { a };
    }
    if (c !== 0) {                                    // G mode
      if (a === 0x39 || a === 0x30) return { a: look(0x0230) };
      a = (a & 7) + 0x80;
      b = b8(b + 1);
      if (b === 0) return { a };
      return { a: a ^ 0x0F };
    }
    if (!(b & 0x20)) return { a: look(0x0254) };      // E mode
    if (a >= 0x38) {
      a = b8(a - 0x36); b = b8(b + 1);
      return { a: b === 0 ? a : b8(a + 0xFE) };
    }
    a = b8(a - 0x20); b = b8(b + 1);
    return { a: b === 0 ? a : b8(a + 0x08) };
  });
  // KEYBOARD: the two key sets in KSTATE ($5C00, $5C04) counted down and freed, and a key new or
  // repeating put in LAST-K ($5C08), FLAGS bit 5 set
  def(0x02BF, 'keyboard', () => {
    const s = P.key_scan();
    if (!s.zf) return {};
    for (const hl of [0x5C00, 0x5C04]) {
      if (M[hl] & 0x80) continue;
      M[hl + 1] = b8(M[hl + 1] - 1);
      if (M[hl + 1] === 0) M[hl] = 0xFF;
    }
    const t = P.k_test(s);
    if (!t.cf) return {};
    const a = t.a;
    let hl, repeat = false;
    if (M[0x5C00] === a) { hl = 0x5C00; repeat = true; }
    else if (M[0x5C04] === a) { hl = 0x5C04; repeat = true; }
    else if (M[0x5C04] & 0x80) hl = 0x5C04;
    else if (M[0x5C00] & 0x80) hl = 0x5C00;
    else return {};
    let k;
    if (repeat) {
      M[hl + 1] = 5;
      M[hl + 2] = b8(M[hl + 2] - 1);
      if (M[hl + 2] !== 0) return {};
      M[hl + 2] = M[0x5C0A];
      k = M[hl + 3];
    } else {
      M[hl] = a; M[hl + 1] = 5; M[hl + 2] = M[0x5C09];
      k = P.k_decode({ e: a, b: t.b, c: M[0x5C41], d: M[0x5C3B] }).a;
      M[hl + 3] = k;
    }
    M[0x5C08] = k;
    M[0x5C3B] |= 0x20;
    return {};
  });
  // MASK-INT: FRAMES (and FRAMES3 when it wraps) moved on, then the keyboard
  def(0x0038, 'mask_int', () => {
    const fr = (M[0x5C78] | M[0x5C79] << 8) + 1 & 0xFFFF;
    setw(0x5C78, fr);
    if (fr === 0) M[0x5C7A] = b8(M[0x5C7A] + 1);
    return P.keyboard();
  });

  // SA-BYTES: the block A of DE bytes from IX onto the tape. LD-BYTES: the next block loaded (the
  // carry set) or verified (clear); the carry set at the end when it came in whole. Both put the
  // border back from BORDCR.
  const border = () => P.io.out && P.io.out(0xFE, (M[0x5C48] >> 3) & 7);
  def(0x04C2, 'sa_bytes', r => {
    const ix = r.ix & 0xFFFF, de = r.de & 0xFFFF;
    const bytes = new Uint8Array(de);
    for (let k = 0; k < de; k++) bytes[k] = M[(ix + k) & 0xFFFF];
    P.io.tape.save(r.a & 255, bytes);
    border();
    return { cf: true };
  });
  def(0x0556, 'ld_bytes', r => {
    const ix = r.ix & 0xFFFF, de = r.de & 0xFFFF, flag = r.a & 255;
    const b = P.io.tape.next();
    let ok = false;
    if (b) {
      ok = b.flag === flag && b.bytes.length === de;
      if (b.flag === flag) {
        const n = Math.min(de, b.bytes.length);
        for (let k = 0; k < n; k++) {
          const a = (ix + k) & 0xFFFF;
          if (r.cf) { if (a >= 0x4000) M[a] = b.bytes[k]; } else if (M[a] !== b.bytes[k]) { ok = false; break; }
        }
      }
    }
    border();
    return { cf: ok };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
