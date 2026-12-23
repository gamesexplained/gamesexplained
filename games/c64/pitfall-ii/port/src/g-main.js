// The main program: cold_start ($8009) and what it falls through to (unpack_sprites, build_rows,
// setup_sprites_and_irq), then main_loop ($8478), one pass a frame, and the routines it calls to
// draw and scroll the screen, read the stick and keys, and keep the score.
(function (root) {
'use strict';
const G = root.PFGroups = root.PFGroups || {};
G.main = function (P) {
  const M = P.M;
  const io = P.io;
  const vic = r => io.vicRead(r);
  const vicW = (r, v) => io.vicWrite(r, v & 255);
  const sid = (r, v) => io.sidWrite(r, v & 255);
  const PHASE = 0x51, FINE = 0x1E, VIEW = 0x1D, COL = 0x4E, NEXT = 0x4D, MODE = 0x02, PAUSE = 0x4B;

  // the checkpoints: the main loop's start, before and after its raster wait, around the wait for
  // the interrupt's bands and in a new game's start, and main_body's write of Harry's sprite; and
  // in the start, each part of cold_start, so that every loop that polls has a stretch of its own
  P.CHECKPOINTS.push(0x8478, 0x85FF, 0x8606, 0x860C, 0x860F, 0x85BD, 0x85C0, 0x8663,
    0x8046, 0x805E, 0x80CE, 0x8170, 0x83E9, 0x843B);

  // ---- the screen: rows drawn from the map's templates, and blocks copied between the buffers

  // buffer_of ($953A): for the column a, Y: which buffer (0 or 2) that column and the fine scroll show
  P.buffer_of = a => ((((a << 3) & 255) ^ M[FINE]) >> 2) & 2;
  // buffer_d018 ($9534): Y as an index into screen_d018 (0 or 1)
  P.buffer_d018 = a => P.buffer_of(a) >> 1;
  // draw_row ($941D): screen row x, at row_ptr, from the template its band's map cell names
  P.draw_row = function (x) {
    let part = M[0x9E21 + x];
    M[0x0D] = part;
    let a = (part & 0xF8) + M[FINE];
    if (a >= 0x30) { M[0x0D] = (part + 1) & 255; a -= 0x30; }
    const half = ((a & 255) >> 2) | 1;
    M[0x0E] = half;
    // the cell: (band + view_row) * 8 + next_col, as 8-bit arithmetic with the carries the code has
    let r = ((M[0x0D] & 7) + M[VIEW]) & 255;
    r = (r << 3) & 0x7F8;
    let cell = (r & 255) + M[NEXT] + ((r >> 8) & 1);   // the carry out of the third ASL goes into the ADC
    cell &= 255;
    M[0x15] = cell;
    const tpl = M[0xA9E3 + cell] & 0x3F;
    // the template's address: tpl * 12 + $A7BB
    let lo = (tpl << 2) & 255;
    M[0x0F] = lo;
    let hi = 0;
    let t = lo << 1; hi = (t >> 8) & 1; t &= 255;     // ASL A, ROL zpa_10
    let s = t + lo;                                   // ADC zpa_0F (carry clear: ASL of tpl*4 < $100)
    if (s > 255) { hi++; s &= 255; }
    let s2 = s + 0xBB;
    const c2 = s2 > 255 ? 1 : 0;
    s2 &= 255;
    M[0x10] = hi;
    M[0x11] = s2;
    M[0x12] = (hi + 0xA7 + c2) & 255;
    const tp = M[0x11] | M[0x12] << 8;
    M[0x55] = M[(tp + half) & 0xFFFF];
    M[0x54] = M[(tp + half - 1) & 0xFFFF];
    const src = M[0x54] | M[0x55] << 8, dst = M[0x56] | M[0x57] << 8;
    for (let y = 0x27; y >= 0; y--) P.wr(dst + y, M[(src + y) & 0xFFFF]);
    
    if (M[0x54] & 1) {
      M[0x28] = x;
      M[0x58] = 7;
      M[0x59] = 2;
      let k = (cell - 0x20) & 255;            // SEC, SBC #$20; CMP #$C0; BCC; SBC #$C0
      if (k >= 0xC0) k -= 0xC0;
      M[0x5A] = k;
    }
  };
  // draw_top_row ($93DD) and draw_bottom_row ($93ED): row 0 or 24 of the buffer y
  P.draw_top_row = function (y) { M[0x56] = M[0x9E3A + y]; M[0x57] = M[0x9E3B + y]; P.draw_row(0); return 0; };
  P.draw_bottom_row = function (y) { M[0x56] = M[0x9E3E + y]; M[0x57] = M[0x9E3F + y]; P.draw_row(0x18); return 0x18; };
  // draw_next_row ($93FD): the row pointer down 40 bytes, and row x + 1 drawn; returns x + 1
  P.draw_next_row = function (x) {
    const p = (M[0x56] + 0x28);
    M[0x56] = p & 255;
    if (p > 255) M[0x57] = (M[0x57] + 1) & 255;
    x = (x + 1) & 255;
    P.draw_row(x);
    return x;
  };
  // draw_screen ($940D): all 25 rows of next_col into its buffer
  P.draw_screen = function () {
    let x = P.draw_top_row(P.buffer_of(M[NEXT]));
    do x = P.draw_next_row(x); while (x < 0x18);
  };
  // copy_block ($9545): one block of six rows from one buffer into the other, a row up or down
  P.copy_block = function () {
    const t = ((M[NEXT] << 3) ^ M[0x53]) & 0x0F;
    M[0x0D] = t;
    let x = (t << 1) & 255;
    M[0x56] = M[0x9E48 + x]; M[0x57] = M[0x9E49 + x];
    x ^= 0x18;
    M[0x54] = M[0x9E48 + x]; M[0x55] = M[0x9E49 + x];
    const src = M[0x54] | M[0x55] << 8, dst = M[0x56] | M[0x57] << 8;
    for (let y = 0xF0; y > 0; y--) P.wr(dst + y, M[(src + y) & 0xFFFF]);
  };
  // scroll_up ($9496): the view a line down the cavern
  P.scroll_up = function () {
    if (M[PHASE] || M[VIEW] > 0x1B) return;
    M[0x1A] = (M[0x1A] - 1) & 255;
    const y = (M[FINE] + 1) & 255;
    if (y & 7) {
      M[FINE] = y;
      if (y === 2) P.shift_bands_up();
      return;
    }
    M[0x28] = (M[0x28] - 1) & 255;
    if (M[0x28] & 0x80) M[0x28] = 0xC0;
    let a = y;
    if (y >= 0x30) { a = 0; M[VIEW] = (M[VIEW] + 1) & 255; }
    M[FINE] = a;
    P.draw_bottom_row(P.buffer_of(M[COL]));
  };
  // scroll_down ($94D0): the view a line up the cavern
  P.scroll_down = function () {
    if (M[PHASE]) return;
    M[0x1A] = (M[0x1A] + 1) & 255;
    const y = (M[FINE] - 1) & 255;
    if ((y ^ 7) & 7) {
      M[FINE] = y;
      if (y === 1) P.shift_bands_down();
      return;
    }
    M[0x28] = (M[0x28] + 1) & 255;
    if (M[0x28] >= 0x19) M[0x28] = 0xC0;
    let a = y;
    if (y >= 0x30) { a = 0x2F; M[VIEW] = (M[VIEW] - 1) & 255; }
    M[FINE] = a;
    P.draw_top_row(P.buffer_of(M[COL]));
  };
  // go_right ($950C) and go_left ($9520): a change of screen begun
  P.go_right = function () {
    if (M[PHASE]) return;
    M[PHASE] = (M[PHASE] + 1) & 255;
    M[NEXT] = (M[COL] + 1) & 255;
    M[0x52] = 1;
    M[0x28] = 0xC0;
  };
  P.go_left = function () {
    if (M[PHASE]) return;
    M[PHASE] = (M[PHASE] + 1) & 255;
    M[NEXT] = (M[COL] - 1) & 255;
    M[0x52] = 0;
    M[0x28] = 0xC0;
  };
  // camera ($9BCA): the view scrolled to keep Harry on screen, or shaken
  P.camera = function () {
    if (M[0xA6]) {
      if (M[0xA6] & 2) P.scroll_up(); else P.scroll_down();
      M[0xA6] = (M[0xA6] - 1) & 255;
      return;
    }
    const go = a => {
      M[0x9F] = a;
      if (a & 0x80) P.scroll_up(); else P.scroll_down();
      if ((M[0xA1] & 0x7F) !== 0x19) { M[0x9F] = 0; return; }
      M[0x9F] = (M[0x9F] - 1) & 255;
      const v = (M[0x9F] << 1) & 255;
      if (!v) M[0x9F] = 0;
    };
    if (M[0x9F]) return go(M[0x9F]);
    if (M[0x1A] < 0x68) return go(0x30);
    if ((P.zp(0x9A, M[0x1C]) & 0x10) && M[0x1A] < 0x88) return go(0x30);
    if (M[0x1A] >= 0xB3) return go(0xB0);
  };
  // animate_water ($87F5): the river's surface row, a phase of its pattern a frame
  P.animate_water = function () {
    if (M[PHASE] || (M[0x28] & 0x80)) return;
    M[0x59] = (M[0x59] + 1) & 255;
    const y = ((((M[COL] << 3) & 255) ^ M[FINE]) >> 3) & 1;
    const x = M[0x28];
    M[0x5E] = (M[0x8862 + x] + M[0x8860 + y]) & 255;
    M[0x5D] = M[0x887B + x];
    const k = (M[0x59] & 0x38) >> 3;
    const pg = M[0x8858 + k];
    M[0x5B] = M[0x8894 + pg];
    M[0x5C] = M[0x8896 + pg];
    const s = M[0x8850 + k] + M[0x5B];
    M[0x5B] = s & 255;
    if (s > 255) M[0x5C] = (M[0x5C] + 1) & 255;
    const kind = M[0x5A];
    let yy = M[0x8898 + kind], n = M[0x88B0 + kind];
    const src = M[0x5B] | M[0x5C] << 8, dst = M[0x5D] | M[0x5E] << 8;
    do {
      P.wr(dst + yy, M[(src + yy) & 0xFFFF]);
      yy = (yy - 1) & 255;
      n = (n - 1) & 255;
    } while (!(n & 0x80));
  };

  // ---- the score
  // draw_score ($9C9A): the six digits into the score sprites
  P.draw_score = function () {
    if (M[PHASE]) return;
    M[0x11] = 0xFF;
    M[0x10] = 0x60;
    M[0x0E] = 0xBF;
    M[0x12] = 5;
    while (!(M[0x12] & 0x80)) {
      const x = M[0x12];
      M[0x0F] = M[0x9D03 + x];
      const nib = M[0x9D13 + x];
      let a = M[0x45 + (x >> 1)] & nib;
      if (a || (M[MODE] === 0x80 && !M[0x12])) M[0x11] = (M[0x11] + 1) & 255;
      if (nib & 0x80) a >>= 4;
      M[0x0D] = M[0x9D09 + a];
      for (let y = 0x24; y >= 0; y -= 3) {
        let v = M[M[0x0D] | M[0x0E] << 8];
        if (M[0x11] & 0x80) v = 0;
        M[(M[0x0F] | M[0x10] << 8) + y] = v;
        M[0x0D] = (M[0x0D] - 1) & 255;
      }
      M[0x12] = (M[0x12] - 1) & 255;
    }
    const s = M[0x11] & 0x80 ? 0 : 0x66;
    M[0x7BFA] = s; M[0x7FFA] = s;
  };
  // lose_100 ($9D19) and lose_7 ($9D23): the score less 100 or 7, not below 0, in a game
  function borrow() {
    let r = P.sbcBCD(M[0x46], 1, true);
    M[0x46] = r[0];
    if (r[1]) return;
    r = P.sbcBCD(M[0x47], 1, true);
    M[0x47] = r[0];
    if (r[1]) return;
    M[0x45] = M[0x46] = M[0x47] = 0;
  }
  P.lose_100 = function () { if (M[MODE] === 0x80) borrow(); };
  P.lose_7 = function () {
    if (M[MODE] !== 0x80) return;
    const r = P.sbcBCD(M[0x45], 7, true);
    M[0x45] = r[0];
    if (!r[1]) borrow();
  };
  // add_points ($9D4F): the high nibble of a as thousands, the low as ten-thousands
  P.add_points = function (a) {
    const m = M[MODE];
    if (!(m & 0x80) || (m & 0x40)) return;
    M[0x0D] = a;
    let r = P.adcBCD(a & 0xF0, M[0x46], false);
    M[0x46] = r[0];
    r = P.adcBCD(M[0x0D] & 0x0F, M[0x47], r[1]);
    M[0x47] = r[0];
  };

  // ---- a new game, or the attract screen
  // init_vars ($9D6B): x + 1 start values from $19 on, $48-$A7 cleared, the screen drawn, the
  // bands loaded and the music started
  P.init_vars = function (x) {
    for (; x !== 0xFF; x = (x - 1) & 255) M[(0x19 + x) & 255] = M[0x9D8D + x];
    for (x = 0x5F; x !== 0xFF; x = (x - 1) & 255) M[0x48 + x] = 0;
    P.silence();
    P.draw_screen();
    P.load_bands();
    P.start_tune();
  };

  // wait_frame ($88F6): until the interrupt has done the frame's bands, then band_busy set again.
  // The game polls band_busy, which the interrupt clears: each turn here is a line
  P.wait_frame = function* () {
    while (M[0x07]) yield;
    M[0x07] = (M[0x07] + 1) & 255;
  };

  // read_stick ($8521) to the end of the keys: the stick, F1, the idle counters and RUN/STOP.
  // Returns true when F1 or the attract screen's start has run init_vars (the pass goes on at
  // main_body), false to go on to frame_tail
  P.read_stick = function* () {
    io.ciaWrite(2, 0xFF);
    io.ciaWrite(0, 0xFF);
    io.ciaWrite(3, 0);
    let s = io.ciaRead(1) & 0x1F;
    M[0x0A] = s;
    if (s & 0x10) M[0x48] = 0;
    else if (M[0x48]) M[0x0A] = s | 0x10;
    else M[0x48] = 1;
    if (M[0x0A] !== 0x1F) { M[0x49] = 0; M[0x4A] = 0; M[PAUSE] = 0; }
    const mode = M[MODE];
    if ((M[0x4C] & 0x80) || mode !== 0x80) {
      let x = 0x1F;
      if (mode === 0xC0) {
        if (M[PHASE] === 3) M[0x27] = 3;
        x = M[0x79] & 0x08 ? 0x17 : 0x15;
      }
      M[0x0A] = x;
    }
    io.ciaWrite(3, 0xFF);
    io.ciaWrite(2, 0xFE);
    io.ciaWrite(1, 0xEF);
    if (io.ciaRead(0) === 0xFE) {
      M[MODE] = 0x80;
      M[0x03] = M[0x04] = M[0x05] = 0;
      yield { cp: 0x85BD };
      yield* P.wait_frame();
      yield { cp: 0x85C0 };
      P.init_vars(0x2E);
      return true;
    }
    if (!M[0x44]) {
      if (!(M[MODE] & 0x80)) {
        M[0x03] = (M[0x03] + 1) & 7;
        if (!M[0x03]) {
          M[MODE] = 0xC0;
          yield { cp: 0x85BD };
          yield* P.wait_frame();
          yield { cp: 0x85C0 };
          P.init_vars(0x0F);
          return true;
        }
      }
      M[0x4A] = (M[0x4A] + 1) & 255;
      if (!M[0x4A]) {
        M[0x49] = (M[0x49] + 1) & 255;
        if (M[0x49] >= 4) M[0x49] = 0x80;
      }
    }
    if (M[PHASE]) return false;
    io.ciaWrite(1, 0x7F);
    const k = io.ciaRead(0);
    if (k !== 0x7F && k !== 0x7D) { M[PAUSE] &= 0xBF; return false; }
    if (!(M[PAUSE] & 0x40)) M[PAUSE] = (M[PAUSE] ^ 0x80) | 0x40;
    return false;
  };
  // roll_credits ($84D5): a byte a pass of the credit lines into the bottom sprites
  P.roll_credits = function () {
    if (M[MODE] === 0x81) {
      // hide_credits ($8519): A is 0 here (game_mode less $81)
      const x = M[0x44];
      M[0x5A80 + x] = 0; M[0x5B80 + x] = 0;
      return;
    }
    const x = M[0x05];
    M[0x0D] = 0x80; M[0x0E] = M[0x850F + x];
    M[0x0F] = 0; M[0x10] = M[0x8514 + x];
    const y = M[0x04];
    M[0x5A80 + y] = M[(M[0x0D] | M[0x0E] << 8) + y];
    M[0x5B80 + y] = M[(M[0x0F] | M[0x10] << 8) + y];
    M[0x04] = (y + 1) & 255;
    if (!M[0x04]) {
      let n = M[0x05] + 1;
      if (n >= 5) n = 0;
      M[0x05] = n;
    }
  };
  // main_body ($8614) to the end of the pass. It yields at $8663, before Harry's sprite position
  // is written: the read of $D010 there takes what the interrupts in the stretch before wrote (a
  // new game's set-up runs for two frames, its bands' interrupts with it)
  P.main_body = function* () {
    if (!M[0xA6] && !(M[PAUSE] & 0x80)) P.harry_update();
    P.camera();
    vicW(0x09, M[0x1A]);
    if (M[PHASE] === 3) {
      const d = M[0x52];
      let y = M[0xA3BF + d];
      if (d && M[0x33 + M[0x1C] & 255] === 0x04) y = 0x1A;
      M[0x19] = y;
      M[COL] = M[NEXT];
      P.load_bands();
    }
    if (!(M[PAUSE] & 0x80)) {
      M[0x27] = (M[0x27] + 1) & 255;
      if ((M[0xA1] & 0x7F) !== 0x18 || !M[0xA5]) { P.fly_heights(); P.move_creatures(); }
      P.animate_water();
    }
    yield { cp: 0x8663 };
    const x2 = (M[0x19] << 1);
    vicW(0x08, x2 & 255);
    let msb = vic(0x10);
    msb = x2 > 255 ? msb | 0x10 : msb & 0xEF;
    vicW(0x10, msb);
    if ((M[0xA1] >> 1) !== 9) {
      M[0x7BFD] = 0; M[0x7FFD] = 0;
      return;
    }
    vicW(0x0B, (vic(0x09) - 0x15) & 255);
    vicW(0x0A, vic(0x08));
    const m = vic(0x10);
    vicW(0x10, m & 0x10 ? m | 0x20 : m & 0xDF);
  };

  // ---- the start: cold_start ($8009) and what it falls through to
  P.cold_start = function* () {
    P.sei();
    M[0x0318] = 0xE2; M[0x0319] = 0xFC;
    // the processor port: $06, then its direction $2F (the port keeps $00 and $01 as the game wrote them)
    M[0x01] = 0x06; M[0x00] = 0x2F;
    for (let x = 0; x < 256; x++) { io.write(0xD000 + x, 0); io.write(0xD400 + x, 0); io.write(0xDC00 + x, 0); }
    io.cia2Write(2, 0x3F);
    vicW(0x11, 0x3F & 7);
    io.cia2Write(0, 0x02);
    for (let x = 0xFE; x >= 1; x--) M[0x01 + x] = 0;
    yield { cp: 0x8046 };
    // PAL or NTSC: past line 255, back to 0, and then lines past 280 seen before 0 again
    while (vic(0x11) & 0x80) yield;
    while (!(vic(0x11) & 0x80)) yield;
    for (;;) {
      if (!(vic(0x11) & 0x80)) break;
      if (vic(0x12) >= 0x18) { M[0x0C] = (M[0x0C] + 1) & 255; break; }
      yield;
    }
    yield { cp: 0x805E };
    P.silence();
    vicW(0x16, 0x18);
    // colour RAM: 8 in $D7FF-$DBE7, from a pointer at $D7FF (so the first byte reaches the SID's
    // last mirrored register), a page and then $E9 bytes at a time
    M[0x0D] = 0xFF; M[0x0E] = 0xD7;
    for (let page = 3; page >= 0; page--) {
      const base = (M[0x0D] | M[0x0E] << 8);
      for (let y = page ? 0xFF : 0xE8; y >= 0; y--) P.wr(base + y, 8);
      M[0x0E] = (M[0x0E] + 1) & 255;
    }
    vicW(0x21, 0x08); vicW(0x22, 0x09); vicW(0x23, 0x06);
    for (let a = 0x4000; a < 0x7000; a++) M[a] = 0;
    M[0x0D] = 0; M[0x0E] = 0x70;
    for (let i = 0; i < 0x800; i++) M[0x7000 + i] = M[0xB3C1 + i];
    M[0x0E] = 0x78; M[0x0F] = 0xC1; M[0x10] = 0xBB;
    yield { cp: 0x80CE };
    P.unpack_sprites();
    yield { cp: 0x8170 };
    P.build_rows();
    yield { cp: 0x83E9 };
    yield* P.setup_sprites_and_irq();
  };
  // unpack_sprites ($80CE): the packed shapes into the video bank, each followed by its mirror
  P.unpack_sprites = function () {
    let slot = 0x4000, rec = 0xABCB, src = 0, last = 0;
    for (;;) {
      if (M[rec] === 0xFF) break;
      const off = M[rec], cnt = M[rec + 1];
      for (let i = 0; i < cnt; i++) M[slot + ((off + i) & 255)] = M[rec + 2 + i];
      P.count('unpackByte', cnt);
      rec += cnt + 2;
      src = slot;
      slot += 0x40;
      for (let y = 0; y < 0x3F; y += 3) {
        const out = [];
        for (let k = 0; k < 3; k++) {
          let v = M[src + y + k], r = 0;
          for (let j = 0; j < 4; j++) { r = (r << 2) | (v & 3); v >>= 2; }
          out.push(r);
        }
        M[slot + y] = out[2]; M[slot + y + 1] = out[1]; M[slot + y + 2] = out[0];
        last = out[2];
      }
      slot += 0x40;
      P.count('mirror');
    }
    // the scratch bytes as the code leaves them: the next slot and the end of the records, the
    // last shape's slot, the two counters run out, the byte shifted away and the last mirrored
    M[0x0D] = slot & 255; M[0x0E] = slot >> 8;
    M[0x0F] = rec & 255; M[0x10] = rec >> 8;
    M[0x11] = src & 255; M[0x12] = src >> 8;
    M[0x13] = 0xFF; M[0x14] = 0xFF; M[0x16] = 0; M[0x17] = last;
  };
  // build_rows ($8170): the score box, the base rows and the 64 row strips
  P.build_rows = function () {
    for (let x = 0x26; x >= 0; x--) M[0x5980 + x] = 0xFF;
    const fill = (a, v) => { for (let x = 0; x < 40; x++) M[a + x] = v; };
    fill(0x1000, 0); fill(0x1028, 2); fill(0x1050, 3); fill(0x1078, 1); fill(0x10A0, 1);
    M[0x10B3] = M[0x10B4] = 5;
    fill(0x10C8, 0);
    M[0x10DB] = 6; M[0x10DC] = 7;
    let c = 1;   // the carry: unpack_sprites ends on CMP #$FF, equal
    for (let x = 0; x < 0x40; x++) {
      M[0x0D] = M[0x82B1 + x]; M[0x0E] = M[0x82F1 + x];
      M[0x0F] = M[0x8231 + x]; M[0x10] = M[0x8271 + x];
      const src = M[0x0D] | M[0x0E] << 8, dst = M[0x0F] | M[0x10] << 8;
      for (let y = 0x27; y >= 0; y--) M[(dst + y) & 0xFFFF] = M[(src + y) & 0xFFFF];
      let e = M[0x8331 + x];
      if (e & 0x80) {
        M[0x11] = x;
        let k = (e & 0x3F) << 2;
        M[0x12] = 3;
        for (let y = 0; y < 4; y++, k++) M[(dst + y) & 0xFFFF] = M[0x8371 + k];
        M[0x12] = 0xFF;
        c = 0;
      }
      e = M[0x8331 + x];
      const s = (e & 0x7F) + 0x40 + c;
      if (s & 0x80) {
        M[0x11] = x;
        let k = (s & 0x3F) << 2;
        M[0x12] = 3;
        for (let y = 0x24; y < 0x28; y++, k++) M[(dst + y) & 0xFFFF] = M[0x83AD + k];
        M[0x12] = 0xFF;
      }
      c = 0;
    }
  };
  // setup_sprites_and_irq ($83E9): the sprites that stay put, the attract screen's start, the
  // voices' envelopes, the interrupt on, and the wait for line $F6 before the main loop
  P.setup_sprites_and_irq = function* () {
    vicW(0x02, 0x30); vicW(0x00, 0x60); vicW(0x04, 0x64);
    vicW(0x27, 1); vicW(0x28, 1); vicW(0x1D, 7);
    M[0x7BF8] = M[0x7FF8] = 0x80; M[0x7BF9] = M[0x7FF9] = 0x81;
    vicW(0x26, 9); vicW(0x25, 8); vicW(0x1C, 0xFC);
    vicW(0x2B, 5); vicW(0x2C, 6); vicW(0x06, 0xAC); vicW(0x2A, 0);
    P.init_vars(0x0F);
    yield { cp: 0x843B };
    sid(0x05, 0x28); sid(0x0C, 0x28); sid(0x13, 0x28);
    sid(0x06, 0x88); sid(0x0D, 0x88); sid(0x14, 0x88);
    sid(0x18, 0x0F);
    M[0x0314] = 0xBC; M[0x0315] = 0x9D;
    vicW(0x12, 0xF6);
    vicW(0x1A, 1);
    vic(0x19);
    vicW(0x19, 1);
    P.cli();
    while (0xF6 >= vic(0x12)) yield;
  };

  // ---- the pass
  // main_loop ($8478) to the end of main_body: one pass
  P.main_loop = function* () {
    yield { cp: 0x8478 };
    const ph = M[PHASE];
    if (!ph) { M[0x53] = M[FINE]; P.copy_block(); }
    else if (ph === 1) {
      let x = P.draw_top_row(P.buffer_of(M[NEXT]));
      do x = P.draw_next_row(x); while (x !== 0x0C);
      M[PHASE]++;
    } else if (ph === 2) {
      let x = 0x0C;
      do x = P.draw_next_row(x); while (x < 0x18);
      M[PHASE]++;
    } else if (ph === 3) {
      M[0x53] = M[FINE] & 0xFC;
      P.copy_block();
      M[0x53] = (M[0x53] + 1) & 255;
      P.copy_block();
      M[PHASE]++;
    } else {
      M[0x53] = (M[0x53] + 1) & 255;
      P.copy_block();
      M[0x53] = (M[0x53] + 1) & 255;
      P.copy_block();
      M[PHASE] = 0;
    }
    P.roll_credits();
    if (yield* P.read_stick()) { yield* P.main_body(); return; }
    // frame_tail ($85FF): the wait for line $50, the score, the music, the bands, the hits
    yield { cp: 0x85FF };
    while (0x50 >= vic(0x12)) yield;
    yield { cp: 0x8606 };
    P.draw_score();
    P.music_tick();
    yield { cp: 0x860C };
    yield* P.wait_frame();
    yield { cp: 0x860F };
    P.check_hits();
    M[0x44] = (M[0x44] + 1) & 255;
    yield* P.main_body();
  };
  // the whole program, from the game's first instruction
  P.main = function* () {
    yield* P.cold_start();
    for (;;) yield* P.main_loop();
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
