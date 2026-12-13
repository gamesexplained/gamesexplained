// The message line, the score, numbers as text, the keyboard and the pointer's move ($AA2D-$ACC8).
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};

G.text = function (P) {
  const M = P.M, w = P.w, setw = P.setw;

  // buffer_address ($AA2D): the address of pixel x = E, y = D in the view's buffer, which is the
  // screen's layout $2000 higher (screen_address).
  P.def(0xAA2D, 'buffer_address', r => {
    const q = P.screen_address(r);
    const s = q.hl + 0x2000;
    return { hl: s & 0xFFFF, a: q.a, de: 0x2000, cf: s > 0xFFFF };
  });
  // view_out ($AA35): the buffer's bottom third ($6000-$67FF) and its colours ($6800-$68FF)
  // copied to the screen's ($5000, $5A00).
  P.def(0xAA35, 'view_out', () => {
    M.copyWithin(0x5000, 0x6000, 0x6800);
    M.copyWithin(0x5A00, 0x6800, 0x6900);
    return { hl: 0x6900, de: 0x5B00, bc: 0 };
  });
  // digits3 ($AA47): A as three digits at DE: hundreds, tens, units.
  P.def(0xAA47, 'digits3', r => {
    let a = r.a, c = 0;
    while (c < 2 && a >= 100) { a -= 100; c++; }
    let de = r.de;
    M[de] = (c + 0x30) & 255;
    de = (de + 2) & 0xFFFF;
    M[de] = (a % 10) + 0x30;
    de = (de - 1) & 0xFFFF;
    const b = Math.floor(a / 10) + 1;
    M[de] = (b + 0x2F) & 255;
    return { de, a: (b + 0x2F) & 255, b, c: 10 };
  });
  // digits5 ($AA6E): the word HL as five digits at DE, by subtracting the powers of ten in the
  // table at $AA96.
  P.def(0xAA6E, 'digits5', r => {
    let v = r.hl, at = r.de, t = 0xAA96;
    for (;;) {
      const p = w(t);
      t += 2;
      if (p === 1) break;
      let a = 0;
      while (v >= p) { v -= p; a++; }
      M[at] = (a + 0x30) & 255;
      at = (at + 1) & 0xFFFF;
    }
    M[at] = (v + 0x30) & 255;
    return { hl: at, de: v, bc: 1, a: (v + 0x30) & 255 };
  });
  // message_clear ($AAA0): the message line's 24 bytes across in each of its eight pixel rows
  // ($48E4 down) cleared.
  P.def(0xAAA0, 'message_clear', r => {
    for (let row = 0; row < 8; row++) M.fill(0, 0x48E4 + (row << 8), 0x48E4 + (row << 8) + 24);
    return { a: 0, bc: 0, de: 0x50E4, zf: true, hl: r.hl };
  });
  // message_hold ($AAB3): message, then held: $B990 set (no other message replaces it) and 50
  // passes ($B913) to show it.
  P.def(0xAAB3, 'message_hold', r => {
    P.message(r);
    M[0xB990] = 1;
    M[0xB913] = 0x32;
    return { a: 0x32 };
  });
  // message ($AAC1): the text at HL on the message line, unless a held message is showing; drawn
  // only when it is not the one there ($B911), and given 20 passes ($B913).
  P.def(0xAAC1, 'message', r => {
    if (M[0xB990]) return { a: M[0xB990], zf: false };
    const hl = r.hl;
    if (w(0xB911) !== hl) {
      setw(0xB911, hl);
      P.call_no_pointer(0xAADE, { hl });
    }
    M[0xB913] = 0x14;
    return { a: 0x14, hl };
  });
  // message_draw ($AADE): the line cleared and the text drawn at x $22, y $7A.
  P.def(0xAADE, 'message_draw', r => {
    P.message_clear(r);
    return P.text_screen({ hl: r.hl, de: 0x7A22, ix: r.ix });
  });
  // message_timer ($AAEC): each pass, the message's time counted down; at its end the score line
  // ($B914) shown again. With no message showing, the score's digits ($B91B) made again when it
  // has changed ($B929), without its leading zeros, and the score line shown.
  P.def(0xAAEC, 'message_timer', () => {
    // plug-in point (once): the message's time counted once a step
    if (!P.plug.once('message')) return {};
    const t = (M[0xB913] - 1) & 255;
    if (!(t & 0x80)) {
      M[0xB913] = t;
      if (t) return {};
      return score_line();
    }
    const c = M[0xB929] & 1;
    M[0xB929] >>= 1;
    if (!c) return {};
    if (M[0xB990]) return {};
    P.digits5({ hl: w(0xB92D), de: 0xB91E });
    const c2 = M[0xB92A] & 1;
    M[0xB92A] >>= 1;
    if (c2) P.digits5({ hl: w(0xB92B), de: 0xB924 });
    M.copyWithin(0xB91B, 0xB925, 0xB929);
    let at = 0xB91B, b = 7;
    while (b && M[at] === 0x30) { at++; b--; }
    M.copyWithin(0xB91B, at, at + b + 2);
    setw(0xB911, 0);
    return score_line();
  });
  const score_line = () => {
    P.message({ hl: 0xB914 });
    M[0xB913] = 0;
    return { a: 0 };
  };
  // score_add ($AB4E): HL points added to the score, unless the island nearest the carrier (its
  // record at ($B95A)) is ours (bit 0 of its third byte): the low word ($B92D) counts to 10,000, then
  // the high word ($B92B) takes one, and $B929/$B92A ask for the digits to be made again.
  P.def(0xAB4E, 'score_add', r => {
    const p = w(0xB95A), at = (p & 0xFF00) | ((p + 2) & 255);
    if (M[at] & 1) return { zf: false };
    return P.score_count(r);
  });
  // score_count ($AB58): the same without the check.
  P.def(0xAB58, 'score_count', r => {
    M[0xB929] = 1;
    const s = r.hl + w(0xB92D), cf = s > 0xFFFF ? 1 : 0;
    setw(0xB92D, s & 0xFFFF);
    const d = (s & 0xFFFF) - 10000 - cf;
    if (d < 0) return { cf: true, a: 1, hl: d & 0xFFFF, de: 10000 };
    setw(0xB92D, d);
    M[0xB92A] = 1;
    setw(0xB92B, (w(0xB92B) + 1) & 0xFFFF);
    return { cf: false, a: 1, hl: w(0xB92B), de: 10000 };
  });
  // key_scan ($AB79): the keyboard read row by row ($7FFE first); the first key down gives its
  // character from the table at $ABB9 in $B951, its row and bit in $B952-$B953, and bit 1 of
  // $B950 set, with carry. 0 with CAPS SHIFT is DELETE (4). No key: bit 1 cleared.
  P.def(0xAB79, 'key_scan', () => {
    let hl = 0xABB9, b = 0x7F;
    for (;;) {
      let a = P.io.in(b << 8 | 0xFE), d = 1;
      for (let e = 5; e; e--) {
        const c = a & 1;
        a >>= 1;
        if (!c) return key_down(M[hl], d, b);
        d = ((d << 1) | (d >> 7)) & 255;
        hl++;
      }
      const c = b & 1;
      b = ((b >> 1) | (c << 7)) & 255;
      if (!c) break;
    }
    M[0xB950] &= ~2;
    return { hl: 0xB950, cf: false, b, c: 0xFE };
  });
  const key_down = (a, d, b) => {
    M[0xB951] = a;
    M[0xB950] |= 2;
    M[0xB952] = b; M[0xB953] = d;
    const out = { hl: 0xB950, cf: true, de: d << 8 | b, b, c: 0xFE, a };
    if (a !== 0x30) return out;
    if (P.io.in(0xFEFE) & 1) return Object.assign(out, { bc: 0xFEFE });
    M[0xB951] = 4;
    return Object.assign(out, { bc: 0xFEFE, a: 4 });
  };
  // pointer_move ($ABE1): the pointer ($B733 across, $B734 down) moved by the signed steps in
  // $B743 (across) and $B744 (down), and kept within 8-$F7 across and 8-$AF down.
  const clamp = (v, d, hi) => {
    const s = v + d - (d & 0x80 ? 256 : 0);
    if (d & 0x80) return s < 8 ? 8 : s;
    return s > hi ? hi : s;
  };
  P.def(0xABE1, 'pointer_move', () => {
    const l = M[0xB743], h = M[0xB744];
    M[0xB733] = clamp(M[0xB733], l, 0xF7);
    M[0xB734] = clamp(M[0xB734], h, 0xAF);
    return { a: M[0xB734], hl: h << 8 | l };
  });
  // scale_1_4 ($AC26): HL times 1.40625 (1 + 1/4 + 1/8 + 1/32, each part rounded down), over 256.
  P.def(0xAC26, 'scale_1_4', r => {
    let de = r.hl, s = de;
    de >>= 2; s += de;
    de >>= 1; s += de;
    de >>= 2; s += de;
    return { hl: s >> 8, a: s >> 16, de };
  });
  // fill14 ($AC4D): 14 bytes of $4F at HL.
  P.def(0xAC4D, 'fill14', r => { M.fill(0x4F, r.hl, r.hl + 14); return { hl: (r.hl + 14) & 0xFFFF, b: 0 }; });
  // timer_start ($AC5A): A's message ($E0 on) stored at DE, the countdown at HL set to 120
  // seconds, and three countdowns ($BB2B, $BB2C, $BB2F) stopped when A is their message; then the
  // sound $9051.
  P.def(0xAC5A, 'timer_start', r => {
    const a = (r.a + 0xE0) & 255;
    if (a === M[0xAE67]) M[0xBB2B] = 0;
    if (a === M[0xAE69]) M[0xBB2C] = 0;
    if (a === M[0xAE9D]) M[0xBB2F] = 0;
    M[r.hl] = 0x78;
    M[r.de] = a;
    return P.sfx_9051(r);
  });
  // timer_vehicle ($AC87): the countdown for vehicle IX's kind (its byte $19, low two bits) from
  // $BB.. at HL; when it has run out, set again to 120 with carry and the sound $9051.
  const timer = (hl, r) => {
    const a = M[hl] & 0x7F;
    if (a) return { a, hl, zf: false, cf: false };
    M[hl] = 0x78;
    P.sfx_9051({});
    return { a: 0, hl, zf: true, cf: true };
  };
  // timer_of ($AC8C): the same for the countdown A bytes on from HL.
  P.def(0xAC8C, 'timer_of', r => timer(P.add_a({ hl: r.hl, a: r.a }).hl, r));
  P.def(0xAC87, 'timer_vehicle', r => {
    const q = P.add_a({ hl: r.hl, a: M[(r.ix + 0x19) & 0xFFFF] & 3 });
    return timer(q.hl, r);
  });
  P.def(0xAC8F, 'timer_at', r => timer(r.hl, r));
  P.def(0xAC99, 'timer_BB25', r => timer(0xBB25, r));
  // The text routines in bank 4: text_screen ($ACA6) the text at HL drawn on the screen at x = E,
  // y = D; text_buffer ($ACAD) at DE in a buffer, A the gap; text_buffer2 ($ACB4) at $6030, gap 2;
  // text_list ($ACBB) a count and that many texts with their places; text_list_screen ($ACC2) the
  // same on the screen.
  for (const [a, to, name] of [[0xACA6, 0xD929, 'text_screen'], [0xACAD, 0xD94C, 'text_buffer'],
    [0xACB4, 0xD947, 'text_buffer2'], [0xACBB, 0xDCDC, 'text_list'], [0xACC2, 0xDA5C, 'text_list_screen']]) {
    P.def(a, name, r => P.far(4, to, r));
  }
};
})(typeof window !== 'undefined' ? window : globalThis);
