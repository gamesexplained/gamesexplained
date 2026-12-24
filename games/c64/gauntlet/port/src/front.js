// The title program (SPIC), a port of its own: the title picture and its tune, the credits, the
// controls page, and the glove that points at the number of players and at each one's hero. Its
// memory is laid out as that program leaves it, so it is a P apart from the game's, under the same
// conventions (core.js); its names are the front part's (GauntletFrontNames). It ends where it
// jumps to the game, with the heroes chosen in $CFFE and $CFFF.
(function (root) {
'use strict';
const GEN = new Set(`main title_start title_bars title_done credits_wait select_start players_loop choose_one choose_one_loop
  choose_other choose_two_loop challenge challenge_slide wait_frames wait_frame window_open window_close`.trim().split(/\s+/));
const CHECKPOINTS = [0x315A, 0x318D, 0x3152, 0x314A, 0x31CB, 0x320F, 0x3220, 0x3236, 0x323B, 0x3251, 0x332B, 0x3837, 0x34E2];
const SHARED = [[0x2000, 1]];
const START = 0x2800;

function makePort(M, io) {
const N = root.GauntletFrontNames, P = { M, GEN, CHECKPOINTS, SHARED };
P.N = {};
P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
const IO = Object.assign({}, io);
Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
  set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
P.inIrq = false;
P.R = a => (P.inIrq || !IO.irqByte ? M[a] : IO.irqByte(a));
P.W = (a, v) => { if (P.inIrq || !IO.store) M[a] = v; else IO.store(a, v & 255); };
P.sei = () => { if (IO.sei) IO.sei(); };
P.cli = () => { if (IO.cli) IO.cli(); };
P.tick = n => { if (IO.tick) IO.tick(n); };
P.timer = r => (IO.timer ? IO.timer(r) : IO.ciaRead(r));
// the disk's files by their place in the program's list of names, as arrays of bytes
P.disk = null;
root.GauntletMusic(P, N, 0xB0);

const cp = a => ({ cp: a });
const fire1 = () => (IO.ciaRead(1) & 0x10) === 0;  // joystick 1's button, or SPACE
const fire2 = () => (IO.ciaRead(0) & 0x10) === 0;

// ---- the interrupt: the title tune, once a frame
P.IRQS = { 0x2803: 'title_irq' };
P.title_irq = () => {
  P.inIrq = true;
  try {
    if ((IO.vicRead(0x19) & 0x81) !== 0x81) return;
    IO.vicWrite(0x19, 0x81);
    P.tick(92);
    P.music_play();
    IO.vicWrite(0x12, 2);
    M[N.irq_line] = 2;
  } finally { P.inIrq = false; }
};

// again: straight to the hero selection, which the disk never goes back to, for the page's button
P.main = function* (again = false) {
  if (again) {                                     // the screen and the font as the pages leave them
    IO.vicWrite(0x15, 0); IO.vicWrite(0x10, 0);
    IO.vicWrite(0x11, 0x0B); IO.vicWrite(0x16, 0x08);
    IO.vicWrite(0x20, 0); IO.vicWrite(0x21, 0);
    M[1] = 0x36;
    P.disk_load(7);
    gloveHome();
  } else {
    yield* P.title_start();
    yield* P.title_bars();
    yield* P.title_done();
    yield* P.credits_wait();
  }
  yield* P.select_start();
  yield* P.players_loop();
  yield* P.choose_one();
  yield* P.choose_one_loop();
  yield* P.choose_other();
  if (M[N.players_pointed] !== 1) yield* P.choose_two_loop();
  yield* P.challenge();
};

// ---- the title
const bitmapMode = () => {
  IO.vicWrite(0x16, IO.vicRead(0x16) | 0x10);
  IO.vicWrite(0x11, (IO.vicRead(0x11) & 0xEF) | 0x20);
  IO.cia2Write(2, IO.cia2Read(2) | 3);
  IO.cia2Write(0, (IO.cia2Read(0) & 0xFC) | 2);
  IO.vicWrite(0x18, 0x80);
};
P.disk_load = x => {
  const f = P.disk[x];
  if (!f) throw new Error('no file ' + x);
  M.set(f, M[N.disk_addresses + 2 * x] | M[N.disk_addresses + 2 * x + 1] << 8);
};
// A picture's colours to colour RAM, and its screen up to $6000, past the sprite pointers' place
const placePicture = () => {
  P.copy_up(0x6328, 0xD800, 1000);
  P.copy_down(0x6327, 0x63E7, 1000);
};
P.copy_up = (from, to, n) => {
  P.tick(40.2 * n | 0);
  for (let i = 0; i < n; i++) if (to + i >= 0xD800) IO.colourWrite(to + i - 0xD800, M[from + i]); else M[to + i] = M[from + i];
};
P.copy_down = (from, to, n) => {
  P.tick(42.2 * n | 0);
  for (let i = 0; i < n; i++) M[to - i] = M[from - i];
};
P.title_start = function* () {
  M[1] = 0x36;
  IO.vicWrite(0x20, 0); IO.vicWrite(0x21, 0);
  bitmapMode();
  for (const x of [1, 0, 4, 7]) P.disk_load(x);
  placePicture();
  for (let r = 11; r >= 0; r--) IO.vicWrite(r, M[N.logo_sprites + r]);
  IO.vicWrite(0x10, 0x20);
  for (let s = 5; s >= 0; s--) IO.vicWrite(0x27 + s, 0);
  for (let s = 5; s >= 0; s--) M[N.sprite_pointers + s] = 0x9D + s;
  for (const r of [0x17, 0x1D, 0x15]) IO.vicWrite(r, 0x3F);
  P.W(N.music_on, 0);
  P.music_init(0x1000);
  P.sei();
  M[0x0314] = 0x03; M[0x0315] = 0x28;
  IO.vicWrite(0x12, 2);
  IO.vicWrite(0x11, IO.vicRead(0x11) & 0x7F);
  IO.vicWrite(0x19, 1);
  IO.vicWrite(0x1A, 1 | IO.vicRead(0x1A));
  P.cli();
  yield cp(0x314A);
  P.display_on();
};
// Fifteen bars a frame, three lines each, down the six sprites that cover the logo
const BAR_SPRITES = [0x29, 0x2A, 0x2B, 0x2C, 0x27, 0x28];
P.title_bars = function* () {
  const C = N.bar_colours;
  for (;;) {
    yield cp(0x3152);
    while (!(IO.vicRead(0x11) & 0x80)) yield;
    for (let i = 0; i < 15; i++) {
      yield cp(0x315A);
      while (IO.vicRead(0x12) < M[N.bars_next]) yield;
      P.tick(16);
      for (const r of BAR_SPRITES) { IO.vicWrite(r, M[C + i]); P.tick(4); }
      M[N.bars_next] += 3;
    }
    while (IO.vicRead(0x12) < M[N.bars_next]) yield;
    yield cp(0x318D);
    M[N.bars_line]--;
    M[N.bars_next] = M[N.bars_line];
    if (M[N.bars_line] !== 0xBE) continue;
    M[N.bars_line] = M[N.bars_next] = 0xC1;
    const first = M[C];
    M.copyWithin(C, C + 1, C + 20);
    M[C + 19] = first;
    if (fire1() || !P.R(N.music_on)) return;       // the button, looked at every third frame, or the tune's end
  }
};
const gloveHome = () => {
  M[N.players_pointed] = 0xFF;
  M[N.glove_x] = M[N.glove_sprites] >> 1;
  M[N.glove_y] = M[N.glove_sprites + 1];
};
P.title_done = function* () {
  while (fire1()) yield;
  yield cp(0x31CB);
  P.display_off();
  gloveHome();
  IO.vicWrite(0x15, 0); IO.vicWrite(0x10, 0);
  IO.vicWrite(0x11, IO.vicRead(0x11) & 0x1F);
  IO.vicWrite(0x16, IO.vicRead(0x16) & 0xEF);
  IO.vicWrite(0x18, 0x8C);
  P.text_page(N.credits_page);
  yield cp(0x320F);                                // display_on writes back the raster's ninth bit, so when it runs counts
  P.display_on();
};
P.text_page = page => {
  for (let i = 0; i < 0x400; i++) IO.colourWrite(i, 0);
  P.tick(8200);
  for (let row = 0; row < 25; row++) {
    const from = page + 41 * row;
    for (let i = 39; i >= 0; i--) { IO.colourWrite(40 * row + i, M[from + 40]); M[N.text_screen + 40 * row + i] = M[from + i] - 0x20; }
    P.tick(1240);
  }
};
P.credits_wait = function* () {
  while (!fire1()) yield;
  while (fire1()) yield;
  yield cp(0x3220);
  P.display_off();
  P.text_page(N.controls_page);
  yield cp(0x3236);
  P.display_on();
  for (let i = 0; i < 100; i++) yield cp(0x323B);  // 1,285 cycles a turn, about seven frames
  while (!fire1()) yield;
  while (fire1()) yield;
  yield cp(0x3251);
};
P.display_off = () => IO.vicWrite(0x11, IO.vicRead(0x11) & 0xEF);
P.display_on = () => IO.vicWrite(0x11, IO.vicRead(0x11) | 0x10);

// ---- the hero selection
P.select_start = function* () {
  IO.sidWrite(0x18, 0);
  P.sei();
  P.W(N.music_on, 0);
  IO.vicWrite(0x1A, IO.vicRead(0x1A) & M[0xFE]);
  P.display_off();
  yield* P.wait_frames(3);
  bitmapMode();
  P.disk_load(2);
  P.disk_load(3);
  P.cli();                                         // the KERNAL's loading leaves them allowed
  IO.ciaWrite(0x0D, 0x7F);
  IO.cia2Write(0x0D, 0x7F);
  placePicture();
  for (let s = 0; s < 4; s++) M[N.sprite_pointers + s] = 0x9D + s;
  IO.vicWrite(0x1C, 0x0F);
  IO.vicWrite(0x17, 0); IO.vicWrite(0x1D, 0);
  for (let r = 7; r >= 0; r--) IO.vicWrite(r, M[N.glove_sprites + r]);
  for (let s = 0; s < 4; s++) IO.vicWrite(0x27 + s, 0);
  IO.vicWrite(0x25, 8); IO.vicWrite(0x26, 7);
  yield cp(0x332B);
  P.display_on();
  // the picture under the message window, five rows of 24 characters
  for (let r = 0; r < 5; r++) M.copyWithin(0x8000 + 0xC0 * r, 0x4B80 + 320 * r, 0x4B80 + 320 * r + 0xC0);
  P.tick(192 * 53);
  P.buffer_clear();
  P.window_text(N.str_one_or_two, 0x84D0);
  P.window_text(N.str_players, 0x8668);
  yield* P.wait_frames(30);
  yield* P.window_open();
  P.glove_bits(1);
  IO.vicWrite(0x15, 0x0F);
};
P.players_loop = function* () {
  do {
    yield* P.wait_frame();
    P.glove_stick(1);
    P.players_point();
  } while (M[N.players_pointed] === 0xFF || !fire1());
  IO.vicWrite(0x15, 0);
};
// The window closes, opens on a player's name for half a second and closes again
const announce = function* (who) {
  P.buffer_clear();
  P.window_text(who, 0x84D0);
  P.window_text(N.str_choose, 0x8668);
  yield* P.window_open();
  yield* P.wait_frames(25);
  yield* P.window_close();
  IO.vicWrite(0x15, 0x0F);
};
P.choose_one = function* () {
  yield* P.window_close();
  yield* announce(N.str_player_one);
};
P.choose_one_loop = function* () {
  do {
    yield* P.wait_frame();
    P.glove_stick(1);
    P.glove_quarter();
  } while (!fire1());
  M[0xCFFE] = M[N.quarter];
  IO.vicWrite(0x15, 0);
  yield* P.window_close();
};
P.choose_other = function* () {
  let hero;
  do hero = P.timer(4) & 3; while (hero === M[0xCFFE]);
  M[0xCFFF] = hero;
  if (M[N.players_pointed] !== 1) yield* announce(N.str_player_two);
};
P.choose_two_loop = function* () {
  do {
    yield* P.wait_frame();
    P.glove_stick(0);
    P.glove_quarter();
  } while (!fire2() || M[N.quarter] === M[0xCFFE]);
  M[0xCFFF] = M[N.quarter];
  IO.vicWrite(0x15, 0);
  yield* P.window_close();
};
P.challenge = function* () {
  IO.ciaWrite(0x0D, 0x7F); IO.cia2Write(0x0D, 0x7F);
  for (const r of [0x0E, 0x0F]) { IO.ciaWrite(r, 8); IO.cia2Write(r, 8); }
  IO.cia2Write(0x0D, 7);
  IO.ciaWrite(4, 0x25); IO.ciaWrite(5, 0x40);
  P.cli();
  M[1] = 0x37;
  P.window_text(N.str_challenge, 0x8400);
  yield* P.challenge_slide();
  yield* P.wait_frames(10);
  M[0xCFFD] = 0;
  M[0xBFFD] = 0;
  yield* P.wait_frames(10);
  P.disk_load(6);
  yield cp(0x34E2);
};
// The message comes up from under the picture, a pixel line every other frame
P.challenge_slide = function* () {
  for (let line = 0; line < 8; line++) {
    for (let x = 1; x < 0x51; x++) for (const a of [0x5EF0, 0x5EA0, 0x5E50, 0x5E00]) M[a + x - 1] = M[a + x];
    P.tick(80 * 48);
    for (let c = 0, y = 0; c < 40; c++, y = y + 8 & 255) {
      M[0x5E07 + y] = M[0x8400 + line + y];
      M[0x5E87 + y] = M[0x8480 + line + y];
    }
    P.tick(40 * 38);
    yield* P.wait_frames(2);
  }
};

// ---- waits
P.wait_frame = function* () {
  while (!(IO.vicRead(0x11) & 0x80)) yield;
  while (IO.vicRead(0x11) & 0x80) yield;
  while (IO.vicRead(0x12) <= 0xF0) yield;
  yield cp(0x3837);
};
P.wait_frames = function* (n) { while (n--) yield* P.wait_frame(); };

// ---- the message window: forty pixel lines of 24 characters, a line a frame
const line = (from, to) => {
  for (let c = 0; c < 24; c++) M[to + 8 * c] = M[from + 8 * c];
};
const addr = a => M[a] | M[a + 1] << 8;
P.window_open = function* () {
  for (let i = 0; i < 80; i += 2) { line(addr(N.buffer_lines + i), addr(N.window_lines + i)); yield* P.wait_frame(); }
};
P.window_close = function* () {
  for (let i = 78; i >= 0; i -= 2) { line(addr(N.kept_lines + i), addr(N.window_lines + i)); yield* P.wait_frame(); }
};
P.buffer_clear = () => { M.fill(0, 0x8400, 0x87C0); };
P.window_text = (text, to) => {
  let i = 0;
  for (; !(M[text + i] & 0x80); i++) {
    // the character's place as the game's shifts work it out
    const c = M[text + i] - 0x20 & 255, from = N.text_font + 8 * c;
    for (let y = 0; y < 8; y++) { M[to + y] = M[N.nibble_wide + (M[from + y] >> 4)]; M[to + 8 + y] = M[N.nibble_wide + (M[from + y] & 15)]; }
    to += 16;
  }
};
const invert = to => { for (let y = 0x2F; y >= 0; y--) M[to + y] ^= 0xFF; };
P.invert_one = () => invert(0x4CD0);
P.invert_two = () => invert(0x4D40);

// ---- the glove
P.players_point = () => {
  const x = M[N.glove_x], y = M[N.glove_y], was = M[N.players_pointed];
  let on = 0xFF;
  if (y >= 0x82 && y < 0x8A) on = x >= 0x34 && x < 0x4D ? 1 : x >= 0x6C && x < 0x85 ? 2 : 0xFF;
  if (on === was) return;
  M[N.players_pointed] = on;
  if (on === 1 || (on === 0xFF && was === 1)) P.invert_one();
  if (on === 2 || (on === 0xFF && was === 2)) P.invert_two();
};
P.glove_quarter = () => { M[N.quarter] = M[N.glove_x] < 0x5C ? (M[N.glove_y] < 0x92 ? 0 : 1) : M[N.glove_y] < 0x92 ? 3 : 2; };
P.glove_stick = port => {
  IO.ciaWrite(2, 0); IO.ciaWrite(3, 0);
  P.glove_bits(IO.ciaRead(port));
};
P.glove_bits = stick => {
  if (!(stick & 1)) P.glove_up();
  if (!(stick & 2)) P.glove_down();
  if (!(stick & 4)) P.glove_left();
  if (!(stick & 8)) P.glove_right();
};
P.glove_up = () => { if (M[N.glove_y] > 0x32) M[N.glove_y]--; P.glove_place_y(); };
P.glove_down = () => { if (M[N.glove_y] < 0xD4) M[N.glove_y]++; P.glove_place_y(); };
P.glove_right = () => { if (M[N.glove_x] !== 0x95) M[N.glove_x]++; P.glove_place_x(); };
P.glove_left = () => { if (M[N.glove_x] !== 0x0C) M[N.glove_x]--; P.glove_place_x(); };
P.glove_place_y = () => {
  const y = M[N.glove_y];
  [0, 5, 0x15, 0x1A].forEach((d, s) => IO.vicWrite(1 + 2 * s, y + d & 255));
};
P.glove_place_x = () => {
  let high = 0;
  [0, 0x0C, 4, 0x0E].forEach((d, s) => {
    const x = 2 * (M[N.glove_x] + d);
    IO.vicWrite(2 * s, x & 255);
    if (x > 255) high |= 1 << s;
  });
  M[N.quarter] = high;
  IO.vicWrite(0x10, high);
};
return P;
}
root.GauntletFront = { makePort, GEN, CHECKPOINTS, SHARED, START };
})(typeof window !== 'undefined' ? window : globalThis);
