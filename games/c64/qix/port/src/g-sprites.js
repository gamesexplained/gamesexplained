// The sprites: a round's opening, the marker's burst, the animation from the interrupt.
(function (root) {
'use strict';
root.QixGroups.sprites = function (P) {
  const M = P.M, io = P.io;
  P.sprite_colours_init = () => {
    for (let x = 7; x >= 0; x--) io.vicWrite(0x27 + x, 1);
    io.vicWrite(0x1C, 0);
    io.sidWrite(0x18, 0x4F);
    io.sidWrite(0x0E, 0x7F); io.sidWrite(0x0F, 0x7F); io.sidWrite(0x12, 0x80);   // the noise random_range reads
  };
  P.sprites_reset = function* () {
    M[0x0283] = 0;
    io.vicWrite(0x17, 0); io.vicWrite(0x1D, 0); io.vicWrite(0x1C, 0);
    yield* P.wait_bottom_sprites_off();
    for (let x = 7; x >= 0; x--) { io.vicWrite(x, 0); io.vicWrite(8 + x, 0); io.vicWrite(0x27 + x, 1); }
    [0x26, 0x22, 0x23, 0x22, 0x23, 0x22, 0x23].forEach((v, i) => P.store(0x07F9 + i, v));
    for (let i = 0; i < 3; i++) { M[0x15C9 + 2 * i] = 0x20; M[0x15CA + 2 * i] = 0x40; }
    P.marker_place();
  };
  P.sprites_off = () => {
    io.vicWrite(0x15, io.vicRead(0x15) & 0xF0);
    M[0x15C8] = 0x80;                               // the interrupt leaves the sprites and the stick alone
    for (let x = 7; x >= 0; x--) { io.vicWrite(x, 0); io.vicWrite(7 + x, 0); io.vicWrite(0x27 + x, 1); }
    io.vicWrite(0x10, io.vicRead(0x10) & 0xF0);
    io.vicWrite(0x17, 0x0F | io.vicRead(0x17));
    io.vicWrite(0x1D, 0x0F);
  };

  // ---- the burst: four big sprites out from the marker to the corners. A round opens with it played
  // backwards, from the record it leaves at $6000-$6CFF
  P.marker_burst = function* () {
    const x = M[0x31], y = M[0x32];
    for (let a = 0x75; a < 0x7D; a += 2) { M[a] = x; M[a + 1] = y; }
    P.sprites_off();
    M[0x07F8] = M[0x07FB] = 0x30; M[0x07F9] = M[0x07FA] = 0x38;
    M[0x7F] = 8; M[0x73] = 0; M[0x80] = 0x0F;
    for (;;) {
      yield { cp: 0xA7A7 };
      P.burst_frame();
      if (!(M[0x74] & 0x80)) { P.burst_delay(); io.vicWrite(0x15, io.vicRead(0x15) & 0xF0 | M[0x80]); }
      if (!(M[0x80] & 0x0F)) break;
      M[0x73]++;
    }
    P.cli();
  };
  P.burst_delay = () => {};
  const CORNER = [[0x75, 0x1579, 0x157A, -1, -1], [0x77, 0x157B, 0x157A, 1, -1], [0x79, 0x1579, 0x157C, -1, 1], [0x7B, 0x157B, 0x157C, 1, 1]];
  P.burst_frame = () => {
    CORNER.forEach(([at, lx, ly, dx, dy], i) => {
      if (M[at] !== M[lx] && M[at + 1] !== M[ly]) { M[at] += dx; M[at + 1] += dy; }
      P.burst_place(1 << i, M[at], M[at + 1]);
    });
    const n = M[0x73];
    for (let i = 0; i < 8; i++) M[0x6000 + i * 256 + n] = M[0x75 + i];
    for (let i = 0; i < 4; i++) M[0x6800 + i * 256 + n] = M[0x07F8 + i];
    M[0x6C00 + n] = M[0x80];
    M[0x7F]--;
    if (M[0x7F] & 0x80) { M[0x7F] = 8; for (let i = 3; i >= 0; i--) if (M[0x07F8 + i] !== 0x37 && M[0x07F8 + i] !== 0x3F) M[0x07F8 + i]++; }
  };
  P.burst_place = (n, x, y) => {
    const s = M[0x1585 + n];
    if (x === M[0x1579] || x === M[0x157B] || y === M[0x157A] || y === M[0x157C]) { M[0x80] &= M[0x157D + (s >> 1)]; return; }
    M[0x7D] = x; M[0x7E] = y;
    io.vicWrite(s, x * 2); io.vicWrite(s + 1, y + 0x1E);
    io.vicWrite(0x10, io.vicRead(0x10) & M[0x157D + (s >> 1)] | (x & 0x80 ? M[0x1581 + (s >> 1)] : 0));
    io.vicWrite(0x1C, 0);
  };
  P.burst_replay = function* () {
    for (;;) {
      yield { cp: 0xA709 };
      P.burst_replay_frame();
      if (!M[0x73]) break;
      M[0x73]--;
    }
    yield* P.wait_bottom_sprites_off();
  };
  P.burst_replay_frame = () => {
    const n = M[0x73];
    for (let i = 0; i < 4; i++) M[0x07F8 + i] = M[0x6800 + i * 256 + n];
    for (let i = 0; i < 4; i++) P.burst_place(1 << i, M[0x6000 + i * 512 + n], M[0x6100 + i * 512 + n]);
    io.vicWrite(0x15, io.vicRead(0x15) & 0xF0 | M[0x6C00 + n]);
  };
  P.round_intro = function* () {
    M[0x74] = 0x80;
    P.draw_status();
    yield* P.marker_burst();
    P.sprites_off();
    M[0x74] = 0;
    if (M[0x0202] & 0x80) M[0x026E]--;
    P.draw_status();
    M[0x0202] = 0;
    yield* P.burst_replay();
  };
  P.demo_round_intro = function* () {
    M[0x74] = 0x80;
    yield* P.marker_burst();
    P.sprites_off();
    M[0x74] = 0;
    M[0x0202] = 0;
    yield* P.burst_replay();
  };

  // ---- from the interrupt
  P.sprite_anim = () => {
    if (!(M[0x5D] & 0x80)) return;
    M[0x5D] = M[0x1568];
    M[0x159E]--;
    if (M[0x159E] & 0x80) M[0x159E] = 3;
    const c = M[0x15BD];
    io.vicWrite(0x25, M[0x15B7 + c]); io.vicWrite(0x26, M[0x15BA + c]);
    M[0x07F9] ^= 1;
    M[0x15BD]--;
    if (M[0x15BD] & 0x80) M[0x15BD] = 2;
    const f = M[0x159E] & 3;
    if (M[0xBE] & 0x80) {
      M[0x07FA] = M[0x15BF + f]; M[0x07FB] = M[0x15C3 + f];
      io.vicWrite(0x29, M[0x15B7 + M[0x15BD]]); io.vicWrite(0x2A, M[0x15BA + M[0x15BD]]);
    } else { M[0x07FA] = M[0x159F + f]; M[0x07FB] = M[0x15A7 + f]; }
    P.sprite_anim2();
  };
  P.sprite_anim2 = () => {
    const f = M[0x159E] & 3;
    if (M[0xBE] & 0x40) {
      M[0x07FE] = M[0x15BF + f]; M[0x07FF] = M[0x15C3 + f];
      io.vicWrite(0x2D, M[0x15B7 + M[0x15BD]]); io.vicWrite(0x2E, M[0x15BA + M[0x15BD]]);
    } else { M[0x07FE] = M[0x159F + f]; M[0x07FF] = M[0x15AB + f]; }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
