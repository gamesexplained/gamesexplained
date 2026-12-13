// The security check before the game ($E800-$EA6F, $ECE2-$ED28): SECURITY CODE = a number from 0
// to 500 picked from the refresh register, and the three digits from the code sheet typed beside
// it, SPACE to rub one out and ENTER to enter. The answer is worked out from the number by a
// 16-bit shift register. Right, the line is cleared and the game starts at $8000; three wrong
// answers jump into the two words the check pushed, which read as CALL NZ,$FFEC, and the calls
// fill memory with their return address until the stack wraps round onto that instruction. It
// all runs with the interrupts off, so every T-state is counted (P.T) and given as { tstates }.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};

G.security = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const HL = r => (r.hl !== undefined ? r.hl : ((r.h & 255) << 8 | (r.l & 255)));
  const DE = r => (r.de !== undefined ? r.de : ((r.d & 255) << 8 | (r.e & 255)));
  P.T = P.T || 0;
  const spend = t => { P.T += t; };
  let mark = 0;
  const flush = function* () {
    const n = P.T - mark;
    if (n > 0) yield { tstates: n, di: true };
    mark = P.T;
  };
  // the same, the program then at checkpoint a
  const flushAt = function* (a) {
    yield { tstates: P.T - mark, at: a, di: true };
    mark = P.T;
  };
  const decLoop = n => ((n & 255) || 256) * 16 - 5;

  // random_question ($E956): DE from the refresh register, read three times with delays between
  // as long as the first two readings
  P.def(0xE956, 'random_question', function (r) {
    let a;
    for (;;) { a = P.readR(); if (a) { spend(20); break; } spend(25); }
    let e = a;
    a = ((~a) & 255) >> 1;
    const c0 = (~e) & 1;
    spend(16 + decLoop(a));
    a = P.readR();
    let d = a;
    spend(13 + decLoop(a));
    a = P.readR();
    const c1 = a & 1;
    const a1 = ((c0 << 7) | (a >> 1)) & 255;
    const c2 = e >> 7;
    e = ((e << 1) | c1) & 255;
    const c3 = a1 & 1;
    const a2 = ((c2 << 7) | (a1 >> 1)) & 255;
    const c4 = e >> 7;
    e = ((e << 1) | c3) & 255;
    d = ((d << 1) | c4) & 255;
    spend(51);
    return { de: d << 8 | e, a: a2 };
  });

  // to_bcd ($E9A4): DE as six BCD digits at $EA0D-$EA0F, the lowest first
  P.def(0xE9A4, 'to_bcd', function (r) {
    let de = DE(r);
    spend(60);
    for (let b = 16; b > 0; b--) {
      const bit = de & 0x8000;
      de = (de << 1) & 0xFFFF;
      spend(16 + (bit ? 7 + 129 : 12 + 18) + (b > 1 ? 13 : 8));
    }
    spend(10);
    const v = DE(r);
    const bcd = n => ((Math.floor(n / 10) % 10) << 4) | (n % 10);
    M[0xEA0D] = bcd(v % 100); M[0xEA0E] = bcd(Math.floor(v / 100) % 100); M[0xEA0F] = bcd(Math.floor(v / 10000));
    return { de: 0, b: 0 };
  });

  // put_high_digit ($E973), and $E977 for the low digit: a character at HL, HL down one
  const putDigit = (hl, a, high) => {
    M[hl] = ((high ? a >> 4 : a) & 15) + 0x30;
    spend(high ? 53 : 37);
    return (hl - 1) & 0xFFFF;
  };

  // security_screen_address ($ECE2): pixel line H, byte L
  const screenAddress = (y, x) => {
    spend(107);
    return ((((y & 7) | ((y >> 3) & 0x18)) + 0x40) << 8) | ((((y << 2) & 0xE0) | x) & 255);
  };
  P.def(0xECE2, 'security_screen_address', function (r) { return { hl: screenAddress(r.h & 255, r.l & 255) }; });

  // print_line ($EA9D): the line whose header is at HL, its colour, length, byte and pixel line, in
  // the 8-pixel font at $EB8B (7 bytes to a character, a space drawn as the blank @)
  P.def(0xEA9D, 'print_line', function (r) {
    let hl = HL(r);
    const colour = M[hl], n = M[(hl + 1) & 0xFFFF], x = M[(hl + 2) & 0xFFFF], y = M[(hl + 3) & 0xFFFF];
    hl = (hl + 4) & 0xFFFF;
    spend(74 + 73);
    let de = screenAddress(y, x);
    spend(112);
    let at = (0x5800 + ((y & 0xF8) << 2) + x) & 0xFFFF;
    let b = n;
    do {
      M[at] = colour; at = (at + 1) & 0xFFFF;
      let a = M[hl]; hl = (hl + 1) & 0xFFFF;
      if (a === 0x20) { a = 0x40; spend(44); } else spend(45);
      let f = (7 * a + ((a & 0x80) ? 0x100 : 0) + 0xEA65) & 0xFFFF;
      spend(110);
      let p = de;
      for (let k = 7; k > 0; k--) {
        M[p] = M[f]; f = (f + 1) & 0xFFFF;
        const d0 = p >> 8, d1 = (d0 + 1) & 255;
        p = (d1 << 8) | (p & 255);
        spend(40);
        if ((d0 ^ d1) & 8) {
          spend(17);
          const e = (p & 255) + 0x20;
          if (e > 0xFF) { p = (p & 0xFF00) | (e & 255); spend(4 + 7 + 4 + 11); }
          else { p = ((((p >> 8) - 8) & 255) << 8) | e; spend(4 + 7 + 4 + 5 + 4 + 7 + 4 + 10); }
        } else spend(10);
        spend(k > 1 ? 13 : 8);
      }
      M[p] = 0;
      de = (de & 0xFF00) | ((de + 1) & 255);
      b = (b - 1) & 255;
      spend(b ? 42 : 37);
    } while (b);
    spend(72);
    return { hl };
  });

  // read_keys ($EA10): the eight half-rows into $EA41-$EA48; carry on a new press. Bit 6 of $EA49
  // remembers a key held, so that it counts once
  P.def(0xEA10, 'read_keys', function (r) {
    let d = 0x1F, b = 0xFE;
    for (let k = 0; k < 8; k++) {
      const a = P.io.in((b << 8) | 0xFE) & 0x1F;
      M[0xEA41 + k] = a;
      d &= a;
      b = ((b << 1) | (b >> 7)) & 255;
    }
    const f = 0xEA49;
    if (d === 0x1F) { M[f] &= 0x3F; spend(631); }
    else if (M[f] & 0x40) { M[f] &= 0x7F; spend(645); }
    else { M[f] |= 0xC0; spend(667); }
    return { cf: !!(M[f] & 0x80) };
  });

  // shift_register ($EA4A): $EA6C one step left, the bit coming in at the bottom the XOR of bits
  // 0, 3, 5, 6 and 7 of the high byte and bit 7 of the low
  const shiftStep = v => {
    const h = v >> 8, l = v & 255;
    const bit = (h ^ (h >> 3) ^ (h >> 5) ^ (h >> 6) ^ (h >> 7) ^ (l >> 7)) & 1;
    return ((v << 1) | bit) & 0xFFFF;
  };
  P.def(0xEA4A, 'shift_register', function (r) {
    setw(0xEA6C, shiftStep(w(0xEA6C)));
    spend(189);
    return {};
  });
  // the code the check expects for question q, as $E8FC-$E91F works it out (for the page's own use)
  P.securityAnswer = q => {
    let v = (((q >> 8) | q) & 255) << 8 | (q & 255);
    let b = (~(3 * q)) & 255;
    do { v = shiftStep(v); b = (b - 1) & 255; } while (b);
    v &= 0x3FF;
    if (v > 999) v &= ~0x20;
    return v;
  };

  // click ($ED19): the speaker toggled B (0 for 256) times C times, 32 turns of a delay apart
  P.def(0xED19, 'click', function (r) {
    let a = r.a & 255, b = r.b & 255, c = r.c & 255;
    for (;;) {
      a ^= 0x10; spend(7);
      P.io.out(0xFE, a, P.T); spend(11);
      spend(11 + 7 + 0x20 * 13 - 5 + 10);
      b = (b - 1) & 255;
      if (b) { spend(13); continue; }
      spend(8);
      c = (c - 1) & 255;
      if (c) { spend(4 + 12); continue; }
      spend(4 + 7 + 10);
      return { a, b: 0, c: 0 };
    }
  });

  // security_check ($E800)
  P.def(0xE800, 'security_check', function* (r) {
    // P.inSecurity: the check is on the screen and waits for its answer (the page's "Type the code")
    P.iff = false; P.inSecurity = true;
    mark = P.T;
    spend(4 + 10 + 10 + 7 + 4);
    P.io.out(0xFE, 0, P.T); spend(11);
    spend(17);
    let de = P.random_question({}).de & 0x1FF;
    yield* flushAt(0xE80F);
    spend(4 + 7 + 4 + 10 + 15);
    if (de > 500) { de &= ~0x10; spend(7 + 8); } else spend(12);
    setw(0xE9A2, de); spend(20);
    spend(17); de = P.to_bcd({ de }).de;
    // the two words pushed, read from $FFEC as CALL NZ,$FFEC
    M[0xFFEF] = 0x80; M[0xFFEE] = 0xFF; M[0xFFED] = 0xEC; M[0xFFEC] = 0xC4;
    spend(10 + 11 + 10 + 11);
    let hl = 0xE997; spend(10);
    const lo = M[0xEA0D]; spend(13 + 11 + 17);
    hl = putDigit(hl, lo, false);
    spend(10 + 17); hl = putDigit(hl, lo, true);
    spend(13 + 17); hl = putDigit(hl, M[0xEA0E], false);
    hl = (hl + 1) & 0xFFFF; spend(6 + 7 + 7);
    for (let b = 2; b > 0; b--) {
      if (M[hl] !== 0x30) { spend(7 + 12); break; }
      M[hl] = 0x20; hl = (hl + 1) & 0xFFFF;
      spend(7 + 7 + 10 + 6 + (b > 1 ? 13 : 8));
    }
    let c = 3, b;
    spend(7);
    retry: for (;;) {
      hl = 0xE99D; spend(10 + 7);
      for (let k = 3; k > 0; k--) { M[hl] = 0x20; hl = (hl - 1) & 0xFFFF; spend(10 + 6 + (k > 1 ? 13 : 8)); }
      hl = (hl + 1) & 0xFFFF; b = 3; spend(6 + 7);
      for (;;) {
        // print the line, then wait for a new press
        spend(11 + 10 + 17); P.print_line({ hl: 0xE97E }); spend(10);
        for (;;) {
          spend(17);
          const k = P.read_keys({}).cf;
          spend(k ? 7 : 12);
          yield* flush();
          if (!k) continue;
          spend(11 + 10 + 4 + 17); P.click({ a: 0, b: 0, c: 1 }); spend(10);
          spend(13 + 4);
          if (!(M[0xEA48] & 1)) {
            // SPACE: rub out the last digit
            spend(7 + 4 + 7);
            if (b === 3) { spend(12); continue; }
            spend(7);
            hl = (hl - 1) & 0xFFFF; M[hl] = 0x20; b++;
            de >>= 4;
            spend(6 + 10 + 4 + 64 + 12);
            break;
          }
          spend(12 + 4 + 13 + 4 + 7);
          let digit = -1;
          for (let k2 = 1, cc = M[0xEA44]; k2 <= 5; k2++, cc >>= 1) {
            if (!(cc & 1)) { digit = k2; spend(8 + 12); break; }
            spend(8 + 7 + 4 + 7 + (k2 < 5 ? 12 : 7));
          }
          if (digit < 0) {
            const row = M[0xEA45];
            spend(13 + 4 + 4 + 7);
            if (!(row & 1)) { digit = 0; spend(12); }
            else {
              spend(7 + 7);
              for (let k2 = 9, cc = row >> 1; k2 >= 6; k2--, cc >>= 1) {
                if (!(cc & 1)) { digit = k2; spend(8 + 12); break; }
                spend(8 + 7 + 4 + 7 + (k2 > 6 ? 12 : 7));
              }
              if (digit < 0) spend(12);
            }
          }
          if (digit >= 0) {
            spend(4 + 4 + 4);
            if (!b) { spend(12); continue; }
            spend(7);
            de = ((de << 4) | digit) & 0xFFFF;
            M[hl] = (de & 15) + 0x30; hl = (hl + 1) & 0xFFFF; b--;
            spend(4 + 44 + 4 + 4 + 4 + 7 + 7 + 7 + 6 + 4 + 10);
            break;
          }
          // ENTER
          spend(4 + 13 + 4 + 10);
          if (M[0xEA47] & 1) continue;
          spend(4 + 7 + 10);
          if (b === 3) continue;
          // the number typed, and the answer
          let typed = de & 15;
          spend(4 + 7 + 4 + 4 + 7 + 4 + 10);
          let tens = (de & 0xF0) >> 4;
          if (!tens) spend(12);
          else { spend(7); for (; tens > 0; tens--) { typed += 10; spend(11 + 7 + (tens > 1 ? 12 : 7)); } }
          typed &= 255;
          const hundreds = (de >> 8) & 15;
          spend(4 + 7 + 7);
          if (!hundreds) spend(12);
          else { spend(7 + 4 + 7); for (let k2 = hundreds; k2 > 0; k2--) { typed += 100; spend(11 + (k2 > 1 ? 13 : 8)); } }
          const q = w(0xE9A2);
          let v = (((q >> 8) | q) & 255) << 8 | (q & 255);
          setw(0xEA6C, v);
          let n = (~(3 * q)) & 255;
          spend(11 + 16 + 4 + 4 + 4 + 16 + 4 + 4 + 4 + 4 + 4);
          do { spend(17); P.shift_register({}); n = (n - 1) & 255; spend(n ? 13 : 8); } while (n);
          de = w(0xEA6C) & 0x3FF;
          spend(20 + 4 + 7 + 4 + 10 + 15);
          if (de > 999) { de &= ~0x20; spend(7 + 8); } else spend(12);
          const diff = (typed - de) & 0xFFFF;
          const borrow = typed < de ? 1 : 0;
          const out = c & 1;
          c = ((borrow << 7) | (c >> 1)) & 255;
          spend(10 + 4 + 15 + 4 + 4 + 4 + 6 + 10 + 11 + 6);
          if (!diff) {
            spend(12 + 17);
            de = P.random_question({}).de;
            yield* flushAt(0xE935);
            setw(0xEA6C, de); spend(20);
            let n2 = de & 255; spend(4);
            do { spend(17); P.shift_register({}); n2 = (n2 - 1) & 255; spend(n2 ? 13 : 8); } while (n2);
            spend(4 + 10 + 7);
            for (let row = 0, p = 0x51E0; row < 6; row++, p += 0x100) {
              spend(7 + 11);
              for (let k2 = 0; k2 < 32; k2++) { M[p + k2] = 0; spend(7 + 6 + (k2 < 31 ? 13 : 8)); }
              spend(10 + 4 + 4 + (row < 5 ? 12 : 7));
            }
            spend(10 + 10 + 10);
            yield* flush();
            P.iff = true; P.inSecurity = false;
            return { hl: 0xECC4, de: 0x80FF };
          }
          spend(7);
          if (out) { spend(10); continue retry; }
          spend(10 + 4);
          yield* flush();
          P.inSecurity = false;
          return yield* wipe();
        }
      }
    }
  });

  // three wrong answers: CALL NZ,$FFEC over and over, each pushing $FFEF, until the stack has
  // gone round all of memory onto the instruction; then the machine runs into the ROM and is lost
  const wipe = function* () {
    let sp = 0xFFEC;
    for (let n = 0; n < 0x8000; n++) {
      sp = (sp - 2) & 0xFFFF;
      if (sp >= 0x4000) { M[sp + 1] = 0xFF; M[sp] = 0xEF; }
      spend(17);
      if ((n & 15) === 15) yield* flush();
    }
    yield* flush();
    P.wiped = true;
    for (;;) yield { tstates: 224, di: true };
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
