'use strict';
// The game's side of the port's tests: the 48K Spectrum (kit/spectrum/machine.js) started where the
// relocator hands over to the game ($61E5), its memory rebuilt from the listing with what the loader
// leaves around it (FRAMES, CHARS, the JP (HL) at $5CB0, IY), the ROM read at run time from
// SkoolKit's or ZEsarUX's own copy under tools/ (never committed), and a Kempston joystick on port
// $1F. The game runs in interrupt mode 1, so the ROM's own interrupt routine runs every frame.
//   const lib = require('./lib.js');
//   const m = lib.boot();                 // a machine at $61E5, passAt the main loop ($6345)
//   lib.play(m, frames, seed, onFrame)    // the menu's 5, then a seeded player
const path = require('path'), fs = require('fs'), cp = require('child_process');
const GAME = path.join(__dirname, '..', '..');
const ROOT = path.join(GAME, '..', '..', '..');
const { Machine, KEY } = require(path.join(ROOT, 'kit', 'spectrum', 'machine.js'));
const PASS_AT = 0x6345;

// The 48K ROM: ZEsarUX's or SkoolKit's copy, under tools/ or wherever pip put SkoolKit (CI installs
// it so). Never committed: the page carries only the bytes the game reads (rom-excerpt.json).
let ROMBYTES = null;
function rom() {
  if (ROMBYTES) return ROMBYTES;
  const tries = [path.join(ROOT, 'tools', 'zesarux', '48.rom')];
  const lib = path.join(ROOT, 'tools', 'skoolkit', 'lib');
  if (fs.existsSync(lib)) for (const d of fs.readdirSync(lib)) tries.push(path.join(lib, d, 'site-packages', 'skoolkit', 'resources', '48.rom'));
  try {
    const dir = cp.execFileSync('python3', ['-c', 'import skoolkit, os; print(os.path.dirname(skoolkit.__file__))'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (dir) tries.push(path.join(dir, 'resources', '48.rom'));
  } catch (e) { /* no skoolkit in this python */ }
  for (const f of tries) if (fs.existsSync(f)) { ROMBYTES = new Uint8Array(fs.readFileSync(f)); break; }
  if (!ROMBYTES || ROMBYTES.length !== 0x4000) throw new Error('no 48K ROM: install SkoolKit (python3 kit/scripts/tools.py --platform spectrum get-skoolkit, or pip install skoolkit)');
  return ROMBYTES;
}

// The memory at the hand-over: the game ($5B80-$5B8D, $5CB0, $6000-$7FFF) as the listing holds it,
// and the system variables the game reads as the ROM and the loader leave them: CHARS ($5C36) at
// $3C00 and FRAMES ($5C78-$5C7A) as tape block "3" set its two bytes ($41, $83). Everything else is
// as BASIC leaves it after the loader; the game reads none of it (work/entry.sna holds the rest).
let cache = null;
function memory() {
  if (cache) return cache;
  const ram = new Uint8Array(65536);
  const L = JSON.parse(fs.readFileSync(path.join(GAME, 'listing.json'), 'utf8'));
  for (const r of L.records) if (r.b) ram.set(r.b, r.a);
  ram[0x5C36] = 0x00; ram[0x5C37] = 0x3C;
  ram[0x5C78] = 0x41; ram[0x5C79] = 0x83; ram[0x5C7A] = 0;
  return (cache = ram);
}
// The Kempston interface: port $1F reads the stick, right, left, down, up and fire in bits 0 to 4,
// set when held.
const JOY = { RIGHT: 1, LEFT: 2, DOWN: 4, UP: 8, FIRE: 16 };
class JMachine extends Machine {
  constructor(o) { super(o); this.joy = 0; }
  portIn(port) { return (port & 0xFF) === 0x1F ? this.joy : super.portIn(port); }
  save() { return Object.assign(super.save(), { joy: this.joy }); }
  static restore(s, o = {}) { const m = super.restore(s, Object.assign({ rom: rom() }, o)); m.joy = s.joy || 0; return m; }
}
// The machine as USR 24576 and the relocator leave it at $61E5: interrupts on in IM 1, IY at the
// system variables ($5C3A, as the ROM's interrupt routine needs), the stack where BASIC had it.
function boot(opts = {}) {
  const work = path.join(GAME, 'work', 'entry.sna');
  let ram = memory().slice();
  if (opts.sna !== false && fs.existsSync(work)) {
    const { loadSna } = require(path.join(ROOT, 'kit', 'spectrum', 'machine.js'));
    const s = loadSna(work);
    // the whole of BASIC's memory as the session saw it, under the listing's bytes
    const r = s.ram.slice(); r.set(ram.subarray(0x6000, 0x8000), 0x6000); ram = r;
    return new JMachine(Object.assign({ ram, regs: s.regs, rom: rom(), passAt: PASS_AT }, opts));
  }
  return new JMachine(Object.assign({ ram, rom: rom(), passAt: PASS_AT,
    regs: { pc: 0x61E5, sp: 0x5FFC, iy: 0x5C3A, im: 1, iff1: 1, iff2: 1, i: 0x3F } }, opts));
}

// Keys: left (Z), right (X), thrust (Q), fire (A), hover (1), as the game reads them
const MOVES = [[], ['X'], ['Z'], ['Q'], ['Q', 'X'], ['Q', 'Z'], ['A'], ['A', 'Q'], ['A', 'X', 'Q'], ['A', 'Z'], ['1'], ['1', 'A'], ['Q'], ['Q', 'A']];
function makeRnd(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const x = s / 4294967296; return n === undefined ? x : Math.floor(x * n); };
}
// The player: 5 at the menu after 30 frames (options keys first, when given), then a new move from
// MOVES every 12 to 40 frames, chosen by the seed
function player(seed, opts = {}) {
  const rnd = makeRnd(seed);
  let next = 40, moves = [];
  const menu = opts.menu || [];
  return (f, m) => {
    if (f < 30) return;
    const k = Math.floor((f - 30) / 6);
    if (k < menu.length * 2) { m.releaseAll(); if (!(k & 1)) m.press(menu[k >> 1]); return; }
    if (k === menu.length * 2) { m.releaseAll(); m.press('5'); return; }
    if (f >= next) {
      m.releaseAll(); moves = MOVES[rnd(MOVES.length)];
      for (const key of moves) m.press(key);
      next = f + 12 + rnd(29);
    }
  };
}
// Run a machine frames frames with the player, onFrame(f, m) after each
function play(m, frames, seed = 1, onFrame, opts) {
  const p = player(seed, opts);
  for (let f = 0; f < frames; f++) { p(f, m); m.runFrames(1); if (onFrame) onFrame(f, m); }
  return m;
}
// A new game starts at level instead of 0 (1-7, the waves after the first): at start_level ($60A9)
// the level is set, and for a level the game would give no new rocket the code goes on at $60B0 as
// if it would, since a new game needs the rocket, the extra life and Jetman placed
function atLevel(m, level) {
  const prev = m.hooks[0x60A9];
  m.hooks[0x60A9] = mm => {
    const L = mm.ram[0x5DF0];
    if ((L & 7) === 0 && L < 8 && level) { mm.ram[0x5DF0] = level; if (level & 3) mm.cpu.pc = 0x60B0; }
    return prev ? prev(mm) : false;
  };
  return m;
}
const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
module.exports = { atLevel, boot, memory, rom, play, player, makeRnd, JOY, JMachine, Machine, KEY, ROOT, GAME, PASS_AT, MOVES, hex };
