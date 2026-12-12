/* port/src/screen.js */
// Drawing straight onto the screen ($7CBE-$7CFB) and the message line under the game window
// ($7CFC-$7DCC): the queue of messages waiting, and the routine that types one out a letter a pass,
// holds it, then wipes it a letter a pass.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a), setWord = (a, v) => TGE.setWord(M, a, v);
    // $7CBE: a picture b bytes across and c lines down, copied from de to the screen at hl. The
    // width is written into the loop at $7CC3. Gives back de past the picture.
    P.plot_bitmap = function (b, c, de, hl) {
      M[0x7CC3] = b;
      P.N.bmbyte += (b || 256) * (c || 256); P.N.bmline += c || 256;
      do {
        let l = hl;
        for (let i = b || 256; i; i--) { M[l] = M[de]; l = (l & 0xFF00) | ((l + 1) & 0xFF); de = (de + 1) & 0xFFFF; }
        hl = P.line_down(hl);
        c = (c - 1) & 0xFF;
      } while (c);
      return de;
    };
    // $7CD4: a block b bytes across and c lines down cleared to paper (the width goes in at $7CD9).
    P.wipe_block = function (b, c, hl) {
      M[0x7CD9] = b;
      do {
        let l = hl;
        for (let i = b || 256; i; i--) { M[l] = 0; l = (l & 0xFF00) | ((l + 1) & 0xFF); }
        hl = P.line_down(hl);
        c = (c - 1) & 0xFF;
      } while (c);
    };
    // $7CE9: the screen address one pixel line down.
    P.line_down = function (hl) {
      hl = (hl + 0x100) & 0xFFFF;
      if (hl & 0x0700) return hl;
      return (hl + ((hl & 0xFF) >= 0xE0 ? 0xFF20 : 0xF820)) & 0xFFFF;
    };
    // $7D15: message b queued, with c beside it, unless the queue is full or the message last queued
    // (or showing) is the same pair.
    P.queue_message = function (b, c) {
      let hl = word(0x7D11);
      if (M[hl] === 0xFF) return;
      if (M[hl - 2] === b && M[hl - 1] === c) return;
      M[hl] = b; M[hl + 1] = c;
      setWord(0x7D11, hl + 2);
    };
    // $7D2F: the glyph whose number is at hl, drawn at de.
    P.plot_char = function (hl, de) { return P.plot_glyph(M[hl], de); };
    // $7D30: glyph a of the game's font at $A69E drawn at the screen address de, eight lines down;
    // gives back de + 1.
    P.plot_glyph = function (a, de) {
      let hl = (a * 8 + 0xA69E) & 0xFFFF;
      let d = de;
      for (let i = 0; i < 8; i++) { M[d] = M[hl]; d = (d + 0x100) & 0xFFFF; hl = (hl + 1) & 0xFFFF; }
      return (de + 1) & 0xFFFF;
    };
    // $7D48: the message line, once a call: a pause, then the next letter typed, the message held for
    // 31 calls, wiped a letter a call from the right, and the next one in the queue taken.
    P.message_tick = function () {
      if (M[0x7D0F]) { M[0x7D0F]--; return; }
      const i = M[0x7D10];
      if (i === 0x80) return P.next_message();
      if (i > 0x80) {
        const j = M[0x7D10] = (i - 1) & 0xFF;
        P.plot_glyph(0x23, 0x5000 | (0xE0 | j));
        P.leak.c = 0x9E;
        return;
      }
      let hl = word(0x7D13);
      const de = P.plot_char(hl, 0x5000 | (0xE0 | i));
      P.leak.c = 0x9E;
      M[0x7D10] = de & 0x1F;
      hl = (hl + 1) & 0xFFFF;
      if (M[hl] === 0xFF) {
        M[0x7D0F] = 0x1F;
        M[0x7D10] |= 0x80;
        return;
      }
      setWord(0x7D13, hl);
    };
    // $7D99: the next message in the queue, if there is one, moved to the front and started.
    P.next_message = function () {
      const end = word(0x7D11);
      if ((end & 0xFF) === 0xFE) return;
      const n = M[0x7CFE];
      setWord(0x7D13, word(0x7DCD + ((n * 2) & 0xFF)));
      M.copyWithin(0x7CFC, 0x7CFE, 0x7D0E);
      setWord(0x7D11, end - 2);
      M[0x7D10] = 0;
      P.leak.c = 0;
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
