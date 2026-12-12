// Mindfighter's keyboard: the waits for a key ($810D-$8177) and the typed line ($7E8F-$810C). The
// key comes from the ROM's frame interrupt, which sets FLAGS bit 5 and LAST_K; a wait is a loop on
// that bit, a bare yield a turn (kit/spectrum/lockstep.js), reading the byte as the interrupts
// leave it at each turn (the loop's reads are left out of the lockstep's irqBytes, irqRead).
//
// The line is typed into $89F0 (205 bytes, $0D at its end), the cursor's address at $8ABA and its
// length at $8ABC; the line before is kept at $8ABD for EDIT. F(-7) is the longest line ($C9, or
// 12 for a file name or a yes or no).
(function (root) {
'use strict';
const G = root.MFGroups = root.MFGroups || {};

G.input = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const X = n => (0x8C93 + n) & 0xFFFF;
  const bit = (a, n) => (M[a] >> n) & 1;
  const set = (a, n) => { M[a] |= 1 << n; };
  const res = (a, n) => { M[a] &= ~(1 << n) & 255; };
  const FLAGS = 0x5C3B, LAST_K = 0x5C08, FRAMES = 0x5C78, MODE = 0x8C89, COL = 0x8C87, LINES = 0x8C81,
    LINE = 0x89F0, CUR = 0x8ABA, LEN = 0x8ABC, PREV = 0x8ABD;

  // $813B: the next key, waited for
  // The key's place, $816F, is a checkpoint (g-main.js): a stretch ends at every key, so the key
  // read after it is the one pressed in the wait.
  P.WAIT_KEY = function* () {
    while (!(M[FLAGS] & 0x20)) yield;
    yield { cp: 0x816F };
    return P.KEY_TAKEN();
  };
  // $816F: the key taken, LAST_K's code, and FLAGS bit 5 cleared for the next
  P.KEY_TAKEN = function () {
    const a = P.irqByte(LAST_K);
    P.store(FLAGS, P.irqByte(FLAGS) & 0xDF);
    return a;
  };
  // $8144: a key, or 64 frames for each of the story's flag 48 (FRAMES counted from 0): { key,
  // a } (the game's carry set for a key)
  P.WAIT_KEY_TIMED = function* () {
    P.store(FRAMES, 0); P.store(FRAMES + 1, 0); P.store(FRAMES + 2, 0);
    const de = (M[X(48)] << 6) & 0xFFFF;
    for (;;) {
      if (M[FLAGS] & 0x20) { yield { cp: 0x816F }; return { key: true, a: P.KEY_TAKEN() }; }
      if (w(FRAMES) >= de) return { key: false, a: 0 };
      yield;
    }
  };
  // $810D: "Press any key" (system message 16), the printer's copy left out, then a key (with the
  // time limit when F(49) bit 2 asks); the next "More..." a window's height away
  P.ANYKEY = function* () {
    yield* P.FLUSH_WORD();
    const f29 = M[X(29)];
    res(X(29), 7);
    yield* P.SYSMESS(0x10);
    yield* P.FLUSH_WORD();
    M[X(29)] = f29;
    M[LINES] = (M[0x8C84] + 1) & 255;
    res(X(-4), 1);
    if (bit(X(49), 2) && M[X(48)]) return (yield* P.WAIT_KEY_TIMED()).a;
    return yield* P.WAIT_KEY();
  };

  // $7E8F: the player's line, after one of the four prompts (system messages 2 to 5) chosen at
  // random, or the one the story names at $8CBD. $7EB9: a short line (a file name, a yes or no)
  // after system message l. Gives { entered, hl }: entered false when the time ran out
  // (the game's carry), hl the line.
  P.INPUT_LINE = function* () {
    res(X(-2), 4);
    let l;
    const a = M[0x8CBD];
    if (a && M[0x9607] > a) l = a;
    else {
      const h = P.RANDOM();
      l = h < 0x1E ? 2 : h < 0x3C ? 3 : h < 0x5A ? 4 : 5;
    }
    return yield* P.INPUT_COMMON(l);
  };
  P.INPUT_SHORT = function* (l) {
    res(X(-1), 2);
    set(X(-2), 4);
    set(X(-3), 3);
    M[X(-7)] = 0x0C;
    return yield* P.INPUT_COMMON(l);
  };
  P.INPUT_COMMON = function* (l) {
    yield* P.SYSMESS(l);
    yield* P.FLUSH_WORD();
    res(MODE, 6);
    M[0x5C41] = 0;
    P.store(FLAGS, P.irqByte(FLAGS) | 8);
    M[0x5C6A] |= 8;
    M[LINES] = 0x80;
    yield* P.SYSMESS(0x21);
    M[0x8B92] = M[X(29)];
    res(X(29), 7);
    P.CURSOR_ON();
    M[0x8C7E] = M[COL];
    let state;
    if ((M[X(49)] & 0xE0) === 0xE0) state = 'show';
    else state = 'empty';
    let key;
    for (;;) {
      switch (state) {
        case 'empty':                                          // $7F2D
          M[LEN] = 0;
          M[LINE] = 0x0D;
          setw(CUR, LINE);
          state = 'wait'; continue;
        case 'show':                                           // $7F22
          P.CURSOR_BACK(P.PRINT_FROM(LINE));
          state = 'timed'; continue;
        case 'edit':                                           // $7F0A
          if (M[X(-7)] === 0x0C || M[LEN]) { state = 'wait'; continue; }
          M.copyWithin(LINE, PREV, PREV + 0xCD);
          state = 'show'; continue;
        case 'wait':                                           // $7F3C
          if (bit(X(49), 0)) { state = 'nolimit'; continue; }
          state = 'timed'; continue;
        case 'timed': {                                        // $7F42
          if (bit(X(-2), 4) || !M[X(48)]) { state = 'nolimit'; continue; }
          const r = yield* P.WAIT_KEY_TIMED();
          if (r.key) { key = r.a; state = 'key'; continue; }
          // out of time: the line as far as it goes kept, F(49) bits 7 and 6 set
          const hl = P.PRINT_FROM(w(CUR));
          P.LINE_COUNT(hl);
          M[X(29)] = M[0x8B92];
          return P.INPUT_END(M[X(49)] | 0xC0, false);
        }
        case 'nolimit':                                        // $7F6A
          key = yield* P.WAIT_KEY();
          state = 'key'; continue;
        case 'key': {                                          // $7F6D
          if (!bit(X(29), 4)) yield* P.KEYCLICK();
          const a = key;
          if (a === 0x0C) { P.DELETE_CHAR(); state = 'wait'; continue; }
          if (a === 0x08) { P.CURSOR_LEFT(); state = 'wait'; continue; }
          if (a === 0x09) { P.CURSOR_RIGHT(); state = 'wait'; continue; }
          if (a === 0x07) { state = 'edit'; continue; }
          if (a === 0x0D) {
            if (M[LEN]) {                                      // $8008
              res(X(-3), 3);
              const hl = P.PRINT_FROM(w(CUR));
              P.LINE_COUNT(hl);
              M[X(29)] = M[0x8B92];
              if (bit(X(29), 7) && !bit(X(29), 3)) {
                for (let p = LINE; M[p] !== 0x0D; p++) yield* P.PRINTER_ECHO(M[p]);
              }
              yield* P.NEWLINE();
              M.copyWithin(PREV, LINE, LINE + 0xCD);
              return P.INPUT_END(M[X(49)] & 0x3F, true);
            }
            if (bit(X(-3), 3)) { state = 'wait'; continue; }
            // ENTER on an empty line: the icons ($87A4), and the line started again
            M[X(29)] = M[0x8B92];
            set(MODE, 6);
            yield* P.ICONS();
            res(MODE, 6);
            M[0x8B92] = M[X(29)];
            res(X(29), 7);
            state = 'empty'; continue;
          }
          // $7FC6: a character put in at the cursor, the rest of the line moved up
          if (M[LEN] === M[X(-7)] || a < 0x20 || a >= 0x5B) { state = 'wait'; continue; }
          const cur = w(CUR);
          let end = cur;
          while (M[end] !== 0x0D) end++;
          M.copyWithin(cur + 1, cur, end + 1);
          M[LEN] = (M[LEN] + 1) & 255;
          M[cur] = a;
          setw(CUR, cur + 1);
          P.CURSOR_BACK(P.PRINT_FROM(cur));
          state = 'wait'; continue;
        }
      }
    }
  };
  // $804B: the line ended (F(49) gets a), the cursor off, the wrap on again and the line long
  P.INPUT_END = function (a, entered) {
    M[X(49)] = a;
    P.CURSOR_OFF();
    set(MODE, 6);
    res(X(-4), 1);
    M[X(-7)] = 0xC9;
    return { entered, hl: LINE };
  };
  // the key's click: BEEPER for 3 cycles at $C8 (sound on, F(29) bit 4 clear)
  P.KEYCLICK = function* () {
    const t = P.BEEPER(3, 0xC8);
    yield { tstates: t };
  };
  // $8063: the cursor back a character, unless at the start
  P.CURSOR_LEFT = function () {
    const de = w(CUR);
    if (de === LINE) return;
    setw(CUR, de - 1);
    P.GLYPH_OUT(8);
  };
  // $807C: on a character, unless at the end
  P.CURSOR_RIGHT = function () {
    const hl = w(CUR);
    const a = M[hl];
    if (a === 0x0D) return;
    setw(CUR, hl + 1);
    P.GLYPH_OUT(a);
  };
  // $808D: DELETE, the character before the cursor taken out and the rest of the line moved down
  P.DELETE_CHAR = function () {
    const de = w(CUR);
    if (de === LINE) return;
    let end = de;
    while (M[end] !== 0x0D) end++;
    M.copyWithin(de - 1, de, end + 1);
    P.GLYPH_OUT(8);
    M[LEN] = (M[LEN] - 1) & 255;
    const cur = (w(CUR) - 1) & 0xFFFF;
    setw(CUR, cur);
    const hl = P.PRINT_FROM(cur);
    P.GLYPH_OUT(0x20);
    P.CURSOR_BACK((hl + 1) & 0xFFFF);
  };
  // $80CB: the line from hl to its $0D drawn (the cursor off meanwhile); gives the $0D's address
  P.PRINT_FROM = function (hl) {
    P.CURSOR_OFF();
    for (;;) {
      const a = M[hl];
      if (a === 0x0D) { P.CURSOR_ON(); return hl; }
      P.GLYPH_OUT(a);
      hl = (hl + 1) & 0xFFFF;
    }
  };
  // $80DA: the screen's cursor moved back from hl to the line's cursor
  P.CURSOR_BACK = function (hl) {
    const n = (hl - w(CUR)) & 0xFFFF;
    if (!n) return;
    P.CURSOR_OFF();
    for (let b = n & 255 || 256; b; b--) P.GLYPH_OUT(8);
    P.CURSOR_ON();
  };
  // $80F0: the rows left before "More..." once the line (to hl) has been typed
  P.LINE_COUNT = function (hl) {
    const n = (hl - LINE) & 0xFFFF;
    let a = (M[0x8C7E] + (n & 255) - M[X(-13)]) & 255;
    let l = M[X(-15)];
    for (;;) {
      const c = a < M[X(-16)];
      a = (a - M[X(-16)]) & 255;
      if (c) break;
      l = (l - 1) & 255;
    }
    M[LINES] = l;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
