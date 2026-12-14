'use strict';
// The whole game against the port, pass by pass (kit/c16/lockstep.js): the game's own code on the
// kit's C16 from the loader's hand-over at start_game ($1677), the port beside it from the same
// memory, the two compared at the start of every pass of the main loop ($2E65). A player is
// scripted from the game's own state, read once a frame as the interrupt begins: the stick in
// port 2 at random, held for a while, with fire now and then; the keys that the stick's read also
// sees (1, CLR/HOME, CTRL, 2 and RUN/STOP); SPACE to pause and fire to go on; ESC for a new game;
// at the game over, fire for a new game or the stick down to continue, with the cheat keys
// (3, W, A and E) held now and then. Each session starts the map at a level of its own, by
// Plus/4 World's pokes of start_map_at_level_1 (cheats.md), and some take the cheat at a pass's
// start, in both memories, and hold right to the level's end. The session from level 9 goes on to
// where the map stops the ball, then gives up the cheat, the spare balls and the time there, so
// that four game overs and their continues carry it past the map's end.
//   node lockstep.js [frames] [seed]
// run({ frames, seed, onPass, onPort, timing, ignore }) is the same for scripts/fit-cost.js;
// player(seed) is the script alone, for scripts/gen-states.js.
const path = require('path');
const lib = require('./lib.js');
const { Machine, KEY } = require(path.join(lib.REPO, 'kit/c16/machine.js'));
const { Lockstep, describe } = require(path.join(lib.REPO, 'kit/c16/lockstep.js'));
const { IRQ_BYTES, LOADER_TED, ROM_BYTES, Z, T } = globalThis.PowerPort;

// Every checkpoint the port yields: the JSRs of start_game, new_game, start_level, the main loop,
// ball_lost, restart_ball, game_over and continue_game; the main loop's return from
// pause_and_clear_edges, so that its work has a stretch of its own, without the wait for the
// frame, for the page's pacing (scripts/fit-cost.js); and shift_map_one_char's JMP once the
// scroll it waits for is done. That one keeps the scroll the interrupt makes in a stretch of its
// own: the stretch after it reads the scrolled screen (the copy kept for a continue) before it
// writes it, and the lockstep would give the port the screen from before the interrupt there.
const CHECKPOINTS = [
  0x1689, 0x168C,                                          // start_game
  0x2E42, 0x2E45, 0x2E48, 0x2E4B,                          // new_game
  0x2E4E, 0x2E5B, 0x2E5E,                                  // start_level
  0x2E65, 0x2E68, 0x2E74, 0x2E77, 0x2E7A, 0x2E7D, 0x2E80, 0x2E83, 0x2E86, 0x2E89, 0x2E8C, 0x2E9D,   // main_loop
  0x2EA3, 0x2EB2,                                          // ball_lost, restart_ball
  0x2F35, 0x3F90, 0x2F4E, 0x2F6B,                          // game_over, shift_map_one_char, continue_game
];
const IRQS = { 0x1244: 'irq_handler' };
const PASS = 0x2E65, ENTRY = 0x1677;
// Where each level's map and events start (facts.md): the pokes of start_map_at_level_1.
const LEVELS = [null, [0x3100, 0x3C64], [0x3244, 0x3CB5], [0x3388, 0x3D06], [0x34CC, 0x3D59], [0x3610, 0x3DAC],
  [0x3754, 0x3E00], [0x3898, 0x3E53], [0x39DC, 0x3EA7], [0x3B20, 0x3EFA]];
function levelPokes(n) {
  const [map, ev] = LEVELS[n];
  return [[T.map_start + 1, ev & 0xFF], [T.map_start + 5, ev >> 8], [T.map_start + 9, map & 0xFF], [T.map_start + 14, map >> 8]];
}

// Each session's script, by seed: level, where the map starts; cheat, the cheat taken at the first
// pass; right, the share of the time the stick is held right; pause, the pass SPACE is pressed at;
// esc, the pass ESC is pressed at; rts, Plus/4 World's RTS at lose_life; keys, the keyboard used in
// place of the stick; end, the level 9 ending (above).
const SESSIONS = [
  { level: 1, right: 0.4 },
  { level: 2, cheat: true, right: 0.75, pause: 300 },
  { level: 9, cheat: true, right: 0.9, end: true },
  { level: 4, right: 0.5, keys: true, esc: 900 },
  { level: 6, cheat: true, right: 0.7, rts: true },
  { level: 8, cheat: true, right: 0.8, pause: 120 },
  { level: 3, right: 0.5 },
  { level: 5, cheat: true, right: 0.85 },
  { level: 7, right: 0.6, keys: true },
];
// the stick's bits, active low: 1 up, 2 down, 4 left, 8 right, 16 fire
const STICK = { still: 0x1F, right: 0x17, left: 0x1B, down: 0x1D, up: 0x1E };
// the keys the stick's read also sees, by the stick's bit
const KEYS_FOR = { 1: '1', 2: 'HOME', 4: 'CTRL', 8: '2', 16: 'STOP' };

function player(seed) {
  let s = seed || 1;
  const rnd = n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return n === undefined ? s / 4294967296 : s % n; };
  const G = SESSIONS[((seed || 1) - 1) % SESSIONS.length];
  const S = { G, last: -1, passes: 0, lastPass: -99, over: -99, overs: 0, hold: 0, stick: 0x1F, p: -1, esc: -1,
    cheat: false, ended: false, levels: new Set() };
  function input(m) {
    if (m.frames === S.last) return;
    S.last = m.frames;
    m.releaseAll(); m.joy = 0x1F;
    // the game over: a while, then fire (a new game) or down (continue); the cheat keys now and then
    if (m.frames - S.over < 3) {
      if (S.overF === undefined) { S.overF = 0; S.overs++; }
      S.overF++;
      if (S.overF > 30 && S.overF < 40 && S.cheatKeys) for (const k of ['3', 'W', 'A', 'E']) m.press(KEY[k]);
      if (S.overF > 60) m.joy = S.toNew ? 0x0F : STICK.down;
      return;
    }
    S.overF = undefined;
    if (S.p >= 0) {                                    // paused: SPACE held a few frames, then fire
      const f = m.frames - S.p;
      if (f < 4) m.press(KEY.SPACE);
      else if (f > 50 && f < 56) m.joy = 0x0F;
      if (f >= 56) S.p = -1;
      return;
    }
    if (S.esc >= 0) { if (m.frames - S.esc < 4) m.press(KEY.ESC); else S.esc = -1; return; }
    if (S.hold-- <= 0) {
      const r = rnd();
      S.stick = r < G.right ? STICK.right : r < G.right + 0.15 ? STICK.left : r < G.right + 0.2 ? STICK.up : r < G.right + 0.25 ? STICK.down : STICK.still;
      if (rnd(3) === 0) S.stick &= 0x0F;               // fire
      S.hold = 4 + rnd(50);
    }
    if (G.keys && rnd(2)) {                            // the keys in place of the stick
      for (const b of [1, 2, 4, 8, 16]) if (!(S.stick & b)) m.press(KEY[KEYS_FOR[b]]);
    } else m.joy = S.stick;
  }
  function onPass(n, m, M2) {
    const set = (a, v) => { m.ram[a] = v; if (M2) M2[a] = v; };
    S.passes++; S.lastPass = m.frames;
    S.levels.add((m.ram[T.map_read_ptr] | m.ram[T.map_read_ptr + 1] << 8).toString(16));
    if (S.passes === 1) {
      if (G.cheat) { set(Z.cheat_on, 1); S.cheat = true; }
      if (G.rts) set(T.lose_life, 0x60);
    }
    if (G.pause && S.passes === G.pause) S.p = m.frames;
    if (G.esc && S.passes === G.esc) S.esc = m.frames;
    S.cheatKeys = rnd(3) === 0; S.toNew = !G.end && rnd(4) === 0;
    // the end of level 9: where the map stops the ball, give the cheat, the spare balls and the
    // time up, so that each ball lost is a game over, until the map has run past its end
    if (G.end && m.ram[T.map_read_ptr + 1] >= 0x3C && m.ram[Z.level_cols] >= 0xEC && m.ram[Z.level_cols] < 0xF3 && S.passes % 50 === 0) {
      set(Z.cheat_on, 0); set(Z.lives, 0);
      for (const a of [T.timer_digits, T.timer_digits + 1]) set(a, 0x30);
      set(T.timer_digits + 2, 0x31);
      S.ended = true;
    }
  }
  const hooks = m => ({ 0x1244: () => { input(m); return false; }, 0x2F38: () => { S.over = m.frames; return false; } });
  return { input, onPass, hooks, S, G };
}

// The game at the hand-over: the loader's JSR $1677, with the stack where it leaves it and TED as
// it leaves it. A read of the ROMs gives the bytes the port keeps (ROM_BYTES), and 0 elsewhere, as
// the machine reads a ROM it does not hold: the game reads no others.
function machine(ram) {
  const m = new Machine({ ram, pc: ENTRY, passAt: PASS, ted: LOADER_TED.slice() });
  const romOrRam = m.romOrRam.bind(m);
  m.romOrRam = a => (m.romIn && ROM_BYTES[a] !== undefined ? ROM_BYTES[a] : romOrRam(a));
  m.cpu.sp = 0xF5;
  return m;
}

function run(o = {}) {
  const frames = o.frames || 6000;
  const seed = o.seed || 1;
  const ram = lib.boot();
  const pl = player(seed);
  for (const [a, v] of levelPokes(pl.G.level)) ram[a] = v;
  const m = machine(ram);
  Object.assign(m.hooks, pl.hooks(m));
  const P = lib.makePort(new Uint8Array(65536), { sei() {}, cli() {} });
  const hold = {};
  if (o.onPort) o.onPort(P, hold);
  if (hold.watch) hold.watch(m);
  const ls = hold.ls = new Lockstep({ machine: m, port: P, program: P => P.program(), checkpoints: CHECKPOINTS, irqs: IRQS,
    irqBytes: IRQ_BYTES, ignore: o.ignore, timing: o.timing, every: o.every, maxFrames: 4000 });
  const onPass = (n, mm, l) => { pl.onPass(n, mm, l.P.M); if (o.onPass) o.onPass(n, mm, l, pl.S); };
  const res = { passes: 0, ok: true, diffs: [], diverged: null, frames: 0 };
  while (m.frames < frames && res.ok) {
    const r = ls.run({ passes: 1, onPass });
    res.passes += r.passes; res.frames += r.frames; res.ok = r.ok; res.diffs.push(...r.diffs); res.diverged = r.diverged;
  }
  return { res, m, ls, P, S: pl.S };
}

if (require.main === module) {
  const frames = +(process.argv[2] || 6000), seed = +(process.argv[3] || 1);
  const t0 = Date.now();
  let last = 0;
  const r = run({ frames, seed, onPass: (n, mm, l, S) => {
    if (mm.frames - last >= 2000) {
      last = mm.frames;
      console.log('frame', mm.frames, 'pass', n, 'map', (mm.ram[T.map_read_ptr] | mm.ram[T.map_read_ptr + 1] << 8).toString(16),
        'cols', mm.ram[Z.level_cols], 'lives', mm.ram[Z.lives], 'overs', S.overs);
    }
  } });
  console.log(describe(r.res), '(' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)', 'game overs', r.S.overs);
  if (!r.res.ok) process.exitCode = 1;
}
module.exports = { run, player, machine, levelPokes, CHECKPOINTS, IRQS, PASS, ENTRY, LEVELS };
