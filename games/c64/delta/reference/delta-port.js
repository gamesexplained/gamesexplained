// Delta: the game ported to JavaScript, for the demonstrations on its pages. Written by
// port/scripts/build-scenes.js from port/src and port/page/scene.js; change those.
/* port/src/core.js */
// Delta's port: P, the game's routines on the game's memory. Each group of routines is a file of its
// own that adds its functions to P (DeltaGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, self-modified operands
//   included. The variables have names in vars.js (DeltaVars); an address written out is one the
//   listing describes. $D000-$DFFF in P.M is the RAM under the chips, where the hazard rows keep
//   their tables; the chips are reached through P.io (kit/c64/lockstep.js lists its functions).
// - A routine is P.<its listing label>, a function of what the game hands it in registers (x, y, a)
//   that returns what its caller reads from them. The game goes from one step of a frame to the next
//   with a JMP; here the step returns the next one's call.
// - The enemies, shots, bombs and bullets, for which the game has a copy of its code each, share one
//   function that takes the number: enemy_move(1-7), move_enemy_shot(0-5), move_enemy_bomb(0-1),
//   bullet_move(0-6).
// - The whole game runs in the raster interrupt, one band of the screen after another
//   (irq_handler, g-bands.js). The main program only plays the sound, once a frame (P.main).
// - A routine whose writes to the video chip have to land on their line counts its own cycles with
//   P.tick as it goes (TIMED); the page charges every other one its measured time as it is called.
// - A byte the interrupt writes and the main program reads (IRQ_BYTES) is read there through
//   P.irqByte, and written through P.store.
(function (root) {
'use strict';
const G = root.DeltaGroups = root.DeltaGroups || {};
const GEN = new Set(['main']);
// the sound: requests the game makes, and what it looks at to choose the drone
const IRQ_BYTES = [0x117D, 0x0FFD, 0x0400, 0x0401, 0x0402, 0x07C0, 0x07C1, 0x07C5, 0x07C6, 0x07C7, 0x07C8, 0x07C9];
for (let x = 1; x < 8; x++) IRQ_BYTES.push(0x1070 + x, 0x1240 + x);
// where the main program stops: the raster has come to line $E4 ($17D0), and has gone past 255 ($17DA)
const CHECKPOINTS = [0x17D0, 0x17DA];
function makePort(M, io) {
  const P = { M, GEN, IRQ_BYTES, CHECKPOINTS, TIMED: new Set() };
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.cli = () => { if (IO.cli) IO.cli(); };
  // n cycles of the processor's time, in an interrupt handler: the page's clock moves on by them,
  // so that each write to a chip falls where the game's does. The lockstep has no use for them.
  P.tick = n => { if (IO.tick) IO.tick(n); };
  // a byte the video chip reads as soon as it is written, a sprite's pointer: the page notes when
  P.show = (a, v) => { if (IO.show) IO.show(a, v); M[a] = v; };
  P.timed = o => { for (const k of Object.keys(o)) { P[k] = o[k]; P.TIMED.add(k); } };
  P.rd = a => (a >= 0xD000 && a < 0xE000 ? IO.read(a) : M[a]);
  // a 16-bit pointer kept in two bytes, low first
  P.word = a => M[a] | M[a + 1] << 8;
  P.setWord = (a, v) => { M[a] = v & 255; M[a + 1] = (v >> 8) & 255; };
  P.fill = (a, b, v) => { for (; a <= b; a++) M[a] = v; };
  P.swap = (a, b) => { const v = M[a]; M[a] = M[b]; M[b] = v; };
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
root.DeltaPort = { makePort, GEN, IRQ_BYTES, CHECKPOINTS };
})(typeof window !== 'undefined' ? window : globalThis);
/* port/src/vars.js */
// The names the port gives the game's variables, by address. An enemy's variables are tables
// indexed by its slot, 1-7, so entry 0 is another variable's; SHIP_ marks sprite 0's entry.
(function (root) {
'use strict';
root.DeltaVars = Object.freeze({
  // zero page: a sprite's place, and the pointers its cell is worked out in
  CELL: 0x02, POS_X: 0x04, POS_Y: 0x05, POS_HI: 0x06, FROM_COL: 0x08, FROM_ROW: 0x09,
  XHI: 0x28, FRAME: 0x30, X: 0x38, Y: 0x40, COLOUR: 0x90,      // the eight sprites, the ship first
  TOUCH: 0x48,                                                 // sprites that touched, in the last band
  SHIP_CELL: 0x71, SHIP_COL: 0x8D, SHIP_ROW: 0x8E,
  ORBITER: 0x51, BEAM1: 0x53, BEAM2: 0x55, UP_SHOT: 0xA0, BACK_SHOT: 0xA2, DOWN_SHOT: 0xA4,
  RANDOM: 0x8F, ROW_SHAPES: 0xD4,
  TOP_X: 0xD8, LOW_X: 0xE0, SHOT_CELL: 0xE8, BOMB_CELL: 0xF4,
  // the raster bands: the handler and line each band sets for the next
  BAND: 0x1000, TOP_LINE: 0x1002, TOP_BAND: 0x1003, MID_LINE: 0x8B, MID_BAND: 0x8C, END_LINE: 0x12C2, END_BAND: 0x12C3,
  // the controls, 1 while held
  FIRE: 0x10FA, UP: 0x10FB, DOWN: 0x10FC, LEFT: 0x10FD, RIGHT: 0x10FE,
  // the title and the demonstration
  TITLE_PAGE: 0x0FA9, TITLE_STEP: 0x0FCC, PAGE_STATE: 0x0FE8, LAUNCH: 0x0FFE, OPTIONS_SHOWN: 0x0FFB,
  KEYBOARD: 0x0FFC, EFFECTS: 0x0FFD, TWO_PLAYERS: 0x12CA, KEY_LATCH: 0x10B7,
  DEMO: 0x0F78, DEMO_TICK: 0x0F76, DEMO_AT: 0x0F77,
  // the game as it stands
  IN_STAGE: 0x0FA8, STAGE: 0x107D, CREDITS: 0x107C, LIVES: 0x12CB, OTHER_LIVES: 0x1228, PLAYER: 0x11AB,
  SCORE: 0x11C0, PENDING: 0x11D0, LOOPS: 0x9FF0, PAUSED: 0x9FEE, PAUSE_LATCH: 0x9FEF, GAME_OVER: 0x43C6,
  PLAYING: 0x11AE,                                             // the small ship in the panel spins
  // the steps a frame takes: each 0 when it has nothing to do
  STAGE_START: 0x107F, DEATH: 0x107E, RESTART: 0x12C8, CLEARED: 0x129B, SHIP_HIT: 0x1087, NAME_ENTRY: 0x1148, NAME_SETUP: 0x1081,
  TIMER: 0x1149, TIMER_HI: 0x114A, KEEP_ROWS: 0x1080, HIDE_ICONS: 0x1112, FRAME_HOLD: 0x12CC,
  // colours fading in and out: each 1 while its fade is under way
  FADE_OUT: 0x112A, FADE_IN: 0x112E, FADE_ROWS: 0x112C, TITLE_OUT: 0x0FCD, TITLE_IN: 0x0FCE, CHAIN: 0x1119, NOT_BLACK: 0x1118,
  MULTI1: 0x1082, MULTI2: 0x1083, ROW_COLOURS: 0x10E0,
  // the banner drawn into eight sprites
  DRAW_BANNER: 0x116D, BANNER_COL: 0x116E, BANNER_AT: 0x11A7, BANNER_LINES: 0x11A0, BANNER_HOLD: 0x11A8, LINE_SHIFT: 0x12C4,
  // the ship
  MOVE_UP: 0x1100, MOVE_DOWN: 0x1101, SPEED: 0x1104, FIRE_LATCH: 0x1108, FIRE_WAIT: 0x1109, SHOTS_LEFT: 0x110A,
  LASER_ON: 0x110B, LASER_COL: 0x110E, BURST: 0x1113, UP_LEFT: 0x1114, BACK_LEFT: 0x1115, DOWN_AT: 0x1116,
  BEAM_ON: 0x12CF, BEAM_COL: 0x12D1, ORBIT: 0x10D8, ORBIT_COL: 0x10B8, ORBIT_ROW: 0x10C0, ORBIT_AT: 0x12CE,
  SHIELD_WAIT: 0x12FC, SHIELD_LEFT: 0x12C0,
  // the icons: what is owned, by icon 1-7 less one, and how each is running out
  OWNED: 0x0F00, ICON_ALT: 0x0F1C, BLINKS: 0x0F23, BLINK_ICON: 0x0F24, BLINK_TICK: 0x0F25, ICON_FRAME: 0x1188, ICON_COLOUR: 0x1190,
  SHOP: 0x1288, BOUGHT: 0x12F7, PRICE: 0x12F8, PAYING: 0x12F9, SHOP_LAST: 0x12FA, CHANGE: 0x12FB,
  // the attack wave
  SLOWED: 0x107B, WAVE: 0x129A, WAVE_SAVED: 0x12C9, WAVE_NOW: 0x12DC, WAVE_WAIT: 0x114B, GROUP: 0x12DE, NEXT_GROUP: 0x12F2, SAVED_GROUP: 0x12F5,
  GONE: 0x128C, TO_COME: 0x128D, SPAWNER: 0x128E, SPAWNED: 0x128F, MEMBER: 0x129C, SPAWN_WAIT: 0x1290, NEED: 0x1299, WHOLE_WAVE: 0x1298,
  EARNS: 0x1289, COSTS: 0x128A, ESCAPED: 0x128B, WAVE_TIME: 0x129E, ANY_HIT: 0x129D, GROUP_SIZE: 0x43F7,
  // an enemy, by its slot
  ALIVE: 0x11E0, DX: 0x11E8, DY: 0x11F0, CAN_AIM: 0x1200, FINAL: 0x1208, FLIP_Y: 0x1210, CHANGES: 0x1218, TOUCHED: 0x1220, STEP_LEFT: 0x1238,
  HITS_LEFT: 0x1240, DELAY: 0x1248, PATH: 0x1250, PATH_HI: 0x1258, MOVES: 0x1260, MOVES_HI: 0x1268, NEW_LEG: 0x1270, STEP_TIME: 0x1278, POINTS: 0x1280, FLIP_X: 0x1290,
  SHAPE: 0x12A0, EXPLODING: 0x12A8, LEG_DONE: 0x12B0, ENTERING: 0x12B8, FIRE_COUNT: 0x12E0, MAY_FIRE: 0x12E8, SHOT: 0x1070,
  ANIM_AT: 0x11B0, ANIM_FROM: 0x11B8,
  // enemy fire: shots along the rows, bombs that steer, bullets
  SHOT_ON: 0x10AA, SHOT_POS: 0x10A0, SHOT_DX: 0x10E6, SHOT_COL: 0x10EE, BOMB_ON: 0x10A8, BOMB_Y: 0x10A6, BOMB_POS: 0x10B0, BOMB_DX: 0x10EC, BOMB_COL: 0x10F4, BOMB_DY: 0x10F6, BOMB_ROW: 0x10F8,
  BULLET_ON: 0x10D9, BULLET_DX: 0x10B9, BULLET_DY: 0x10C1, BULLET_COL: 0x10C9, BULLET_ROW: 0x10D1, BULLET_CELL: 0x1A,
  SHOTS: 0x0F70, BOMBS: 0x0F71, BULLETS: 0x0F72, IN_FLIGHT: 0x0F73, BUDGET: 0x0F74, FIRE_KIND: 0x0F4D, FIRE_SLOT: 0x12DA, FIRE_RATE: 0x12DB, AIM_X: 0x12DD, AIM_Y: 0x12F4,
  // the hazard rows at the top and bottom of the screen
  ROWS: 0x1084, ROWS_WANTED: 0x12C1, TOP_ON: 0x1090, LOW_ON: 0x1098, TOP_HI: 0x1078, LOW_HI: 0x1079, SPR_HI: 0x107A, LOW_Y: 0x103D,
  TOP_AT: 0x1038, LOW_AT: 0x1039, TOP_RUNS: 0x103A, LOW_RUNS: 0x103B, ROWS_ENDING: 0x103C, ROW_PAGE: 0x20C7, TOP_SPEED: 0x2415, LOW_SPEED: 0x24D3,
  // the sound
  TUNE: 0x117D, SFX: 0x0400, SFX_QUEUE: 0x07C0,
});
})(typeof window !== 'undefined' ? window : globalThis);
/* port/src/g-bands.js */
// The raster bands: the interrupt handler, the band it runs, and the sprites each puts on the lines
// below it. A frame of play goes: the panel ($19E0), the ship and enemies ($1888), a hazard row at
// the top, the enemies again under it, a row at the bottom, the icons ($18D0).
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.bands = function (P) {
const V = root.DeltaVars, { M, io, tick } = P;
// a write to the video chip, or to a sprite's pointer, c cycles after the last
const vic = (r, v, c) => { tick(c); io.vicWrite(r, v & 255); };
const ptr = (n, v, c) => { tick(c); P.show(0x47F8 + n, v); };
const next = (line, band) => { io.vicWrite(0x12, line); M[V.BAND] = band; };
// the count-down the game waits for the beam in: LDX #n, DEX, BNE
const spin = n => tick(5 * n + 1);
const exit = () => P.irq_exit();
// the band pointer's low byte, and the routine there
const BANDS = {
  0x0E: 'irq_band_top', 0x2A: 'irq_band_182a', 0x37: 'irq_band_1837', 0x44: 'irq_band_1844', 0x51: 'irq_band_1851', 0x5E: 'irq_title_band_a',
  0x61: 'irq_title_band_b', 0x64: 'irq_band_09e7', 0x67: 'irq_band_1837', 0x74: 'irq_band_1874', 0x88: 'irq_band_first', 0xA0: 'irq_band_frame_top',
  0xA3: 'irq_title_bottom', 0xA6: 'irq_title_top', 0xA9: 'irq_title_1c80', 0xAC: 'irq_band_0a80', 0xC5: 'irq_title_band_c', 0xC8: 'irq_band_1940',
  0xCB: 'irq_band_1960', 0xD0: 'irq_band_bottom', 0xEB: 'irq_band_1980',
};
P.BANDS = BANDS;
P.timed({
irq_handler() {
  vic(0x19, 1, 26);
  tick(8);
  const name = BANDS[M[V.BAND]];
  if (M[V.BAND + 1] !== 0x18 || !name) throw new Error('no band at $' + P.word(V.BAND).toString(16));
  return P[name]();
},
irq_exit() { tick(25); },
irq_band_first() { vic(0x16, 7, 6); tick(3); return P.irq_band_top(); },
irq_band_top() {
  vic(0x11, 0x5C, 6); tick(8); io.vicWrite(0x12, M[V.TOP_LINE]); tick(8); M[V.BAND] = M[V.TOP_BAND];
  tick(10);
  return M[V.ROWS] ? P.mux_upper_row_32() : P.mux_upper_ships();
},
irq_band_182a() { tick(12); next(0x5B, 0x37); tick(3); return P.irq_top_row(); },
irq_band_1837() { tick(14); next(M[V.MID_LINE], M[V.MID_BAND]); tick(3); tick(4); M[0x1117] = io.vicRead(0x1E); tick(7); return P.mux_upper_rest(); },
irq_band_1844() { tick(12); next(0xDE, 0x51); tick(3); return P.irq_collide_2440(); },
irq_band_1851() { tick(12); next(0xF3, 0xD0); tick(3); return P.irq_bottom_row(); },
irq_band_1874() { tick(12); next(0xF3, 0xD0); return P.irq_collide_2440(); },
irq_collide_2440() { tick(4); M[V.TOUCH] = io.vicRead(0x1E); tick(6); return P.mux_lower_row(); },
irq_band_bottom() {
  tick(12); next(0xF9, 0xA0);
  tick(4); M[0x112B] = io.vicRead(0x1E); tick(10);
  P.bottom_icons_setup();
  tick(7);
  if (M[V.ROWS]) return exit();
  M[V.TOUCH] = M[0x112B]; M[0x1117] = 0; M[0x112B] = 0;
  tick(17);
  return exit();
},
bottom_icons_setup() { vic(0x16, 0x17, 6); tick(6); P.icons_sprites_set(); vic(0x10, 0xC0, 6); tick(6); },
irq_icons_after() { vic(0x10, 0xC0, 6); tick(12); P.icons_sprites_set(); P.icons_colours_set(); return exit(); },
irq_band_frame_top() { vic(0x11, 0x40, 6); tick(12); next(0x2D, 0x88); tick(6); P.enemy_fire_setup(); tick(3); return P.pause_check(); },
// The bands of the banner between stages: each line of it shifted to its middle
irq_band_1940() {
  tick(4);
  for (let x = 4; x; x--) { vic(2 * x - 2, M[0x1137 + x] + M[V.LINE_SHIFT + 1], 15); tick(9); }
  tick(12); next(0x86, 0xCB); return exit();
},
irq_band_1960() {
  tick(4);
  for (let x = 4; x; x--) { vic(2 * x + 6, M[0x113B + x] + M[V.LINE_SHIFT + 2], 15); tick(9); }
  tick(12); next(0x93, 0xEB); return exit();
},
irq_band_1980() {
  tick(6);
  for (let x = 4; x; x--) { vic(2 * x + 6, M[0x113B + x] + M[V.LINE_SHIFT + 3], 15); tick(9); }
  tick(16); next(M[V.END_LINE], M[V.END_BAND]); tick(12);
  if (!M[V.NAME_ENTRY]) P.hazard_frames_step();
  return exit();
},
// ---- the sprites of play
mux_upper_ships() { tick(6); P.mux_sprite0_ship(); return P.mux_upper_rest(); },
mux_sprite0_ship() {
  vic(0, M[V.X], 7); vic(1, M[V.Y], 7); ptr(0, M[V.FRAME], 7); vic(0x27, M[V.COLOUR], 7);
  M[V.TOP_HI] = M[V.TOP_HI] & 0xFE | M[V.XHI]; M[V.LOW_HI] = M[V.LOW_HI] & 0xFE | M[V.XHI];
  tick(32);
},
mux_upper_rest() {
  vic(0x10, M[V.SPR_HI], 8); vic(0x25, M[V.MULTI1], 8); vic(0x26, M[V.MULTI2], 8); tick(4);
  for (let x = 7; x; x--) { ptr(x, M[V.FRAME + x], 9); vic(2 * x, M[V.X + x], 9); vic(2 * x + 1, M[V.Y + x], 9); vic(0x27 + x, M[V.COLOUR + x], 9); tick(9); }
  tick(6);
  P.colour_cycle_step(); tick(3);
  return P.play_colours_set();
},
play_colours_set() { for (let i = 0; i < 4; i++) vic(0x21 + i, M[0x12D6 + i], 8); tick(3); return P.panel_ship_spin(); },
mux_upper_row_32() {
  tick(6); P.mux_sprite0_ship();
  rowSprites(0x32, 0xB7, V.TOP_X, V.TOP_HI);
  rowScroll(V.TOP_ON, V.TOP_X, V.TOP_HI, V.TOP_SPEED);
  tick(3); return exit();
},
mux_lower_row() {
  rowSprites(M[V.LOW_Y], 0xC5, V.LOW_X, V.LOW_HI);
  rowScroll(V.LOW_ON, V.LOW_X, V.LOW_HI, V.LOW_SPEED);
  tick(12);
  if (!M[V.ROWS]) return exit();
  return M[V.ROWS] === 2 ? P.icons_unless_1112() : P.hazards_unless_paused();
},
// Halfway down a row the same seven sprites start again with the lower half's frames
irq_top_row() { rowHalf(0x47, 0xBE); return P.top_row_tail(); },
irq_bottom_row() { rowHalf(0xE0, 0xCC); return P.bottom_row_tail(); },
irq_panel_sprites() {
  const F = [0x95, 0x96, 0x99, M[0x2A06], 0x97, 0x98, 0x9A, M[0x2A19]];
  F.forEach((v, n) => ptr(n, v, 6));
  tick(2);
  for (let n = 0; n < 8; n++) vic(2 * n + 1, 0x16, 4);
  for (const [r, v, c] of [[0, 0x1F, 6], [12, 0x25, 6], [2, 0x37, 6], [14, 0x37, 4], [4, 0x55, 6], [6, 0x67, 6], [8, 0xEF, 6], [10, 7, 6], [0x10, 0xE0, 6]]) vic(r, v, c);
  tick(2);
  for (let n = 0; n < 8; n++) vic(0x27 + n, 0x0E, 4);
  tick(3); return P.name_setup_unless_paused();
},
icons_sprites_set() {
  for (let n = 0; n < 8; n++) ptr(n, M[V.ICON_FRAME + n], 8);
  tick(2);
  for (let n = 0; n < 8; n++) vic(2 * n + 1, M[0x36EE], 4);
  [0x1F, 0x47, 0x6F, 0x97, 0xBF, 0xE7, 0x0F, 0x37].forEach((v, n) => vic(2 * n, v, 6));
  tick(6);
},
icons_colours_set() {
  for (let n = 0; n < 8; n++) vic(0x27 + n, M[V.ICON_COLOUR + n], 8);
  vic(0x25, M[0x1000 | M[0x3765]], 8); vic(0x26, M[M[0x376B] | M[0x376C] << 8], 8);
  tick(6);
},
// ---- the title's bands; page 0 is the logo, 1 the high scores, 2 the demonstration
irq_band_09e7() {
  tick(12); next(0x77, 0x5E); tick(4);
  if (M[0x117F]) {
    P.sprites_clear_xy(); M[V.XHI] = 0; M[V.X] = 0;
    next(0xE8, 0xA3); tick(26); return exit();
  }
  tick(8);
  if (M[V.TITLE_PAGE] === 0) {
    M[V.SPR_HI] = 0; tick(6);
    for (let x = 0; x < 8; x++) { M[V.X + x] = M[0x0FB0 + x]; M[V.Y + x] = M[0x0FB8 + x]; M[V.FRAME + x] = x + 0x30; }
    tick(8 * 31); return exit();
  }
  if (M[V.TITLE_PAGE] === 1) {
    M[V.SPR_HI] = 0x80; tick(12);
    for (let x = 0; x < 8; x++) { M[V.X + x] = M[0x0FC0 + x]; M[V.Y + x] = 0x5B; M[V.FRAME + x] = x; }
    tick(8 * 25); spin(0xBE); tick(4);
    for (let n = 7; n >= 0; n--) { ptr(n, 0x9B, 5); tick(5); }
    return exit();
  }
  tick(10);
  if (!M[V.FRAME_HOLD]) P.wave_spawn_step();
  P.enemy_anim_step();
  return P.demo_ship_move();
},
irq_title_band_a() {
  tick(12); next(0xAA, 0x61); tick(7);
  const page = M[V.TITLE_PAGE];
  if (page === 0) return P.title_logo_pairs();
  if (page === 1) {
    tick(8);
    for (let n = 7; n >= 0; n--) { vic(2 * n + 1, 0x7B, 7); vic(0x27 + n, M[0x0FAD], 9); tick(9); }
    vic(0x26, M[0x0FAE], 8); spin(0x4C);
    for (let n = 0; n < 8; n++) ptr(n, n, n ? 6 : 4);
    return exit();
  }
  spin(0x30); tick(8);
  for (let n = 7; n >= 0; n--) { vic(2 * n + 1, 0x90, 7); vic(2 * n, M[0x0FD0 + n], 9); vic(0x27 + n, M[0x0FAD], 9); ptr(n, n, 7); tick(9); }
  vic(0x10, 0, 6); vic(0x26, M[0x0FAE], 8); tick(3);
  return P.title_icon_collisions();
},
title_logo_pairs() {
  ptr(1, 0x3B, 9); ptr(0, 0x3A, 6);
  vic(3 - 2, 0x7B, 8); vic(3, 0x7B, 4); vic(0, 0xCF, 6); vic(2, 0xE7, 6); vic(7, 0x7B, 8); vic(9, 0x7B, 4);
  spin(0x18); ptr(3, 0x38, 4); ptr(4, 0x39, 4);
  tick(12); next(0x8B, 0xAC); return exit();
},
irq_band_0a80() {
  tick(12); next(0xAA, 0x61); vic(4, 0x57, 6); vic(10, 0xFF, 6); tick(4);
  for (let n = 7; n >= 0; n--) { vic(2 * n + 1, 0x90, 5); tick(7); }
  tick(24);
  [2, 6, 7, 3, 4, 0, 1, 5].forEach((n, i) => ptr(n, 0x3C + i, i < 3 ? 4 : 6));
  return exit();
},
irq_title_band_b() {
  tick(12); next(0xCC, 0xC5); tick(7);
  const page = M[V.TITLE_PAGE];
  if (page === 1) {
    tick(8);
    for (let n = 7; n >= 0; n--) { vic(2 * n + 1, 0xB0, 7); vic(0x27 + n, M[0x0FC8], 9); ptr(n, 0x28 + n, 11); tick(9); }
    vic(0x26, M[0x0FC9], 8); spin(0x4C); tick(8);
    for (let n = 7; n >= 0; n--) { ptr(n, 0x9B, 5); tick(5); }
    return exit();
  }
  if (page) { M[0x36EE] = 0xB4; tick(14); return P.irq_icons_after(); }
  vic(1, 0xB8, 6); vic(0, 0xAB, 6); ptr(0, 4, 6); tick(4);
  for (let n = 3; n >= 0; n--) { vic(2 * n + 3, 0xC3, 7); vic(2 * n + 2, M[0x0FD2 + n] + 6, 13); ptr(n + 1, n, 7); vic(0x28 + n, M[0x0FAD], 9); tick(9); }
  vic(0x27, M[0x0FAD], 4); vic(0x26, M[0x0FAE], 8);
  return exit();
},
irq_set_four_x() { tick(4); for (let n = 3; n >= 0; n--) { vic(2 * n + 2, M[0x0FD2 + n], 9); tick(9); } return exit(); },
irq_title_band_c() {
  tick(12); next(0xE8, 0xA3); tick(7);
  const page = M[V.TITLE_PAGE];
  if (page === 0) return P.irq_set_four_x();
  if (page === 1) {
    tick(8);
    for (let n = 7; n >= 0; n--) { vic(2 * n + 1, 0xD0, 7); vic(0x27 + n, M[0x0FCA], 9); tick(9); }
    vic(0x26, M[0x0FCB], 8); spin(0x46);
    for (let n = 0; n < 8; n++) ptr(n, 0x28 + n, 6);
    return exit();
  }
  tick(8);
  for (let n = 1; n >= 0; n--) { vic(2 * n + 1, 0xD4, 7); vic(2 * n, M[0x0FD3 + n], 9); vic(0x27 + n, M[0x0FC8], 9); tick(9); }
  vic(0x10, 0, 6); vic(0x26, M[0x0FC9], 8);
  M[0x0FAC] = (M[0x0FAC] + 1) % 0x20;
  const on = M[0x0FAC] & 0x10;                                 // the prompt blinks
  tick(24); ptr(0, on ? 0x28 : 0x9B, 4); ptr(1, on ? 0x29 : 0x9B, 4);
  return exit();
},
irq_title_bottom() {
  tick(12); next(0xF9, 0xA6); tick(4);
  for (let n = 7; n >= 0; n--) { vic(2 * n + 1, 0xFC, 7); vic(2 * n, M[0x0FD8 + n], 9); vic(0x27 + n, 0x0F, 7); ptr(n, n + 8, 11); tick(9); }
  vic(0x10, 0, 6); vic(0x25, 1, 6); vic(0x26, 0x0C, 6); tick(3);
  return P.irq_title_keys();
},
irq_title_top() {
  vic(0x11, 0x40, 6); tick(12); next(0x1F, 0xA9); tick(2); spin(0x71); tick(4);
  for (let n = 7; n >= 0; n--) { ptr(n, 0x9B, 5); tick(5); }
  tick(3);
  for (let n = 7; n >= 0; n--) { vic(2 * n + 1, M[0x43C8 + n], 9); vic(2 * n, M[0x0FE0 + n], 9); tick(9); }
  tick(6); P.stars_update(); tick(6);
  if (M[V.OPTIONS_SHOWN]) { ptr(5, M[0x43C0 + M[V.TWO_PLAYERS]], 12); ptr(6, M[0x43C2 + M[V.KEYBOARD]], 12); ptr(7, M[0x43C4 + M[V.EFFECTS]], 12); }
  tick(9);
  const step = M[V.LAUNCH];
  if (step === 0) return P.title_picture_step();
  if (step !== 1) return P.interlude_game_start(step);
  M[V.FADE_OUT] = 1; M[V.TITLE_OUT] = 1; M[V.DRAW_BANNER] = 0; M[V.FADE_IN] = 0; M[V.TITLE_IN] = 0; M[V.TITLE_STEP] = 0; M[V.LAUNCH]++;
  tick(36);
  return P.game_start_scores();
},
irq_title_1c80() { tick(12); next(0x2E, 0x0E); tick(2); for (let n = 4; n >= 0; n--) { ptr(n, n + 8, 7); tick(7); } return exit(); },
});
P.TIMED.add('rows');
// seven sprites of a hazard row: line, frames from the table before `frames`, places and high bits
function rowSprites(line, frames, xs, hi) {
  vic(0x25, M[V.ROW_COLOURS], 8); vic(0x26, M[V.ROW_COLOURS + 1], 8); tick(4);
  for (let x = 1; x < 8; x++) vic(2 * x + 1, line, 4);
  for (let x = 1; x < 8; x++) ptr(x, M[frames + x], 7);
  for (let x = 1; x < 8; x++) vic(2 * x, M[xs + x], 7);
  vic(0x10, M[hi], 8); tick(4);
  for (let x = 1; x < 8; x++) vic(0x27 + x, M[V.ROW_COLOURS + 2], 4);
  tick(2);
}
// the row's hazards, moved left; one that leaves the screen frees its sprite
function rowScroll(on, xs, hi, speed) {
  for (let x = 7; x; x--) {
    tick(11);
    if (!M[on + x]) continue;
    const v = M[xs + x] - M[speed];
    M[xs + x] = v; tick(13);
    if (v >= 0) continue;
    tick(18);
    if (M[hi] & M[0x1088 + x]) M[hi] ^= M[0x1088 + x];
    else { M[xs + x] = 0; M[on + x] = 0; }
  }
}
function rowHalf(line, frames) {
  tick(6); for (let x = 1; x < 8; x++) vic(2 * x + 1, line, 4);
  tick(9);
  for (let x = 1; x < 8; x++) ptr(x, M[frames + x], x < 4 ? 4 : 7);
  tick(3);
}
// ---- what follows a band's sprites
P.xhigh_rebuild = () => {
  let v = 0;
  for (let x = 0; x < 8; x++) if (M[V.XHI + x]) v |= M[0x1088 + x];
  M[V.SPR_HI] = v;
  return exit();
};
P.top_row_tail = () => { if (M[V.ROWS] === 2) P.wave_tail_9480(); return exit(); };
P.bottom_row_tail = () => { P.score_add_pending(); return P.hazards_unless_paused(); };
P.hazards_unless_paused = () => (M[V.PAUSED] ? exit() : P.hazard_rows_step());
P.fades_unless_paused = () => (M[V.PAUSED] ? exit() : P.fades_step());
P.name_setup_unless_paused = () => (M[V.PAUSED] ? exit() : P.name_entry_setup_step());
P.icons_unless_1112 = () => (M[V.HIDE_ICONS] ? P.xhigh_rebuild() : P.icons_unless_paused());
P.icons_unless_paused = () => (M[V.PAUSED] ? P.xhigh_rebuild() : P.icon_blink());
// Common end of a frame's steps
P.play_frame_tail = () => {
  if (M[V.IN_STAGE]) {
    if (M[V.ROWS] === 2) return exit();
    if (M[V.PLAYING]) P.score_add_pending();
    P.wave_tail_9480();
  }
  return P.xhigh_rebuild();
};
P.sprites_clear_xy = () => { P.fill(V.XHI + 1, V.XHI + 7, 0); P.fill(V.X + 1, V.X + 7, 0); M[V.SPR_HI] = 0; };
P.sprites_from_template = () => {
  for (let x = 0; x < 8; x++) {
    M[V.FRAME + x] = M[0x1130 + x]; M[V.X + x] = M[0x1138 + x] + M[V.LINE_SHIFT]; M[V.Y + x] = M[0x1140 + x];
    M[V.XHI + x] = 0; M[V.COLOUR + x] = 0;
  }
  M[V.SPR_HI] = 0; M[V.MULTI1] = 0; M[V.MULTI2] = 0;
};
};
})(typeof window !== 'undefined' ? window : globalThis);
/* port/src/g-enemies.js */
// The attack waves: enemies spawned from the stage's list, flown along their paths, shot and
// shooting. An enemy's slot, x, is 1-7.
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.enemies = function (P) {
const V = root.DeltaVars, { M } = P;
P.wave_or_scenery = () => (M[V.IN_STAGE] ? P.wave_step() : P.enemies_hit_by_weapons());
P.wave_step = () => {
  if (!M[V.FRAME_HOLD]) { M[V.SLOWED] = M[V.OWNED + 5] ? M[0x0F2F] : 0; P.wave_spawn_step(); }
  P.enemy_anim_step();
  if (!M[V.SHIP_HIT] && (M[0x1117] | M[0x112B]) & 1) M[V.SHIP_HIT] = 1;
  return P.shield_step();
};
// ---- the wave list: which group comes next, and when
P.wave_spawn_step = () => {
  if (M[V.SLOWED]) return P.enemies_wave_timers();
  const type = M[V.SPAWNER];
  if (type) {
    M[0x43F3] = M[0x9F20 + type]; M[0x43F4] = M[0x9F21 + type];
    if (P.word(0x43F3) !== 0x908F) throw new Error('no wave type ' + type);
    return P.wave_type_1();
  }
  if (M[V.TO_COME]) return P.wave_spawn_free_slot();
  if (M[V.WAVE_WAIT] && M[V.WAVE] !== M[V.WAVE_SAVED] && --M[V.WAVE_WAIT]) return P.enemies_wave_timers();
  if (M[V.WHOLE_WAVE] ? M[V.GONE] !== 7 : M[V.GONE] < M[V.NEED]) return P.enemies_wave_timers();
  M[V.TO_COME] = M[V.NEED]; M[V.SPAWNED] = 0; M[V.MEMBER] = 0; M[V.WAVE_TIME] = 0;
  M[V.GROUP] = M[V.NEXT_GROUP]; M[V.GROUP + 1] = M[V.NEXT_GROUP + 1];
  const y = M[V.WAVE] = M[V.WAVE] + 1;
  const at = M[P.word(0x8089) + (y + 1 & 255)] * 8 + 0xAB00;   // the group after this one: its size is wanted now
  P.setWord(0x08, at); P.setWord(V.NEXT_GROUP, at);
  M[V.NEED] = M[P.word(0x08) + 3] & 7;
  if (!M[V.ESCAPED]) {
    if (M[V.EARNS]) M[V.CREDITS]++;
    else if (M[V.COSTS] && M[V.CREDITS]) return P.credit_lose(M[V.CREDITS] - 1);
  }
  return P.enemies_wave_timers();
};
P.wave_type_1 = () => {
  if (M[V.SPAWN_WAIT]) M[V.SPAWN_WAIT]--;
  if (M[V.GONE]) {
    if (M[V.MEMBER] === 7) M[V.MEMBER] = 0;
    if ((M[V.SPAWNED] + 1 & 255) === M[0x90AE]) M[V.SPAWNER] = 0;
    else { M[V.SPAWNED]++; M[V.TO_COME] = 1; return P.wave_spawn_free_slot(); }
  }
  return P.enemies_wave_timers();
};
P.wave_spawn_free_slot = () => {
  let x = 7;
  while (x && (M[V.ALIVE + x] || M[V.DELAY + x])) x--;
  if (x) P.enemy_spawn(x);
  return P.enemies_wave_timers();
};
// a sum of ADCs with no CLC between them: each takes the last one's carry
const chain = (...v) => { let a = 0, c = 0; for (const n of v) { a = a + n + c; c = a >> 8; a &= 255; } return a; };
// seven times n, plus the member's number: each of a list's records is seven long
const member7 = (n, m) => { const n2 = n << 1 & 255, n4 = n2 << 1, c = n4 >> 8; return chain(n4 & 255, n2 + c, n, m); };
P.enemy_spawn = x => {
  const m = M[V.MEMBER];
  for (const t of [V.FLIP_Y, V.LEG_DONE, 0x11F8, V.CAN_AIM, V.FINAL, V.FIRE_COUNT]) M[t + x] = 0;
  M[V.POS_Y] = 0; M[V.WHOLE_WAVE] = 0; M[V.SHOP] = 0; M[V.EARNS] = 0; M[V.COSTS] = 0; M[V.ESCAPED] = 0;
  M[V.CELL] = M[V.GROUP]; M[V.CELL + 1] = M[V.GROUP + 1];
  M[V.WAVE_NOW] = M[P.word(0x8152) + M[V.WAVE]];
  if (M[V.WAVE_NOW] === 0xFF) { if (!M[V.CLEARED] && !M[V.SHIP_HIT]) M[V.CLEARED] = 1; return; }
  const r = P.word(V.CELL), [hits, shape, look, how, worth, path, high, wait] = M.subarray(r, r + 8);
  M[V.HITS_LEFT + x] = M[0xA100 + member7(hits, m)];
  M[V.SHAPE + x] = shape;
  M[V.COLOUR + x] = M[0xA801 + ((look & 15) << 3) + m];
  if (look & 0x80) M[V.FLIP_Y + x] = 1;
  if (look & 0x40 && !M[V.WAVE_TIME]) M[V.WAVE_TIME] = M[V.HITS_LEFT + 7];
  if (look & 0x20) M[V.WHOLE_WAVE] = 1;
  if (look & 0x10) M[V.SHOP] = 1;
  const right = how & 8 ? 1 : 0;                               // the edge it comes in at
  M[V.FLIP_X + x] = right; M[V.XHI + x] = right; M[V.X + x] = right ? 0x4F : 7;
  if (how & 0x40) M[V.CAN_AIM + x] = 1;
  M[V.POINTS + x] = M[0x11D8 + (worth & 7)];
  if (worth & 0x80) M[V.EARNS] = 1;
  if (worth & 0x40) M[V.COSTS] = 1;
  const type = M[V.SPAWNER] = (worth & 0x38) >> 2;
  M[0x43F3] = M[0x9F30 + type]; M[0x43F4] = M[0x9F31 + type];
  const p2 = path << 1 & 255;
  P.setWord(V.POS_X, 0xA400 + (p2 << 1) + p2 + path);
  const leg = M[P.word(V.POS_X) + m] << 1 & 255;
  M[V.PATH + x] = M[0xA300 + leg]; M[V.PATH_HI + x] = M[0xA301 + leg];
  M[V.POS_HI] = wait << 1;
  M[V.Y + x] = M[0xA600 + member7(high, m)];
  const w = wait << 1 & 255, w4 = w << 1;
  M[0x43F6] = chain(w4 & 255, w + (w4 >> 8), wait);
  M[V.DELAY] = x;
  M[V.DELAY + x] = M[0xA700 + member7(wait, m)] + x;
  M[V.TO_COME]--; M[V.GONE]--; M[V.MEMBER]++; M[V.ENTERING + x] = 1;
  const go = P.word(0x43F3);
  if (go === 0x90C2) return P.wave_spawn_type_1(x);
  if (go !== 0x90D5) throw new Error('no spawner ' + type);
};
P.wave_spawn_type_1 = x => { if (!M[V.SPAWN_WAIT]) M[V.DELAY + x] = 1; M[V.SPAWN_WAIT] = M[0xA701 + M[0x43F6]]; };

// ---- the movers
P.enemies_wave_timers = () => {
  let all = false;                                             // the whole group goes at once
  if (M[V.WAVE_TIME] && M[V.ANY_HIT]) {
    if (M[V.HITS_LEFT + 1] !== 0xFF) all = --M[V.WAVE_TIME] === 0;
    else if (M[V.SHOT + 7] && !M[V.HITS_LEFT + 7]) { M[0x029E] = 0; M[0x129F] = 0x20; all = true; }
  }
  if (all) for (let x = 7; x; x--) { M[V.SHOT + x] = 1; M[V.HITS_LEFT + x] = 0; }
  return P.enemies_move();
};
P.enemies_move = () => {
  if (!M[V.SLOWED]) for (let x = 7; x; x--) if (M[V.DELAY + x] && --M[V.DELAY + x] === 0) { M[V.ALIVE + x] = 1; M[V.NEW_LEG + x] = 1; }
  for (let x = 1; x < 8; x++) if (M[V.ALIVE + x]) P.enemy_move(x);
  return P.enemies_flags_clear();
};
P.enemy_move = x => {
  if (M[V.EXPLODING + x]) {
    if (M[V.FRAME + x] === 0x9B) { M[V.EXPLODING + x] = 0; M[V.ALIVE + x] = 0; M[V.ANIM_AT + x] = 0; M[V.ANIM_FROM + x] = 0; M[V.GONE]++; }
    return;
  }
  if (M[V.SHOT + x] && P.enemy_hit(x)) return;
  if (M[V.TOUCHED + x]) return P.enemy_vanish(x);
  if (M[V.SLOWED]) return;
  if (M[V.NEW_LEG + x]) return P.enemy_next_leg(x);
  const left = M[V.STEP_LEFT + x] - 1 & 255;
  if (left === 1 && M[V.LEG_DONE + x] === 1) { M[V.LEG_DONE + x] = 0; return P.enemy_next_leg(x); }
  M[V.STEP_LEFT + x] = left;
  if (M[V.Y + x] < 0x38 || M[V.Y + x] >= 0xE1) {
    M[V.POINTS + x] = 0; M[V.HITS_LEFT + x] = 0;
    P.enemy_hit(x);
    return;
  }
  if (M[V.XHI + x] && M[V.X + x] >= 0x58) { M[V.POINTS + x] = 0; return P.enemy_vanish(x); }
  if (left === 0) {
    M[V.STEP_LEFT + x] = M[V.STEP_TIME + x];
    const v = M[V.MOVES + x] | M[V.MOVES_HI + x] << 8;
    M[V.DY + x] = M[V.FLIP_Y + x] ? -M[v + 1] : M[v + 1];
    M[V.DX + x] = M[V.FLIP_X + x] ? -M[v] : M[v];
    M[V.MOVES + x] = v + 2; M[V.MOVES_HI + x] = v + 2 >> 8;
  }
  M[V.CELL] = M[V.MOVES + x]; M[V.CELL + 1] = M[V.MOVES_HI + x];
  if (M[P.word(V.CELL)] === 0x80) M[V.LEG_DONE + x] = 1;
};
// shot: true when it is destroyed. Some change shape first and fight on
P.enemy_hit = x => {
  const n = M[V.HITS_LEFT + x];
  if (n === 0xFF) return false;
  let boom = 2;
  if (n) {
    M[V.HITS_LEFT + x] = n - 1;
    if (n - 1 || !M[V.CHANGES + x]) return false;
    const y = M[V.ANIM_FROM + x];
    boom = M[0x12FE + y];
    M[V.ANIM_FROM + x] = boom; M[V.SHAPE + x] = boom;
    if (boom) { M[V.HITS_LEFT + x] = M[0x12FF + y]; if (M[0x12FF + y] === 0xFF) M[V.FINAL + x] = 0xFF; return false; }
  }
  M[V.ANIM_AT + x] = boom; M[V.ANIM_FROM + x] = boom; M[V.DX + x] = 0; M[V.DY + x] = 0; M[V.EXPLODING + x] = 1;
  P.score_add_points(M[V.POINTS + x]);
  return true;
};
P.enemy_vanish = x => { M[V.DX + x] = 0; M[V.DY + x] = 0; M[V.ANIM_AT + x] = 0; M[V.ANIM_FROM + x] = 0; M[V.FRAME + x] = 0x9B; M[V.EXPLODING + x] = 1; M[V.ESCAPED] = 1; };
// the next leg of its path: a list of steps to take, how long each lasts, and the shape for it
P.enemy_next_leg = x => {
  const p = M[V.PATH + x] | M[V.PATH_HI + x] << 8;
  M[V.CELL] = p; M[V.CELL + 1] = p >> 8;
  if (M[p + 1] === 0xFF) { M[V.PATH + x] = M[p + 2]; M[V.PATH_HI + x] = M[p + 3]; } else { M[V.PATH + x] = p + 1; M[V.PATH_HI + x] = p + 1 >> 8; }
  const leg = 0xA880 + 4 * M[p];
  P.setWord(V.POS_X, leg);
  const v = M[leg] << 1 & 255, shape = M[leg + 2] + M[V.SHAPE + x];
  M[V.MOVES + x] = M[0xA080 + v]; M[V.MOVES_HI + x] = M[0xA081 + v];
  M[V.ANIM_FROM + x] = shape;
  if (M[V.ENTERING + x]) { M[V.ENTERING + x] = 0; M[V.ANIM_AT + x] = shape; }
  M[V.MAY_FIRE + x] = M[leg + 1];
  M[V.CHANGES + x] = M[leg + 3] >> 7; M[V.STEP_TIME + x] = M[leg + 3] & 0x7F; M[V.STEP_LEFT + x] = 1; M[V.NEW_LEG + x] = 0;
};
P.enemies_flags_clear = () => { P.fill(V.SHOT + 1, V.SHOT + 7, 0); P.fill(V.TOUCHED + 1, V.TOUCHED + 7, 0); M[V.ANY_HIT] = 0; return P.enemies_apply_velocity(); };
P.enemies_apply_velocity = () => {
  if (M[V.SLOWED]) return;
  for (let x = 7; x; x--) {
    if (!M[V.ALIVE + x]) continue;
    const d = M[V.DX + x] << 24 >> 24, to = M[V.X + x] + d;
    M[V.X + x] = to;
    if (to < 0 || to > 255) M[V.XHI + x] ^= 1;
    M[V.Y + x] += M[V.DY + x];
  }
};
P.enemy_anim_step = () => {
  if (!M[0x11A9]) return;
  let x = M[0x11AA];
  do {
    let a = M[0x1300 + M[V.ANIM_AT + x]];
    if (a === 0xFF) { M[V.ANIM_AT + x] = M[V.ANIM_FROM + x]; a = M[0x1300 + M[V.ANIM_AT + x]]; }
    M[V.FRAME + x] = a; M[V.ANIM_AT + x]++;
  } while (++x & 1);
  M[0x11AA] = x & 7;
};

// ---- the player's weapons are characters: an enemy is hit when one of the four cells at its
// corner holds one of theirs, and the character says which weapon to stop
const STOPS = { 0x2B7C: [0x110F, 0x24], 0x2B84: [0x1110, 0x24], 0x2B8C: [0x1111, 0x24], 0x2B94: [0x12D2, 0x25], 0x2B9C: [0x12D3, 0x25], 0x2BA4: [0x1114, 0], 0x2BAC: [0x1115, 0], 0x2BB4: [0x1116, 0x18] };
P.enemies_hit_by_weapons = () => {
  for (let x = 7; x; x--) {
    let hit = 0;
    if (!M[V.FINAL + x] && M[V.ALIVE + x] && !M[V.EXPLODING + x]) {
      M[V.POS_X] = M[V.X + x]; M[V.POS_Y] = M[V.Y + x]; M[V.POS_HI] = M[V.XHI + x];
      P.sprite_to_screen_ptr();
      if (M[V.POS_HI] || M[V.POS_X] >= 0x10) for (const d of [0x29, 0x28, 1, 0]) {
        const c = M[P.word(V.CELL) + d] & 0x3F;
        if (c >= 0x32) { hit = P.weapon_hit(c & 15); break; }
      }
    }
    M[V.SHOT + x] = hit;
  }
  return P.ship_scenery_or_exit();
};
P.weapon_hit = n => {
  M[0x0F4E] = M[0x0F50 + 2 * n]; M[0x0F4F] = M[0x0F51 + 2 * n];
  const stop = STOPS[P.word(0x0F4E)];
  if (stop) M[stop[0]] = stop[1];
  M[V.ANY_HIT] = 1;
  return 1;
};

// ---- enemy fire: what this frame allows
P.enemy_fire_setup = () => {
  let kind = M[0xFA00 + M[V.STAGE]] + M[V.OWNED + 3] + M[V.OWNED + 5];
  if (kind >= 4) kind = 3;
  M[0x92EF] = M[0x9310] = M[0x9FE1 + kind];
  const boss = M[V.CAN_AIM + 1];
  if (!boss) {
    if (M[V.WAVE_NOW] === 0x6E) kind |= 0x40;
    else { if (!M[0x0F7A] || !M[V.OWNED + 4]) kind |= 0x80; if (M[V.OWNED + 6]) kind |= 0x40; }
  }
  M[V.FIRE_KIND] = kind;
  if (boss) { M[V.BUDGET] = 0x24; M[V.FIRE_RATE] = boss; } else M[V.BUDGET] = M[0x9F08 + M[0x9F10 + Math.min(M[V.STAGE] + (M[V.WAVE_TIME] ? 1 : 0) & 255, 15)]];
  return P.icons_colours_set();
};
// one enemy a frame is asked whether it fires. y is its slot less one
P.enemy_fire_decide = () => {
  const y = M[V.FIRE_SLOT] = M[V.FIRE_SLOT] + 1 === 7 ? 0 : M[V.FIRE_SLOT] + 1, x = y + 1;
  if (!M[V.ALIVE + x] || M[V.ENTERING + x] || !(M[V.MAY_FIRE + x] & 0x40) || M[V.EXPLODING + x]) return;
  if (M[V.XHI + x] ? M[V.X + x] >= 0x48 : M[V.X + x] < 0x18) return;
  const n = M[V.FIRE_COUNT + x] + 1 & 255;
  if (n !== M[V.FIRE_RATE]) { M[V.FIRE_COUNT + x] = n; return; }
  return P.enemy_fire_aim(x);
};
P.enemy_fire_aim = x => {
  M[V.FIRE_COUNT + x] = 0;
  M[V.POS_X] = M[V.X + x]; M[V.POS_Y] = M[V.Y + x]; M[V.POS_HI] = M[V.XHI + x];
  P.sprite_to_cell(); M[V.FROM_COL] = M[V.CELL]; M[V.FROM_ROW] = M[V.CELL + 1];
  P.sprite_to_screen_ptr();
  M[0x0F7A] ^= 1;
  const kind = M[V.FIRE_KIND];
  M[V.AIM_X] = (kind & 3) + 1 + M[0x0F7A];
  // sprite_to_screen_ptr leaves XHI in Y, so what the game looks up here is not this enemy but the one
  // in slot 1, or slot 2 for one at the right of the screen
  if (M[V.CAN_AIM + 1 + M[V.POS_HI]] && M[0x12F1]) return P.enemy_fire_bullet_aim(kind);
  M[0x0FA7] = kind & 0x80;
  if (M[0x0FA7] || M[0x0F79]) return P.enemy_fire_shot();
  if (kind & 0x40) { M[V.AIM_Y] = 0; return P.enemy_fire_bomb(1); }
  // the way to the ship, both distances halved together until the larger is small
  let dx = Math.abs(M[V.SHIP_COL] - M[V.FROM_COL]), dy = Math.abs(M[V.SHIP_ROW] - M[V.FROM_ROW]);
  if (dy >= dx) {
    for (dy >>= 1; dy >= M[0x92EF]; dy >>= 1) dx >>= 1;
    const c = dx & 1; dx >>= 1;
    dy = dx;                                                   // LDA $12DD: the way down is lost, and the bomb goes no steeper than 45 degrees
    if (!dx && !c) dx = 0xFF;
  } else {
    for (dx >>= 1; dx >= M[0x9310]; dx >>= 1) dy >>= 1;
    const c = dy & 1; dy >>= 1;
    if (!dy && !c) dy = 0xFF;
  }
  M[V.AIM_X] = dx + 1; M[V.AIM_Y] = dy + 1;
  return M[V.AIM_Y] ? P.enemy_fire_bomb(0) : P.enemy_fire_shot();
};
// a shot along the row: six at most, each 5 of what may be in flight
P.enemy_fire_shot = () => {
  if (M[V.SHOTS] === 6) { if (M[0x0FA7]) return; M[V.AIM_Y] = 0; return P.enemy_fire_bomb(0); }
  if ((M[V.IN_FLIGHT] + 5 & 255) >= M[V.BUDGET]) return;
  M[V.IN_FLIGHT] += 5; M[V.SHOTS]++;
  let n = 5;
  while (n >= 0 && M[V.SHOT_ON + n]) n--;
  M[V.SHOT_ON + n] = 1;
  return P.enemy_fire_launch(n);
};
// a bomb, two characters square: two at most, each 10. steers: whether it follows the ship
P.enemy_fire_bomb = steers => {
  M[0x0F90] = steers;
  if (M[V.BOMBS] === 2 || (M[V.IN_FLIGHT] + 10 & 255) >= M[V.BUDGET]) return;
  M[V.IN_FLIGHT] += 10; M[V.BOMBS]++;
  let n = 1;
  while (n >= 0 && M[V.BOMB_ON + n]) n--;
  M[V.BOMB_ON + n] = 1;
  const y = M[V.AIM_Y], row = M[V.FROM_ROW];
  M[V.BOMB_ROW + n] = row; M[V.BOMB_DY + n] = M[(row >= M[V.SHIP_ROW] ? 0x0F93 : 0x0F9C) + y]; M[0x0FA5 + n] = steers;
  return P.enemy_fire_launch(6 + n);
};
P.enemy_fire_launch = n => {
  const col = M[V.FROM_COL] + 2 & 255;
  M[V.SHOT_COL + n] = col; M[V.SHOT_DX + n] = M[(col >= M[V.SHIP_COL] ? 0x0F7E : 0x0F87) + M[V.AIM_X]];
  M[V.SHOT_CELL + 2 * n] = M[V.CELL]; M[V.SHOT_CELL + 1 + 2 * n] = M[V.CELL + 1];
  return P.sfx_enemy_fire();
};
P.aim_row_sign = () => { M[V.AIM_Y] = M[V.SHIP_ROW] >= M[V.FROM_ROW] ? 1 : 0xFF; };
P.aim_col_sign = () => { M[V.AIM_X] = M[V.SHIP_COL] >= M[V.FROM_COL] ? 1 : 0xFF; };
P.enemy_fire_bullet_aim = kind => { if (kind & 0x80) M[V.AIM_Y] = 0; else P.aim_row_sign(); P.aim_col_sign(); return P.enemy_fire_bullet(); };
P.enemy_fire_bullet = () => {
  if (M[V.BULLETS] === 7 || (M[V.IN_FLIGHT] + 1 & 255) >= M[V.BUDGET]) return;
  M[V.IN_FLIGHT]++; M[V.BULLETS]++;
  let n = 6;
  while (n >= 0 && M[V.BULLET_ON + n]) n--;
  M[V.BULLET_ON + n] = 1; M[V.BULLET_DX + n] = M[V.AIM_X]; M[V.BULLET_DY + n] = M[V.AIM_Y];
  M[V.BULLET_COL + n] = M[V.FROM_COL] + 2; M[V.BULLET_ROW + n] = M[V.FROM_ROW];
  M[V.BULLET_CELL + 2 * n] = M[V.CELL]; M[V.BULLET_CELL + 1 + 2 * n] = M[V.CELL + 1];
};
// the random byte is the next of a walk through the game's own code at $3000
P.enemy_ai_step = () => {
  M[V.RANDOM] = M[0x3000 + M[V.RANDOM]] >> 1;
  M[0x12F1] = M[V.RANDOM] & 3; M[0x0F79] = M[V.RANDOM] & 1;
  if (M[V.CLEARED]) return;
  if (M[V.WAVE_NOW] === 0x6E) P.boss_step();
  if (M[0x43C7] === 3) return P.draw_score();
  P.enemy_fire_decide();
  return P.bombs_home_step();
};
// the boss of the last wave moves towards the ship, across and up or down by turns
P.boss_step = () => {
  M[V.POS_X] = M[V.X + 7]; M[V.POS_Y] = M[V.Y + 7]; M[V.POS_HI] = M[V.XHI + 7];
  P.sprite_to_cell();
  if (M[V.STEP_LEFT + 7] >= 8) { M[0x117C] = 0; return; }
  if (M[0x117C]) return;
  M[0x117C]++; M[0x0F7B] ^= 1;
  if (M[0x0F7B]) { M[0xB382] = M[V.SHIP_COL] >= M[V.CELL] ? 0xFE : 2; M[0xB383] = 0; } else { M[0xB383] = M[V.SHIP_ROW] >= M[V.CELL + 1] ? 2 : 0xFE; M[0xB382] = 0; }
};
P.bombs_home_step = () => {
  const x = M[0x43E4] = M[0x43E4] + 1 === 4 ? 0 : M[0x43E4] + 1;
  for (let n = 1; n >= 0; n--) {
    if (!M[0x0FA5 + n]) continue;
    if (M[V.BOMB_ROW + n] >= M[V.SHIP_ROW]) { if (M[V.BOMB_DY + n] !== 0xFC) M[V.BOMB_DY + n] -= M[0x43E5 + x]; } else if (M[V.BOMB_DY + n] !== 4) M[V.BOMB_DY + n] += M[0x43E5 + x];
    if (M[V.BOMB_COL + n] >= M[V.SHIP_COL]) { if (M[V.BOMB_DX + n] !== 0xC0) M[V.BOMB_DX + n] -= M[0x43EA + x]; } else if (M[V.BOMB_DX + n] !== 0x40) M[V.BOMB_DX + n] += M[0x43EA + x];
  }
};

// ---- enemy fire in flight, drawn as characters made afresh over the stars they pass
P.char_objects_step = () => {
  for (let n = 0; n < 2; n++) if (M[V.BOMB_ON + n]) P.move_enemy_bomb(n);
  for (let n = 0; n < 6; n++) if (M[V.SHOT_ON + n]) P.move_enemy_shot(n);
  // the player's own: the burst, then the lasers
  M[P.word(V.UP_SHOT)] = 0x32; M[P.word(V.BACK_SHOT)] = 0x33; M[P.word(V.DOWN_SHOT)] = 0x34;
  for (let i = 0; i < 3; i++) M[P.word(0x49 + 2 * i)] = 0xFE - 2 * i;
  for (let i = 0; i < 3; i++) M[P.word(0x49 + 2 * i) + 1] = 0xFF - 2 * i;
  return P.irq_exit();
};
P.erase_char_objects = () => {
  const at = p => P.word(p), big = [];
  for (let p = 0x1A; p < 0x28; p += 2) M[at(p)] = 0x2E;
  for (const p of [0x49, 0x4B, 0x4D, 0x51, 0x53, 0x55, 0xA0, 0xA2, 0xA4]) M[at(p)] = 0x2E;
  for (let p = 0xE8; p < 0xF8; p += 2) big.push(at(p));
  for (const p of big) { M[p] = 0x2E; M[p + 1] = 0x2E; }
  for (const p of big.slice(6)) { M[p + 0x28] = 0x2E; M[p + 0x29] = 0x2E; }
  return P.char_ptrs_park_delayed();
};
// one character along or back when the part of a cell it has moved carries: 128 parts a cell. False at
// the edge of the screen
function along(n, pos) {
  const v = M[V.SHOT_DX + n], cell = V.SHOT_CELL + 2 * n;
  if (!v) return true;
  let a = M[pos] + v;
  if (v < 0x80) {
    if (M[V.SHOT_COL + n] === 0x28) return false;
    a &= 255;
    if (a >= 0x80) { a -= 0x80; M[V.SHOT_COL + n]++; P.setWord(cell, P.word(cell) + 1); }
  } else {
    if (!M[V.SHOT_COL + n]) return false;
    if (a < 0x100) { a += 0x80; M[V.SHOT_COL + n]--; P.setWord(cell, P.word(cell) - 1); }
  }
  M[pos] = a;
  return true;
}
P.move_enemy_shot = n => { if (along(n, V.SHOT_POS + n)) return P.draw_enemy_shot(n); M[V.SHOT_ON + n] = 0; return P.shot_ended_count(); };
P.shot_ended_count = () => { M[V.SHOTS]--; M[V.IN_FLIGHT] -= 5; };
P.big_object_ended_count = () => { M[V.BOMBS]--; M[V.IN_FLIGHT] -= 10; };
P.move_enemy_bomb = n => {
  const end = () => { M[V.BOMB_ON + n] = 0; return P.big_object_ended_count(); };
  if (!along(6 + n, V.BOMB_POS + n)) return end();
  const v = M[V.BOMB_DY + n], cell = V.BOMB_CELL + 2 * n;
  let a = M[V.BOMB_Y + n] + v;
  if (v && v < 0x80) {
    a &= 255;
    if (a >= 8) {
      if (M[V.BOMB_ROW + n] + 1 === 0x17) return end();
      a -= 8; M[V.BOMB_ROW + n]++; P.setWord(cell, P.word(cell) + 0x28);
    }
  } else if (v && a < 0x100) {
    const row = M[V.BOMB_ROW + n] - 1 & 255;
    if (row & 0x80) return end();
    a += 8; M[V.BOMB_ROW + n] = row; P.setWord(cell, P.word(cell) - 0x28);
  }
  if (v) M[V.BOMB_Y + n] = a;
  return P.draw_enemy_bomb(n);
};
const glyph = (p, d) => 0x4800 + ((M[P.word(p) + d] & 0x3F) << 3);
const SHOT_CHAR = [0xD0, 0xD2, 0xC8, 0xCA, 0xCC, 0xCE];
P.draw_enemy_shot = n => {
  const p = V.SHOT_CELL + 2 * n, c = SHOT_CHAR[n], to = 0x4800 + ((c & 0x3F) << 3), x = M[V.SHOT_POS + n];
  P.setWord(0xF8, glyph(p, 0)); P.setWord(0xFA, glyph(p, 1));
  const a = P.word(0xF8), b = P.word(0xFA);
  for (let y = 0; y < 8; y++) { M[to + y] = M[0xFF70 + (x + y & 255)] & M[a + y]; M[to + 8 + y] = M[0xFF78 + (x + y & 255) & 0xFFFF] & M[b + y]; }
  M[P.word(p)] = c; M[P.word(p) + 1] = c + 1;
};
const BOMB_OPS = [[0x28C1, 0x28DE, 0x28C9, 0x28E6], [0x299C, 0x29B9, 0x29A4, 0x29C1]];
P.draw_enemy_bomb = n => {
  const p = V.BOMB_CELL + 2 * n, c = 0xC0 + 4 * n, to = 0x4800 + 0x20 * n, row = M[V.BOMB_Y + n], ops = BOMB_OPS[n];
  P.setWord(0xF8, glyph(p, 0)); P.setWord(0xFC, glyph(p, 1)); P.setWord(0xFA, glyph(p, 0x28)); P.setWord(0xFE, glyph(p, 0x29));
  const tl = P.word(0xF8), tr = P.word(0xFC), bl = P.word(0xFA), br = P.word(0xFE);
  for (let y = row - 1; y >= 0; y--) { M[to + y] = M[tl + y]; M[to + 0x10 + y] = M[tr + y]; }
  M[ops[0]] = M[ops[1]] = M[V.BOMB_POS + n] + 0x70; M[ops[2]] = M[ops[3]] = M[ops[0]] + 8;
  const left = 0xFF00 | M[ops[0]], right = 0xFF00 | M[ops[2]];
  let x = 0;
  for (let y = row; y < 8; y++, x++) { M[to + y] = M[left + x & 0xFFFF] & M[tl + y]; M[to + 0x10 + y] = M[right + x & 0xFFFF] & M[tr + y]; }
  for (let y = 0; y < row; y++, x++) { M[to + 8 + y] = M[left + x & 0xFFFF] & M[bl + y]; M[to + 0x18 + y] = M[right + x & 0xFFFF] & M[br + y]; }
  for (let y = row; y < 8; y++) { M[to + 8 + y] = M[bl + y]; M[to + 0x18 + y] = M[br + y]; }
  const at = P.word(p);
  M[at] = c; M[at + 1] = c + 2; M[at + 0x28] = c + 1; M[at + 0x29] = c + 3;
};
P.bullet_move = n => {
  if (M[V.BULLET_ON + n]) {
    const p = V.BULLET_CELL + 2 * n, dx = M[V.BULLET_DX + n], dy = M[V.BULLET_DY + n];
    let gone = false;
    if (dx) {
      const back = dx & 0x80;
      if (M[V.BULLET_COL + n] === (back ? 0 : 0x28)) gone = true;
      else { M[V.BULLET_COL + n] += back ? -1 : 1; P.setWord(p, P.word(p) + (dx << 24 >> 24)); }
    }
    if (dy && !gone) {
      const up = dy & 0x80;
      if (M[V.BULLET_ROW + n] === (up ? 0 : 0x17)) gone = true;
      else { M[V.BULLET_ROW + n] += up ? -1 : 1; P.setWord(p, P.word(p) + (up ? -0x28 : 0x28)); }
    }
    if (gone) { M[V.BULLET_ON + n] = 0; M[V.BULLETS]--; M[V.IN_FLIGHT]--; } else M[P.word(p)] = 0xED;
  }
  return n === 6 ? P.lasers_move() : P.bullet_move(n + 1);
};
};
})(typeof window !== 'undefined' ? window : globalThis);
/* port/src/g-screen.js */
// The picture between the bands: the stars, the colour fades, the panel, the banner between stages
// and the shapes swapped in for a stage.
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.screen = function (P) {
const V = root.DeltaVars, { M, io } = P;
const exit = () => P.irq_exit();
P.clear_screen = () => { for (let i = 0; i < 0x400; i++) { io.colourWrite(i, 0); M[0x4400 + i] = 0x2E; } };

// ---- the stars: three glyphs with one dot each, at six places in each quarter of the screen
const star = (at, c) => { for (let q = 0; q < 4; q++) M[0x43F8 + q * 0x100 + at] = c; };
P.stars_erase = () => { for (let x = 18; x; x--) star(M[0x1009 + x], 0x2E); };
P.stars_draw = () => { for (let x = 6; x; x--) { star(M[0x1015 + x], 0xB1); star(M[0x100F + x], 0x30); star(M[0x1009 + x], 0x6F); } };
// the dot moved left in its glyph, n pixels; past the edge it starts again and the six stars move a column
function scroll(row, from, n) {
  let v = M[row], c = 1;
  for (; n; n--) { v = v << 1 | c; c = v >> 8; v &= 255; }
  M[row] = v;
  if (!c) { M[row] = 0xFE; for (let a = from; a < from + 6; a++) M[a]--; }
}
P.stars_scroll_mid = () => scroll(0x4983, 0x1010, 1);
P.stars_scroll_fast = () => scroll(0x498E, 0x1016, 2);
P.stars_scroll_slow = () => scroll(0x4978, 0x100A, 1);
P.stars_update = () => {
  P.stars_erase(); P.erase_char_objects(); P.stars_scroll_mid(); P.stars_scroll_fast();
  M[0x101C] ^= 1;
  if (M[0x101C]) P.stars_scroll_slow();
  P.stars_draw();
};
P.colour_cycle_step = () => {
  let y = M[0x101E];
  if (++M[0x101D] === 4) { M[0x101D] = 0; if (++y === 6) y = 0; M[0x101E] = y; }
  for (let i = 0; i < 4; i++) M[0x12D6 + i] = M[0x101F + 6 * i + y];
};

// ---- the fades: a colour's next one is in CHAIN, and black is its end. NOT_BLACK counts
const darker = (from, n) => { for (let a = from + n - 1; a >= from; a--) { M[a] = M[V.CHAIN + M[a]]; if (!M[a]) M[V.NOT_BLACK]--; } };
P.fades_step = () => {
  if (++M[0x1129] === 4) {
    M[0x1129] = 0;
    if (M[V.FADE_OUT]) P.sprite_fade_step();
    if (M[V.FADE_IN]) P.colour_set_step();
    if (M[V.FADE_ROWS]) P.row_fade_step();
    if (M[V.TITLE_OUT]) P.interlude_colours_step();
    if (M[V.TITLE_IN]) P.interlude_colour_set();
  }
  if (M[V.PLAYING]) {
    if (M[V.SHOP]) M[V.SHOP_LAST] = M[V.SHOP];
    else if (M[V.SHOP_LAST]) {                                 // the shop has gone: what is left is paid out
      const y = --M[V.SHOP_LAST];
      M[V.BOUGHT] = y;
      if (!M[V.PAYING] && M[V.CREDITS]) { M[V.CHANGE] = M[V.CREDITS]; M[V.PAYING] = y + 1; }
    }
  }
  return P.shop_spend_step();
};
P.sprite_fade_step = () => { M[V.NOT_BLACK] = 10; darker(V.MULTI1, 2); darker(V.COLOUR, 8); if (!M[V.NOT_BLACK]) M[V.FADE_OUT] = 0; };
P.row_fade_step = () => { M[V.NOT_BLACK] = 3; darker(V.ROW_COLOURS, 3); if (!M[V.NOT_BLACK]) M[V.FADE_ROWS] = 0; };
P.interlude_colours_step = () => {
  M[V.NOT_BLACK] = 7; darker(0x0FAD, 2); darker(0x0FC8, 4); darker(0x0F2D, 1); M[V.ICON_COLOUR] = M[0x0F2D];
  if (!M[V.NOT_BLACK]) M[V.TITLE_OUT] = 0;
};
P.colour_set_step = () => {
  let y = M[0x114D];
  M[V.MULTI1] = M[0x1150 + y]; M[V.MULTI2] = M[0x1180 + y]; P.fill(V.COLOUR, V.COLOUR + 7, M[0x1184 + y]);
  if (++y === 4) { y = 0; M[V.FADE_IN] = 0; }
  M[0x114D] = y;
};
P.interlude_colour_set = () => {
  let y = M[0x0FCF];
  M[0x0FAD] = M[0x1154 + y]; M[0x0FAE] = M[0x1158 + y];
  for (let i = 0; i < 4; i++) M[0x0FC8 + i] = M[0x115C + 4 * i + y];
  M[0x0F2D] = M[V.ICON_COLOUR] = M[0x0FCA];
  if (++y === 4) { y = 0; M[V.TITLE_IN] = 0; }
  M[0x0FCF] = y;
};

// ---- the panel
P.panel_ship_spin = () => {
  const y = M[0x11AC];
  if (y) { M[V.PLAYING] = y; M[0x11C0] = y - 1; M[0x11AC] = y - 1; }
  if (M[0x11AD] && !M[0x11C0]) { M[0x11AD] = 0; M[V.PLAYING] = 0; }
  if (M[V.PLAYING] && --M[0x11AF] === 0) {
    M[0x11AF] = 4;
    let a = M[0x1312 + ++M[0x11C0]];
    if (a === 0xFF) { M[0x11C0] = 0; a = M[0x1312]; }
    M[M[V.PLAYER] ? 0x2A19 : 0x2A06] = a;                      // the frame irq_panel_sprites shows
  }
  return P.fades_unless_paused();
};
P.draw_lives = () => {
  P.setWord(V.CELL, 0x6600 | M[0x103E + M[V.PLAYER]]);
  const p = P.word(V.CELL), n = M[V.LIVES] << 2 & 255;
  M[0x112D] = n;
  let x = (n << 2 & 255) + n + (n << 2 >> 8 & 1) & 255;
  for (let y = 0; y !== 0x1E; y += 3, x = x + 2 & 255) { M[p + y] = M[0xFEA4 + x]; M[p + y + 1] = M[0xFEA5 + x]; }
};
P.lives_blink = () => { M[0x43F2]--; return P.draw_lives(); };
P.draw_score = () => {
  for (let y = 5; y; y--) {
    const x = M[V.SCORE + y] << 3 & 255;
    let at = M[0x11C5 + y];
    if (M[V.PLAYER] || at & 0x80) at = M[0x11CA + y];
    for (let k = 0; k < 8; k++) M[0x6564 + at + 3 * k] = M[0xFB20 + x + k];
  }
  M[V.CELL] = 1;
};

// ---- the banner: four lines of eight letters, drawn a pair of letters a frame
P.banner_text_fb70 = () => { M[0x3BB4] = M[0x3DA1] = 0x70; M[0x3BB5] = M[0x3DA2] = 0xFB; return P.banner_centre(); };
P.banner_text_eb80 = a => { M[V.BANNER_LINES + 2] = a + 0x11; M[0x3BB4] = M[0x3DA1] = 0x80; M[0x3BB5] = M[0x3DA2] = 0xEB; return P.banner_centre(); };
P.banner_from_fb70 = () => { [3, 0, 1, 2].forEach((v, i) => { M[V.BANNER_LINES + i] = v; }); return P.banner_text_fb70(); };
P.banner_centre = () => {
  M[V.BANNER_COL] = 0; M[V.BANNER_AT] = 0; M[V.BANNER_HOLD] = 1;
  const text = P.word(0x3DA1);
  for (let x = 3; x >= 0; x--) {
    M[V.LINE_SHIFT + x] = 0;
    const from = M[V.BANNER_LINES + x] << 3 & 255;
    M[V.POS_HI] = from;
    let y = from + 7 + (M[V.BANNER_LINES + x] >> 5 & 1) & 255;
    do { if (M[text + y] !== 0x1C) break; M[V.LINE_SHIFT + x] += 6; y = y - 1 & 255; } while (y !== from);
  }
};
P.cursor_reset = () => { M[V.BANNER_COL] = 0; M[V.BANNER_AT] = 0; M[V.DRAW_BANNER] = 1; };
P.banner_draw_step = () => {
  if (!M[V.DRAW_BANNER]) return M[0x3B86] === 0x7A ? P.banner_or_orbiter() : exit();
  do P.banner_letter(); while (M[V.BANNER_COL] & 1);
  if (M[V.BANNER_COL] === 8) M[V.BANNER_COL] = 0;
  if (++M[V.BANNER_AT] === 0x10) M[V.DRAW_BANNER] = 0;
  return exit();
};
// one letter, twelve pixels wide: the first of a pair starts on a byte, the second on half of one
P.banner_letter = () => {
  const x = M[V.BANNER_AT] >> 2;
  P.setWord(V.POS_X, (M[0x3B92] << 8) + (x >= 2 ? 0x100 : 0) + (x & 1 ? 0x21 : 0));
  const to = P.word(V.POS_X), y = (M[V.BANNER_LINES + x] << 3) + M[V.BANNER_COL] & 255;
  const c = M[P.word(0x3BB4) + y] << 2 & 255;
  M[0x116F] = c;
  const from = 0xFC60 + 5 * c;
  P.setWord(V.CELL, from);
  let d = (M[V.BANNER_COL] & 6) << 5 & 255;
  if (!(M[V.BANNER_COL] & 1)) {
    for (let s = 0; s < 0x14; s += 2, d = d + 3 & 255) { M[to + d] = M[from + s]; M[to + (d + 1 & 255)] = M[from + s + 1]; }
  } else {
    d++;
    for (let s = 0; s < 0x14; s += 2, d = d + 3 & 255) {
      const v = M[from + s] << 4 | M[from + s + 1] >> 4;
      M[0x11A6] = v; M[to + d] |= v >> 8; M[to + (d + 1 & 255)] = v;
    }
  }
  M[0x11A4] = d; M[0x11A5] = 0x14;
  M[V.BANNER_COL]++;
};
P.banner_or_orbiter = () => { const y = M[V.BANNER_HOLD]; if (y) { M[V.DRAW_BANNER] = y; M[V.BANNER_HOLD] = y - 1; } return P.orbiter_draw(); };
P.banner_player_setup = () => {
  M[0x11A3] = 0x0A; M[0x11A0] = 0x0B; M[0x11A1] = 0x0C; M[0x11A2] = 0x0D;
  M[0xFBC7] = M[V.PLAYER] + 0x1E;
  return P.banner_text_fb70();
};
P.stage_banner_setup = () => {
  M[0x11A3] = 0; M[0xEB86] = 0x1D;
  let n = M[V.STAGE] + 1 & 255;
  for (; n >= 10; n -= 10) M[0xEB86]++;
  M[0xEB87] = n + 0x1D;
  const y = M[V.STAGE] << 1 & 255;
  M[0x11A1] = (M[0xF880 + y] & 15) + 4; M[0x11A0] = M[0xF880 + y] >> 4;
  return P.banner_text_eb80(M[0xF881 + y]);
};

// ---- shapes copied and swapped a piece a frame
const swapHalf = (a, b) => { for (let y = 0; y < 0x80; y++) P.swap(a + y, b + y); };
P.swap_graphics_step = () => {
  let y = M[0x0FFF];
  if (!y) return P.title_picture_step();
  M[0x15EA] = M[0x15F4] = M[0xF0A7 + y]; M[0x15E9] = M[0x15F3] = M[0xF0B1 + y];
  M[0x15ED] = M[0x15F0] = M[0xF0BB + y]; M[0x15EC] = M[0x15EF] = M[0xF0C5 + y];
  if (++y === 0x0B) y = 0;
  M[0x0FFF] = y;
  swapHalf(P.word(0x15E9), P.word(0x15EC));
  return exit();
};
const copyRows = from => { for (let k = 0; k < 5; k++) for (let y = 29; y >= 0; y--) M[0x4221 + 0x40 * k + y] = M[from + 30 * k + y]; return exit(); };
P.copy_sprite_rows_a = () => copyRows(0xF5E0);
P.copy_sprite_rows_b = () => copyRows(0xF676);
P.copy_sprite_rows_c = () => copyRows(0xF70C);
P.title_picture_step = () => {
  const s = M[0x43E3], blocks = (from, to, n) => { for (let k = 0; k < n; k++) for (let y = 0; y < 30; y++) M[to + 0x40 * k + y] = M[from + 30 * k + y]; };
  if (s === 0) return M[V.IN_STAGE] ? P.game_over_step() : P.interlude_page_step();
  if (s === 1) { blocks(0xEFD0, 0x4200, 4); M[0x43E3]++; return exit(); }
  if (s === 2) { blocks(0xF048, 0x4300, 3); M[0x43E3]++; return exit(); }
  if (s === 3) { M[0x43E3]++; for (let k = 0; k < 15; k++) P.fill(0x401E + 0x40 * k, 0x4020 + 0x40 * k, 0); return exit(); }
  M[0x43E3] = 0;
  if (M[V.IN_STAGE]) return P.copy_sprite_rows_a();
  M[V.PAGE_STATE + M[V.TITLE_PAGE]]++;
  return P.interlude_page_step();
};
// Between stages: the enemies' shapes swapped with the other set, then the hazard rows' shapes made
P.stage_gfx_sequence = () => {
  if (M[0x43D6]) return P.stage_gfx_sequence_b(M[0x43D6]);
  let y = M[0x43D4];
  if (y) {
    const low = y & 1 ? 0 : 0x80;
    y++;
    for (const a of [0x95C2, 0x95C5, 0x95C8, 0x95CC]) M[a] = low;
    const p = (y >> 1) + 0x4B, q = p + 0x94;
    M[0x95C6] = M[0x95C9] = p; M[0x95C3] = M[0x95CD] = q;
    M[0x43D4] = y === 0x18 ? 0 : y;
    swapHalf(q << 8 | low, p << 8 | low);
    return exit();
  }
  y = M[0x43D5];
  if (!y) {
    const own = M[V.ROW_PAGE] >= 0xD5, there = M[0x4C3E] === 0xFF, x = own === there ? 1 : 0;
    M[0x43D4] = x; M[0x43D5] = x ^ 1;
    return exit();
  }
  const lo = M[0x43D7 + (y & 3)];
  y++;
  const hi = (y - 2 >> 2) + 0x40;
  M[0x9663] = M[0x966B] = M[0x9673] = lo; M[0x9664] = M[0x966C] = M[0x9674] = hi;
  const d4 = M[V.ROW_SHAPES]; M[0xD5] = d4 >> 2;
  const src = (M[0x43DF + (d4 & 3)] + lo);
  const s2 = src & 255, sh = hi + (d4 >> 2) + (src >> 8) + 0x0C;
  M[0x9660] = M[0x9668] = M[0x9670] = s2; M[0x9661] = M[0x9669] = M[0x9671] = sh;
  if (y === 0x10) { M[0x43D6] = 1; y = 0; }
  M[0x43D5] = y;
  return P.shape_mirror((sh & 255) << 8 | s2, hi << 8 | lo);
};
P.stage_gfx_sequence_b = y => {
  const page = M[V.ROW_PAGE];
  if (page >= 0xD5 || y >= 6) return exit();
  const lo = M[0x43DB + (y & 3)], hi = page === 0xD3 ? (y === 1 ? 0x4F : 0x50) : 0x55;
  M[0x96F0] = M[0x96F8] = M[0x9700] = lo; M[0x96F1] = M[0x96F9] = M[0x9701] = hi;
  const tl = M[0x43D7 + (y & 3)], th = y === 5 ? 0x57 : 0x56;
  M[0x96F3] = M[0x96FB] = M[0x9703] = tl; M[0x96F4] = M[0x96FC] = M[0x9704] = th;
  M[0x43D6] = y + 1;
  return P.shape_mirror(hi << 8 | lo, th << 8 | tl);
};
// 63 bytes of a shape copied with its rows the other way up: the bottom row's hazards are the top's
P.shape_mirror = (from, to) => {
  for (let row = 0; row < 21; row++) for (let i = 2; i >= 0; i--) M[to + 3 * row + i] = M[from + 60 - 3 * row + i];
  return exit();
};
};
})(typeof window !== 'undefined' ? window : globalThis);
/* port/src/g-ship.js */
// The player's ship: its moves, its weapons, the icons that show what it owns, and the shop.
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.ship = function (P) {
const V = root.DeltaVars, { M } = P;
const PARKED = 0x47F0;                                         // the cell a weapon that is not flying is drawn at

P.irq_controls = () => {
  if (M[V.LAUNCH] || M[V.GAME_OVER]) return P.xhigh_rebuild();
  if (M[V.KEYBOARD]) P.read_keys(); else P.read_joysticks();
  return P.ship_move();
};
// Up and down go eight pixels at a time, a character row, once begun. The ship's speed is a pair of
// steps, taken in turn
P.ship_move = () => {
  const step = () => { M[0x1106] ^= 1; return M[V.SPEED + M[0x1106]]; };
  const rise = () => { const d = step(); M[V.Y] -= d; M[V.MOVE_UP] -= d; }, sink = () => { const d = step(); M[V.Y] += d; M[V.MOVE_DOWN] -= d; };
  if (M[V.MOVE_UP]) rise();
  else if (M[V.MOVE_DOWN]) sink();
  else if (M[V.UP]) { if (M[V.Y] !== 0x36) { M[V.MOVE_UP] = 8; rise(); } }
  else if (M[V.DOWN] && M[V.Y] !== 0xDE) { M[V.MOVE_DOWN] = 8; sink(); }
  const across = () => { M[0x1107] ^= 1; return M[V.SPEED + M[0x1107]]; };
  if (M[V.LEFT] && (M[V.XHI] || M[V.X] >= 0x24)) { const x = M[V.X] - across(); M[V.X] = x; if (x < 0) M[V.XHI]--; }
  if (M[V.RIGHT] && !(M[V.XHI] && M[V.X] >= 0x30)) { const x = M[V.X] + across(); M[V.X] = x; if (x > 255) M[V.XHI]++; }
  return P.ship_cell_update();
};
P.ship_cell_update = () => {
  M[V.POS_X] = M[V.X]; M[V.POS_Y] = M[V.Y]; M[V.POS_HI] = M[V.XHI];
  P.sprite_to_cell(); M[V.SHIP_COL] = M[V.CELL]; M[V.SHIP_ROW] = M[V.CELL + 1];
  P.sprite_to_screen_ptr(); M[V.SHIP_CELL] = M[V.CELL]; M[V.SHIP_CELL + 1] = M[V.CELL + 1];
  return P.ship_fire();
};
// a sprite's place as a column and row, and as the address of that cell of the screen
P.sprite_to_cell = () => { M[V.CELL] = (M[V.POS_X] >> 3) - 3 + (M[V.POS_HI] ? 0x20 : 0); M[V.CELL + 1] = (M[V.POS_Y] >> 3) - 6; };
P.sprite_to_screen_ptr = () => { M[V.POS_Y] &= 0xF8; P.setWord(V.CELL, 0x430D + 5 * M[V.POS_Y] + (M[V.POS_X] >> 3) + (M[V.POS_HI] ? 0x20 : 0)); };

// ---- firing: each weapon in turn, whichever are owned and free
P.ship_fire = () => {
  if (M[V.FIRE_WAIT]) M[V.FIRE_WAIT]--;
  if (!M[V.FIRE]) { M[V.FIRE_LATCH] = 0; return P.play_frame_tail(); }
  if (M[V.FIRE_LATCH]) return P.play_frame_tail();
  M[V.FIRE_LATCH] = M[0x34B7];
  if (M[V.FIRE_WAIT] || !M[V.SHOTS_LEFT] || M[V.SHOTS_LEFT] + M[V.OWNED + 1] < 3) return P.ship_fire_extra();
  let x = 3;
  while (x && M[V.LASER_ON + x]) x--;
  if (!x) return P.ship_fire_extra();
  M[V.SHOTS_LEFT]--; M[V.LASER_COL + x] = M[V.SHIP_COL]; M[V.LASER_ON + x] = 1;
  P.setWord(0x47 + 2 * x, P.word(V.SHIP_CELL) + 0x29); M[V.FIRE_WAIT] = 8;
  return P.sfx_laser();
};
P.ship_fire_extra = () => {
  if (!M[V.OWNED + 2] || M[V.BURST]) return P.double_laser_fire();
  const c = P.word(V.SHIP_CELL);
  M[V.BURST] = 3; M[V.BACK_LEFT] = M[V.SHIP_COL]; M[V.UP_LEFT] = M[V.SHIP_ROW]; M[V.DOWN_AT] = M[V.SHIP_ROW] + 3;
  P.setWord(V.UP_SHOT, c + 1); P.setWord(V.BACK_SHOT, c + 0x28); P.setWord(V.DOWN_SHOT, c + 0x51);
  return P.sfx_extra();
};
P.double_laser_fire = () => {
  const y = M[V.OWNED + 3], c = P.word(V.SHIP_CELL);
  if (!y || M[V.BEAM_ON + 1] || M[V.BEAM_ON + 2]) return P.play_frame_tail();
  M[V.BEAM_ON + 1] = y; M[V.BEAM_ON + 2] = y; P.setWord(V.BEAM1, c); P.setWord(V.BEAM2, c + 0x50);
  M[V.BEAM_COL + 1] = M[V.SHIP_COL]; M[V.BEAM_COL + 2] = M[V.SHIP_COL];
  return P.sfx_double();
};

// ---- the weapons in flight, a cell a frame
P.lasers_move = () => { for (let y = 3; y; y--) if (M[V.LASER_ON + y]) P.laser_step(y); return P.extra_shots_move(); };
P.laser_step = y => {
  const p = 0x47 + 2 * y;
  P.setWord(p, P.word(p) + 1);
  if (M[V.LASER_COL + y] !== 0x24) { M[V.LASER_COL + y]++; return; }
  M[V.LASER_ON + y] = 0; M[V.SHOTS_LEFT]++; M[P.word(p)] = 0x2E; P.setWord(p, PARKED);
};
P.extra_shots_move = () => {
  if (M[V.BURST]) {
    const over = (count, p) => { M[count] = 0x80; M[V.BURST]--; P.setWord(p, PARKED); };
    for (const [count, p, d] of [[V.BACK_LEFT, V.BACK_SHOT, -1], [V.UP_LEFT, V.UP_SHOT, -0x28]]) {
      if (M[count] === 0) over(count, p);
      else if (M[count] !== 0x80) { M[count]--; P.setWord(p, P.word(p) + d); }
    }
    if (M[V.DOWN_AT] === 0x18) over(V.DOWN_AT, V.DOWN_SHOT);
    else if (M[V.DOWN_AT] !== 0x80) { M[V.DOWN_AT]++; P.setWord(V.DOWN_SHOT, P.word(V.DOWN_SHOT) + 0x28); }
  }
  return P.double_laser_move();
};
P.double_laser_move = () => { for (let x = 2; x; x--) if (M[V.BEAM_ON + x]) P.double_laser_step(x); return P.char_objects_step(); };
P.double_laser_step = x => {
  const p = x === 2 ? V.BEAM2 : V.BEAM1, c = x === 2 ? 0xF6 : 0xF8;
  if (M[V.BEAM_COL + x] === 0x25) { M[V.BEAM_ON + x] = 0; M[P.word(p) + 1] = 0x2E; return; }
  M[V.BEAM_COL + x]++; P.setWord(p, P.word(p) + 1);
  M[P.word(p)] = c; M[P.word(p) + 1] = c + 1;
};
// the orbiter: sixteen places round the ship, from a table of columns and rows
P.orbiter_step = () => {
  const y = M[V.OWNED + 4];
  if (y && !M[0x12CD]) {
    const x = M[V.ORBIT_AT];
    M[V.ORBIT] = y; M[V.ORBIT_COL] = M[0xFB00 + x]; M[V.ORBIT_ROW] = M[0xFB01 + x];
    M[V.ORBIT_AT] = x + 2 === 0x20 ? 0 : x + 2;
  }
  return P.enemies_hit_by_weapons();
};
P.orbiter_draw = () => {
  if (M[V.ORBIT]) {
    const down = M[V.ORBIT_ROW];
    let p = P.word(V.SHIP_CELL) - 0x52 + M[V.ORBIT_COL], shown;
    P.setWord(V.ORBITER, p);
    if (!down) shown = M[V.SHIP_ROW] >= 2;
    else { p += down; M[V.ORBITER] = p; shown = p >= 0x4400 && p < 0x47E8; if (shown) M[V.ORBITER + 1] = p >> 8; }
    if (shown) M[P.word(V.ORBITER)] = 0xB5; else P.setWord(V.ORBITER, P.word(V.SHIP_CELL));
    M[V.ORBIT] = 0;
  }
  return P.bullet_move(0);
};
P.ship_death_weapons = () => {
  P.fill(V.LASER_COL + 1, V.LASER_COL + 3, 0x24);
  if (M[V.UP_LEFT] !== 0x80) M[V.UP_LEFT] = 0;
  if (M[V.BACK_LEFT] !== 0x80) M[V.BACK_LEFT] = 0;
  if (M[V.DOWN_AT] !== 0x80) M[V.DOWN_AT] = 0x18;
  for (const p of [0x49, 0x4B, 0x4D]) M[P.word(p) + 1] = 0x2E;
  return P.weapons_clear_tail();
};
P.weapons_clear_tail = () => {
  M[P.word(V.BEAM1) + 1] = 0x2E; M[P.word(V.BEAM2) + 1] = 0x2E; M[V.BEAM_ON + 1] = 0; M[V.BEAM_ON + 2] = 0;
  P.fill(0x10A8, 0x10AF, 0); P.fill(0x10D8, 0x10DF, 0); M[0x12D4] = 1;
};
P.clear_bullets = () => { P.fill(0x10A8, 0x10AF, 0); P.fill(0x10D8, 0x10DF, 0); for (const p of [0x49, 0x4B, 0x4D, V.UP_SHOT, V.BACK_SHOT, V.DOWN_SHOT]) P.setWord(p, PARKED); };
P.char_ptrs_park = () => { for (let p = 0xE8; p < 0xF8; p += 2) P.setWord(p, 0x4400); for (let p = 0x1A; p < 0x28; p += 2) P.setWord(p, 0x4400); for (const p of [0x51, 0x53, 0x55]) P.setWord(p, 0x4400); };
P.char_ptrs_park_delayed = () => { if (!M[0x12D4]) return; M[0x12D4]--; return P.char_ptrs_park(); };

// ---- what the ship runs into: a shot under its middle, or an enemy's sprite
P.ship_scenery_or_exit = () => (M[V.IN_STAGE] ? P.ship_hit_by_fire() : P.irq_exit());
P.ship_hit_by_fire = () => { M[V.SHIP_HIT] = (M[P.word(V.SHIP_CELL) + 0x29] & 0x3F) < M[0x2BC9] ? 1 : 0; return P.irq_controls(); };
// in the shop the enemies' sprites are the icons, bought by touching them
P.ship_touch_icons = () => (M[V.SHIP_HIT] ? P.wave_or_scenery() : P.ship_icon_test());
P.ship_icon_test = () => {
  if (M[V.TOUCH] & M[0x2BDA]) for (let x = 7; x; x--) {
    if (!(M[V.TOUCH] & M[0x1088 + x]) || M[V.EXPLODING + x]) continue;
    const dy = M[V.Y + x] - M[V.Y] & 255;
    if (dy >= 0x14 && dy < 0xEC) continue;
    const dx = M[V.X + x] - M[V.X] + (M[V.XHI + x] - M[V.XHI] << 8);
    M[V.CELL] = dx;
    if (dx >= -0x17 && dx < 0x18) P.shop_try_buy(x);
  }
  return P.wave_or_scenery();
};
P.shop_try_buy = x => {
  if (!M[V.SHOP] || M[V.BOUGHT]) { M[V.SHIP_HIT] = 1; return; }
  M[V.PRICE] = x;
  const left = M[V.CREDITS] - x & 255;
  if (left & 0x80) { M[V.SHIP_HIT] = 1; return; }
  M[V.CHANGE] = left; M[V.BLINK_ICON] = x - 1; M[V.BLINKS] = 0x0E; M[V.BOUGHT] = 1; M[V.PAYING] = 1; M[V.TOUCHED + x] = 1;
  return P.sfx_buy(x);
};
P.shop_spend_step = () => {
  if (M[V.PAYING] && !M[0x11AA]) {
    if (--M[V.CREDITS] === 0) { M[V.PAYING] = 0; M[V.PENDING + 5] += M[V.CHANGE]; }
  }
  return P.icon_frame_extra();
};
P.icon_frame_extra = () => { M[0x0F1A] = M[V.SHIELD_LEFT] + 0x89; return P.ship_speed_set(); };
P.ship_speed_set = () => {
  M[0x34B7] = M[0x12D5] ^ 1;
  if (!M[V.MOVE_UP] && !M[V.MOVE_DOWN]) { const y = 2 * M[V.OWNED]; M[V.SPEED] = M[0x0FF1 + y]; M[V.SPEED + 1] = M[0x0FF2 + y]; }
  return P.icons_or_blank();
};
P.icons_or_blank = () => {
  if (!M[V.HIDE_ICONS]) return P.icons_update();
  P.fill(V.ICON_FRAME, V.ICON_FRAME + 7, 0x8D); P.fill(V.ICON_COLOUR, V.ICON_COLOUR + 7, 0x0E);
  return P.ship_touch_icons();
};
P.icons_update = () => {
  const own = V.OWNED, alt = V.ICON_ALT;
  M[V.ICON_FRAME + 1] = M[0x0F07 + (M[own] + M[alt] & 255)]; M[V.ICON_FRAME + 2] = M[0x0F0D + (M[own + 1] + M[alt + 1] & 255)];
  for (let i = 2; i < 7; i++) M[V.ICON_FRAME + 1 + i] = M[0x0F0D + 2 * i + (M[own + i] ^ M[alt + i])];
  M[V.ICON_FRAME] = M[V.CREDITS] + 0x8D;
  if (M[V.PLAYING] && M[V.SHOP]) { P.fill(V.COLOUR + 1, V.COLOUR + 7, 0x0C); for (let x = M[V.CREDITS]; x; x--) M[V.COLOUR + x & 255] = 0x0E; }
  return M[V.IN_STAGE] ? P.icons_or_stage2() : P.icon_blink();
};
P.icons_or_stage2 = () => (M[V.ROWS] === 2 ? P.ship_touch_icons() : P.icon_blink());
P.tail_or_stage2 = () => (M[V.ROWS] === 2 ? P.xhigh_rebuild() : P.ship_touch_icons());
P.frame_tail_select = () => (M[V.IN_STAGE] ? P.tail_or_stage2() : P.demo_input_step());
// an icon just bought blinks fourteen times, then counts as owned
P.icon_blink = () => {
  if (!M[V.BLINKS]) return P.anim_frames_update();
  const y = M[V.BLINK_ICON], tick = M[V.BLINK_TICK] + 1;
  if (tick !== M[V.BLINKS]) { M[V.BLINK_TICK] = tick; return P.anim_frames_update(); }
  M[V.BLINK_TICK] = 0;
  if (--M[V.BLINKS]) { M[V.ICON_ALT + y] ^= 1; return P.anim_frames_update(); }
  M[V.ICON_ALT + y] = 0;
  if (y === 0) M[V.OWNED] = M[V.OWNED] + 1 === 4 ? 0 : M[V.OWNED] + 1;
  else if (y === 1) M[V.OWNED + 1] = M[V.OWNED + 1] + 1 === 3 ? 2 : M[V.OWNED + 1] + 1;
  else M[V.OWNED + y] |= 1;
  return P.icon_bought_reset(y);
};
P.icon_bought_reset = y => {
  for (const t of [0x0F26, 0x0F46, 0x0F30, 0x0F37]) M[t + y] = 0;
  if (M[V.OWNED + y]) M[0x0F37 + y] = M[0x0F3E + y];
  return P.anim_frames_update();
};
// how long each icon lasts: every other frame a count for each, and near its end it flashes
P.anim_frames_update = () => {
  for (let x = 7; x; x--) M[V.ICON_COLOUR + x] = M[0x0F2D + M[0x0F25 + x]];
  M[0x0F2F] ^= 1;
  if (M[0x0F2F]) {
    M[0x0F45] ^= 1;
    for (let y = 7; y; y--) if (M[0x0F45 + y]) M[0x0F25 + y] = M[0x0F45];
    return P.frame_tail_select();
  }
  for (let y = 7; y; y--) {
    const left = M[0x0F2F + y];
    if (M[0x0F36 + y]) {
      if (!left && --M[0x0F36 + y] === 0) M[0x0F45 + y] = 1;
      M[0x0F2F + y] = left - 1;
    } else if (left > 1) M[0x0F2F + y] = left - 1;
    else if (left === 1) {
      M[0x0F45 + y] = 0; M[0x0F25 + y] = 0;
      if (--M[0x0EFF + y]) M[0x0F36 + y] = M[0x0F3D + y];
      M[0x0F2F + y] = 0;
    }
  }
  return P.frame_tail_select();
};
};
})(typeof window !== 'undefined' ? window : globalThis);
/* port/src/g-sound.js */
// The sound: the effects the game asks for, the player of sound effects and the player of music.
// This is all the main program does, once a frame.
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.sound = function (P) {
const V = root.DeltaVars, { M, io, irqByte, store } = P;
const sid = (r, v) => io.sidWrite(r, v & 255), Q = V.SFX_QUEUE, FREQ = 0xC226;
P.main = function* () {
  P.game_entry();
  P.cli();
  for (;;) {
    yield { cp: 0x17D0, line: 0xE4 };
    P.sfx_queue_service();
    yield { cp: 0x17DA, line: 0x100 };
  }
};
// ---- what the game asks for, from inside the interrupt
P.set_tune_request = a => { M[V.TUNE] = a; for (let x = 0; x < 3; x++) P.sfx_stop(x); return P.sfx_queue_clear(); };
P.sfx_stop = x => { const y = M[0x0548 + x]; M[V.SFX + x] = 0xFF; sid(4 + y, 0); sid(5 + y, 0); sid(6 + y, 0); };
P.sfx_queue_clear = () => { M[Q] = 0; M[Q + 1] = 0; P.fill(Q + 5, Q + 9, 0); };
P.sfx_laser = () => { M[Q] = 0x46; return P.ship_fire_extra(); };
P.sfx_extra = () => { M[Q] = 0x44; return P.double_laser_fire(); };
P.sfx_double = () => { M[Q] = 0x43; return P.play_frame_tail(); };
P.sfx_buy = x => { M[Q + 8] = 0x4A; return P.set_12c0_if_7(x); };
P.set_12c0_if_7 = x => { if (x === 7) M[V.SHIELD_LEFT] = 3; };
P.sfx_extra_life = () => { M[Q + 8] = 0x49; };
P.credit_lose = y => { M[V.CREDITS] = y; M[Q + 8] = 0x47; return P.wave_spawn_free_slot(); };
P.sfx_enemy_fire = () => { M[Q + 9] = 0x51; };
P.sfx_death = () => { M[Q + 7] = 1; return P.draw_lives(); };

// ---- the main program's side
P.sfx_queue_service = () => {
  const effects = irqByte(V.EFFECTS), tune = irqByte(V.TUNE);
  // tune 1, the one of play, gives way to the effects
  if (effects && tune === 1) return P.sfx_queue_play();
  if (tune) { P.set_tune(tune - 1); store(V.TUNE, 0); }
  return P.music_play();
};
P.sfx_queue_play = () => {
  let a = irqByte(Q);
  if (a) { store(V.SFX, a); store(Q, 0); }
  a = irqByte(Q + 9);
  if (a) { store(V.SFX + 1, a); store(Q + 9, 0); }
  let x = 7;
  while (x && !irqByte(V.SHOT + x)) x--;
  if (x) {                                                     // an enemy was shot
    const left = irqByte(V.HITS_LEFT + x);
    let e = left === 0xFF ? 0x50 : 0x4B;
    if (!left) { let y = irqByte(Q + 5) + 1; if (y === 3) y = 0; store(Q + 5, y); e = M[Q + 2 + y]; }
    let voice = 0;
    if (irqByte(Q + 1)) { if (irqByte(V.SFX + 1) !== 0xFF) voice = 1; else store(Q + 1, 0); }
    if (!voice) {
      if (irqByte(V.SFX + 2) === 0xFF) voice = 1;
      else { voice = irqByte(Q + 6) ^ 1; store(Q + 6, voice); }
    }
    store(V.SFX + 1 + voice, e);
  }
  a = irqByte(Q + 8);
  if (a) { store(V.SFX + 1, a); store(Q + 8, 0); store(Q + 1, 1); }
  if (irqByte(Q + 7)) { store(V.SFX, 0x45); store(V.SFX + 1, 0x4B); store(V.SFX + 1, 0x52); store(Q + 7, irqByte(Q + 7) - 1); }
  return P.sfx_play_frame();
};
// An effect's variables are three bytes each, one a voice, from $054E
const S = { LO: 0x054E, HI: 0x0551, BASE_LO: 0x0554, BASE_HI: 0x0557, ACC_LO: 0x055A, ACC_HI: 0x055D, STEP_LO: 0x0560, STEP_HI: 0x0563, FLAGS: 0x0566, PERIOD: 0x0569,
  WAVE_A: 0x056C, ATTACK: 0x056F, AT: 0x0572, ATTACK_LEFT: 0x0575, LEFT: 0x0578, WAVE_B: 0x057B, LENGTH: 0x057E, WAVE: 0x0581, SCRIPT: 0x0584, TICK: 0x0587 };
P.sfx_play_frame = () => {
  M[0x054C]++;
  sid(0x18, 0x1F);
  for (let x = 2; x >= 0; x--) {
    M[0x054D] = x; M[0x054B] = M[0x0548 + x];
    const a = irqByte(V.SFX + x);
    if (a & 0x80) continue;
    if (a & 0x40) P.sfx_start(x, M[0x054B]); else P.sfx_voice(x, M[0x054B]);
  }
};
P.sfx_voice = (x, y) => {
  M[S.TICK + x]--;
  if (M[S.TICK + x] & 0x80) {
    M[S.TICK + x] = M[S.PERIOD + x]; M[S.LEFT + x]--;
    const n = M[S.SCRIPT + x], at = M[0x058B + n] | M[0x0593 + n] << 8;
    P.setWord(0x044F, at);
    let c;
    for (;;) {                                                 // a script: 1 up, 2 down, $80 back to its note, $FF again
      c = M[at + M[S.AT + x]];
      if (c === 0xFF) { M[S.AT + x] = 0; continue; }
      M[S.AT + x]++;
      if (!(c & 0x80)) break;
      M[S.LO + x] = M[S.BASE_LO + x]; M[S.HI + x] = M[S.BASE_HI + x];
    }
    if (c === 1 || c === 2) {
      const f = M[S.LO + x] | M[S.HI + x] << 8, d = M[S.STEP_LO + x] | M[S.STEP_HI + x] << 8, to = c === 1 ? f + d : f - d;
      M[S.LO + x] = to; sid(y, to); M[S.HI + x] = to >> 8; sid(1 + y, to >> 8);
    }
    const d = (M[S.STEP_LO + x] | M[S.STEP_HI + x] << 8) + (M[S.ACC_LO + x] | M[S.ACC_HI + x] << 8);
    M[S.STEP_LO + x] = d; M[S.STEP_HI + x] = d >> 8;
  }
  if (M[S.FLAGS + x] & 0x80) M[S.WAVE + x] = M[0x054C] & 1 ? M[S.WAVE_A + x] : M[S.WAVE_B + x];
  if (M[S.FLAGS + x] & 0x40) {
    if (M[S.ATTACK_LEFT + x]) { M[S.ATTACK_LEFT + x]--; M[S.WAVE + x] = M[S.ATTACK + x]; } else { M[S.FLAGS + x] &= 0xBF; M[S.WAVE + x] = M[S.WAVE_B + x]; }
  }
  if (!M[S.LEFT + x]) { sid(4 + y, 0); store(V.SFX + x, 0xFF); return; }
  sid(4 + y, M[S.LENGTH + x] >> 1 >= M[S.LEFT + x] ? M[S.WAVE + x] & 0xFE : M[S.WAVE + x]);
};
P.sfx_start = (x, y) => {
  M[S.AT + x] = 0; sid(0x17, 0); M[S.TICK + x] = 0; sid(4 + y, 0); sid(6 + y, 0);
  const n = irqByte(V.SFX + x) & 0x1F, i = n << 3 & 255, a = 0x0668 + i, b = 0x0710 + i;
  store(V.SFX + x, n);
  M[S.STEP_LO + x] = M[a]; M[S.STEP_HI + x] = M[a + 1]; M[S.ACC_LO + x] = M[b + 5]; M[S.ACC_HI + x] = M[b + 6];
  M[S.FLAGS + x] = M[b]; M[S.PERIOD + x] = M[b] & 15; M[S.WAVE_A + x] = M[b + 1]; M[S.ATTACK + x] = M[b + 2];
  M[S.SCRIPT + x] = M[b + 3] >> 4; M[S.ATTACK_LEFT + x] = M[b + 3] & 15; M[S.LEFT + x] = M[b + 4]; M[S.LENGTH + x] = M[b + 4]; M[S.WAVE_B + x] = M[a + 4];
  const f = FREQ + (M[a + 7] << 1 & 255);
  M[S.LO + x] = M[S.BASE_LO + x] = M[f]; M[S.HI + x] = M[S.BASE_HI + x] = M[f + 1];
  for (let r = 0; r < 7; r++) sid(y + r, M[a + r]);
  M[0x058A] = 0xFF;
};

// ---- the music, a driver in Rob Hubbard's manner: three tracks of patterns of notes, and for each
// note an instrument, whose record says how its pitch, pulse and filter move. Three bytes each again
const T = { TRACK: 0xC2EC, AT: 0xC2EF, TICKS: 0xC2F2, LENGTH: 0xC2F5, WAVE: 0xC2F8, NOTE: 0xC2FB, INSTR: 0xC2FE, GATE: 0xC301, PULSE_UP: 0xC30D, HI: 0xC32F, LO: 0xC332, SLIDE: 0xC335, SLIDING: 0xC338,
  PULSE_LO: 0xC33F, PULSE_HI: 0xC342, FIRST: 0xC345, FRAMES: 0xC348, CUTOFF: 0xC34B, SWEEP: 0xC34E, FILTER_TICK: 0xC351, REPEAT: 0xC354, VIB_AT: 0xBDDB, VIB_DEPTH: 0xBDDE, VIB_BACK: 0xBDE1 };
const I = 0xC38E, J = 0xC43E;                                  // the instruments' records, in two parts of eight bytes
P.set_tune = a => {
  M[0xC32B] = M[0xC311 + a]; M[0xBE3E] = M[0xC31E + a]; M[0xC306] = a << 1;
  for (let y = 0; y < 6; y++) M[0xC4EE + y] = M[0xC4F4 + 6 * a + y];
  sid(0x17, 0); M[0xC32E] = 0x40;
};
P.music_stop = () => { M[0xC32E] = 0xC0; };
P.music_play = () => {
  sid(0x18, 0x1F);
  const c = M[0xC32E];
  if (c & 0x80) { if (c & 0x40) { for (let x = 2; x >= 0; x--) sid(4 + M[0xC2E8 + x], 0); M[0xC32E] = 0x80; } return; }
  if (c & 0x40) return P.music_begin();
  if (--M[0xC32C] & 0x80) M[0xC32C] = M[0xBE3E];               // every so many frames the beat stands still
  else if (--M[0xC310] & 0x80) M[0xC310] = M[0xC32B];
  for (let x = 2; x >= 0; x--) {
    M[0xC2EB] = M[0xC2E8 + x];
    if (M[0xC32C] && M[0xC310] === M[0xC32B]) {
      M[0xA6] = M[0xC4EE + x]; M[0xA7] = M[0xC4F1 + x];
      if (--M[T.TICKS + x] & 0x80) { if (P.music_note(x)) return; P.music_out(x); continue; }
      if (!(M[T.LENGTH + x] & 0x20) && !M[T.TICKS + x]) M[T.GATE + x] = 0xFE;
    }
    P.music_bend(x); P.music_out(x);
  }
};
P.music_begin = () => {
  for (let x = 2; x >= 0; x--) {
    const y = M[0xC2E8 + x];
    sid(4 + y, 0); sid(6 + y, 0);
    for (const t of [T.TRACK, T.AT, T.CUTOFF, T.TICKS, T.WAVE]) M[t + x] = 0;
    M[T.REPEAT + x] = 1; M[T.INSTR + x] = 5;
  }
  M[0xC32E] = 5;
};
// the next note of voice x: true when the tune has come to its end
P.music_note = x => {
  let a;
  while ((a = M[P.word(0xA6) + M[T.TRACK + x]]) === 0xFF) { M[T.TICKS + x] = 0; M[T.TRACK + x] = 0; M[T.AT + x] = 0; M[T.REPEAT + x] = 1; }
  if (a === 0xFE) { P.music_stop(); return true; }
  M[0xA8] = M[0xC542 + a]; M[0xA9] = M[0xC5AF + a];
  const p = P.word(0xA8), note = k => { M[T.LO + x] = M[FREQ + k]; M[T.HI + x] = M[FREQ + 1 + k]; };
  let y = M[T.AT + x];
  M[T.FRAMES + x] = 0; M[T.SWEEP + x] = 0; M[T.GATE + x] = 0xFF;
  const b = M[p + y];
  M[T.LENGTH + x] = b; M[0xC304] = b; M[T.TICKS + x] = b & 0x1F;
  if ((b & 0x60) !== 0x60) {
    M[T.SLIDING + x] = 0;
    if (b & 0x40) M[T.GATE + x]--;                             // a rest
    else {
      M[T.AT + x]++;
      if (b & 0x80) {                                          // an instrument, or a slide and its speed
        const c = M[p + ++y];
        if (c & 0x80) { M[T.SLIDING + x] = c; M[T.SLIDE + x] = M[p + ++y]; M[T.AT + x]++; } else M[T.INSTR + x] = c;
        M[T.AT + x]++;
      }
      const c = M[p + ++y];
      M[0xC33D] = c; M[T.NOTE + x] = c & 0x7F;
      note(c << 1 & 255);
    }
    P.music_instrument(x);
  }
  y = ++M[T.AT + x];
  if (M[p + y] === 0xFF) {
    M[T.AT + x] = 0;
    if (--M[T.REPEAT + x] === 0) {
      const n = M[P.word(0xA6) + ++M[T.TRACK + x]];
      if (!(n & 0x80)) { M[T.REPEAT + x] = n; M[T.TRACK + x]++; }
    }
  }
  return false;
};
P.music_instrument = x => {
  const y = M[0xC2EB], i = I + (M[T.INSTR + x] << 3 & 255), j = i - I + J;
  M[0xC306] = x; M[0xC307] = M[i + 2];
  if (!(M[0xC33D] & 0x80)) {
    sid(2 + y, M[i]); sid(3 + y, M[i + 1]); sid(5 + y, M[i + 3]); sid(6 + y, M[i + 4]);
    M[T.PULSE_UP + x] = 0; M[0xC30A + x] = 0; M[T.FIRST + x] = M[j + 3]; M[T.PULSE_HI + x] = M[i + 1]; M[T.PULSE_LO + x] = M[i];
  }
  M[T.WAVE + x] = M[0xC307];
};
P.music_out = x => {
  const y = M[0xC2EB];
  sid(4 + y, M[T.WAVE + x] & M[T.GATE + x]); sid(1 + y, M[T.HI + x]); sid(y, M[T.LO + x]);
  M[T.FRAMES + x]++;
};
P.music_bend = x => {
  const i8 = M[T.INSTR + x] << 3 & 255, i = I + i8, j = J + i8, y = M[0xC2EB];
  const pitch = n => { const f = FREQ + (n << 1 & 255); M[T.LO + x] = M[f]; M[T.HI + x] = M[f + 1]; };
  M[0xC32D] = i8; M[0xC33B] = M[i + 7]; M[0xC309] = M[i + 6];
  if (M[i + 5]) P.music_vibrato(x, M[i + 5]);
  const speed = M[0xC309];
  if (speed) {                                                 // the pulse goes up and down between two widths
    M[0xC0BF] = M[j + 5] & 15; M[0xC0A5] = M[j + 5] >> 4;
    const back = M[T.PULSE_UP + x], w = (M[T.PULSE_LO + x] | M[T.PULSE_HI + x] << 8) + (back ? -speed : speed) & 0xFFFF, hi = w >> 8 & 15;
    if (!back) { if (hi === M[0xC0A5]) M[T.PULSE_UP + x]++; } else if (hi === M[0xC0BF]) M[T.PULSE_UP + x]--;
    M[T.PULSE_HI + x] = hi; sid(3 + y, hi); M[T.PULSE_LO + x] = w; sid(2 + y, w);
  }
  const slide = M[T.SLIDING + x];
  if (slide) {
    const f = M[T.LO + x] | M[T.HI + x] << 8, d = M[T.SLIDE + x] | (slide & 0x3F) << 8;
    M[slide >= 0xBF ? 0xC0F2 : 0xC10C] = slide & 0x3F;
    const to = slide >= 0xBF ? f - d : f + d;
    M[T.LO + x] = to; M[T.HI + x] = to >> 8;
  }
  const fx = M[0xC33B];
  if (fx & 1 && M[T.HI + x] && M[T.TICKS + x]) {               // a drum: noise on its first frame, then the pitch falls
    if (((M[T.LENGTH + x] & 0x1F) - 1 & 255) < M[T.TICKS + x]) M[T.WAVE + x] = 0x80;
    else { M[T.HI + x]--; M[T.GATE + x] = 0xFE; }
  }
  const odd = M[T.FRAMES + x] & 1;
  if (fx & 2) M[T.WAVE + x] = odd ? M[i + 2] : M[j + 2];
  if (fx & 4) { if (M[T.FIRST + x]) { M[T.FIRST + x]--; M[T.WAVE + x] = M[j + 1]; } else M[T.WAVE + x] = M[i + 2]; }
  if (fx & 8) pitch(odd ? M[T.NOTE + x] : M[j + 4]);
  if (fx & 0x20) {
    const s = M[T.SWEEP + x] + M[j + 7];
    M[T.SWEEP + x] = s; sid(0x16, (s & 255) + M[T.CUTOFF + x] + (s >> 8)); sid(0x17, M[j + 6]);
  }
  if (fx & 0x40) {
    if (M[T.FIRST + x]) { M[T.FIRST + x]--; pitch(M[j]); } else if (!M[i + 5]) pitch(M[T.NOTE + x]);
  }
  if (fx & 0x80 && --M[T.FILTER_TICK + x] & 0x80) { M[T.FILTER_TICK + x] = M[j]; M[T.CUTOFF + x] += M[j + 1]; }
};
// the pitch goes up and down round the note by a part of the step from the note below
P.music_vibrato = (x, v) => {
  M[T.VIB_DEPTH + x] = v >> 3 & 15; M[0xC308] = v & 7;
  let up = true;
  if (M[T.VIB_BACK + x] & 0x80) { up = false; if (--M[T.VIB_AT + x] === 0 && ++M[T.VIB_BACK + x] & 0x80) up = true; }
  if (up) {
    M[T.VIB_AT + x]++;
    if (M[T.VIB_DEPTH + x] < M[T.VIB_AT + x]) { M[T.VIB_AT + x] = M[T.VIB_DEPTH + x]; M[T.VIB_BACK + x]--; M[T.VIB_AT + x]--; }
  }
  if (M[T.SLIDING + x]) return;
  const k = M[T.NOTE + x] << 1 & 255, word = a => M[a] | M[a + 1] << 8;
  const step = (word(FREQ + k) - word(FREQ - 2 + k) & 0xFFFF) >> (v & 7);
  M[0xC308] = 0xFF; M[0xA7] = step; M[0xA6] = step >> 8;
  let f = word(FREQ + k) - (M[T.VIB_DEPTH + x] >> 1) * step & 0xFFFF;
  if ((M[T.LENGTH + x] & 0x1F) >= 3) { f = f + M[T.VIB_AT + x] * step & 0xFFFF; M[T.LO + x] = f; M[T.HI + x] = f >> 8; }
  M[0xA8] = f; M[0xA9] = f >> 8;
};
};
})(typeof window !== 'undefined' ? window : globalThis);
/* port/src/g-stage.js */
// A stage from its banner to its end, the ship's death, the turns of two players, and the hazard
// rows.
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.stage = function (P) {
const V = root.DeltaVars, { M } = P;
const exit = () => P.irq_exit(), tail = () => P.play_frame_tail();

// ---- the chain of steps after the enemies: each hands on to the next while it has nothing to do
P.shield_step = () => {
  if (M[V.SHIELD_WAIT]) { M[V.SHIELD_WAIT]--; M[V.SHIP_HIT] = 0; }
  else if (M[V.OWNED + 6] && M[V.SHIP_HIT]) {
    M[V.SHIP_HIT] = 0;
    if (--M[V.SHIELD_LEFT] === 0) for (const a of [V.OWNED + 6, 0x0F36, 0x0F3D, 0x0F4C, 0x0F2C]) M[a] = 0;
    M[V.SHIELD_WAIT] = 0x10;
  }
  return P.death_sequence_step();
};
P.death_sequence_step = () => {
  const y = M[V.DEATH];
  if (y === 0) return P.stage_start_step();
  if (y === 1) {
    M[V.FADE_OUT] = 1; P.ship_death_weapons(); M[V.DEATH]++;
    if (!M[V.KEEP_ROWS] && M[V.ROWS]) M[V.FADE_ROWS] = 1;
  } else if (!M[V.FADE_OUT] && !M[V.FADE_ROWS]) M[V.DEATH] = 0;
  return tail();
};
P.stage_start_step = () => {
  const y = M[V.STAGE_START];
  if (y === 0) return P.death_restart_step();
  if (y === 1) return P.jmp_1ce0();
  if (y === 2) {
    if (!M[V.FADE_IN]) {
      if (!M[V.TIMER]) M[V.TIMER_HI]--;
      M[V.TIMER]--;
      if (!M[V.TIMER_HI]) { M[0x43D6] = 0; M[V.FADE_OUT]++; M[V.STAGE_START]++; }
    }
    return tail();
  }
  if (!M[V.FADE_OUT]) {
    P.stage_start_flag();
    const rows = M[V.ROWS_WANTED];
    if (rows === 0) { M[V.ROWS] = 0; M[V.TOP_LINE] = 0xF3; M[V.TOP_BAND] = 0xD0; }
    else if (rows === 1) { M[V.MID_LINE] = 0xDD; M[V.MID_BAND] = 0x74; }
    else { M[V.MID_LINE] = 0xC5; M[V.MID_BAND] = 0x44; }
  }
  return tail();
};
P.stage_start_flag = () => { if (M[V.CLEARED]) M[V.SHIP_HIT] = 0; M[V.STAGE_START] = 0; };
P.jmp_1ce0 = () => { if (M[V.DRAW_BANNER]) return tail(); M[V.FADE_IN] = 1; P.set_speed_jumps(); return P.stage_bands_setup(); };
// the wave lists of stages 1-22 and 23-32: the page they are read from
P.set_speed_jumps = () => {
  let page = 0xB8;
  if (M[V.STAGE] >= 0x16) { if (M[V.STAGE] === 0x16) P.set_129a_if_129b(); page++; }
  for (const a of [0x3F85, 0x8089, 0x8152]) P.setWord(a, page << 8);
};
P.set_129a_if_129b = () => { if (M[V.CLEARED]) M[V.WAVE] = 1; };
P.stage_bands_setup = () => {
  M[V.FRAME_HOLD] = 1; M[0x11A9] = 0;
  P.sprites_from_template();
  const rows = M[V.ROWS_WANTED] || M[V.ROWS];
  M[V.TOP_LINE] = 0x7E; M[V.TOP_BAND] = 0xC8;
  if (!rows) { M[V.END_LINE] = 0xF3; M[V.END_BAND] = 0xD0; return P.stage_rows_next(); }
  M[V.MID_LINE] = 0x7E; M[V.MID_BAND] = 0xC8;
  const [line, band, low, end, last] = rows === 1 ? [0x47, 0x67, 0xE0, 0xDD, 0x74] : [0x45, 0x2A, 0xCB, 0xC5, 0x44];
  M[V.TOP_LINE] = line; M[V.TOP_BAND] = band; M[V.LOW_Y] = low; M[V.END_LINE] = end; M[V.END_BAND] = last;
  return P.jmp_19c2();
};
P.jmp_19c2 = () => { if (!M[V.TWO_PLAYERS] || M[V.KEEP_ROWS]) return P.stage_rows_next(); M[V.STAGE_START]++; return P.hazards_stage_setup(); };
P.stage_rows_next = () => { M[V.STAGE_START]++; return M[V.ROWS] === M[V.ROWS_WANTED] ? tail() : P.hazards_stage_setup(); };
P.death_restart_step = () => {
  const y = M[V.RESTART];
  if (y === 0) return P.hiscore_entry_step();
  if (y === 1) {
    P.wave_type1_count(); M[0x11A9] = 1; P.sprites_clear_xy(); P.ship_reset_position(); M[V.RESTART]++;
    if (M[V.ROWS_WANTED]) { M[V.TOP_RUNS] = 1; M[V.LOW_RUNS] = 1; M[V.ROWS_ENDING] = 0; }
  } else if (!M[V.FADE_IN]) { M[V.RESTART] = 0; M[V.KEEP_ROWS] = 0; P.clear_0f70(); }
  return tail();
};
P.wave_type1_count = () => { M[V.FADE_IN] = 1; M[0x90AE] = M[0xFA80 + M[V.STAGE]]; };
P.clear_0f70 = () => { P.fill(V.SHOTS, V.IN_FLIGHT, 0); return P.difficulty_set(); };
P.difficulty_set = () => {
  const from = 0xFA20 + 32 * Math.min(M[V.LOOPS], 2);
  for (let x = 0; x < 32; x++) M[0x9F00 + x] = M[from + x];
  M[0xB382] = 2; M[0xB383] = 0; M[0x117C] = 0;
};
P.ship_reset_position = () => {
  M[V.XHI] = 0; M[V.FRAME] = 0xA4; M[V.X] = 0x40; M[V.Y] = 0x5E; M[V.ANIM_AT] = 0x12; M[V.ANIM_FROM] = 0x12; M[V.MOVE_UP] = 0; M[V.MOVE_DOWN] = 0;
};

// ---- the ship hit
P.ship_death_step = () => {
  const y = M[V.SHIP_HIT];
  if (y === 0) return P.stage_clear_step();
  if (y === 1) {
    M[0x11AD] = 1; M[V.ANIM_FROM] = 0; M[V.ANIM_AT] = 2; M[V.PENDING] = 0x40; M[V.SHIP_HIT]++; M[V.LIVES]--;
    P.sfx_death(); P.attack_pattern_pick();
    M[V.WAVE_SAVED] = M[V.WAVE] - 1;
    return tail();
  }
  if (y === 2) {
    if (M[V.PENDING]) { M[V.PENDING]--; return tail(); }
    M[V.SHIP_HIT]++;
    if (!M[V.LIVES]) return P.game_over_hiscore_prep();
    if (M[V.TWO_PLAYERS] && M[V.OTHER_LIVES]) return P.next_player_turn();
    M[V.KEEP_ROWS] = 1; M[V.ROWS_WANTED] = M[V.ROWS];
    return P.turn_start();
  }
  M[V.SHIP_HIT] = 0; P.set_1288_12fa(0);
  return P.stage_restart(1);
};
P.set_1288_12fa = x => { M[V.SHOP] = x; M[V.SHOP_LAST] = x; };
P.attack_pattern_pick = () => {
  const at = M[P.word(0x3F85) + M[V.WAVE]] * 8;
  M[V.SAVED_GROUP] = M[0x08] = at & 255;
  return P.attack_pattern_hi(at >> 8);
};
P.attack_pattern_hi = hi => { M[V.SAVED_GROUP + 1] = M[0x09] = hi + 0xAB; M[V.GROUP_SIZE] = M[P.word(0x08) + 3] & 7; };
P.next_player_turn = () => {
  M[V.ROWS_WANTED] = M[0x1229];
  P.swap_players();
  M[V.ROWS] = M[0x1229]; M[V.KEEP_ROWS] = 0;
  return P.turn_start();
};
P.turn_start = () => {
  M[V.TIMER] = 0x80; M[V.TIMER_HI] = 1; M[V.DEATH] = 1; M[V.STAGE_START] = 1; M[V.RESTART] = 1;
  P.banner_player_setup();
  return tail();
};
P.stage_restart = x => {
  M[0x11AC] = x; M[V.NEXT_GROUP] = M[V.SAVED_GROUP]; M[V.NEXT_GROUP + 1] = M[V.SAVED_GROUP + 1]; M[V.WAVE] = M[V.WAVE_SAVED];
  P.enemies_clear();
  return P.wave_delay_set();
};
P.wave_delay_set = () => { M[V.WAVE_WAIT] = 0x30; return tail(); };
P.swap_players = () => {
  for (let y = 2; y; y--) { P.swap(0x107B + y, 0x9FB7 + y); P.swap(0x12F4 + y, 0x9FBE + y); P.swap(0x0F22 + y, 0x9FC8 + y); }
  P.swap(V.LIVES, V.OTHER_LIVES); P.swap(V.ROWS, 0x1229); P.swap(V.WAVE_SAVED, 0x9FC1);
  for (let y = 5; y; y--) P.swap(V.SCORE + y, 0x9FB9 + y);
  M[V.PLAYER] ^= 1;
  return P.swap_players_icons();
};
P.swap_players_icons = () => {
  for (let y = 7; y; y--) for (const [a, b] of [[0x0EFF, 0x9FC1], [0x0F2F, 0x1229], [0x0F36, 0x1230], [0x0F45, 0x9FCA], [0x0F1B, 0x9FD1], [0x0F25, 0x9FD9]]) P.swap(a + y, b + y);
  P.swap(V.GROUP_SIZE, 0x9FD9);
  return P.swap_players_b();
};
P.swap_players_b = () => { for (let y = 5; y; y--) P.swap(0x12F6 + y, 0x9FE4 + y); P.swap(V.LOOPS, V.LOOPS + 1); };

// ---- the stage cleared
P.stage_clear_step = () => {
  const y = M[V.CLEARED];
  if (y === 0) return P.orbiter_step();
  if (y === 1) { P.set_collisions_y(0); M[0x112B] = 0; return P.stage_advance(); }
  M[V.CLEARED] = 0; M[V.SHIP_HIT] = 0; P.enemies_clear_7();
  return tail();
};
P.set_collisions_y = y => { M[0x1117] = y; M[V.TOUCH] = y; };
P.stage_advance = () => { const y = M[V.STAGE] + 1 & 255; if (y === 0x20) return P.game_completed(); M[V.STAGE] = y; return P.next_stage_setup(); };
P.next_stage_setup = () => {
  M[V.ROWS_WANTED] = M[0xF900 + (M[V.STAGE] << 2 & 255)] & 3;
  M[V.DEATH] = 1; M[V.STAGE_START] = 1; M[V.RESTART] = 1; M[V.KEEP_ROWS] = 1; M[V.TIMER] = 0x80; M[V.TIMER_HI] = 1; M[V.CLEARED]++;
  P.stage_banner_setup();
  return tail();
};
P.game_completed = () => {
  M[V.TUNE] = 0x0D; M[V.STAGE] = 0xFF; M[V.WAVE] = 0xFF; M[V.DEATH] = 1; M[V.STAGE_START] = 1; M[V.KEEP_ROWS] = 0; M[V.TIMER] = 0x80; M[V.TIMER_HI] = 3;
  P.banner_from_fb70(); P.enemies_clear(); M[V.LOOPS]++;
  return tail();
};
P.enemies_clear_7 = () => { M[V.GROUP_SIZE] = 7; return P.enemies_clear(); };
P.enemies_clear = () => {
  M[V.FRAME_HOLD] = 0;
  for (const t of [V.ALIVE, V.DELAY, V.EXPLODING, V.DX, V.DY]) P.fill(t + 1, t + 7, 0);
  M[V.TO_COME] = 0; M[V.SPAWNER] = 0; M[V.ESCAPED] = 1;
  return P.waves_reset();
};
P.waves_reset = () => { M[V.GONE] = 7; M[V.NEED] = M[V.GROUP_SIZE]; M[V.WHOLE_WAVE] = 1; M[V.SHIP_HIT] = 0; return P.fire_rate_set(); };
P.fire_rate_set = () => { M[V.FIRE_RATE] = M[0x9F00 + (Math.min(M[V.STAGE], 15) >> 1)]; P.fill(V.FIRE_COUNT + 1, V.FIRE_COUNT + 7, 0); };
P.purchase_state_clear = () => { P.fill(V.BOUGHT, V.CHANGE, 0); P.fill(0x9FE5, 0x9FE9, 0); M[0x9FD9] = 7; };
P.purchase_reset = () => { M[V.GROUP_SIZE] = 7; M[0x9FD9] = 7; return P.purchase_state_clear(); };

// ---- the score
P.score_add_points = a => {
  if (a === 100) { M[V.PENDING + 4]++; return; }
  for (; a >= 10; a -= 10) M[V.PENDING + 5]++;
  M[V.PENDING + 6] += a;
};
P.score_add_pending = () => {
  for (let x = 5; x; x--) {
    let v = M[V.SCORE + x] + M[V.PENDING + 1 + x] & 255;
    for (; v >= 10; v -= 10) M[V.PENDING + x]++;
    M[V.SCORE + x] = v; M[V.PENDING + 1 + x] = 0;
  }
  return P.extra_life_check();
};
P.extra_life_check = () => {
  const at = 0x43F0 + M[V.PLAYER];
  if (M[at] !== M[V.SCORE + 2]) return;
  M[at] = (M[at] + 1) % 10; M[0x43F2]++;
  M[V.LIVES] = M[V.LIVES] + 1 === 10 ? 9 : M[V.LIVES] + 1;
  P.sfx_extra_life();
};

// ---- the hazard rows: seven sprites along the top and seven along the bottom, each hazard two
// sprites high, taken from a list as a sprite comes free
P.hazards_stage_setup = () => {
  const n = M[V.ROWS_WANTED], y = M[V.STAGE] << 2 & 255;
  if (!n) { M[V.ROWS_ENDING] = 1; return tail(); }
  M[V.ROWS] = n; M[V.TOP_RUNS] = 1; M[V.LOW_RUNS] = 1; M[V.ROWS_ENDING] = 0;
  M[V.ROW_COLOURS] = M[0xF901 + y] >> 4; M[V.ROW_COLOURS + 1] = M[0xF901 + y] & 15; M[V.ROW_COLOURS + 2] = M[0xF902 + y] & 15;
  M[V.TOP_AT] = 0;
  P.set_d4_from_f900(y); P.hazard_rows_clear();
  return tail();
};
P.set_d4_from_f900 = y => { M[V.ROW_SHAPES] = M[0xF900 + y] >> 2; return P.hazard_rows_config(y); };
P.hazard_rows_config = y => { M[V.LOW_AT] = M[0xF902 + y] >> 4; for (const a of [V.ROW_PAGE, 0x20EF, 0x2107, 0x212F]) M[a] = M[0xF903 + y]; };
P.hazard_rows_clear = () => { for (const t of [V.TOP_X, V.LOW_X, V.TOP_ON, V.LOW_ON]) P.fill(t + 1, t + 7, 0); M[V.TOP_HI] = 0; M[V.LOW_HI] = 0; };
P.hazard_rows_step = () => {
  M[0x1037] = M[0x1037] + 1 & 7;
  if (M[0x1037]) return exit();
  // no new hazards while a stage's banner has long enough to run
  if ((M[V.CLEARED] || !M[V.KEEP_ROWS]) && M[V.STAGE_START] === 2 && !M[V.ROWS_ENDING] && M[V.TIMER] >= 0x68 && M[V.TIMER_HI]) return exit();
  return P.hazard_rows_spawn();
};
P.hazard_rows_spawn = () => {
  const free = on => { let x = 7; while (x && M[on + x]) x--; return x; };
  // one row's next hazard: true when it could not be placed, or the list has come to its end
  const spawn = (on, at, page, upper) => {
    const x = free(on);
    if (!x) return true;
    const n = M[(M[page] << 8) + M[at]];
    if (!n) return true;
    if (upper) { P.top_slot_anim_start(M[0xD000 + n], x, n); M[V.TOP_HI] |= M[0x1088 + x]; } else { P.bottom_slot_anim_start(M[0xD100 + n], x, n); M[V.LOW_HI] |= M[0x1088 + x]; }
    M[on + x] = 1;
    M[(upper ? V.TOP_X : V.LOW_X) + x] = 0x4F;
    if (upper) P.top_slot_anim_start_b(M[0xD100 + n], x, n); else P.bottom_slot_anim_start_b(M[0xD000 + n], x, n);
    return !M[(M[page + 0x28] << 8) + (M[at] + 1 & 255)];
  };
  if (M[V.TOP_RUNS]) { M[V.TOP_AT]++; if (spawn(V.TOP_ON, V.TOP_AT, V.ROW_PAGE, true) && M[V.ROWS_ENDING]) M[V.TOP_RUNS]--; }
  if (M[V.LOW_RUNS]) { M[V.LOW_AT]++; if (spawn(V.LOW_ON, V.LOW_AT, 0x2107, false) && M[V.ROWS_ENDING]) M[V.LOW_RUNS]--; }
  return exit();
};
// a hazard's frames: a list of steps in the tables at $D200, $FF going back to its start. The top
// row's sprites number their frames from $30 or $4A, the bottom row's from the stage's ROW_SHAPES;
// frame $9B is the empty one
const topFrame = a => { if (a >= 0x0F) { a = a + 0x30 & 255; if (a !== 0x9B) a = a + 0x19 + (a > 0x9B ? 1 : 0) & 255; } return a; };
const lowFrame = a => { a = a + 0x30 & 255; return a === 0x9B ? a : a + M[V.ROW_SHAPES] + (a > 0x9B ? 1 : 0) & 255; };
// from stage page $D5 on a hazard keeps still: its place in the list is its frame
const still = a => (a === 0x9B ? a : a - M[V.ROW_SHAPES] - 0x30 - (a < M[V.ROW_SHAPES] ? 1 : 0) & 255);
const moving = () => M[V.ROW_PAGE] < 0xD5;
const start = (pos, from, frames, fMoving, fStill) => (a, x, y) => {
  M[pos + x] = a; M[from + x] = a;
  if (moving()) { M[V.POS_HI] = y; M[frames + x] = fMoving(M[0xD200 + a]); M[pos + x] = a + 1; } else M[frames + x] = fStill(a);
};
P.top_slot_anim_start = start(0x9F86, 0x9FA2, 0xBE, topFrame, still);
P.top_slot_anim_start_b = start(0x9F7F, 0x9F9B, 0xB7, topFrame, still);
P.bottom_slot_anim_start = start(0x9F94, 0x9FB0, 0xCC, lowFrame, a => a);
P.bottom_slot_anim_start_b = start(0x9F8D, 0x9FA9, 0xC5, lowFrame, a => a);
P.wave_tail_9480 = () => { if (M[V.STAGE_START] === 1 || M[V.RESTART] !== 1) return P.hazard_frames_step(); };
P.hazard_frames_step = () => {
  const y = M[0x43C7] = M[0x43C7] + 1 & 3;
  if (y & 1) {
    if (!M[V.PLAYING]) return;
    return M[0x43F2] ? P.lives_blink() : P.enemy_ai_step();
  }
  return y ? P.hazard_frames_top() : P.hazard_frames_bottom();
};
const frames = (pos, from, to, f) => {
  for (let x = 14; x; x--) {
    let at = M[pos + x], a = M[0xD200 + at];
    if (a === 0xFF) { at = M[from + x]; a = M[0xD200 + at]; }
    M[to + x] = f(a); M[pos + x] = at + 1;
  }
};
P.hazard_frames_top = () => { if (moving()) return frames(0x9F7F, 0x9F9B, 0xB7, topFrame); for (let x = 14; x; x--) M[0xB7 + x] = still(M[0x9F7F + x]); };
P.hazard_frames_bottom = () => { if (moving()) return frames(0x9F8D, 0x9FA9, 0xC5, lowFrame); for (let x = 14; x; x--) M[0xC5 + x] = M[0x9F8D + x]; };
};
})(typeof window !== 'undefined' ? window : globalThis);
/* port/src/g-title.js */
// The title: its three pages in turn, its keys, the demonstration, the high scores and the way into
// a game and out of it.
(function (root) {
'use strict';
root.DeltaGroups = root.DeltaGroups || {};
root.DeltaGroups.title = function (P) {
const V = root.DeltaVars, { M, io } = P;
const exit = () => P.irq_exit();

// ---- the start of the program, with the interrupt held off
P.game_entry = () => {
  io.ciaWrite(0x0E, 0);
  M[V.BAND] = 0x88; M[V.BAND + 1] = 0x18;
  for (const [r, v] of [[0x11, 0], [0x12, 0x2E], [0x1A, 0x81], [0x20, 0], [0x21, 0], [0x15, 0xFF], [0x1C, 0xFF], [0x18, 0x12], [0x16, 7]]) io.vicWrite(r, v);
  io.cia2Write(2, 0x3F); io.cia2Write(0, 0x96);
  P.clear_screen(); P.title_init(); P.title_state_reset();
  io.vicRead(0x1E);
  P.set_tune(0x0B);
};
P.title_init = () => {
  M[0x11A9] = 1; M[V.KEY_LATCH] = 1;
  P.sprites_clear_xy(); M[V.XHI] = 0; M[V.X] = 0;
  M[V.OPTIONS_SHOWN] = 0; P.fill(V.PAGE_STATE, V.PAGE_STATE + 2, 0); M[V.DEMO] = 0;
  P.reset_1110_block(); P.clear_bullets(); P.char_ptrs_park();
  M[V.LAUNCH] = 0; P.setWord(0x3B86, 0x1768);                  // the banner drawer leaves the interrupt when done
};
P.title_state_reset = () => {
  M[V.TITLE_STEP] = 2; M[V.TITLE_PAGE] = 2;
  for (const a of [V.SHOP, V.IN_STAGE, 0x0FAF, V.TITLE_OUT, V.FADE_OUT, V.TITLE_IN, V.FADE_IN, 0x0FCF, 0x114D, V.MULTI1, V.MULTI2, 0x1084, V.HIDE_ICONS, 0x0F2D, 0x0FAD, 0x0FAE, V.ICON_COLOUR]) M[a] = 0;
  P.fill(V.COLOUR, V.COLOUR + 7, 0); P.fill(0x0FC8, 0x0FCB, 0);
  M[V.TOP_LINE] = 0x4C; M[V.TOP_BAND] = 0x64;
  P.setWord(0x3BB4, 0xF7B0); M[0x3765] = 0x82; P.setWord(0x376B, 0x0FCB);
  P.clear_slot_tables();
};
P.reset_1110_block = () => {
  P.fill(V.UP_LEFT, V.DOWN_AT, 0x80);
  for (const a of [0x12D0, 0x12D1, V.BURST, 0x110C, 0x110D, 0x110E]) M[a] = 0;
  M[V.SHOTS_LEFT] = 3;
};
P.clear_slot_tables = () => {
  for (let x = 7; x; x--) for (const a of [0x0EFF, 0x0F2F, 0x0F36, 0x0F45, 0x0F25, 0x0F1B, 0x9FC1, 0x1229, 0x1230, 0x9FCA, 0x9FD1, 0x9FD9]) M[a + x] = 0;
  M[V.BLINKS] = 0; M[V.CREDITS] = 0; M[V.PAUSED] = 0;
};

// ---- the pages in turn: shown, faded, and the next one's picture copied in
P.jmp_955b = () => {
  if (!M[V.DEMO]) return P.interlude_step(M[V.TITLE_STEP]);
  M[0x0FAF] = 1;                                               // the demonstration's weapons fly
  return P.lasers_move();
};
P.interlude_step = y => {
  if (y === 0) { if (--M[0x0FAF] === 0) M[V.TITLE_STEP] = 1; }
  else if (y === 1) { M[V.FADE_OUT] = 1; M[V.TITLE_OUT] = 1; M[V.TITLE_STEP]++; }
  else if (y === 2) {
    if (!M[V.FADE_OUT]) {
      const page = (M[V.TITLE_PAGE] + 1) % 3;
      M[V.TITLE_PAGE] = page; M[V.FRAME_HOLD] = 1; M[0x117F] = 1; M[V.PAGE_STATE + page] = 1; M[V.TITLE_STEP]++;
      P.sprites_clear_xy();
    }
  } else if (y === 3) {
    const page = M[V.TITLE_PAGE];
    if (!M[V.PAGE_STATE + page]) {
      M[0x117F] = 0; M[V.FADE_IN] = 1; M[V.TITLE_IN] = 1;
      M[0x1187] = M[0x0FEB + page]; M[0x1183] = M[0x1186] = M[0x0FEE + page]; M[0x1167] = M[0x1004 + page]; M[0x1166] = M[0x116B] = M[0x1007 + page];
      P.ship_reset_position(); M[V.TITLE_STEP]++;
    }
  } else if (!M[V.FADE_IN]) { M[V.TITLE_STEP] = 0; return P.demo_start(); }
  return P.banner_draw_step();
};
P.interlude_page_step = () => {
  const page = M[V.TITLE_PAGE], s = M[V.PAGE_STATE + page];
  const lines = (colour, from) => { M[V.PAGE_STATE + page]++; M[0x3B92] = colour; P.cursor_reset(); for (let i = 0; i < 4; i++) M[V.BANNER_LINES + i] = M[from + 4 * page + i]; };
  if (s === 1) { M[0x43E3] = 1; return page === 0 ? P.copy_sprite_rows_a() : page === 1 ? P.copy_sprite_rows_b() : P.copy_sprite_rows_c(); }
  if (s === 2) lines(0x40, 0x1040);
  else if (s && !M[V.DRAW_BANNER]) { if (s === 3) lines(0x4A, 0x104C); else M[V.PAGE_STATE + page] = 0; }
  return P.jmp_955b();
};

// ---- the demonstration: joystick input recorded for eight frames a byte
P.demo_start = () => {
  if (M[V.TITLE_PAGE] === 2) {
    M[V.GROUP_SIZE] = 7; P.enemies_clear();
    M[V.DEMO_TICK] = 0; M[V.DEMO_AT] = 0; M[V.OWNED + 3] = 0; M[V.SHOP] = 0;
    P.purchase_state_clear();
    M[V.DEMO] = 1; M[0x0F91] = 0x1F; M[V.CREDITS] = 3;
    P.setWord(0x8089, 0xB991); P.setWord(0x8152, 0xB991);
    M[V.WAVE] = 0xFF; P.setWord(V.NEXT_GROUP, 0xABF0);
  }
  return P.banner_draw_step();
};
P.demo_joystick_patch = () => { P.setWord(0x3389, 0x0F90); };
P.demo_input_step = () => {
  if (!M[V.DEMO]) return exit();
  let y = M[V.DEMO_TICK] + 1;
  if (y === 8) { M[V.DEMO_AT]++; y = 0; }
  M[V.DEMO_TICK] = y;
  const v = M[0x9F40 + M[V.DEMO_AT]];
  if (v === 0xFF) { M[V.DEMO] = 0; return exit(); }
  M[0x0F91] = v;
  P.demo_joystick_patch(); P.read_joysticks();
  return exit();
};
P.demo_ship_move = () => (M[V.DEMO] ? P.ship_move() : P.xhigh_rebuild());
P.title_icon_collisions = () => { M[V.TOUCH] = io.vicRead(0x1E); return P.ship_icon_test(); };

// ---- the keys
const row = v => { io.ciaWrite(0, v); return io.ciaRead(1); };
P.scan_title_keys = () => {
  P.fill(0x43D0, 0x43D3, 0);
  const v = row(0xFE);
  if (!(v & 0x10)) M[0x43D0] = 1;                              // F1
  if (!(v & 0x20)) M[0x43D1] = 1;                              // F3
  if (!(v & 0x40)) M[0x43D2] = 1;                              // F5
  if (!(row(0x7F) & 0x10)) M[0x43D3] = 1;                      // Space
  io.ciaWrite(0, 0xFF);
};
P.irq_title_keys = () => {
  if (M[V.LAUNCH]) return exit();
  P.scan_title_keys();
  if (M[V.KEYBOARD]) P.read_keys(); else P.joystick_read_real();
  const held = M[V.KEY_LATCH];
  if (M[V.FIRE]) return held ? exit() : P.title_start_game();
  if (M[0x43D3]) return held ? exit() : P.title_key_latch();
  if (M[0x43D0]) return held ? exit() : P.title_toggle_f1();
  if (M[0x43D1]) return held ? exit() : P.title_toggle_f3();
  if (M[0x43D2]) return held ? exit() : P.title_toggle_f5();
  M[V.KEY_LATCH] = 0;
  if (M[V.OPTIONS_SHOWN]) M[V.OPTIONS_SHOWN]--;
  return exit();
};
P.title_key_latch = () => { M[V.OPTIONS_SHOWN] = 0xFF; M[V.KEY_LATCH] = 1; return exit(); };
P.title_toggle_f1 = () => { M[V.TWO_PLAYERS] ^= 1; return P.title_key_latch(); };
P.title_toggle_f3 = () => { M[V.KEYBOARD] ^= 1; return P.title_key_latch(); };
P.title_toggle_f5 = () => { M[V.EFFECTS] ^= 1; return P.title_key_latch(); };
P.title_start_game = () => { M[V.LAUNCH] = 1; M[V.OPTIONS_SHOWN] = 0; return P.start_mark_bullets(); };
P.start_mark_bullets = () => { for (const p of [0x4D, V.BEAM1, V.BEAM2]) M[P.word(p) + 1] = 0x2E; return exit(); };
P.read_controls = () => (M[V.KEYBOARD] ? P.read_keys() : P.read_joysticks());
P.read_keys = () => {
  P.fill(V.FIRE, V.RIGHT, 0);
  if (!(row(0xFE) & 2)) M[V.FIRE] = 1;                         // Return
  if (!(row(0xFD) & 2)) M[V.UP] = 1;                           // W
  if (!(io.ciaRead(1) & 4)) M[V.LEFT] = 1;                     // A
  if (!(row(0xFB) & 4)) M[V.RIGHT] = 1;                        // D
  if (!(io.ciaRead(1) & 0x80)) M[V.DOWN] = 1;                  // X
};
P.joystick_read_real = () => { P.setWord(0x3389, 0xDBFF); return P.read_joysticks(); };
P.read_joysticks = () => {
  io.ciaWrite(0x0D, 0x7F);
  P.fill(V.FIRE, V.RIGHT, 0);
  const from = P.word(0x3389);                                 // the ports, or the demonstration's input
  for (let y = 2; y; y--) {
    const v = P.rd(from + y);
    M[0x10FF] = v;
    if (!(v & 0x10)) M[V.FIRE] = 1;
    for (let b = 0; b < 4; b++) if (!(v & 1 << b)) M[V.UP + b] = 1;
  }
  io.ciaWrite(0x0D, 0x81);
};

// ---- into a game
P.game_start_scores = () => {
  P.fill(V.SCORE + 1, V.SCORE + 5, 0); P.fill(V.PENDING + 1, V.PENDING + 6, 0); P.fill(0x9FB8, 0x9FBE, 0); M[0x9FC9] = 0;
  M[V.PLAYER] = 1;
  if (M[V.TWO_PLAYERS]) { M[V.LIVES] = 3; M[V.OTHER_LIVES] = 3; P.draw_lives(); } else { M[V.LIVES] = 0; P.draw_lives(); M[V.LIVES] = 3; }
  P.draw_score(); M[V.PLAYER]--; P.draw_score(); P.draw_lives();
  return exit();
};
P.interlude_game_start = y => {
  if (y === 2) {
    if (!M[V.FADE_OUT]) { P.banner_player_setup(); M[V.LAUNCH]++; P.play_patches_on(); M[V.BANNER_HOLD] = 0; M[V.DRAW_BANNER] = 1; M[0x117F] = 1; }
    return exit();
  }
  if (M[V.DRAW_BANNER]) return P.banner_draw_step();
  P.wave_setup_start();
  M[V.STAGE_START] = 1; M[V.RESTART] = 1; M[V.TIMER_HI] = 1; M[0x0FFF] = 1;
  P.set_tune_request(1);
  M[V.TIMER] = 0x60; M[V.SHIP_HIT] = 3; M[V.LAUNCH] = 0;
  return exit();
};
P.wave_setup_start = () => {
  M[V.IN_STAGE] = 1; M[V.TOP_LINE] = 0xF3; M[V.TOP_BAND] = 0xD0;
  P.set_stage_rows_y(0);
  for (const a of [0x1229, V.ROWS_WANTED, V.STAGE, 0x114D, V.CLEARED]) M[a] = 0;
  P.purchase_reset(); P.reset_1110_block(); P.char_ptrs_park(); P.clear_bullets();
  M[V.MID_LINE] = 0xC5; M[V.MID_BAND] = 0x44; M[0x1183] = 0x0B; M[0x1186] = 0x0B; M[0x1187] = 0x0C;
  M[V.WAVE_SAVED] = 0xFF; M[0x9FC1] = 0xFF; P.setWord(V.SAVED_GROUP, 0xAE38); P.setWord(0x9FBF, 0xAE38);
  P.sprites_clear_xy(); M[V.XHI] = 0; M[V.X] = 0;
  M[0x0F2D] = 0x0E; M[V.ICON_COLOUR] = 0x0E;
  P.setWord(0x3B86, 0x3C7A); P.setWord(0x3389, 0xDBFF);        // the banner drawer goes on to the orbiter; the real joysticks
  P.set_speed_jumps();
  for (const a of [V.ANY_HIT, V.WAVE_TIME, V.HIDE_ICONS, V.TOUCH, 0x1117, 0x112B]) M[a] = 0;
  M[V.FRAME_HOLD] = 1; M[0x43F0] = 1; M[0x43F1] = 1;
};
P.play_patches_on = () => {
  M[0x3B92] = 0x4A; M[0x3765] = 0x5E; P.setWord(0x376B, 0x105F); M[0x36EE] = 0; M[V.PLAYING] = 0; M[0x2A06] = 0xA9; M[0x2A19] = 0xA9;
  P.clear_slot_tables();
};
P.set_stage_rows_y = y => { M[V.ROWS] = y; M[V.LOOPS] = y; M[V.LOOPS + 1] = y; };

// ---- out of it
P.game_over_begin = () => { M[V.FADE_OUT] = 1; M[V.FADE_ROWS] = 1; M[V.GAME_OVER] = 1; M[V.SHIP_HIT] = 0; return P.xhigh_rebuild(); };
P.game_over_step = () => {
  const y = M[V.GAME_OVER];
  if (y === 0) return P.game_over_wait();
  if (y === 1) {
    if (!M[V.FADE_ROWS] && !M[V.FADE_OUT]) { M[0x0FFF] = 1; M[0x43E3] = 1; P.title_init(); M[V.GAME_OVER]++; }
    return exit();
  }
  P.title_state_reset(); M[V.GAME_OVER] = 0; M[V.PLAYING] = 0;
  return exit();
};
P.game_over_wait = () => (M[V.STAGE_START] === 2 && !M[V.FADE_IN] ? P.stage_gfx_sequence() : P.banner_draw_step());
P.game_over_start = () => {
  M[V.FADE_OUT] = 1; M[V.FADE_ROWS] = 1; M[V.GAME_OVER] = 1; M[V.PLAYING] = 0; M[V.SHIP_HIT] = 0; M[V.SHOP] = 0;
  M[V.TOP_SPEED] = 3; M[V.LOW_SPEED] = 3; P.fill(V.Y, V.Y + 7, 3);
  P.ship_death_weapons(); P.stars_update(); M[V.TUNE] = 0x0C;
  return P.irq_panel_sprites();
};
P.pause_check = () => {
  if (M[V.PAUSED]) return P.paused_step();
  if (M[V.IN_STAGE] && !M[V.SHIP_HIT] && !M[V.CLEARED] && !M[V.LAUNCH] && !M[V.GAME_OVER]) {
    if (row(0x7F) & 0x80) M[V.PAUSE_LATCH] = 0;                // RUN/STOP
    else if (!M[V.PAUSE_LATCH]) {
      M[V.TOP_SPEED] = 0; M[V.LOW_SPEED] = 0; M[V.PAUSED] = 1; M[V.PAUSE_LATCH] = 1;
      return P.pause_delay();
    }
  }
  P.stars_update();
  return P.irq_panel_sprites();
};
P.paused_step = () => {
  const fire = M[V.KEYBOARD] ? !(row(0xFE) & 2) : !(io.ciaRead(0) & 0x10) || !(io.ciaRead(1) & 0x10);
  if (fire) {
    if (M[V.PAUSE_LATCH]) return P.pause_delay();
    M[V.PAUSED] = 0; M[V.PAUSE_LATCH] = 1; M[V.TOP_SPEED] = 3; M[V.LOW_SPEED] = 3;
    P.stars_update();
    return P.irq_panel_sprites();
  }
  M[V.PAUSE_LATCH] = 0;
  if (row(0xFB) & 0x40) return P.pause_delay();                // T
  M[V.PAUSED] = 0;
  return P.game_over_start();
};
P.pause_delay = () => P.irq_panel_sprites();

// ---- the high scores: kept in the letters' alphabet, where 0 is $1D
P.hiscore_insert = () => {
  for (let x = 5; x; x--) M[V.SCORE + x] += 0x1D;
  let at = 0;
  for (; at < 0x40; at += 0x10) {
    M[V.CELL] = at;
    let x = 0;
    while (x < 5 && M[V.SCORE + 1 + x] === M[0xF7EA + at + x]) x++;
    if (x < 5 && M[V.SCORE + 1 + x] > M[0xF7EA + at + x]) break;
  }
  if (at === 0x40) { M[0x12FD] = 0; return; }
  M[0x12FE] = at;
  // the entries below it move down, their fourteen bytes each
  for (let e = 0x20; e >= at; e -= 0x10) for (let i = 14; i; i--) M[0xF7F9 + e + i] = M[0xF7E9 + e + i];
  for (let y = 0; y < 5; y++) M[0xF7EA + at + y] = M[V.SCORE + 1 + y];
  for (let i = 0, from = 0xF0D0 + (M[V.PLAYER] ? 8 : 0); i < 8; i++) M[0xF7F0 + at + i] = M[from + i];
  M[0x12FD] = 1;
};
P.game_over_hiscore_prep = () => {
  M[V.TIMER] = 0x40; M[V.TIMER_HI] = 1; M[V.KEEP_ROWS] = 1; M[V.DEATH] = 1; M[V.STAGE_START] = 1; M[V.NAME_ENTRY] = 1;
  [14, 15, 16, 10].forEach((v, i) => { M[V.BANNER_LINES + i] = v; });
  M[0xFBC7] = M[V.PLAYER] + 0x1E;
  P.banner_text_fb70(); P.hiscore_insert();
  return P.play_frame_tail();
};
const otherPlays = () => M[V.TWO_PLAYERS] && M[V.OTHER_LIVES];
P.hiscore_entry_step = () => {
  const s = M[V.NAME_ENTRY];
  if (s === 0) return P.jmp_1ff5();
  if (s === 1) {
    M[V.NAME_ENTRY] = 0;
    if (!M[0x12FD]) return otherPlays() ? P.next_player_turn() : P.game_over_tune();
    M[V.NAME_SETUP] = M[0x12FD];
    return P.name_entry_tune();
  }
  if (s === 2) return P.name_entry_wait();
  P.read_controls(); P.hiscore_repeat();
  let letter = true;
  if (!M[V.FIRE]) M[V.KEY_LATCH] = 0;
  else if (!M[V.KEY_LATCH]) {
    if (M[0x12FF] + 1 === 8) return P.hiscore_entry_done();
    M[0x12FF]++; M[V.KEY_LATCH] = 1; letter = false;
  }
  if (letter) {
    if (M[0x1170]) { const a = 0xF7F0 + P.hiscore_letter_index(); M[a] = M[a] + 1 === 0x1D ? 0 : M[a] + 1; }
    if (M[0x1171]) { const a = 0xF7F0 + P.hiscore_letter_index(); M[a] = M[a] === 0 ? 0x1C : M[a] - 1; }
    M[0x1170] = 0; M[0x1171] = 0;
  }
  P.hiscore_cursor_pos(); P.hiscore_draw_digit();
  return P.play_frame_tail();
};
P.name_entry_tune = () => { M[V.TUNE] = 0x0C; return P.hiscore_sprites_setup(); };
P.hiscore_sprites_setup = () => {
  M[V.HIDE_ICONS] = M[0x12FD];
  for (let n = 0; n < 8; n++) { M[V.X + n] = M[0x0FC0 + n]; M[V.Y + n] = 0x80; M[V.XHI + n] = 0; M[V.FRAME + n] = n + 0x28; }
  M[0x2F] = 1; M[V.NAME_ENTRY] = 2;
  return P.play_frame_tail();
};
P.name_entry_wait = () => { if (!M[V.NAME_SETUP] && !M[V.FADE_IN]) { M[0x12FF] = 0; M[V.NAME_ENTRY]++; } return P.play_frame_tail(); };
P.name_entry_setup_step = () => {
  const s = M[V.NAME_SETUP];
  if (s === 1) {
    M[V.DRAW_BANNER] = 1; M[V.NAME_SETUP]++; M[V.BANNER_COL] = 0; M[V.BANNER_AT] = 0;
    M[0x11A1] = 0x18; M[0x11A3] = 0x18; P.setWord(0x3BB4, 0xF7B0);
    M[0x11A0] = (M[0x12FE] >> 3) + 7; M[0x11A2] = M[0x11A0] + 1; M[V.KEY_LATCH] = 1;
  } else if (s && !M[V.DRAW_BANNER]) { M[V.NAME_SETUP] = 0; M[V.FADE_IN] = 1; }
  return P.swap_graphics_step();
};
P.hiscore_letter_index = () => M[0x12FE] + M[0x12FF] & 255;
// a direction held repeats: left and right every 6 frames, up and down every 3
P.hiscore_repeat = () => {
  const [flag, tick, n] = M[V.LEFT] ? [0x1171, 0x110B, 6] : M[V.RIGHT] ? [0x1170, 0x110B, 6] : M[V.UP] ? [0x1171, 0x114F, 3] : M[V.DOWN] ? [0x1170, 0x114F, 3] : [0];
  if (flag && ++M[tick] === n) { M[flag]++; M[tick] = 0; }
};
P.hiscore_cursor_pos = () => { M[V.BANNER_COL] = M[0x12FF] & 6; M[V.BANNER_AT] = (M[0x12FF] & 6) / 2 + 8; M[V.DRAW_BANNER] = 1; };
P.hiscore_draw_digit = () => {
  const x = M[0x12FF] & 1 ? 4 : 0, y = (M[0x12FF] & 6) << 5;
  for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) { M[0x4B21 + y + 3 * i + k] = M[0x1172 + x + i + 2 * k]; M[0x4AE1 + y + 3 * i + k] = 0; }
};
P.clear_4be1 = () => { P.fill(0x4BE1, 0x4BE6, 0); };
P.hiscore_entry_done = () => {
  P.clear_4be1(); M[V.NAME_ENTRY] = 0;
  for (let i = 0, to = 0xF0D0 + (M[V.PLAYER] ? 8 : 0); i < 8; i++) M[to + i] = M[0xF7F0 + M[0x12FE] + i];
  return otherPlays() ? P.next_player_tune() : P.game_over_begin();
};
P.jmp_1ff5 = () => (M[V.GAME_OVER] ? P.play_frame_tail() : P.death_or_turn());
P.next_player_tune = () => { M[V.TUNE] = 1; return P.banner_message_setup(); };
P.game_over_tune = () => { M[V.TUNE] = 0x0C; return P.game_over_begin(); };
P.banner_message_setup = () => { P.setWord(0x3BB4, 0xFB70); M[0x43EF] = 1; M[V.DEATH] = 1; M[V.DRAW_BANNER] = 0; M[V.HIDE_ICONS] = 0; return P.xhigh_rebuild(); };
P.death_or_turn = () => { if (!M[0x43EF]) return P.ship_death_step(); M[0x43EF]--; return P.next_player_turn(); };
};
})(typeof window !== 'undefined' ? window : globalThis);
/* port/page/scene.js */
// A scene of the game for a page's demonstrations: the port (src/) on chips of its own, one frame at
// a time and as fast as the browser can go, so that a page can be in any stage in a few milliseconds.
// The Play tab has a clock that counts the processor's cycles (runtime.js); here each raster band
// runs on its line at once, which is what the game does whenever it keeps up with the beam.
// Refers to DeltaPort, DeltaVars, and site/lib/collide.js.
//
//   const s = DeltaScene.create(ram)     ram: the game's 64 KB, as C64.load gives it from listing.json
//   s.M, s.V, s.P       the game's memory, the names of its variables, and the port's routines
//   s.joy, s.keys       the stick in port 2 (active low) and the keys held, by the game's names
//   s.frame(record)     one frame. With record, returns it for C64.renderFrame
//   s.sid               the frame's writes to the sound chip, [register, value, ...]
//   s.snap(), s.load(x) the whole scene, to come back to
//   s.toPlay()          from the entry to the first frame of a game in which the ship can fly
//   s.toStage(n)        the same in stage n, 1-32
//   s.onlyRecords(...n) the stage's list replaced by these attack records, round and round, from now on
//   s.unhurt = true     the ship takes no harm: the moment of safety the game gives after the shield
//                       has taken a hit never runs out
(function (root) {
'use strict';
const LINE = 63, LINES = 312, FRAME = LINE * LINES;
const KEYS = { RETURN: 0x01, F1: 0x04, F3: 0x05, F5: 0x06, W: 0x09, A: 0x0A, D: 0x12, T: 0x16, X: 0x17, SPACE: 0x3C, STOP: 0x3F };
const LIST = 0x0300;                               // a page the game leaves alone
function create(ram) {
  const V = root.DeltaVars, M = new Uint8Array(ram), colour = new Uint8Array(0x400), vic = new Uint8Array(0x40), sidw = new Uint8Array(0x20);
  let cmp = 0, pra = 0x7F, pra2 = 0x3F, t = 0, line0 = 0, rec = null, n = 0;
  const s = { M, V, joy: 0x1F, keys: new Set(), sid: [], unhurt: false };
  const collide = root.C64Collide.create(vic, a => M[(3 - (pra2 & 3)) * 0x4000 + a], i => colour[i]);
  const note = (a, v) => { if (rec) { const c = t - line0; rec.writes.push([Math.min(LINES - 1, Math.floor(c / LINE)), c % LINE + 1, a, v]); } };
  function vicWrite(r, v) { v &= 255; r &= 0x3F; collide.to(t); if (r === 0x12) cmp = v; else if (r !== 0x19) vic[r] = v; if (r < 47 && r !== 0x19 && r !== 0x1A) note(0xD000 + r, v); }
  function sidWrite(r, v) { sidw[r & 0x1F] = v; s.sid.push(r & 0x1F, v & 255); }
  function read(a) {
    if (a < 0xD400) { const r = a & 0x3F; return r === 0x1E || r === 0x1F ? collide.read(r, t) : r === 0x12 ? Math.floor((t - line0) / LINE) & 255 : r === 0x19 ? 0x71 : vic[r]; }
    if (a < 0xD800) return 0xFF;
    if (a < 0xDC00) return colour[a - 0xD800] | 0xF0;
    const r = a & 15;
    if (a >= 0xDD00) return r === 0 ? pra2 : 0xFF;
    if (r === 0) return pra & (0xE0 | s.joy);
    if (r !== 1) return 0xFF;
    let v = 0xFF;
    for (const k of s.keys) if (!(pra & 1 << (KEYS[k] >> 3))) v &= ~(1 << (KEYS[k] & 7));
    return v;
  }
  function write(a, v) {
    v &= 255;
    if (a < 0xD400) vicWrite(a, v); else if (a < 0xD800) sidWrite(a, v); else if (a < 0xDC00) colour[a - 0xD800] = v & 15;
    else if (a === 0xDC00) pra = v; else if (a === 0xDD00) { pra2 = v; note(a, v); }
  }
  // a band's cycles, with those the video chip takes from the processor on each line on top: for the
  // sprites on it, and for a row of characters
  function tick(c) {
    while (c > 0) {
      const at = t % LINE, ln = Math.floor(t / LINE) % LINES;
      let n = 0;
      for (let k = 0; k < 8; k++) if (vic[0x15] >> k & 1 && (ln - vic[2 * k + 1] & 255) < 21) n++;
      const free = LINE - (n ? 2 * n + 3 : 0) - (ln >= 48 && ln < 248 && vic[0x11] & 0x10 && (ln & 7) === (vic[0x11] & 7) ? 40 : 0);
      if (at < free) { const k = Math.min(c, free - at); t += k; c -= k; }
      if (t % LINE >= free) t += LINE - t % LINE;
    }
  }
  const P = root.DeltaPort.makePort(M, {
    read, write, vicRead: r => read(0xD000 | r & 0x3F), vicWrite, sidRead: () => 0xFF, sidWrite,
    colourRead: i => colour[i & 0x3FF], colourWrite: (i, v) => { colour[i & 0x3FF] = v & 15; },
    ciaRead: r => read(0xDC00 | r & 15), ciaWrite: (r, v) => write(0xDC00 | r & 15, v), cia2Read: r => read(0xDD00 | r & 15), cia2Write: (r, v) => write(0xDD00 | r & 15, v),
    tick, show: note,
  });
  // the score panel's sprites are set in the bottom border, after the frame's work, when the icons
  // above have been drawn
  const panel = P.irq_panel_sprites;
  P.irq_panel_sprites = () => { t = Math.max(t, line0 + 284 * LINE); return panel(); };
  s.P = P;
  const main = P.main();
  M[0] = 0x2F; M[1] = 0x35;
  main.next();                                     // the entry, up to the main loop's first wait
  s.frame = record => {
    line0 = n * FRAME; t = line0; s.sid = [];
    rec = record ? { frame: n, vic: Array.from(vic.subarray(0, 47)), cia2: [pra2, 0x3F], writes: [], mem: M.slice(), colourMem: colour.slice() } : null;
    if (s.unhurt) M[V.SHIELD_WAIT] = 2;
    let sounded = false;
    for (let from = -1; cmp > from;) {
      from = cmp;
      if (!sounded && from >= 0xE4) { sounded = true; main.next(); main.next(); }
      t = Math.max(t, line0 + from * LINE + 2);
      P.irq_handler();
    }
    n++;
    const f = rec; rec = null;
    return f;
  };
  s.snap = () => ({ M: M.slice(), colour: colour.slice(), vic: vic.slice(), sidw: sidw.slice(), cmp, pra, pra2, n, c: JSON.stringify(collide.save()) });
  s.load = x => { M.set(x.M); colour.set(x.colour); vic.set(x.vic); sidw.set(x.sidw); cmp = x.cmp; pra = x.pra; pra2 = x.pra2; n = x.n; collide.load(JSON.parse(x.c)); };
  s.sidNow = () => { const a = []; for (let r = 0; r < 25; r++) a.push(r, sidw[r]); return a; };
  s.run = (k, until) => { for (; k > 0; k--) { if (until && until()) return true; s.frame(); } return !until; };
  s.playing = () => M[V.IN_STAGE] && !M[V.LAUNCH] && !M[V.STAGE_START] && !M[V.DEATH] && !M[V.RESTART] && !M[V.CLEARED] && !M[V.SHIP_HIT] && !M[V.GAME_OVER];
  s.toPlay = () => { s.joy = 0x1F; s.run(100); s.joy = 0x0F; s.run(4); s.joy = 0x1F; if (!s.run(900, s.playing)) throw new Error('no game'); return s; };
  s.toStage = k => {
    if (!M[V.IN_STAGE]) s.toPlay();
    if (k > 1) { M[V.STAGE] = k - 2; M[V.CLEARED] = 1; s.run(3); if (!s.run(1500, s.playing)) throw new Error('no stage ' + k); }
    // the wave list goes on from stage to stage, so the place in it is moved too
    const list = P.word(0x8089);
    let i = 0;
    for (let n = k > 22 ? 23 : 1; n < k; n++) i = M.indexOf(0xFF, list + i) - list + 1;
    from(i, M[list + i]);
    return s;
  };
  // the game keeps the page of the stage's list in the operands of three instructions
  // the next wave is the one at i in the list, record k
  function from(i, k) {
    const at = 0xAB00 + 8 * k;
    M[V.GROUP_SIZE] = M[at + 3] & 7;
    P.enemies_clear();
    for (let x = 1; x < 8; x++) { M[V.FRAME + x] = 0x9B; M[V.ANIM_AT + x] = 0; M[V.ANIM_FROM + x] = 0; }
    M[V.EARNS] = 0; M[V.COSTS] = 0; M[V.SHOP] = 0;
    M[V.WAVE] = i - 1; M[V.WAVE_SAVED] = i & 255; M[V.WAVE_WAIT] = 1; P.setWord(V.NEXT_GROUP, at); P.setWord(V.GROUP, at);
  }
  s.onlyRecords = (...list) => {
    for (let i = 0; i < 256; i++) M[LIST + i] = list[i % list.length];
    for (const a of [0x3F85, 0x8089, 0x8152]) P.setWord(a, LIST);
    from(0, list[0]);
  };
  return s;
}
root.DeltaScene = { create, LINE, LINES, FRAME };
})(typeof window !== 'undefined' ? window : globalThis);
